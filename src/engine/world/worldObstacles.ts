import {
  clampToCircularWorld,
  farmLocalToWorld,
  FENCE_SPECS,
  JURO_BED_POS,
  JURO_BENCH_POS,
  JURO_CAMPFIRE_POS,
  JURO_FISHING_PIER_POS,
  JURO_NOTICE_BOARD_POS,
  JURO_PANGSIT_PORTAL_POS,
  JURO_PIER_LANTERN_POS,
  JURO_SEED_NPC_POS,
  JURO_TRAMPOLINE_POS,
  JURO_TRAMPOLINE_YELLOW_POS,
  JURO_VISITOR_FOX_POS,
  JURO_VISITOR_TRAVELER_POS,
  STUMP_SPECS,
  TRAIL_POINTS,
  WALKABLE_RADIUS,
  type SolidObstacle,
} from "./worldLandmarks";
import {
  generateWorldProps,
  groundHeightAt,
  walkableHeightAt,
} from "./terrainHeight";

export const MAP_OBSTACLES: SolidObstacle[] = [
  // WARUNG Main Building + Plinth Corners + Front Service Counter (rotY = -2*PI/3, facing mine)
  { x: 16.5, z: 0.7, radius: 3.25, topY: 6.0 },
  { x: 14.35, z: -0.54, radius: 1.5, topY: 3.5 },
  { x: 19.88, z: -0.35, radius: 1.35, topY: 6.0 },
  { x: 17.28, z: 4.15, radius: 1.35, topY: 6.0 },
  { x: 13.12, z: 1.75, radius: 1.35, topY: 6.0 },
  { x: 15.72, z: -2.75, radius: 1.35, topY: 6.0 },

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
  { x: 1.40, z: 24.1, radius: 0.58, topY: 3.8, tag: "bench" },
  { x: 2.20, z: 24.1, radius: 0.60, topY: 3.8, tag: "bench" },
  { x: 3.00, z: 24.1, radius: 0.65, topY: 3.8, tag: "bench" },
  { x: 3.80, z: 24.1, radius: 0.60, topY: 3.8, tag: "bench" },
  { x: 4.60, z: 24.1, radius: 0.58, topY: 3.8, tag: "bench" },
  { x: 0.4, z: 23.3, radius: 0.48, topY: 3.8 },

  // Bouncy Mushroom Trampolines (North-West grassy clearing: red + yellow twin)
  { x: JURO_TRAMPOLINE_POS.x, z: JURO_TRAMPOLINE_POS.z, radius: 1.25, topY: 3.0, tag: "trampoline" },
  {
    x: JURO_TRAMPOLINE_YELLOW_POS.x,
    z: JURO_TRAMPOLINE_YELLOW_POS.z,
    radius: 1.08,
    topY: 2.8,
    tag: "trampoline",
  },

  // Api Unggun (stone firepit + flanking wooden log seats rotated 90 deg)
  { x: JURO_CAMPFIRE_POS.x, z: JURO_CAMPFIRE_POS.z, radius: 0.95, topY: 2.2 },
  { x: JURO_CAMPFIRE_POS.x, z: JURO_CAMPFIRE_POS.z - 1.75, radius: 0.72, topY: 1.8 },
  { x: JURO_CAMPFIRE_POS.x, z: JURO_CAMPFIRE_POS.z + 1.75, radius: 0.72, topY: 1.8 },

  // Papan Pengumuman Lembah (wooden bulletin board posts & frame along central riverbank)
  ...[-0.65, 0, 0.65].map((offset) => ({
    x: Number((JURO_NOTICE_BOARD_POS.x + Math.cos(JURO_NOTICE_BOARD_POS.rotationY) * offset).toFixed(2)),
    z: Number((JURO_NOTICE_BOARD_POS.z - Math.sin(JURO_NOTICE_BOARD_POS.rotationY) * offset).toFixed(2)),
    radius: offset === 0 ? 0.52 : 0.44,
    topY: 2.5,
  })),

  // Kios Bibi Flora (Seed NPC beside Farm)
  { x: JURO_SEED_NPC_POS.x, z: JURO_SEED_NPC_POS.z, radius: 1.75, topY: 3.8 },

  // Portal Toko Pangsit (large wooden gate pillars & side walls at the end of the river)
  ...[-2.35, 2.35].map((offset) => ({
    x: Number(
      (
        JURO_PANGSIT_PORTAL_POS.x +
        Math.cos(JURO_PANGSIT_PORTAL_POS.rotationY) * offset
      ).toFixed(2)
    ),
    z: Number(
      (
        JURO_PANGSIT_PORTAL_POS.z -
        Math.sin(JURO_PANGSIT_PORTAL_POS.rotationY) * offset
      ).toFixed(2)
    ),
    radius: 0.72,
    topY: 6.2,
  })),
  { x: JURO_PANGSIT_PORTAL_POS.x, z: JURO_PANGSIT_PORTAL_POS.z, radius: 1.05, topY: 6.2 },

  // Tamu Misterius Lembah (Rubah Lentera & Pengelana Musim)
  { x: JURO_VISITOR_FOX_POS.x, z: JURO_VISITOR_FOX_POS.z, radius: 0.55, topY: 2.2, tag: "visitor" },
  { x: JURO_VISITOR_TRAVELER_POS.x, z: JURO_VISITOR_TRAVELER_POS.z, radius: 0.55, topY: 2.2, tag: "visitor" },

  // Kebun Lembah Perimeter Fence (leaves front entrance gap x: -1.48 .. +1.48 open at z = +4.18)
  ...[
    // Back rail (z = -4.18)
    ...[-4.1, -3.1, -2.1, -1.1, -0.1, 0.9, 1.9, 2.9, 4.1].map((lx) => ({ lx, lz: -4.18, r: 0.52 })),
    // Left rail (x = -4.18)
    ...[-3.2, -2.2, -1.2, -0.2, 0.8, 1.8, 2.8, 3.8].map((lz) => ({ lx: -4.18, lz, r: 0.52 })),
    // Right rail (x = +4.18)
    ...[-3.2, -2.2, -1.2, -0.2, 0.8, 1.8, 2.8, 3.8].map((lz) => ({ lx: 4.18, lz, r: 0.52 })),
    // Front left wing (x: -4.18 .. -1.48)
    ...[-3.6, -2.6, -1.7].map((lx) => ({ lx, lz: 4.18, r: 0.5 })),
    // Front right wing (x: +1.48 .. +4.18)
    ...[1.7, 2.6, 3.6].map((lx) => ({ lx, lz: 4.18, r: 0.5 })),
  ].map(({ lx, lz, r }) => {
    const wp = farmLocalToWorld(lx, lz);
    return {
      x: Number(wp.x.toFixed(2)),
      z: Number(wp.z.toFixed(2)),
      radius: r,
      topY: 4.8,
      tag: "farm-fence" as const,
    };
  }),

  // Lantern posts (moved clear of open canal bank, front farm clearing, and front bench view)
  { x: -7.9, z: 2.9, radius: 0.28, topY: 3.2 },
  { x: 2.72, z: -16.59, radius: 0.28, topY: 3.2 },
  { x: 13.0, z: 3.4, radius: 0.28, topY: 3.2 },
  { x: 6.4, z: 23.7, radius: 0.28, topY: 3.2 },

  // Rustic Fences (3-circle span along each fence's actual rotation)
  ...FENCE_SPECS.flatMap((f) =>
    [-0.95, 0, 0.95].map((offset) => ({
      x: Number((f.x + Math.cos(f.rotation) * offset).toFixed(2)),
      z: Number((f.z - Math.sin(f.rotation) * offset).toFixed(2)),
      radius: 0.45,
      topY: 3.0,
    }))
  ),

  // Tree Stumps (derived directly from STUMP_SPECS so visuals and collisions stay in sync)
  ...STUMP_SPECS.map((s) => ({
    x: s.x,
    z: s.z,
    radius: Number((0.65 * s.scale).toFixed(2)),
    topY: 2.8,
  })),

  // Dermaga Sungai side lantern post (derived from JURO_PIER_LANTERN_POS, clear of 6m pier walkway)
  { x: JURO_PIER_LANTERN_POS.x, z: JURO_PIER_LANTERN_POS.z, radius: 0.32, topY: 3.2 },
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
      // Matches propBuilder DodecahedronGeometry(0.75) at y = gy + 0.25*s with scaleY = 0.72*s
      topY: groundHeightAt(r.x, r.z) + 0.79 * r.scale,
      tag: "rock",
    });
  }

  cachedPropGrid = grid;
  return grid;
}

