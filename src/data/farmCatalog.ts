export type SeedId =
  | "strawberry"
  | "carrot"
  | "honey-pumpkin"
  | "melon"
  | "rainbow-mushroom"
  | "star-flower";

export type CropMutation = "normal" | "dewy" | "moonlit" | "golden";

export type SeedRarity = "Umum" | "Langka" | "Epik";

export interface SeedSpec {
  id: SeedId;
  name: string;
  cropName: string;
  rarity: SeedRarity;
  seedPrice: number;
  sellPrice: number;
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
  shape: "berry" | "root" | "pumpkin" | "melon" | "mushroom" | "flower";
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
    id: "strawberry",
    name: "Benih Stroberi",
    cropName: "Stroberi Lembah",
    rarity: "Umum",
    seedPrice: 12,
    sellPrice: 28,
    growDurationMs: 30_000, // 30 detik
    maxStockPerCycle: 6,
    restockChance: 1.0,
    hungerRestore: 14,
    happinessRestore: 10,
    xpReward: 12,
    stemColor: "#22c55e",
    cropColor: "#ef4444",
    accentColor: "#fef08a",
    shape: "berry",
  },
  {
    id: "carrot",
    name: "Benih Wortel",
    cropName: "Wortel Jeli",
    rarity: "Umum",
    seedPrice: 18,
    sellPrice: 40,
    growDurationMs: 45_000, // 45 detik
    maxStockPerCycle: 5,
    restockChance: 1.0,
    hungerRestore: 18,
    happinessRestore: 8,
    xpReward: 15,
    stemColor: "#16a34a",
    cropColor: "#f97316",
    accentColor: "#fb923c",
    shape: "root",
  },
  {
    id: "honey-pumpkin",
    name: "Benih Labu Madu",
    cropName: "Labu Madu",
    rarity: "Langka",
    seedPrice: 35,
    sellPrice: 80,
    growDurationMs: 90_000, // 1.5 menit
    maxStockPerCycle: 3,
    restockChance: 0.72,
    hungerRestore: 24,
    happinessRestore: 14,
    xpReward: 22,
    stemColor: "#15803d",
    cropColor: "#f59e0b",
    accentColor: "#fde68a",
    shape: "pumpkin",
  },
  {
    id: "melon",
    name: "Benih Melon",
    cropName: "Melon Kristal",
    rarity: "Langka",
    seedPrice: 50,
    sellPrice: 115,
    growDurationMs: 120_000, // 2 menit
    maxStockPerCycle: 3,
    restockChance: 0.65,
    hungerRestore: 28,
    happinessRestore: 18,
    xpReward: 28,
    stemColor: "#166534",
    cropColor: "#34d399",
    accentColor: "#065f46",
    shape: "melon",
  },
  {
    id: "rainbow-mushroom",
    name: "Benih Jamur Pelangi",
    cropName: "Jamur Pelangi",
    rarity: "Epik",
    seedPrice: 85,
    sellPrice: 200,
    growDurationMs: 210_000, // 3.5 menit
    maxStockPerCycle: 2,
    restockChance: 0.42,
    hungerRestore: 32,
    happinessRestore: 26,
    xpReward: 40,
    stemColor: "#fef3c7",
    cropColor: "#a855f7",
    accentColor: "#f472b6",
    shape: "mushroom",
  },
  {
    id: "star-flower",
    name: "Benih Bunga Bintang",
    cropName: "Bunga Bintang",
    rarity: "Epik",
    seedPrice: 120,
    sellPrice: 290,
    growDurationMs: 300_000, // 5 menit
    maxStockPerCycle: 1,
    restockChance: 0.35,
    hungerRestore: 35,
    happinessRestore: 34,
    xpReward: 55,
    stemColor: "#22c55e",
    cropColor: "#facc15",
    accentColor: "#fffbeb",
    shape: "flower",
  },
];

export const TOTAL_FARM_PLOTS = 9;
export const INITIAL_UNLOCKED_PLOTS = 6;
export const EXTRA_PLOT_UNLOCK_COST = 150;
export const NPC_RESTOCK_INTERVAL_MS = 300_000; // 5 menit

export function getSeedById(id: string): SeedSpec | null {
  return SEED_CATALOG.find((s) => s.id === id) ?? null;
}

export function formatGrowDuration(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  if (mins === 0) return `${secs}d`;
  if (secs === 0) return `${mins}m`;
  return `${mins}m ${secs}d`;
}
