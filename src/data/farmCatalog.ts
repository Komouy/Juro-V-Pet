export type SeedId =
  | "garlic"
  | "scallion"
  | "carrot"
  | "cabbage"
  | "ginger"
  | "rainbow-mushroom"
  | "chili";

export type CropMutation = "normal" | "dewy" | "moonlit" | "golden";

export type SeedRarity = "Umum" | "Langka" | "Epik";
export type FloraKioskLevel = 1 | 2 | 3 | 4;

export const MAX_FLORA_LEVEL: FloraKioskLevel = 4;

export interface FloraKioskTier {
  level: FloraKioskLevel;
  name: string;
  coinCost: number;
  requiredValleyPoints: number;
  unlockSummary: string;
  visualSummary: string;
}

export const FLORA_KIOSK_TIERS: FloraKioskTier[] = [
  {
    level: 1,
    name: "Kios Perintis",
    coinCost: 0,
    requiredValleyPoints: 0,
    unlockSummary: "Bawang Putih, Daun Bawang & Wortel",
    visualSummary: "Meja kayu perintis dengan kanopi hijau sederhana untuk benih bahan pangsit dasar.",
  },
  {
    level: 2,
    name: "Kios Tunas",
    coinCost: 550,
    requiredValleyPoints: 60,
    unlockSummary: "Buka Sawi Putih",
    visualSummary: "Kotak tanaman hijau di sisi meja dan sepasang lentera gantung hangat.",
  },
  {
    level: 3,
    name: "Kios Rindang",
    coinCost: 1300,
    requiredValleyPoints: 160,
    unlockSummary: "Buka Jahe & Jamur Pelangi",
    visualSummary: "Rak toples benih belakang, lis meja kuningan, dan panji daun kanopi.",
  },
  {
    level: 4,
    name: "Kios Rumah Kaca",
    coinCost: 2600,
    requiredValleyPoints: 300,
    unlockSummary: "Buka Cabai Merah",
    visualSummary: "Atap kaca kuningan mini, lencana rempah berkilau, dan sulur hijau tiang.",
  },
];

export interface SeedSpec {
  id: SeedId;
  name: string;
  cropName: string;
  rarity: SeedRarity;
  requiredFloraLevel: FloraKioskLevel;
  seedPrice: number;
  sellPrice: number;
  /** Ready-to-cook vegetable purchase price at Bibi Flora (strictly > sellPrice to prevent arbitrage). */
  directBuyPrice: number;
  growDurationMs: number;
  maxStockPerCycle: number;
  /** Probability (0..1) that this seed appears during a 5-minute NPC restock cycle. */
  restockChance: number;
  /** Nutrition restored when fed directly to Juro. */
  hungerRestore: number;
  happinessRestore: number;
  xpReward: number;
  /** 3D mesh colors for procedural low-poly plants. */
  stemColor: string;
  cropColor: string;
  accentColor: string;
  shape: "garlic" | "scallion" | "root" | "cabbage" | "ginger" | "mushroom" | "chili";
}

export interface MutationSpec {
  id: CropMutation;
  label: string;
  priceMultiplier: number;
  tintColor: string;
  emissiveColor: string;
  emissiveIntensity: number;
}

export const MUTATION_CATALOG: Record<CropMutation, MutationSpec> = {
  normal: {
    id: "normal",
    label: "Normal",
    priceMultiplier: 1.0,
    tintColor: "#ffffff",
    emissiveColor: "#000000",
    emissiveIntensity: 0,
  },
  dewy: {
    id: "dewy",
    label: "Embun",
    priceMultiplier: 1.5,
    tintColor: "#bae6fd",
    emissiveColor: "#38bdf8",
    emissiveIntensity: 0.18,
  },
  moonlit: {
    id: "moonlit",
    label: "Cahaya Bulan",
    priceMultiplier: 2.0,
    tintColor: "#e0e7ff",
    emissiveColor: "#818cf8",
    emissiveIntensity: 0.25,
  },
  golden: {
    id: "golden",
    label: "Emas",
    priceMultiplier: 3.0,
    tintColor: "#fef08a",
    emissiveColor: "#f59e0b",
    emissiveIntensity: 0.35,
  },
};