function getNearbyPropObstacles(x: number, z: number): SolidObstacle[] {
  const grid = getPropSpatialGrid();
  const cx = Math.floor(x / PROP_CELL_SIZE);
  const cz = Math.floor(z / PROP_CELL_SIZE);
  const results: SolidObstacle[] = [];
  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      const bucket = grid.get(propCellKey(cx + dx, cz + dz));
      if (bucket) {
        for (let i = 0; i < bucket.length; i++) {
          results.push(bucket[i]);
        }
      }
    }
  }
  return results;
}

function shouldSkipLandmarkObstacle(
  obs: SolidObstacle,
  isSleepingOrHeading: boolean,
  isSittingOrHeadingToBench: boolean,
  isBouncingOrHeadingToTrampoline: boolean
): boolean {
  if (
    isSleepingOrHeading &&
    (obs.tag === "bed-frame" || Math.hypot(obs.x - JURO_BED_POS.x, obs.z - JURO_BED_POS.z) < 2.35)
  ) {
    return true;
  }
  if (
    isSittingOrHeadingToBench &&
    (obs.tag === "bench" || Math.hypot(obs.x - JURO_BENCH_POS.x, obs.z - JURO_BENCH_POS.z) < 2.35)
  ) {
    return true;
  }
  if (
    isBouncingOrHeadingToTrampoline &&
    (obs.tag === "trampoline" ||
      Math.hypot(obs.x - JURO_TRAMPOLINE_POS.x, obs.z - JURO_TRAMPOLINE_POS.z) < 0.75 ||
      Math.hypot(obs.x - JURO_TRAMPOLINE_YELLOW_POS.x, obs.z - JURO_TRAMPOLINE_YELLOW_POS.z) < 0.75)
  ) {
    return true;
  }
  return false;
}

