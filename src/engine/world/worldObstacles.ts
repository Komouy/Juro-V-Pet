import {
  clampToCircularWorld,
  FENCE_SPECS,
  JURO_BED_POS,
  JURO_BENCH_POS,
  JURO_TRAMPOLINE_POS,
  TRAIL_POINTS,
  WALKABLE_RADIUS,
  type SolidObstacle,
} from "./worldLandmarks";
import {
  generateWorldProps,
  groundHeightAt,
} from "./terrainHeight";

export const MAP_OBSTACLES: SolidObstacle[] = [
  // WARUNG Main Building + Plinth Corners + Front Service Counter
  { x: 18.8, z: -3.2, radius: 3.25, topY: 6.0 },
  { x: 17.56, z: -1.05, radius: 1.5, topY: 3.5 },
  { x: 17.89, z: -6.03, radius: 1.35, topY: 6.0 },
  { x: 21.71, z: -3.83, radius: 1.35, topY: 6.0 },
  { x: 19.71, z: -0.37, radius: 1.35, topY: 6.0 },
  { x: 15.89, z: -2.57, radius: 1.35, topY: 6.0 },

  // Gerbang Tambang Stone Arch & Mountain Rocks
  { x: -14.2, z: -14.2, radius: 2.8, topY: 6.0 },
  { x: -16.5, z: -12.5, radius: 1.95, topY: 5.0 },
  { x: -12.5, z: -16.5, radius: 1.95, topY: 5.0 },

  // Bukit Santai Sofa Bed Full Frame & Mattress (dense hull preventing any side/front clipping)
  { x: -15.35, z: 2.35, radius: 1.12, topY: 4.8, tag: "bed-frame" },
  { x: -15.35, z: 3.20, radius: 1.12, topY: 4.8, tag: "bed-frame" },
  { x: -15.35, z: 4.00, radius: 1.15, topY: 4.8, tag: "bed-frame" },
  { x: -15.35, z: 4.80, radius: 1.12, topY: 4.8, tag: "bed-frame" },
  { x: -15.35, z: 5.65, radius: 1.12, topY: 4.8, tag: "bed-frame" },
  { x: -16.45, z: 2.30, radius: 0.78, topY: 5.0, tag: "bed-frame" },
  { x: -16.45, z: 3.45, radius: 0.78, topY: 5.0, tag: "bed-frame" },
  { x: -16.45, z: 4.55, radius: 0.78, topY: 5.0, tag: "bed-frame" },
  { x: -16.45, z: 5.70, radius: 0.78, topY: 5.0, tag: "bed-frame" },
  // Bedside Nightstand & Lamp (always solid, never skipped even when heading to bed)
  { x: -15.35, z: 1.35, radius: 0.58, topY: 4.6 },

  // Pos Pandang Selatan Park Bench (5 circles across 4.0-wide bench) & Telescope
  { x: 4.40, z: 20.6, radius: 0.58, topY: 3.8, tag: "bench" },
  { x: 5.20, z: 20.6, radius: 0.60, topY: 3.8, tag: "bench" },
  { x: 6.00, z: 20.6, radius: 0.65, topY: 3.8, tag: "bench" },
  { x: 6.80, z: 20.6, radius: 0.60, topY: 3.8, tag: "bench" },
  { x: 7.60, z: 20.6, radius: 0.58, topY: 3.8, tag: "bench" },
  { x: 3.4, z: 19.8, radius: 0.48, topY: 3.8 },

  // Bouncy Mushroom Trampoline (North-West grassy clearing)
  { x: JURO_TRAMPOLINE_POS.x, z: JURO_TRAMPOLINE_POS.z, radius: 1.25, topY: 3.0, tag: "trampoline" },

  // Lantern posts (moved clear of open canal bank and front bench view)
  { x: -7.9, z: 2.9, radius: 0.28, topY: 3.2 },
  { x: 2.6, z: -7.8, radius: 0.28, topY: 3.2 },
  { x: 15.3, z: -0.5, radius: 0.28, topY: 3.2 },
  { x: 9.4, z: 20.2, radius: 0.28, topY: 3.2 },

  // Rustic Fences (3-circle span along each fence's actual rotation)
  ...FENCE_SPECS.flatMap((f) =>
    [-0.95, 0, 0.95].map((offset) => ({
      x: Number((f.x + Math.cos(f.rotation) * offset).toFixed(2)),
      z: Number((f.z - Math.sin(f.rotation) * offset).toFixed(2)),
      radius: 0.45,
      topY: 3.0,
    }))
  ),

  // Tree Stumps
  { x: 0.8, z: 22.8, radius: 0.62, topY: 2.8 },
  { x: -8.6, z: 14.5, radius: 0.68, topY: 2.5 },
  { x: -5.4, z: -17.5, radius: 0.62, topY: 2.5 },
  { x: 10.6, z: -21.2, radius: 0.65, topY: 2.5 },

  // Dermaga Sungai side lantern post (clear of pier walkway)
  { x: 14.9, z: 18.9, radius: 0.32, topY: 3.2 },
];

