import {
  FENCE_SPECS,
  GRID_RES,
  HALF_WORLD,
  MAP_OBSTACLES,
  type RockSpec,
  STUMP_SPECS,
  type TreeSpec,
  WALKABLE_RADIUS,
  distanceToCanalAxis,
  generateWorldProps,
  isOnCobblePath,
  isOnTrail,
} from "./mapTerrain";

export interface GridPoint {
  gx: number;
  gz: number;
}

export interface WorldPoint {
  x: number;
  z: number;
}

export type NavCellKind = "grass" | "trail" | "cobble" | "water" | "blocked";

export interface NavGrid {
  size: number;
  walkable: Uint8Array;
  cost: Float32Array;
  kind: NavCellKind[];
}

export function worldToGrid(x: number, z: number): GridPoint {
  const gx = Math.max(0, Math.min(GRID_RES - 1, Math.floor(x + HALF_WORLD)));
  const gz = Math.max(0, Math.min(GRID_RES - 1, Math.floor(z + HALF_WORLD)));
  return { gx, gz };
}

export function gridToWorld(gx: number, gz: number): WorldPoint {
  return {
    x: gx - HALF_WORLD + 0.5,
    z: gz - HALF_WORLD + 0.5,
  };
}

export function buildNavGrid(trees: TreeSpec[], rocks: RockSpec[]): NavGrid {
  const size = GRID_RES;
  const total = size * size;
  const walkable = new Uint8Array(total);
  const cost = new Float32Array(total);
  const kind: NavCellKind[] = new Array(total);

  for (let gz = 0; gz < size; gz++) {
    for (let gx = 0; gx < size; gx++) {
      const idx = gz * size + gx;
      const { x, z } = gridToWorld(gx, gz);

      // Circular island outer boundary
      if (Math.hypot(x, z) > WALKABLE_RADIUS + 0.8) {
        walkable[idx] = 0;
        cost[idx] = 999;
        kind[idx] = "blocked";
        continue;
      }

      // Water bodies: Juro floats & wades across the meandering river smoothly!
      const { dist: cDist, t: cT } = distanceToCanalAxis(x, z);
      const halfWidth = cT > 0.88 ? 2.55 : 2.35;
      if (cDist < halfWidth || cDist < 2.55) {
        walkable[idx] = 1;
        cost[idx] = 1.15;
        kind[idx] = "water";
        continue;
      }

      // Trail & Cobble paths have lower cost to encourage natural path following
      if (isOnTrail(x, z)) {
        walkable[idx] = 1;
        cost[idx] = 0.72;
        kind[idx] = "trail";
      } else if (isOnCobblePath(x, z)) {
        walkable[idx] = 1;
        cost[idx] = 0.8;
        kind[idx] = "cobble";
      } else {
        walkable[idx] = 1;
        cost[idx] = 1.05;
        kind[idx] = "grass";
      }
    }
  }

  const blockRadius = (wx: number, wz: number, r: number) => {
    const rSq = r * r;
    const minGx = Math.max(0, Math.floor(wx - r + HALF_WORLD));
    const maxGx = Math.min(size - 1, Math.floor(wx + r + HALF_WORLD));
    const minGz = Math.max(0, Math.floor(wz - r + HALF_WORLD));
    const maxGz = Math.min(size - 1, Math.floor(wz + r + HALF_WORLD));
    for (let gz = minGz; gz <= maxGz; gz++) {
      const pz = gz - HALF_WORLD + 0.5;
      const dz = pz - wz;
      const dzSq = dz * dz;
      for (let gx = minGx; gx <= maxGx; gx++) {
        const px = gx - HALF_WORLD + 0.5;
        const dx = px - wx;
        if (dx * dx + dzSq <= rSq) {
          const idx = gz * size + gx;
          walkable[idx] = 0;
          cost[idx] = 999;
          kind[idx] = "blocked";
        }
      }
    }
  };

  // Block obstacles from navigation grid with Juro body clearance so A* routes cleanly around objects
  const J_PAD = 0.48;
  for (const t of trees) blockRadius(t.x, t.z, 0.68 * t.scale + J_PAD);
  for (const r of rocks) blockRadius(r.x, r.z, 0.72 * r.scale + 0.38);
  for (const s of STUMP_SPECS) blockRadius(s.x, s.z, 0.66 * s.scale + J_PAD);
  for (const f of FENCE_SPECS) blockRadius(f.x, f.z, 1.35 + 0.25);

  // Block all static obstacles including bed-frame, bench, and trampoline so free-roam A* never clips them
  for (const obs of MAP_OBSTACLES) {
    // Leave generous corridor through the farm entrance gate while solidly blocking fence walls
    const clearance = obs.tag === "farm-fence" ? 0.34 : J_PAD;
    blockRadius(obs.x, obs.z, obs.radius + clearance);
  }

  return { size, walkable, cost, kind };
}