/**
 * Returns the highest walkable rock surface Y at (x, z), or null if no rock is underfoot.
 */
export function getRockTopAt(x: number, z: number, pad = 0.25): number | null {
  const nearbyProps = getNearbyPropObstacles(x, z);
  let highest: number | null = null;
  for (let i = 0; i < nearbyProps.length; i++) {
    const prop = nearbyProps[i];
    if (prop.tag !== "rock") continue;
    if (Math.hypot(x - prop.x, z - prop.z) <= prop.radius + pad) {
      if (highest === null || prop.topY > highest) {
        highest = prop.topY;
      }
    }
  }
  return highest;
}

/**
 * Returns the fishing pier deck top Y if (x, z) lies over the pier footprint,
 * preventing Juro from ever sinking into or clipping through the wooden planks.
 */
function getFishingPierDeckAt(x: number, z: number, pad = 0.2): number | null {
  const dx = x - JURO_FISHING_PIER_POS.x;
  const dz = z - JURO_FISHING_PIER_POS.z;
  const cos = Math.cos(JURO_FISHING_PIER_POS.rotY);
  const sin = Math.sin(JURO_FISHING_PIER_POS.rotY);
  const localX = dx * cos - dz * sin;
  const localZ = dx * sin + dz * cos;
  if (Math.abs(localX) <= 3.05 + pad && Math.abs(localZ) <= 1.26 + pad) {
    return JURO_FISHING_PIER_POS.deckY;
  }
  return null;
}

