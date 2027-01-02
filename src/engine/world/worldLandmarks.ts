export interface ElevatedPlatform {
  id: string;
  kind: "terrace" | "rock-ledge" | "stump";
  x: number;
  z: number;
  radius: number;
  height: number;
  label: string;
}

export interface SolidObstacle {
  x: number;
  z: number;
  radius: number;
  topY: number;
  tag?: "bed-frame" | "bench" | "trampoline" | "rock" | "farm-fence" | "visitor";
}

export interface Landmark {
  id: string;
  name: string;
  subtitle: string;
  category: "portal" | "lounge" | "bridge" | "cafe" | "nature" | "overlook";
  position: { x: number; z: number };
  entryPoint: { x: number; z: number };
  color: string;
  description: string;
}

export interface TreeSpec {
  x: number;
  z: number;
  kind: "pine" | "round";
  scale: number;
  rotation: number;
  tintIndex: number;
}

export interface RockSpec {
  x: number;
  z: number;
  scale: number;
  rotation: number;
}

export interface StumpSpec {
  x: number;
  z: number;
  scale: number;
  rotation: number;
}

export interface FenceSpec {
  x: number;
  z: number;
  rotation: number;
  panels: number;
}

export interface SteppingStone {
  x: number;
  z: number;
  radius: number;
  rotation: number;
}

export const WORLD_SIZE = 72;
export const HALF_WORLD = WORLD_SIZE / 2;
export const GRID_RES = 72;
export const BASE_GROUND_Y = 0.0;
export const ISLAND_RADIUS = 31.5;
export const TREE_RING_MAX_RADIUS = 29.9;
export const WALKABLE_RADIUS = 26.0;

export const LANDMARKS: Landmark[] = [
  {
    id: "tunnel",
    name: "Gerbang Tambang",
    subtitle: "Hulu Kanal Utara (Tambang)",
    category: "portal",
    position: { x: -14.2, z: -14.2 },
    entryPoint: { x: -10.5, z: -10.5 },
    color: "#e6a23c",
    description: "Pintu batu kuno tempat aliran kanal dimulai dan gerbang masuk tambang kristal.",
  },
  {
    id: "lounge",
    name: "Bukit Santai",
    subtitle: "Tebing Terakota (Kasur Tidur)",
    category: "lounge",
    position: { x: -15.0, z: 4.0 },
    entryPoint: { x: -11.5, z: 4.0 },
    color: "#eb8352",
    description: "Tebing rumput bertingkat dengan pelataran batu pasir dan sofa tidur santai Juro.",
  },
  {
    id: "cafe",
    name: "WARUNG & Kios Jamur",
    subtitle: "Alun-Alun Timur (Warung)",
    category: "cafe",
    position: { x: 14.2, z: 1.7 },
    entryPoint: { x: 12.6, z: -1.55 },
    color: "#e56b55",
    description: "Kafe beratap pastel terakota dengan kios payung jamur merah dan konter belanja makanan/mainan.",
  },
  {
    id: "fishing_pier",
    name: "Dermaga Sungai",
    subtitle: "Sungai & Air Terjun (Memancing)",
    category: "nature",
    position: { x: 12.35, z: 15.4 },
    entryPoint: { x: 11.85, z: 15.9 },
    color: "#4baee8",
    description: "Dermaga kayu di tepian sungai berarus jernih menjelang air terjun selatan, tempat memancing ikan.",
  },
  {
    id: "overlook",
    name: "Pos Pandang Selatan",
    subtitle: "Tebing Teleskop (Tempat Duduk)",
    category: "overlook",
    position: { x: 3.0, z: 23.5 },
    entryPoint: { x: 3.0, z: 21.1 },
    color: "#73bd48",
    description: "Puncak tebing selatan dengan bangku kayu, papan arah, dan teleskop pemandangan.",
  },
  {
    id: "campfire",
    name: "Api Unggun",
    subtitle: "Dapur Hangat (Masak)",
    category: "lounge",
    position: { x: -5.5, z: 15.0 },
    entryPoint: { x: -3.2, z: 15.0 },
    color: "#f97316",
    description: "Lingkaran api unggun dan bangku kayu untuk memasak hasil kebun dan ikan tangkapan.",
  },
  {
    id: "notice_board",
    name: "Papan Pengumuman",
    subtitle: "Pesanan & Pengumuman Lembah",
    category: "cafe",
    position: { x: 15.62, z: -9.62 },
    entryPoint: { x: 14.28, z: -8.28 },
    color: "#d97706",
    description: "Papan kayu di samping Kios Bibi Flora yang memuat pesanan harian warga Lembah Juro.",
  },
  {
    id: "pangsit_portal",
    name: "Toko Pangsit",
    subtitle: "Gerbang Kedai Pangsit Juro",
    category: "portal",
    position: { x: 19.8, z: 19.4 },
    entryPoint: { x: 16.9, z: 19.6 },
    color: "#e86a17",
    description: "Gerbang kayu besar beratap genteng hangat tepat di tengah ujung sungai menuju kedai pangsit milik Juro.",
  },
];

