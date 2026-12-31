export type FishBehavior = "mixed" | "smooth" | "sinker" | "floater" | "dart";

export type FishRarity = "Umum" | "Langka" | "Sangat Langka" | "Epik" | "Legendaris";

export interface FishSpecies {
  id: string;
  name: string;
  rarity: FishRarity;
  rarityVariant: "default" | "orange" | "good" | "charcoal";
  behavior: FishBehavior;
  /** Difficulty rating from 25 (easy) to 85 (challenging). */
  difficulty: number;
  sellPrice: number;
  hungerRestore: number;
  xpReward: number;
  minWeightKg: number;
  maxWeightKg: number;
  accentColor: string;
  bellyColor: string;
  desc: string;
  spawnWeight: number;
}

export const FISH_CATALOG: FishSpecies[] = [
  {
    id: "mas-lembah",
    name: "Ikan Mas Lembah",
    rarity: "Umum",
    rarityVariant: "default",
    behavior: "mixed",
    difficulty: 30,
    sellPrice: 14,
    hungerRestore: 22,
    xpReward: 15,
    minWeightKg: 0.4,
    maxWeightKg: 1.8,
    accentColor: "#F97316",
    bellyColor: "#FED7AA",
    desc: "Ikan emas air tawar yang berenang riang di antara alang-alang sungai.",
    spawnWeight: 36,
  },
  {
    id: "nila-kristal",
    name: "Ikan Nila Kristal",
    rarity: "Umum",
    rarityVariant: "default",
    behavior: "smooth",
    difficulty: 36,
    sellPrice: 19,
    hungerRestore: 26,
    xpReward: 18,
    minWeightKg: 0.5,
    maxWeightKg: 2.2,
    accentColor: "#38BDF8",
    bellyColor: "#E0F2FE",
    desc: "Ikan bersisik biru berkilau yang menyukai arus sungai tenang dekat dermaga.",
    spawnWeight: 28,
  },
  {
    id: "lele-jeram",
    name: "Lele Jeram Sungai",
    rarity: "Langka",
    rarityVariant: "orange",
    behavior: "sinker",
    difficulty: 52,
    sellPrice: 30,
    hungerRestore: 32,
    xpReward: 26,
    minWeightKg: 1.1,
    maxWeightKg: 4.5,
    accentColor: "#64748B",
    bellyColor: "#CBD5E1",
    desc: "Ikan berkumis panjang yang gemar menyelam cepat ke dasar sungai berbatu.",
    spawnWeight: 20,
  },
  {
    id: "pelangi-air-terjun",
    name: "Ikan Pelangi Air Terjun",
    rarity: "Epik",
    rarityVariant: "charcoal",
    behavior: "floater",
    difficulty: 64,
    sellPrice: 45,
    hungerRestore: 38,
    xpReward: 34,
    minWeightKg: 0.7,
    maxWeightKg: 2.9,
    accentColor: "#EC4899",
    bellyColor: "#FDE68A",
    desc: "Ikan lincah berwarna cerah yang sering melompat di dekat kabut air terjun.",
    spawnWeight: 11,
  },
  {
    id: "koi-mistis",
    name: "Koi Mistis Lembah",
    rarity: "Epik",
    rarityVariant: "charcoal",
    behavior: "dart",
    difficulty: 78,
    sellPrice: 78,
    hungerRestore: 48,
    xpReward: 50,
    minWeightKg: 1.8,
    maxWeightKg: 6.2,
    accentColor: "#EF4444",
    bellyColor: "#FFFBEB",
    desc: "Koi legendaris penunggu arus utama lembah dengan gerakan zig-zag sangat gesit.",
    spawnWeight: 5,
  },
  {
    id: "iwak-tempe",
    name: "Iwak Tempe",
    rarity: "Legendaris",
    rarityVariant: "charcoal",
    behavior: "dart",
    difficulty: 86,
    sellPrice: 225,
    hungerRestore: 70,
    xpReward: 120,
    minWeightKg: 0.1,
    maxWeightKg: 10.0,
    accentColor: "#FBBF24",
    bellyColor: "#FEF08A",
    desc: "Makhluk legendaris misterius berwujud stiker meme yang melayang di kedalaman sungai lembah.",
    spawnWeight: 2,
  },
];

export function getFishById(fishId: string): FishSpecies | undefined {
  return FISH_CATALOG.find((f) => f.id === fishId);
}

/**
 * Non-Epic, non-Legendary river fish sold directly by Rubah Lentera for pangsit cooking.
 * Priced strictly above sellPrice to prevent raw buy-and-resell arbitrage while keeping
 * Epik & Legendaris fish exclusive to fishing (protecting Rubah Lentera's Diamond barter).
 */
export const RUBAH_SHOP_FISH_IDS = [
  "mas-lembah",
  "nila-kristal",
  "lele-jeram",
] as const;

export type RubahShopFishId = (typeof RUBAH_SHOP_FISH_IDS)[number];

const RUBAH_DIRECT_FISH_PRICES: Record<RubahShopFishId, number> = {
  "mas-lembah": 28,
  "nila-kristal": 36,
  "lele-jeram": 52,
};

export function getDirectFishBuyPrice(fishOrId: FishSpecies | string): number | null {
  const id = typeof fishOrId === "string" ? fishOrId : fishOrId.id;
  return (RUBAH_DIRECT_FISH_PRICES as Record<string, number | undefined>)[id] ?? null;
}

export function getRubahShopFish(): FishSpecies[] {
  return RUBAH_SHOP_FISH_IDS.map((id) => getFishById(id)).filter(
    (fish): fish is FishSpecies => Boolean(fish)
  );
}

export function rollRandomFish(rng: () => number = Math.random): FishSpecies {
  const totalWeight = FISH_CATALOG.reduce((sum, f) => sum + f.spawnWeight, 0);
  let roll = Math.max(0, Math.min(0.999999, rng())) * totalWeight;
  for (const fish of FISH_CATALOG) {
    roll -= fish.spawnWeight;
    if (roll <= 0) return fish;
  }
  return FISH_CATALOG[0];
}

export function rollFishWeight(fish: FishSpecies, rng: () => number = Math.random): number {
  const t = Math.max(0, Math.min(1, rng()));
  const raw = fish.minWeightKg + (fish.maxWeightKg - fish.minWeightKg) * t;
  return Math.round(raw * 10) / 10;
}

export function sanitizeCaughtFishRecord(
  raw: unknown
): Record<string, { count: number; bestWeight: number }> {
  const result: Record<string, { count: number; bestWeight: number }> = {};
  if (!raw || typeof raw !== "object") return result;
  const source = raw as Record<string, unknown>;
  for (const [id, entry] of Object.entries(source)) {
    if (!getFishById(id) || !entry || typeof entry !== "object") continue;
    const obj = entry as Record<string, unknown>;
    const rawCount = typeof obj.count === "number" && Number.isFinite(obj.count) ? obj.count : 0;
    const rawBest =
      typeof obj.bestWeight === "number" && Number.isFinite(obj.bestWeight) ? obj.bestWeight : 0;
    const count = Math.round(Math.max(0, Math.min(9999, rawCount)));
    const bestWeight = Math.round(Math.max(0, Math.min(99, rawBest)) * 10) / 10;
    if (count > 0 || bestWeight > 0) {
      result[id] = { count, bestWeight };
    }
  }
  return result;
}