const PROP_CELL_SIZE = 4.0;
let cachedPropGrid: Map<number, SolidObstacle[]> | null = null;

function propCellKey(cx: number, cz: number): number {
  return ((cx + 32) << 8) ^ (cz + 32);
}

function getPropSpatialGrid(): Map<number, SolidObstacle[]> {
  if (cachedPropGrid) return cachedPropGrid;
  const grid = new Map<number, SolidObstacle[]>();
  const { trees, rocks } = generateWorldProps();

  const insert = (obs: SolidObstacle) => {
    const cx = Math.floor(obs.x / PROP_CELL_SIZE);
    const cz = Math.floor(obs.z / PROP_CELL_SIZE);
    const key = propCellKey(cx, cz);
    let bucket = grid.get(key);
    if (!bucket) {
      bucket = [];
      grid.set(key, bucket);
    }
    bucket.push(obs);
  };

  for (const t of trees) {
    insert({
      x: t.x,
      z: t.z,
      radius: 0.58 * t.scale,
      topY: groundHeightAt(t.x, t.z) + 5.5 * t.scale,
    });
  }
  for (const r of rocks) {
    insert({
      x: r.x,
      z: r.z,
      radius: 0.78 * r.scale,
      topY: groundHeightAt(r.x, r.z) + 2.4 * r.scale,
    });
  }

  cachedPropGrid = grid;
  return grid;
}

const _nearbyPropsScratch: SolidObstacle[] = [];

function fillNearbyPropObstacles(x: number, z: number): SolidObstacle[] {
  const grid = getPropSpatialGrid();
  const cx = Math.floor(x / PROP_CELL_SIZE);
  const cz = Math.floor(z / PROP_CELL_SIZE);
  _nearbyPropsScratch.length = 0;
  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      const bucket = grid.get(propCellKey(cx + dx, cz + dz));
      if (bucket) {
        for (let i = 0; i < bucket.length; i++) {
          _nearbyPropsScratch.push(bucket[i]);
        }
      }
    }
  }
  return _nearbyPropsScratch;
}

function shouldSkipLandmarkObstacle(
  obs: SolidObstacle,
  isSleepingOrHeading: boolean,
  isSittingOrHeadingToBench: boolean,
  isBouncingOrHeadingToTrampoline: boolean
): boolean {
  if (isSleepingOrHeading) {
    if (obs.tag === "bed-frame") return true;
    const dx = obs.x - JURO_BED_POS.x;
    const dz = obs.z - JURO_BED_POS.z;
    if (dx * dx + dz * dz < 5.5225) return true;
  }
  if (isSittingOrHeadingToBench) {
    if (obs.tag === "bench") return true;
    const dx = obs.x - JURO_BENCH_POS.x;
    const dz = obs.z - JURO_BENCH_POS.z;
    if (dx * dx + dz * dz < 5.5225) return true;
  }
  if (isBouncingOrHeadingToTrampoline) {
    if (obs.tag === "trampoline") return true;
    const dx = obs.x - JURO_TRAMPOLINE_POS.x;
    const dz = obs.z - JURO_TRAMPOLINE_POS.z;
    if (dx * dx + dz * dz < 0.5625) return true;
  }
  return false;
}

export function isInsideObstacle(
  x: number,
  z: number,
  pad = 0.35,
  isSleepingOrHeading = false,
  isSittingOrHeadingToBench = false,
  isBouncingOrHeadingToTrampoline = false
): boolean {
  for (let i = 0; i < MAP_OBSTACLES.length; i++) {
    const obs = MAP_OBSTACLES[i];
    if (
      shouldSkipLandmarkObstacle(
        obs,
        isSleepingOrHeading,
        isSittingOrHeadingToBench,
        isBouncingOrHeadingToTrampoline
      )
    ) {
      continue;
    }
    const dx = x - obs.x;
    const dz = z - obs.z;
    const r = obs.radius + pad;
    if (dx * dx + dz * dz < r * r) {
      return true;
    }
  }

  const nearbyProps = fillNearbyPropObstacles(x, z);
  for (let i = 0; i < nearbyProps.length; i++) {
    const prop = nearbyProps[i];
    const dx = x - prop.x;
    const dz = z - prop.z;
    const r = prop.radius + pad;
    if (dx * dx + dz * dz < r * r) {
      return true;
    }
  }

  if (!isSleepingOrHeading) {
    const dx = x - JURO_BED_POS.x;
    const dz = z - JURO_BED_POS.z;
    const r = 0.55 + pad;
    if (dx * dx + dz * dz < r * r) {
      return true;
    }
  }
  return false;
}