let cachedNavGrid: NavGrid | null = null;

export function getGlobalNavGrid(): NavGrid {
  if (!cachedNavGrid) {
    const props = generateWorldProps();
    cachedNavGrid = buildNavGrid(props.trees, props.rocks);
  }
  return cachedNavGrid;
}

function findNearestWalkable(grid: NavGrid, start: GridPoint): GridPoint | null {
  const { size, walkable } = grid;
  if (walkable[start.gz * size + start.gx] === 1) return start;

  for (let radius = 1; radius <= 8; radius++) {
    let best: GridPoint | null = null;
    let bestDist = Infinity;
    for (let dz = -radius; dz <= radius; dz++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const nx = start.gx + dx;
        const nz = start.gz + dz;
        if (nx < 0 || nz < 0 || nx >= size || nz >= size) continue;
        if (walkable[nz * size + nx] === 1) {
          const d = dx * dx + dz * dz;
          if (d < bestDist) {
            bestDist = d;
            best = { gx: nx, gz: nz };
          }
        }
      }
    }
    if (best) return best;
  }
  return null;
}

export function hasLineOfSight(grid: NavGrid, a: WorldPoint, b: WorldPoint): boolean {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.001) return true;
  const steps = Math.ceil(dist * 3.5);
  const maxIdx = grid.size - 1;
  const sideOffset = 0.3;
  const perpX = (-dz / dist) * sideOffset;
  const perpZ = (dx / dist) * sideOffset;

  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const cx = a.x + dx * t;
    const cz = a.z + dz * t;
    for (let s = -1; s <= 1; s++) {
      const px = cx + perpX * s;
      const pz = cz + perpZ * s;
      const gx = Math.max(0, Math.min(maxIdx, Math.floor(px + HALF_WORLD)));
      const gz = Math.max(0, Math.min(maxIdx, Math.floor(pz + HALF_WORLD)));
      if (grid.walkable[gz * grid.size + gx] === 0) {
        return false;
      }
    }
  }
  return true;
}

const ASTAR_DIRS: ReadonlyArray<readonly [number, number, number]> = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, Math.SQRT2],
  [1, -1, Math.SQRT2],
  [-1, 1, Math.SQRT2],
  [-1, -1, Math.SQRT2],
];

// Reusable A* scratch buffers to avoid per-tap TypedArray allocations on Android
let _scratchTotal = 0;
let _gScore = new Float32Array(0);
let _fScore = new Float32Array(0);
let _cameFrom = new Int32Array(0);
let _closed = new Uint8Array(0);
let _heap = new Int32Array(0);
let _heapPos = new Int32Array(0);

function ensureAStarScratch(total: number): void {
  if (_scratchTotal !== total) {
    _scratchTotal = total;
    _gScore = new Float32Array(total);
    _fScore = new Float32Array(total);
    _cameFrom = new Int32Array(total);
    _closed = new Uint8Array(total);
    _heap = new Int32Array(total);
    _heapPos = new Int32Array(total);
  }
  _gScore.fill(Infinity);
  _fScore.fill(Infinity);
  _cameFrom.fill(-1);
  _closed.fill(0);
  _heapPos.fill(-1);
}

/**
 * A* Pathfinding allowing Juro to travel smoothly across grass, sandy trails,
 * and floating water channels while routing around trees, rocks, and buildings.
 */