export const STEPPING_STONES: SteppingStone[] = [];

export const STUMP_SPECS: StumpSpec[] = [
  { x: -1.8, z: 22.8, scale: 0.95, rotation: 0.4 },
  { x: -8.6, z: 14.5, scale: 1.05, rotation: -0.6 },
  { x: -10.8, z: -19.8, scale: 0.92, rotation: -0.4 },
  { x: 10.6, z: -21.2, scale: 1.0, rotation: 0.8 },
];

export const FENCE_SPECS: FenceSpec[] = [];

export const TRAIL_POINTS: Array<[number, number]> = [
  [8.6, 25.2],
  [3.0, 23.8],
  [-3.2, 20.6],
  [5.2, 16.8],
  [2.5, 11.5],
  [-6.8, 8.2],
  [-11.2, 4.2],
  [-7.0, 0.2],
  [-3.2, -3.2],
  [1.2, -6.5],
  [8.5, -5.2],
  [13.4, -0.8],
  [10.2, -8.5],
  [2.0, -13.5],
  [-7.5, -11.5],
  [-10.2, -10.0],
];

export const TRAIL_EXTRA: Array<[number, number]> = [
  [2.0, -13.5],
  [-1.2, -18.5],
  [5.2, -22.8],
  [10.2, -25.4],
];

export const MAP_BOUNDS = {
  minX: -WALKABLE_RADIUS,
  maxX: WALKABLE_RADIUS,
  minZ: -WALKABLE_RADIUS,
  maxZ: WALKABLE_RADIUS,
} as const;

export function clampToCircularWorld(
  x: number,
  z: number,
  maxRadius = WALKABLE_RADIUS
): { x: number; z: number } {
  const r = Math.hypot(x, z);
  if (r <= maxRadius || r < 0.0001) {
    return { x, z };
  }
  const scale = maxRadius / r;
  return { x: x * scale, z: z * scale };
}

export const JURO_BED_POS = {
  x: -15.35,
  y: 1.42,
  z: 4.0,
  platformId: "bukit-santai",
} as const;

export const JURO_BED_SLOT_1 = {
  x: -15.35,
  y: 1.42,
  z: 3.2,
  platformId: "bukit-santai",
  label: "Slot Tidur Pet 1 (Kiri)",
} as const;

export const JURO_BED_SLOT_2 = {
  x: -15.35,
  y: 1.42,
  z: 4.8,
  platformId: "bukit-santai",
  label: "Slot Tidur Pet 2 (Kanan)",
} as const;

export const JURO_BENCH_POS = {
  x: 3.0,
  z: 24.1,
  seatY: 2.15,
  rotY: Math.PI,
  platformId: "pos-pandang",
} as const;

export const JURO_BENCH_SLOT_1 = {
  x: 2.15,
  z: 24.1,
  seatY: 2.15,
  rotY: Math.PI,
  platformId: "pos-pandang",
  label: "Slot Kursi Pet 1 (Kiri)",
} as const;

export const JURO_BENCH_SLOT_2 = {
  x: 3.85,
  z: 24.1,
  seatY: 2.15,
  rotY: Math.PI,
  platformId: "pos-pandang",
  label: "Slot Kursi Pet 2 (Kanan)",
} as const;

export const JURO_TRAMPOLINE_POS = {
  x: -6.2,
  z: -15.5,
  scale: 1.24,
  surfaceY: 1.12,
  label: "Trampolin Jamur",
} as const;

export const JURO_TRAMPOLINE_YELLOW_POS = {
  x: -3.2,
  z: -15.1,
  scale: 1.06,
  surfaceY: 0.96,
  label: "Trampolin Jamur Kuning",
} as const;

export type TrampolineKind = "red" | "yellow";

export interface TrampolineTarget {
  kind: TrampolineKind;
  x: number;
  z: number;
  surfaceY: number;
  label: string;
}

export function getTrampolineTarget(kind: TrampolineKind = "red"): TrampolineTarget {
  return kind === "yellow"
    ? { kind: "yellow", ...JURO_TRAMPOLINE_YELLOW_POS }
    : { kind: "red", ...JURO_TRAMPOLINE_POS };
}

export const JURO_SHOP_POS = {
  x: 12.6,
  z: -1.55,
  label: "WARUNG & Kios Jamur",
} as const;

export const JURO_FARM_POS = {
  x: 8.8,
  z: -15.6,
  label: "Kebun Lembah",
} as const;