/**
 * Returns the effective walkable surface height at (x, z), including rock tops
 * and the fishing pier deck so Juro always stands solidly atop them.
 */
export function getWalkableSurfaceY(x: number, z: number, pad = 0.25): number {
  let y = walkableHeightAt(x, z);
  const rockTop = getRockTopAt(x, z, pad);
  if (rockTop !== null && rockTop > y) y = rockTop;
  const pierDeck = getFishingPierDeckAt(x, z, Math.min(pad, 0.2));
  if (pierDeck !== null && pierDeck > y) y = pierDeck;
  return y;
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
    if (Math.hypot(x - obs.x, z - obs.z) < obs.radius + pad) {
      return true;
    }
  }

  const nearbyProps = getNearbyPropObstacles(x, z);
  for (let i = 0; i < nearbyProps.length; i++) {
    const prop = nearbyProps[i];
    if (Math.hypot(x - prop.x, z - prop.z) < prop.radius + pad) {
      return true;
    }
  }

  if (!isSleepingOrHeading && Math.hypot(x - JURO_BED_POS.x, z - JURO_BED_POS.z) < 0.55 + pad) {
    return true;
  }
  return false;
}

function pushOutOfCircle(
  rx: number,
  rz: number,
  cx: number,
  cz: number,
  minDist: number
): { x: number; z: number; pushed: boolean } {
  const dx = rx - cx;
  const dz = rz - cz;
  const dist = Math.hypot(dx, dz);
  if (dist >= minDist) return { x: rx, z: rz, pushed: false };
  const nx = dist > 0.0001 ? dx / dist : 1;
  const nz = dist > 0.0001 ? dz / dist : 0;
  return { x: cx + nx * minDist, z: cz + nz * minDist, pushed: true };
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
  const nearbyProps = getNearbyPropObstacles(rx, rz);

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
      const res = pushOutOfCircle(rx, rz, obs.x, obs.z, obs.radius + petRadius);
      if (res.pushed) {
        rx = res.x;
        rz = res.z;
        hitObstacle = true;
      }
    }

    for (let i = 0; i < nearbyProps.length; i++) {
      const prop = nearbyProps[i];
      // Allow stepping/standing onto rocks when feet are at or near the rock top
      const climbClearance = prop.tag === "rock" ? 0.16 : 0;
      if (bottomY >= prop.topY - climbClearance) continue;
      const res = pushOutOfCircle(rx, rz, prop.x, prop.z, prop.radius + petRadius);
      if (res.pushed) {
        rx = res.x;
        rz = res.z;
        hitObstacle = true;
      }
    }

    if (!isSleepingOrHeadingToBed) {
      const res = pushOutOfCircle(rx, rz, JURO_BED_POS.x, JURO_BED_POS.z, 0.55 + petRadius);
      if (res.pushed) {
        rx = res.x;
        rz = res.z;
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
      candidate = { x: 3.0 + (Math.random() - 0.5) * 0.8, z: 21.8 + (Math.random() - 0.5) * 0.8 };
    } else if (bias === "trampoline") {
      candidate = {
        x: JURO_TRAMPOLINE_POS.x + 1.45 + (Math.random() - 0.5) * 0.4,
        z: JURO_TRAMPOLINE_POS.z + 0.45 + (Math.random() - 0.5) * 0.4,
      };
    } else if (bias === "food") {
      candidate = { x: 11.1 + (Math.random() - 0.5) * 1.5, z: 3.3 + (Math.random() - 0.5) * 1.5 };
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
      !isInsideObstacle(candidate.x, candidate.z, 0.55)
    ) {
      return candidate;
    }
  }

  return { x: -5.0, z: -1.0 };
}
