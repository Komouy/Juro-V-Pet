import {
  FENCE_SPECS,
  ISLAND_RADIUS,
  JURO_FISHING_PIER_POS,
  JURO_TRAMPOLINE_POS,
  LANDMARKS,
  RIVER_CONTROL_POINTS,
  STEPPING_STONES,
  STUMP_SPECS,
  TRAIL_EXTRA,
  TRAIL_POINTS,
  TREE_RING_MAX_RADIUS,
  type RockSpec,
  type TreeSpec,
} from "./worldLandmarks";

/** Deterministic PRNG for procedural terrain props and decorations. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function distToPolyline(x: number, z: number, pts: ReadonlyArray<readonly [number, number]>): number {
  let minDistSq = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const ax = pts[i][0];
    const az = pts[i][1];
    const bx = pts[i + 1][0];
    const bz = pts[i + 1][1];
    const vx = bx - ax;
    const vz = bz - az;
    const lenSq = vx * vx + vz * vz;
    let t = ((x - ax) * vx + (z - az) * vz) / lenSq;
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
    const dx = x - (ax + t * vx);
    const dz = z - (az + t * vz);
    const dSq = dx * dx + dz * dz;
    if (dSq < minDistSq) minDistSq = dSq;
  }
  return Math.sqrt(minDistSq);
}

export function distanceToTrail(x: number, z: number): number {
  return Math.min(
    distToPolyline(x, z, TRAIL_POINTS),
    distToPolyline(x, z, TRAIL_EXTRA)
  );
}

export function isOnTrail(x: number, z: number): boolean {
  return distanceToTrail(x, z) < 1.68;
}

function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

function buildRiverSamples(): Array<[number, number]> {
  const raw: Array<[number, number]> = [];
  const segCount = RIVER_CONTROL_POINTS.length - 1;
  const stepsPerSeg = 4;

  for (let i = 0; i < segCount; i++) {
    const p0 = RIVER_CONTROL_POINTS[Math.max(0, i - 1)];
    const p1 = RIVER_CONTROL_POINTS[i];
    const p2 = RIVER_CONTROL_POINTS[Math.min(segCount, i + 1)];
    const p3 = RIVER_CONTROL_POINTS[Math.min(segCount, i + 2)];
    for (let s = 0; s < stepsPerSeg; s++) {
      const t = s / stepsPerSeg;
      const sx = catmullRom(p0[0], p1[0], p2[0], p3[0], t);
      const sz = catmullRom(p0[1], p1[1], p2[1], p3[1], t);
      raw.push([sx, sz]);
    }
  }
  const last = RIVER_CONTROL_POINTS[segCount];
  raw.push([last[0], last[1]]);

  // Clip cleanly right at the island cliff perimeter so water meets the waterfall lip
  const clipped: Array<[number, number]> = [];
  for (let i = 0; i < raw.length; i++) {
    const [px, pz] = raw[i];
    const r = Math.hypot(px, pz);
    if (r <= ISLAND_RADIUS) {
      clipped.push([px, pz]);
    } else if (clipped.length > 0) {
      const [ax, az] = clipped[clipped.length - 1];
      const ra = Math.hypot(ax, az);
      const frac = Math.max(0, Math.min(1, (ISLAND_RADIUS - ra) / Math.max(0.0001, r - ra)));
      clipped.push([ax + (px - ax) * frac, az + (pz - az) * frac]);
      break;
    }
  }
  return clipped;
}

export const RIVER_SAMPLES: ReadonlyArray<readonly [number, number]> = buildRiverSamples();

const lastRiverPt = RIVER_SAMPLES[RIVER_SAMPLES.length - 1];
const prevRiverPt = RIVER_SAMPLES[Math.max(0, RIVER_SAMPLES.length - 2)];
const wfDx = lastRiverPt[0] - prevRiverPt[0];
const wfDz = lastRiverPt[1] - prevRiverPt[1];
const wfLen = Math.hypot(wfDx, wfDz) || 1;

export const WATERFALL_MOUTH = {
  x: lastRiverPt[0],
  z: lastRiverPt[1],
  dirX: wfDx / wfLen,
  dirZ: wfDz / wfLen,
  rotY: Math.atan2(wfDx / wfLen, wfDz / wfLen),
} as const;

export function distanceToCanalAxis(x: number, z: number): { dist: number; t: number } {
  let minDistSq = Infinity;
  let bestT = 0;
  const totalSegs = Math.max(1, RIVER_SAMPLES.length - 1);

  for (let i = 0; i < totalSegs; i++) {
    const ax = RIVER_SAMPLES[i][0];
    const az = RIVER_SAMPLES[i][1];
    const bx = RIVER_SAMPLES[i + 1][0];
    const bz = RIVER_SAMPLES[i + 1][1];
    const vx = bx - ax;
    const vz = bz - az;
    const lenSq = vx * vx + vz * vz;
    if (lenSq < 1e-8) continue;
    let segT = ((x - ax) * vx + (z - az) * vz) / lenSq;
    if (segT < 0) segT = 0;
    else if (segT > 1) segT = 1;
    const dx = x - (ax + segT * vx);
    const dz = z - (az + segT * vz);
    const dSq = dx * dx + dz * dz;
    if (dSq < minDistSq) {
      minDistSq = dSq;
      bestT = (i + segT) / totalSegs;
    }
  }
  return { dist: Math.sqrt(minDistSq), t: bestT };
}

export const WATER_SURFACE_Y = -0.32;
export const WATER_FLOAT_SURFACE_Y = -0.44;

export function isBridgeDeck(_x: number, _z: number): boolean {
  return false;
}

export function isInCanalOrPond(x: number, z: number): boolean {
  const { dist, t } = distanceToCanalAxis(x, z);
  const halfWidth = t > 0.88 ? 2.55 : 2.35;
  return dist < halfWidth;
}

export function isOnCobblePath(x: number, z: number): boolean {
  const cdx = (x - 14.5) * 0.85;
  const cdz = z + 1.4;
  if (cdx * cdx + cdz * cdz < 5.2 * 5.2) return true;
  const pdx = x - JURO_FISHING_PIER_POS.shoreX;
  const pdz = z - JURO_FISHING_PIER_POS.shoreZ;
  if (pdx * pdx + pdz * pdz < 1.55 * 1.55) return true;
  return false;
}

const GRASS_PATCHES: ReadonlyArray<readonly [number, number, number]> = [
  [-15, 4, 9.2],
  [6, 20, 7.8],
  [9.5, 9.5, 8.2],
  [-4, 15, 4.2],
  [14, -2, 8.2],
  [-12, -12, 7.5],
  [13, 19, 5.2],
  [-19, 17, 5.8],
  [18, -16, 6.2],
];

export function grassPatchFactor(x: number, z: number): number {
  let best = 0;
  for (let i = 0; i < GRASS_PATCHES.length; i++) {
    const px = GRASS_PATCHES[i][0];
    const pz = GRASS_PATCHES[i][1];
    const r = GRASS_PATCHES[i][2];
    const dx = x - px;
    const dz = z - pz;
    const dSq = dx * dx + dz * dz;
    if (dSq >= r * r) continue;
    const f = 1 - smoothstep(r * 0.55, r, Math.sqrt(dSq));
    if (f > best) best = f;
  }
  return best;
}

export function groundHeightAt(x: number, z: number): number {
  let h = 0;

  const gentleNoise =
    Math.sin(x * 0.12) * Math.cos(z * 0.12) * 0.16 +
    Math.sin((x - z) * 0.07) * 0.1;

  // Hill 1: Bukit Santai (West Hilltop Cliff Ledge) centered at (-15, 4)
  const dlx = x + 15.0;
  const dlz = z - 4.0;
  const dLoungeSq = dlx * dlx + dlz * dlz;
  const hillLounge = dLoungeSq < 67.24 ? (1 - smoothstep(4.5, 8.2, Math.sqrt(dLoungeSq))) * 2.3 : 0;

  // Hill 2: Pos Pandang Selatan (South Cliff Ledge) centered at (6, 20)
  const dox = x - 6.0;
  const doz = z - 20.0;
  const dOverlookSq = dox * dox + doz * doz;
  const hillOverlook = dOverlookSq < 47.61 ? (1 - smoothstep(3.6, 6.9, Math.sqrt(dOverlookSq))) * 1.75 : 0;

  // Hill 3: North-East Scenic Cliff Ledge at (19, -15)
  const dex = x - 19.5;
  const dez = z + 15.5;
  const dEastLedgeSq = dex * dex + dez * dez;
  const hillEastLedge = dEastLedgeSq < 33.64 ? (1 - smoothstep(3.0, 5.8, Math.sqrt(dEastLedgeSq))) * 1.9 : 0;

  // Compute river distance & parameter once and reuse for both tunnel mouth & river carve
  const { dist: canalDist, t: canalT } = distanceToCanalAxis(x, z);

  // Hill 4: Tunnel cliff mound behind (-16.5, -16.5)
  const dtx = x + 16.5;
  const dtz = z + 16.5;
  const dTunnelSq = dtx * dtx + dtz * dtz;
  let tunnelMound = 0;
  if (dTunnelSq < 49.0 && !(canalDist < 3.4 && x > -14.8 && z > -14.8)) {
    tunnelMound = (1 - smoothstep(2.8, 7.0, Math.sqrt(dTunnelSq))) * 4.1;
  }

  // Gentle circular forest bowl rim that softens near the island cliff lip
  const radialSq = x * x + z * z;
  let rimLift = 0;
  if (radialSq > 552.25) {
    const radialDist = Math.sqrt(radialSq);
    const rimRise = smoothstep(23.5, 29.2, radialDist) * 1.15;
    const rimBevel = smoothstep(29.8, ISLAND_RADIUS, radialDist) * 0.45;
    rimLift = rimRise - rimBevel;
  }

  h += gentleNoise + hillLounge + hillOverlook + hillEastLedge + tunnelMound + rimLift;

  // Keep sandy trail smoothly graded so character walks cleanly
  const tDist = distanceToTrail(x, z);
  if (tDist < 2.8) {
    const trailFlatten = 1 - smoothstep(1.2, 2.8, tDist);
    h = h * (1 - trailFlatten * 0.35);
  }

  // Flatten plaza around WARUNG & Kios Jamur
  const dcx = x - 15.0;
  const dcz = z + 1.5;
  const dCafeSq = dcx * dcx + dcz * dcz;
  if (dCafeSq < 84.64) {
    const cafeFlatten = smoothstep(5.8, 9.2, Math.sqrt(dCafeSq));
    h = h * cafeFlatten + 0.06 * (1 - cafeFlatten);
  }

  // Carve meandering river basin cleanly through terrain and cliff waterfall lip
  const innerWidth = canalT > 0.86 ? 2.15 : 1.9;
  const outerWidth = canalT > 0.86 ? 3.45 : 3.05;
  if (canalDist < outerWidth) {
    const canalFactor = 1 - smoothstep(innerWidth, outerWidth, canalDist);
    if (canalFactor > 0) {
      h = h * (1 - canalFactor) + -1.02 * canalFactor;
    }
  }

  return h;
}

export function walkableHeightAt(x: number, z: number): number {
  return Math.max(groundHeightAt(x, z), WATER_FLOAT_SURFACE_Y);
}

export function getTerrainHeightAt(x: number, z: number): number {
  return walkableHeightAt(x, z);
}

export function getBridgeElevation(_x: number, _z: number): number | null {
  return null;
}

export function isWaterAt(x: number, z: number): boolean {
  for (let i = 0; i < STEPPING_STONES.length; i++) {
    const st = STEPPING_STONES[i];
    const dx = x - st.x;
    const dz = z - st.z;
    if (dx * dx + dz * dz < st.radius * st.radius) return false;
  }
  return isInCanalOrPond(x, z);
}

export function isNearWater(x: number, z: number, buffer = 0.6): boolean {
  const { dist: canalDist, t } = distanceToCanalAxis(x, z);
  const halfWidth = t > 0.88 ? 2.55 : 2.35;
  return canalDist < halfWidth + buffer;
}

let cachedWorldProps: { trees: TreeSpec[]; rocks: RockSpec[] } | null = null;

export function generateWorldProps(): { trees: TreeSpec[]; rocks: RockSpec[] } {
  if (cachedWorldProps) return cachedWorldProps;

  const rand = mulberry32(20261122);
  const trees: TreeSpec[] = [];
  const rocks: RockSpec[] = [];

  const isReserved = (x: number, z: number, pad = 2.4, maxRadius = TREE_RING_MAX_RADIUS): boolean => {
    if (x * x + z * z > maxRadius * maxRadius) return true;
    const { dist, t } = distanceToCanalAxis(x, z);
    const riverClearance = (t > 0.85 ? 4.3 : 3.5) + pad * 0.35;
    if (dist < riverClearance) return true;
    if (isBridgeDeck(x, z)) return true;
    if (isOnCobblePath(x, z)) return true;
    if (distanceToTrail(x, z) < 2.65) return true;

    for (let i = 0; i < LANDMARKS.length; i++) {
      const lm = LANDMARKS[i];
      const clearRadius = lm.id === "cafe" ? 6.4 : lm.id === "lounge" ? 5.6 : lm.id === "fishing_pier" ? 3.8 : 4.4;
      const dx = x - lm.position.x;
      const dz = z - lm.position.z;
      if (dx * dx + dz * dz < clearRadius * clearRadius) return true;
      const ex = x - lm.entryPoint.x;
      const ez = z - lm.entryPoint.z;
      if (ex * ex + ez * ez < 6.25) return true;
    }

    for (let i = 0; i < STEPPING_STONES.length; i++) {
      const st = STEPPING_STONES[i];
      const dx = x - st.x;
      const dz = z - st.z;
      if (dx * dx + dz * dz < 4.41) return true;
    }

    for (let i = 0; i < STUMP_SPECS.length; i++) {
      const stump = STUMP_SPECS[i];
      const dx = x - stump.x;
      const dz = z - stump.z;
      if (dx * dx + dz * dz < 4.0) return true;
    }

    for (let i = 0; i < FENCE_SPECS.length; i++) {
      const fence = FENCE_SPECS[i];
      const dx = x - fence.x;
      const dz = z - fence.z;
      if (dx * dx + dz * dz < 6.76) return true;
    }

    const tdx = x + 16.5;
    const tdz = z + 16.5;
    if (tdx * tdx + tdz * tdz < 31.36) return true;
    const trdx = x - JURO_TRAMPOLINE_POS.x;
    const trdz = z - JURO_TRAMPOLINE_POS.z;
    if (trdx * trdx + trdz * trdz < 11.56) return true;
    return false;
  };

  const canPlaceTree = (x: number, z: number): boolean => {
    for (let i = 0; i < trees.length; i++) {
      const dx = x - trees[i].x;
      const dz = z - trees[i].z;
      if (dx * dx + dz * dz < 7.0225) {
        return false;
      }
    }
    return true;
  };

  trees.push({
    x: 19.5,
    z: -15.8,
    kind: "pine",
    scale: 1.12,
    rotation: 0.4,
    tintIndex: 0,
  });

  const perimeterRings: Array<{ count: number; minR: number; maxR: number; pineChance: number }> = [
    { count: 58, minR: 28.0, maxR: 29.8, pineChance: 0.78 },
    { count: 44, minR: 25.0, maxR: 27.6, pineChance: 0.65 },
  ];

  for (const ring of perimeterRings) {
    for (let i = 0; i < ring.count; i++) {
      const angle = (i / ring.count) * Math.PI * 2 + (rand() - 0.5) * 0.08;
      const radius = ring.minR + rand() * (ring.maxR - ring.minR);
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      if (isReserved(x, z)) continue;
      if (!canPlaceTree(x, z)) continue;

      trees.push({
        x,
        z,
        kind: rand() < ring.pineChance ? "pine" : "round",
        scale: 0.9 + rand() * 0.3,
        rotation: rand() * Math.PI * 2,
        tintIndex: Math.floor(rand() * 4),
      });
    }
  }

  for (let attempt = 0; attempt < 650 && trees.length < 168; attempt++) {
    const angle = rand() * Math.PI * 2;
    const radius = Math.sqrt(rand()) * 27.4;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    if (isReserved(x, z)) continue;

    const edgeBias = radius / 27.4;
    const keepChance = edgeBias > 0.72 ? 0.85 : edgeBias > 0.45 ? 0.34 : 0.18;
    if (rand() > keepChance) continue;
    if (!canPlaceTree(x, z)) continue;

    trees.push({
      x,
      z,
      kind: rand() > 0.38 ? "pine" : "round",
      scale: 0.86 + rand() * 0.3,
      rotation: rand() * Math.PI * 2,
      tintIndex: Math.floor(rand() * 4),
    });
  }

  for (let attempt = 0; attempt < 220 && rocks.length < 30; attempt++) {
    const angle = rand() * Math.PI * 2;
    const radius = Math.sqrt(rand()) * (TREE_RING_MAX_RADIUS - 1.5);
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    if (isReserved(x, z, 1.5, TREE_RING_MAX_RADIUS - 1.5)) continue;

    let tooClose = false;
    for (let i = 0; i < trees.length; i++) {
      const dx = x - trees[i].x;
      const dz = z - trees[i].z;
      if (dx * dx + dz * dz < 3.61) {
        tooClose = true;
        break;
      }
    }
    if (tooClose) continue;

    rocks.push({
      x,
      z,
      scale: 0.65 + rand() * 0.55,
      rotation: rand() * Math.PI * 2,
    });
  }

  cachedWorldProps = {
    trees,
    rocks: rocks.filter((r) => {
      const dx = r.x - JURO_FISHING_PIER_POS.x;
      const dz = r.z - JURO_FISHING_PIER_POS.z;
      return dx * dx + dz * dz >= 30.25;
    }),
  };
  return cachedWorldProps;
}