/** Unified Y rotation facing directly toward the river (South-West, parallel with WARUNG). */
export const FARM_ROT_Y = -Math.PI / 4;

/** Local offset of Bibi Flora's seed stall along the right flank of the farm terrace. */
export const SEED_NPC_LOCAL_OFFSET = { x: 6.1, z: -0.6 } as const;

export function farmLocalToWorld(lx: number, lz: number): { x: number; z: number } {
  const cosR = Math.cos(FARM_ROT_Y);
  const sinR = Math.sin(FARM_ROT_Y);
  return {
    x: JURO_FARM_POS.x + lx * cosR + lz * sinR,
    z: JURO_FARM_POS.z - lx * sinR + lz * cosR,
  };
}

const seedNpcWorld = farmLocalToWorld(SEED_NPC_LOCAL_OFFSET.x, SEED_NPC_LOCAL_OFFSET.z);

export const JURO_SEED_NPC_POS = {
  x: Number(seedNpcWorld.x.toFixed(2)),
  z: Number(seedNpcWorld.z.toFixed(2)),
  label: "Kios Bibi Flora",
} as const;

const seedNpcEntryWorld = farmLocalToWorld(
  SEED_NPC_LOCAL_OFFSET.x,
  SEED_NPC_LOCAL_OFFSET.z + 2.45
);

export const JURO_SEED_NPC_ENTRY_POS = {
  x: Number(seedNpcEntryWorld.x.toFixed(2)),
  z: Number(seedNpcEntryWorld.z.toFixed(2)),
  label: "Titik Masuk Kios Bibi Flora",
} as const;

export const FARM_PLOT_SPACING = 2.65;

export const FARM_PLOT_OFFSETS: ReadonlyArray<{ x: number; z: number }> = [
  // Row 0 (front, facing river/south-west)
  { x: -FARM_PLOT_SPACING, z: FARM_PLOT_SPACING },
  { x: 0, z: FARM_PLOT_SPACING },
  { x: FARM_PLOT_SPACING, z: FARM_PLOT_SPACING },
  // Row 1 (middle)
  { x: -FARM_PLOT_SPACING, z: 0 },
  { x: 0, z: 0 },
  { x: FARM_PLOT_SPACING, z: 0 },
  // Row 2 (back, unlocked via expansion)
  { x: -FARM_PLOT_SPACING, z: -FARM_PLOT_SPACING },
  { x: 0, z: -FARM_PLOT_SPACING },
  { x: FARM_PLOT_SPACING, z: -FARM_PLOT_SPACING },
];

export function getFarmPlotWorldPos(plotId: number): { x: number; z: number } {
  const offset = FARM_PLOT_OFFSETS[plotId] ?? { x: 0, z: 0 };
  return farmLocalToWorld(offset.x, offset.z);
}

export const JURO_MINE_POS = {
  x: -10.5,
  z: -10.5,
  label: "Gerbang Tambang",
} as const;

export const JURO_CAMPFIRE_POS = {
  x: -5.5,
  z: 15.0,
  rotationY: Math.PI / 2,
  label: "Api Unggun",
} as const;

export const JURO_CAMPFIRE_ENTRY_POS = {
  x: Number((JURO_CAMPFIRE_POS.x + 2.3).toFixed(2)),
  z: JURO_CAMPFIRE_POS.z,
} as const;

const noticeBoardWorld = farmLocalToWorld(
  SEED_NPC_LOCAL_OFFSET.x + 2.95,
  SEED_NPC_LOCAL_OFFSET.z
);

const noticeBoardEntryWorld = farmLocalToWorld(
  SEED_NPC_LOCAL_OFFSET.x + 2.95,
  SEED_NPC_LOCAL_OFFSET.z + 1.9
);

export const JURO_NOTICE_BOARD_POS = {
  x: Number(noticeBoardWorld.x.toFixed(2)),
  z: Number(noticeBoardWorld.z.toFixed(2)),
  rotationY: FARM_ROT_Y,
  label: "Papan Pengumuman",
} as const;

export const JURO_NOTICE_BOARD_ENTRY_POS = {
  x: Number(noticeBoardEntryWorld.x.toFixed(2)),
  z: Number(noticeBoardEntryWorld.z.toFixed(2)),
} as const;

export const JURO_PANGSIT_PORTAL_POS = {
  x: 19.8,
  z: 19.4,
  /** Tepat di sumbu tengah ujung sungai, menghadap lurus ke Gerbang Tambang (-14.2, -14.2). */
  rotationY: Math.atan2(-14.2 - 19.8, -14.2 - 19.4),
  label: "Toko Pangsit",
} as const;

export const JURO_PANGSIT_PORTAL_ENTRY_POS = {
  x: 16.9,
  z: 19.6,
} as const;