export const SEED_CATALOG: SeedSpec[] = [
  {
    id: "garlic",
    name: "Benih Bawang Putih",
    cropName: "Bawang Putih",
    rarity: "Umum",
    requiredFloraLevel: 1,
    seedPrice: 12,
    sellPrice: 28,
    directBuyPrice: 32,
    growDurationMs: 25_000, // 25 detik
    maxStockPerCycle: 6,
    restockChance: 1.0,
    hungerRestore: 8,
    happinessRestore: 4,
    xpReward: 6,
    stemColor: "#22c55e",
    cropColor: "#f5efe6",
    accentColor: "#d6c7b2",
    shape: "garlic",
  },
  {
    id: "scallion",
    name: "Benih Daun Bawang",
    cropName: "Daun Bawang",
    rarity: "Umum",
    requiredFloraLevel: 1,
    seedPrice: 14,
    sellPrice: 32,
    directBuyPrice: 36,
    growDurationMs: 30_000, // 30 detik
    maxStockPerCycle: 6,
    restockChance: 1.0,
    hungerRestore: 8,
    happinessRestore: 5,
    xpReward: 7,
    stemColor: "#15803d",
    cropColor: "#22c55e",
    accentColor: "#f8fafc",
    shape: "scallion",
  },
  {
    id: "carrot",
    name: "Benih Wortel",
    cropName: "Wortel Lembah",
    rarity: "Umum",
    requiredFloraLevel: 1,
    seedPrice: 18,
    sellPrice: 40,
    directBuyPrice: 46,
    growDurationMs: 45_000, // 45 detik
    maxStockPerCycle: 5,
    restockChance: 1.0,
    hungerRestore: 10,
    happinessRestore: 4,
    xpReward: 8,
    stemColor: "#16a34a",
    cropColor: "#f97316",
    accentColor: "#fb923c",
    shape: "root",
  },
  {
    id: "cabbage",
    name: "Benih Sawi Putih",
    cropName: "Sawi Putih",
    rarity: "Langka",
    requiredFloraLevel: 2,
    seedPrice: 34,
    sellPrice: 78,
    directBuyPrice: 86,
    growDurationMs: 85_000, // 1m 25d
    maxStockPerCycle: 4,
    restockChance: 0.78,
    hungerRestore: 22,
    happinessRestore: 14,
    xpReward: 20,
    stemColor: "#4ade80",
    cropColor: "#86efac",
    accentColor: "#fefce8",
    shape: "cabbage",
  },
  {
    id: "ginger",
    name: "Benih Jahe",
    cropName: "Jahe Hangat",
    rarity: "Langka",
    requiredFloraLevel: 3,
    seedPrice: 48,
    sellPrice: 112,
    directBuyPrice: 124,
    growDurationMs: 115_000, // 1m 55d
    maxStockPerCycle: 3,
    restockChance: 0.68,
    hungerRestore: 26,
    happinessRestore: 18,
    xpReward: 28,
    stemColor: "#16a34a",
    cropColor: "#d99b52",
    accentColor: "#f5deb3",
    shape: "ginger",
  },
  {
    id: "rainbow-mushroom",
    name: "Benih Jamur Pelangi",
    cropName: "Jamur Pelangi",
    rarity: "Epik",
    requiredFloraLevel: 3,
    seedPrice: 85,
    sellPrice: 200,
    directBuyPrice: 220,
    growDurationMs: 210_000, // 3m 30d
    maxStockPerCycle: 2,
    restockChance: 0.45,
    hungerRestore: 32,
    happinessRestore: 26,
    xpReward: 40,
    stemColor: "#fef3c7",
    cropColor: "#a855f7",
    accentColor: "#f472b6",
    shape: "mushroom",
  },
  {
    id: "chili",
    name: "Benih Cabai Merah",
    cropName: "Cabai Merah",
    rarity: "Epik",
    requiredFloraLevel: 4,
    seedPrice: 115,
    sellPrice: 280,
    directBuyPrice: 300,
    growDurationMs: 270_000, // 4m 30d
    maxStockPerCycle: 2,
    restockChance: 0.38,
    hungerRestore: 34,
    happinessRestore: 32,
    xpReward: 52,
    stemColor: "#15803d",
    cropColor: "#dc2626",
    accentColor: "#fca5a5",
    shape: "chili",
  },
];

export const TOTAL_FARM_PLOTS = 9;
export const INITIAL_UNLOCKED_PLOTS = 6;
export const EXTRA_PLOT_UNLOCK_COST = 150;
export const NPC_RESTOCK_INTERVAL_MS = 300_000; // 5 menit

export function getSeedById(id: string): SeedSpec | null {
  return SEED_CATALOG.find((s) => s.id === id) ?? null;
}

export function getDirectCropBuyPrice(seed: SeedSpec): number {
  return seed.directBuyPrice;
}

export function formatGrowDuration(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  if (mins === 0) return `${secs}d`;
  if (secs === 0) return `${mins}m`;
  return `${mins}m ${secs}d`;
}