export function resolveHorizontalCollisions(
  x: number,
  z: number,
  bottomY: number,
  petRadius = 0.38,
  _allowClimbing = false,
  isSleepingOrHeadingToBed = false,
  isSittingOrHeadingToBench = false,
  isBouncingOrHeadingToTrampoline = false
): { x: number; z: number; hitObstacle: boolean } {
  const initialClamped = clampToCircularWorld(x, z);
  let rx = initialClamped.x;
  let rz = initialClamped.z;
  let hitObstacle = false;
  const nearbyProps = fillNearbyPropObstacles(rx, rz);
  const bedMinDist = 0.55 + petRadius;
  const bedMinDistSq = bedMinDist * bedMinDist;

  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < MAP_OBSTACLES.length; i++) {
      const obs = MAP_OBSTACLES[i];
      if (
        shouldSkipLandmarkObstacle(
          obs,
          isSleepingOrHeadingToBed,
          isSittingOrHeadingToBench,
          isBouncingOrHeadingToTrampoline
        )
      ) {
        continue;
      }
      if (bottomY >= obs.topY) continue;
      const minDist = obs.radius + petRadius;
      const dx = rx - obs.x;
      const dz = rz - obs.z;
      const distSq = dx * dx + dz * dz;
      if (distSq < minDist * minDist) {
        const dist = Math.sqrt(distSq);
        const nx = dist > 0.0001 ? dx / dist : 1;
        const nz = dist > 0.0001 ? dz / dist : 0;
        rx = obs.x + nx * minDist;
        rz = obs.z + nz * minDist;
        hitObstacle = true;
      }
    }

    for (let i = 0; i < nearbyProps.length; i++) {
      const prop = nearbyProps[i];
      if (bottomY >= prop.topY) continue;
      const minDist = prop.radius + petRadius;
      const dx = rx - prop.x;
      const dz = rz - prop.z;
      const distSq = dx * dx + dz * dz;
      if (distSq < minDist * minDist) {
        const dist = Math.sqrt(distSq);
        const nx = dist > 0.0001 ? dx / dist : 1;
        const nz = dist > 0.0001 ? dz / dist : 0;
        rx = prop.x + nx * minDist;
        rz = prop.z + nz * minDist;
        hitObstacle = true;
      }
    }

    if (!isSleepingOrHeadingToBed) {
      const dx = rx - JURO_BED_POS.x;
      const dz = rz - JURO_BED_POS.z;
      const distSq = dx * dx + dz * dz;
      if (distSq < bedMinDistSq) {
        const dist = Math.sqrt(distSq);
        const nx = dist > 0.0001 ? dx / dist : 1;
        const nz = dist > 0.0001 ? dz / dist : 0;
        rx = JURO_BED_POS.x + nx * bedMinDist;
        rz = JURO_BED_POS.z + nz * bedMinDist;
        hitObstacle = true;
      }
    }
  }

  const finalClamped = clampToCircularWorld(rx, rz);
  return {
    x: finalClamped.x,
    z: finalClamped.z,
    hitObstacle,
  };
}

export function pickScenicWaypoint(
  bias?: "water" | "bed" | "food" | "bench" | "trampoline"
): { x: number; z: number } {
  for (let attempt = 0; attempt < 35; attempt++) {
    let candidate: { x: number; z: number };

    if (bias === "water") {
      const angle = Math.random() * Math.PI * 2;
      const r = Math.random() * 4.4;
      candidate = { x: 9.5 + Math.cos(angle) * r, z: 9.5 + Math.sin(angle) * r };
    } else if (bias === "bed") {
      candidate = { x: -11.5 + (Math.random() - 0.5) * 0.8, z: 4.0 + (Math.random() - 0.5) * 0.8 };
    } else if (bias === "bench") {
      candidate = { x: 6.0 + (Math.random() - 0.5) * 0.8, z: 18.5 + (Math.random() - 0.5) * 0.8 };
    } else if (bias === "trampoline") {
      candidate = {
        x: JURO_TRAMPOLINE_POS.x + 1.45 + (Math.random() - 0.5) * 0.4,
        z: JURO_TRAMPOLINE_POS.z + 0.45 + (Math.random() - 0.5) * 0.4,
      };
    } else if (bias === "food") {
      candidate = { x: 13.4 + (Math.random() - 0.5) * 1.5, z: -0.6 + (Math.random() - 0.5) * 1.5 };
    } else if (Math.random() < 0.4) {
      const idx = Math.floor(Math.random() * TRAIL_POINTS.length);
      const [tx, tz] = TRAIL_POINTS[idx];
      const offset = (Math.random() - 0.5) * 0.8;
      candidate = { x: tx + offset, z: tz + offset };
    } else {
      const angle = Math.random() * Math.PI * 2;
      const radius = Math.sqrt(Math.random()) * 21.0;
      candidate = {
        x: Math.cos(angle) * radius,
        z: Math.sin(angle) * radius,
      };
    }

    if (
      Math.hypot(candidate.x, candidate.z) <= WALKABLE_RADIUS &&
      !isInsideObstacle(candidate.x, candidate.z, 0.35)
    ) {
      return candidate;
    }
  }

  return { x: -5.0, z: -1.0 };
}