export const JURO_VISITOR_FOX_POS = {
  x: 12.2,
  z: 21.8,
  label: "Rubah Lentera",
} as const;

export const JURO_VISITOR_TRAVELER_POS = {
  x: -8.9,
  z: 19.6,
  label: "Pengelana Musim",
} as const;

export const JURO_FISHING_PIER_POS = {
  x: 12.35,
  z: 15.4,
  shoreX: 11.5,
  shoreZ: 16.25,
  tipX: 13.2,
  tipZ: 14.55,
  deckY: 0.24,
  rotY: Math.atan2(0.7, -0.714),
  label: "Dermaga Sungai",
} as const;

export const VALLEY_LANTERN_POSTS = {
  westCanal: { x: -7.9, z: 2.9, radius: 0.28, topY: 3.2 },
  northFarmPath: { x: 2.72, z: -16.59, radius: 0.28, topY: 3.2 },
  warungPlaza: { x: 13.0, z: 3.4, radius: 0.28, topY: 3.2 },
  overlook: { x: 6.4, z: 23.7, radius: 0.28, topY: 3.2 },
  fishingPier: { x: 13.9, z: 18.6, radius: 0.32, topY: 3.2 },
} as const;

export const JURO_PIER_LANTERN_POS = VALLEY_LANTERN_POSTS.fishingPier;

const pierCos = Math.cos(JURO_FISHING_PIER_POS.rotY);
const pierSin = Math.sin(JURO_FISHING_PIER_POS.rotY);

export const JURO_FISHING_PIER_SLOT_1 = {
  x: Number((JURO_FISHING_PIER_POS.x + -1.55 * pierCos).toFixed(2)),
  z: Number((JURO_FISHING_PIER_POS.z - -1.55 * pierSin).toFixed(2)),
  deckY: JURO_FISHING_PIER_POS.deckY,
  label: "Slot Mancing Pet 1 (Kiri)",
} as const;

export const JURO_FISHING_PIER_SLOT_2 = {
  x: Number((JURO_FISHING_PIER_POS.x + 1.55 * pierCos).toFixed(2)),
  z: Number((JURO_FISHING_PIER_POS.z - 1.55 * pierSin).toFixed(2)),
  deckY: JURO_FISHING_PIER_POS.deckY,
  label: "Slot Mancing Pet 2 (Kanan)",
} as const;

/**
 * Resolves the target spot on the fishing pier (center for solo, distinct left/right slots when paired).
 */
export function getFishingPierTarget(
  isPaired: boolean,
  myProfileId?: string | null,
  partnerProfileId?: string | null
): { x: number; z: number; deckY: number } {
  if (!isPaired || !myProfileId || !partnerProfileId) {
    return JURO_FISHING_PIER_POS;
  }
  return myProfileId > partnerProfileId
    ? JURO_FISHING_PIER_SLOT_2
    : JURO_FISHING_PIER_SLOT_1;
}

export const RIVER_CONTROL_POINTS: ReadonlyArray<readonly [number, number]> = [
  [-14.2, -14.2],
  [-9.0, -8.6],
  [-3.2, -3.2],
  [2.4, 1.2],
  [7.8, 6.8],
  [10.2, 10.2],
  [14.8, 14.4],
  [17.2, 16.8],
];

export const MAP_PLATFORMS: ElevatedPlatform[] = [
  {
    id: "bukit-santai",
    kind: "terrace",
    x: -15.35,
    z: 4.0,
    radius: 2.8,
    height: 2.1,
    label: "Bukit Santai (Kasur)",
  },
  {
    id: "pos-pandang",
    kind: "terrace",
    x: 6.0,
    z: 20.0,
    radius: 2.6,
    height: 1.75,
    label: "Pos Pandang Selatan (Tempat Duduk)",
  },
  {
    id: "mushroom-trampoline",
    kind: "terrace",
    x: JURO_TRAMPOLINE_POS.x,
    z: JURO_TRAMPOLINE_POS.z,
    radius: 1.28,
    height: JURO_TRAMPOLINE_POS.surfaceY,
    label: "Trampolin Jamur",
  },
  {
    id: "mushroom-trampoline-yellow",
    kind: "terrace",
    x: JURO_TRAMPOLINE_YELLOW_POS.x,
    z: JURO_TRAMPOLINE_YELLOW_POS.z,
    radius: 1.08,
    height: JURO_TRAMPOLINE_YELLOW_POS.surfaceY,
    label: "Trampolin Jamur Kuning",
  },
  {
    id: "cafe-plaza",
    kind: "terrace",
    x: 12.5,
    z: 2.3,
    radius: 3.5,
    height: 0.12,
    label: "WARUNG & Kios Jamur",
  },
];