export function findPath(grid: NavGrid, from: WorldPoint, to: WorldPoint): WorldPoint[] {
  const startRaw = worldToGrid(from.x, from.z);
  const endRaw = worldToGrid(to.x, to.z);

  const start = findNearestWalkable(grid, startRaw);
  const goal = findNearestWalkable(grid, endRaw);
  if (!start || !goal) return [];

  const size = grid.size;
  const total = size * size;
  const startIdx = start.gz * size + start.gx;
  const goalIdx = goal.gz * size + goal.gx;

  if (startIdx === goalIdx) {
    return [{ x: to.x, z: to.z }];
  }

  ensureAStarScratch(total);

  let heapSize = 0;

  const siftUp = (pos: number) => {
    const node = _heap[pos];
    const nodeF = _fScore[node];
    while (pos > 0) {
      const parentPos = (pos - 1) >> 1;
      const parent = _heap[parentPos];
      if (nodeF >= _fScore[parent]) break;
      _heap[pos] = parent;
      _heapPos[parent] = pos;
      pos = parentPos;
    }
    _heap[pos] = node;
    _heapPos[node] = pos;
  };

  const siftDown = (pos: number) => {
    const node = _heap[pos];
    const nodeF = _fScore[node];
    const half = heapSize >> 1;
    while (pos < half) {
      let childPos = (pos << 1) + 1;
      let child = _heap[childPos];
      let childF = _fScore[child];
      const rightPos = childPos + 1;
      if (rightPos < heapSize) {
        const right = _heap[rightPos];
        const rightF = _fScore[right];
        if (rightF < childF) {
          childPos = rightPos;
          child = right;
          childF = rightF;
        }
      }
      if (nodeF <= childF) break;
      _heap[pos] = child;
      _heapPos[child] = pos;
      pos = childPos;
    }
    _heap[pos] = node;
    _heapPos[node] = pos;
  };

  _gScore[startIdx] = 0;
  _fScore[startIdx] = Math.hypot(goal.gx - start.gx, goal.gz - start.gz);
  _heap[0] = startIdx;
  _heapPos[startIdx] = 0;
  heapSize = 1;

  while (heapSize > 0) {
    const current = _heap[0];
    _heapPos[current] = -1;
    heapSize--;
    if (heapSize > 0) {
      const last = _heap[heapSize];
      _heap[0] = last;
      _heapPos[last] = 0;
      siftDown(0);
    }

    if (current === goalIdx) {
      const rawWorld: WorldPoint[] = [];
      let cur = current;
      while (cur !== -1 && cur !== startIdx) {
        const cx = cur % size;
        const cz = (cur / size) | 0;
        rawWorld.push(gridToWorld(cx, cz));
        cur = _cameFrom[cur];
      }
      rawWorld.reverse();
      if (rawWorld.length === 0) return [{ x: to.x, z: to.z }];

      const exactGoalGrid = worldToGrid(to.x, to.z);
      if (grid.walkable[exactGoalGrid.gz * size + exactGoalGrid.gx] === 1) {
        rawWorld[rawWorld.length - 1] = { x: to.x, z: to.z };
      }

      // Smooth path with line-of-sight checks so Juro moves naturally
      const fullChain: WorldPoint[] = [from, ...rawWorld];
      const smoothed: WorldPoint[] = [];
      let anchorIdx = 0;
      while (anchorIdx < fullChain.length - 1) {
        let furthest = anchorIdx + 1;
        for (let probe = fullChain.length - 1; probe > anchorIdx + 1; probe--) {
          if (hasLineOfSight(grid, fullChain[anchorIdx], fullChain[probe])) {
            furthest = probe;
            break;
          }
        }
        smoothed.push(fullChain[furthest]);
        anchorIdx = furthest;
      }

      return smoothed;
    }

    _closed[current] = 1;
    const cx = current % size;
    const cz = (current / size) | 0;

    for (let d = 0; d < ASTAR_DIRS.length; d++) {
      const dx = ASTAR_DIRS[d][0];
      const dz = ASTAR_DIRS[d][1];
      const stepDist = ASTAR_DIRS[d][2];
      const nx = cx + dx;
      const nz = cz + dz;
      if (nx < 0 || nz < 0 || nx >= size || nz >= size) continue;

      const nIdx = nz * size + nx;
      if (_closed[nIdx] || grid.walkable[nIdx] === 0) continue;

      if (dx !== 0 && dz !== 0) {
        if (grid.walkable[cz * size + nx] === 0 || grid.walkable[nz * size + cx] === 0) {
          continue;
        }
      }

      const tentativeG = _gScore[current] + stepDist * grid.cost[nIdx];
      if (tentativeG < _gScore[nIdx]) {
        _cameFrom[nIdx] = current;
        _gScore[nIdx] = tentativeG;
        const h = Math.hypot(goal.gx - nx, goal.gz - nz);
        _fScore[nIdx] = tentativeG + h;
        const existingPos = _heapPos[nIdx];
        if (existingPos === -1) {
          _heap[heapSize] = nIdx;
          _heapPos[nIdx] = heapSize;
          siftUp(heapSize);
          heapSize++;
        } else {
          siftUp(existingPos);
        }
      }
    }
  }

  return [];
}
