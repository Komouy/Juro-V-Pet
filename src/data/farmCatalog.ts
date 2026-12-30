export type SeedId =
  | "strawberry"
  | "carrot"
  | "honey-pumpkin"
  | "melon"
  | "rainbow-mushroom"
  | "star-flower";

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
    unlockSummary: "Stroberi & Wortel",
    visualSummary: "Meja kayu perintis dengan kanopi hijau sederhana untuk benih dasar.",
  },
  {
    level: 2,
    name: "Kios Tunas",
    coinCost: 250,
    requiredValleyPoints: 60,
    unlockSummary: "Buka Labu",
    visualSummary: "Kotak tanaman bunga di sisi meja dan sepasang lentera gantung hangat.",
  },
  {
    level: 3,
    name: "Kios Rindang",
    coinCost: 600,
    requiredValleyPoints: 160,
    unlockSummary: "Buka Melon & Jamur",
    visualSummary: "Rak toples benih belakang, lis meja kuningan, dan panji daun kanopi.",
  },
  {
    level: 4,
    name: "Kios Rumah Kaca",
    coinCost: 1100,
    requiredValleyPoints: 300,
    unlockSummary: "Buka Bunga Bintang",
    visualSummary: "Atap kaca kuningan mini, lencana Bunga Bintang berkilau, dan sulur bunga tiang.",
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
    requiredFloraLevel: 1,
    seedPrice: 12,
    sellPrice: 28,
    growDurationMs: 30_000, // 30 detik
    maxStockPerCycle: 6,
    restockChance: 1.0,
    hungerRestore: 8,
    happinessRestore: 5,
    xpReward: 6,
    stemColor: "#22c55e",
    cropColor: "#ef4444",
    accentColor: "#fef08a",
    shape: "berry",
  },
  {
    id: "carrot",
    name: "Benih Wortel",
    cropName: "Wortel Lembah",
    rarity: "Umum",
    requiredFloraLevel: 1,
    seedPrice: 18,
    sellPrice: 40,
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
    id: "honey-pumpkin",
    name: "Benih Labu",
    cropName: "Labu",
    rarity: "Langka",
    requiredFloraLevel: 2,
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
    requiredFloraLevel: 3,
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
    requiredFloraLevel: 3,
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
    requiredFloraLevel: 4,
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
