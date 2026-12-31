import type { FoodItem, ToyItem } from "../types/pet";

export type CrystalId = "quartz" | "amber" | "emerald" | "amethyst" | "diamond";

export interface CrystalInfo {
  id: CrystalId;
  illustrationId: string;
  name: string;
  rarity: "Umum" | "Langka" | "Sangat Langka" | "Epik" | "Legendaris";
  rarityVariant: "default" | "orange" | "good" | "charcoal";
  sellPrice: number;
  minFloor: number;
  desc: string;
  accentColor: string;
}

export interface ShopFoodItem extends FoodItem {
  price: number;
  requiredWarungLevel?: 1 | 2 | 3 | 4;
}

export interface ShopToyItem extends ToyItem {
  price: number;
  requiredWarungLevel?: 1 | 2 | 3 | 4;
}

export interface PickaxeTier {
  level: number;
  illustrationId: string;
  name: string;
  power: number;
  bonusChance: number; // 0..1 chance to get +1 bonus crystal
  price: number;
  desc: string;
}

export interface JuroSkin {
  id: string;
  name: string;
  colorA: string;
  colorB: string;
  crystalCost: {
    crystalId: CrystalId;
    amount: number;
  } | null;
  isEvolutionReward?: boolean;
  isFishingReward?: boolean;
  hidesHat?: boolean;
  requiredLevel?: number;
  // 3D model variant hook for future full-model skins (different geometry & accessories)
  modelVariant?: "dumpling" | "cat-cream-cake" | string;
  // 3D material palette
  centerColor: string;
  midColor: string;
  edgeColor: string;
  limbColor: string;
  emissiveColor: string;
}

export const SKIN_CATALOG: JuroSkin[] = [
  {
    id: "classic-orange",
    name: "Dumpling Oranye",
    colorA: "#EE944A",
    colorB: "#FFF5E6",
    crystalCost: null,
    modelVariant: "dumpling",
    centerColor: "#FFF5E6",
    midColor: "#F6BA7E",
    edgeColor: "#E48842",
    limbColor: "#EFA05E",
    emissiveColor: "#D47530",
  },
  {
    id: "charcoal-night",
    name: "Charcoal Shadow",
    colorA: "#171717",
    colorB: "#F97316",
    crystalCost: null,
    centerColor: "#78716C",
    midColor: "#3F3F46",
    edgeColor: "#18181B",
    limbColor: "#EA580C",
    emissiveColor: "#C2410C",
  },
  {
    id: "lilac-sunset",
    name: "Lilac Peach",
    colorA: "#C084FC",
    colorB: "#FDBA74",
    crystalCost: null,
    centerColor: "#FDF4FF",
    midColor: "#E9D5FF",
    edgeColor: "#A855F7",
    limbColor: "#C084FC",
    emissiveColor: "#9333EA",
  },
  {
    id: "mint-lime",
    name: "Mint Sherbet",
    colorA: "#4ADE80",
    colorB: "#A7F3D0",
    crystalCost: { crystalId: "emerald", amount: 2 },
    centerColor: "#ECFDF5",
    midColor: "#6EE7B7",
    edgeColor: "#10B981",
    limbColor: "#34D399",
    emissiveColor: "#059669",
  },
  {
    id: "sky-cyan",
    name: "Azure Breeze",
    colorA: "#38BDF8",
    colorB: "#E0F2FE",
    crystalCost: { crystalId: "amethyst", amount: 2 },
    centerColor: "#F0F9FF",
    midColor: "#7DD3FC",
    edgeColor: "#0284C7",
    limbColor: "#38BDF8",
    emissiveColor: "#0369A1",
  },
  {
    id: "sakura-petal",
    name: "Sakura Lembut",
    colorA: "#FB7185",
    colorB: "#FECDD3",
    crystalCost: null,
    isEvolutionReward: true,
    requiredLevel: 5,
    centerColor: "#FFF1F2",
    midColor: "#FDA4AF",
    edgeColor: "#E11D48",
    limbColor: "#F43F5E",
    emissiveColor: "#BE123C",
  },
  {
    id: "cat-cream-cake",
    name: "Kue Krim Kucing",
    colorA: "#F2B463",
    colorB: "#FFF8EC",
    crystalCost: null,
    isFishingReward: true,
    hidesHat: true,
    modelVariant: "cat-cream-cake",
    centerColor: "#FFF9EE",
    midColor: "#FCECD2",
    edgeColor: "#EAA450",
    limbColor: "#F2B463",
    emissiveColor: "#D98A36",
  },
  {
    id: "honey-bee",
    name: "Lebah Madu",
    colorA: "#FDE047",
    colorB: "#EA580C",
    crystalCost: { crystalId: "diamond", amount: 0 },
    hidesHat: true,
    modelVariant: "honey-bee",
    centerColor: "#FEFCE8",
    midColor: "#FEF08A",
    edgeColor: "#FACC15",
    limbColor: "#FEF3C7",
    emissiveColor: "#EAB308",
  },
  {
    id: "ninja-bao",
    name: "Ninja Bao",
    colorA: "#F5F0E8",
    colorB: "#18181B",
    crystalCost: { crystalId: "diamond", amount: 0 },
    hidesHat: true,
    modelVariant: "ninja-bao",
    centerColor: "#FFFFFF",
    midColor: "#F5F0E8",
    edgeColor: "#DDD2C2",
    limbColor: "#F5F0E8",
    emissiveColor: "#D6CBB8",
  },
  {
    id: "pirate-captain",
    name: "Bajak Laut",
    colorA: "#18181B",
    colorB: "#DC2626",
    crystalCost: { crystalId: "diamond", amount: 0 },
    hidesHat: true,
    modelVariant: "pirate-captain",
    centerColor: "#FFF5E6",
    midColor: "#FDE4C8",
    edgeColor: "#F1C49A",
    limbColor: "#FDE4C8",
    emissiveColor: "#D99B66",
  },
  {
    id: "swim-duck",
    name: "Bebek Renang",
    colorA: "#FDE047",
    colorB: "#0284C7",
    crystalCost: { crystalId: "diamond", amount: 0 },
    hidesHat: true,
    modelVariant: "swim-duck",
    centerColor: "#FEF9C3",
    midColor: "#FDE047",
    edgeColor: "#EAB308",
    limbColor: "#FACC15",
    emissiveColor: "#CA8A04",
  },
  {
    id: "frog-hoodie",
    name: "Hoodie Katak",
    colorA: "#22C55E",
    colorB: "#F9A8D4",
    crystalCost: { crystalId: "diamond", amount: 0 },
    hidesHat: true,
    modelVariant: "frog-hoodie",
    centerColor: "#FFD6E7",
    midColor: "#FFA8CB",
    edgeColor: "#F472B6",
    limbColor: "#22D44E",
    emissiveColor: "#F472B6",
  },
];

export const DEFAULT_UNLOCKED_SKINS: string[] = [
  "classic-orange",
  "charcoal-night",
  "lilac-sunset",
];

export function getSkinById(id: string): JuroSkin {
  return SKIN_CATALOG.find((s) => s.id === id) ?? SKIN_CATALOG[0];
}

export interface JuroHat {
  id: string;
  name: string;
  illustrationId: string;
  price: number;
  requiredWarungLevel?: 1 | 2 | 3 | 4;
  crystalCost?: {
    crystalId: CrystalId;
    amount: number;
  } | null;
  isEvolutionReward?: boolean;
  requiredLevel?: number;
}

export const HAT_CATALOG: JuroHat[] = [
  {
    id: "hat-none",
    name: "Tanpa Topi",
    illustrationId: "hat-none",
    price: 0,
    crystalCost: null,
  },
  {
    id: "hat-crown",
    name: "Mahkota Mulia",
    illustrationId: "hat-crown",
    price: 0,
    crystalCost: null,
    isEvolutionReward: true,
    requiredLevel: 10,
  },
  {
    id: "hat-party",
    name: "Topi Pesta",
    illustrationId: "hat-party",
    price: 80,
    requiredWarungLevel: 1,
    crystalCost: null,
  },
  {
    id: "hat-straw",
    name: "Topi Jerami",
    illustrationId: "hat-straw",
    price: 120,
    requiredWarungLevel: 2,
    crystalCost: null,
  },
  {
    id: "hat-chef",
    name: "Topi Koki",
    illustrationId: "hat-chef",
    price: 160,
    requiredWarungLevel: 3,
    crystalCost: null,
  },
  {
    id: "hat-propeller",
    name: "Topi Baling",
    illustrationId: "hat-propeller",
    price: 220,
    requiredWarungLevel: 1,
    crystalCost: null,
  },
  {
    id: "hat-top",
    name: "Topi Pesulap",
    illustrationId: "hat-top",
    price: 280,
    requiredWarungLevel: 4,
    crystalCost: null,
  },
];

export const DEFAULT_UNLOCKED_HATS: string[] = ["hat-none"];

export function getHatById(id: string): JuroHat {
  return HAT_CATALOG.find((h) => h.id === id) ?? HAT_CATALOG[0];
}

export const CRYSTAL_CATALOG: CrystalInfo[] = [
  {
    id: "quartz",
    illustrationId: "crystal-quartz",
    name: "Kristal Kuarsa",
    rarity: "Umum",
    rarityVariant: "default",
    sellPrice: 10,
    minFloor: 1,
    desc: "Kristal bening berkilau yang banyak ditemukan di lapisan atas tambang.",
    accentColor: "#38BDF8",
  },
  {
    id: "amber",
    illustrationId: "crystal-amber",
    name: "Kristal Amber",
    rarity: "Langka",
    rarityVariant: "orange",
    sellPrice: 24,
    minFloor: 1,
    desc: "Bongkahan kristal keemasan hangat sewarna adonan hangat Juro.",
    accentColor: "#F59E0B",
  },
  {
    id: "emerald",
    illustrationId: "crystal-emerald",
    name: "Kristal Zamrud",
    rarity: "Sangat Langka",
    rarityVariant: "good",
    sellPrice: 52,
    minFloor: 2,
    desc: "Permata hijau terang yang tersembunyi di lapisan batu tambang dalam.",
    accentColor: "#10B981",
  },
  {
    id: "amethyst",
    illustrationId: "crystal-amethyst",
    name: "Kristal Ametis",
    rarity: "Epik",
    rarityVariant: "charcoal",
    sellPrice: 110,
    minFloor: 3,
    desc: "Kristal ungu langka bernilai tinggi dari kedalaman gua bawah tanah.",
    accentColor: "#A855F7",
  },
  {
    id: "diamond",
    illustrationId: "crystal-diamond",
    name: "Kristal Berlian",
    rarity: "Legendaris",
    rarityVariant: "orange",
    sellPrice: 1000,
    minFloor: 3,
    desc: "Mata uang berlian langka bernilai tinggi untuk menukar item dan paket skin eksklusif.",
    accentColor: "#06B6D4",
  },
];

export const SHOP_FOODS: ShopFoodItem[] = [
  {
    id: "french-fries",
    name: "Kentang Goreng Gurih",
    desc: "Kentang goreng renyah berbalut garam gurih; hemat dan bikin senang, tetapi sedikit berminyak.",
    hungerRestore: 24,
    happinessGain: 18,
    energyGain: 4,
    cleanlinessDelta: -6,
    xpReward: 16,
    price: 18,
    requiredWarungLevel: 1,
    category: "junk",
    bodyEffect: "chubby-bloat",
  },
  {
    id: "honey-drop",
    name: "Tetes Madu Hangat",
    desc: "Sirup madu kental manis alami yang mudah diserap pangsit hangat.",
    hungerRestore: 20,
    happinessGain: 8,
    energyGain: 5,
    xpReward: 15,
    price: 22,
    requiredWarungLevel: 1,
    category: "healthy",
  },
  {
    id: "biscuit",
    name: "Biskuit Gandum",
    desc: "Biskuit panggang gurih dan renyah favorit Juro.",
    hungerRestore: 24,
    happinessGain: 10,
    energyGain: 8,
    xpReward: 18,
    price: 28,
    requiredWarungLevel: 1,
    category: "healthy",
  },
  {
    id: "fizz-soda",
    name: "Soda Jeruk Bersoda",
    desc: "Minuman bersoda dingin penuh buih manis; memicu lonjakan energi sesaat tetapi cukup lengket.",
    hungerRestore: 16,
    happinessGain: 24,
    energyGain: 22,
    cleanlinessDelta: -5,
    xpReward: 22,
    price: 30,
    requiredWarungLevel: 2,
    category: "junk",
    bodyEffect: "sugar-rush",
  },
  {
    id: "orange-slice",
    name: "Irisan Jeruk Manis",
    desc: "Camilan citrus segar kaya rasa oranye khas Juro.",
    hungerRestore: 30,
    happinessGain: 12,
    energyGain: 10,
    xpReward: 25,
    price: 40,
    requiredWarungLevel: 2,
    category: "healthy",
  },
  {
    id: "cheese-burger",
    name: "Burger Keju Lumer",
    desc: "Burger tebal berkeju leleh yang sangat mengenyangkan, tetapi membuat Juro agak begah dan belepotan.",
    hungerRestore: 44,
    happinessGain: 26,
    energyGain: -4,
    cleanlinessDelta: -9,
    xpReward: 28,
    price: 46,
    requiredWarungLevel: 3,
    category: "junk",
    bodyEffect: "chubby-bloat",
  },
  {
    id: "warm-milk",
    name: "Susu Hangat Murni",
    desc: "Susu creamy hangat untuk mengembalikan tenaga Juro.",
    hungerRestore: 34,
    happinessGain: 15,
    energyGain: 18,
    xpReward: 30,
    price: 52,
    requiredWarungLevel: 3,
    category: "healthy",
  },
  {
    id: "boba-milk-tea",
    name: "Es Boba Karamel",
    desc: "Teh susu karamel dengan mutiara boba kenyal; memicu semangat tinggi namun sedikit lengket.",
    hungerRestore: 26,
    happinessGain: 32,
    energyGain: 26,
    cleanlinessDelta: -7,
    xpReward: 34,
    price: 58,
    requiredWarungLevel: 4,
    category: "junk",
    bodyEffect: "sugar-rush",
  },
  {
    id: "melon-cubes",
    name: "Potongan Melon Embun",
    desc: "Potongan melon segar penyejuk suasana penuh nutrisi.",
    hungerRestore: 42,
    happinessGain: 20,
    energyGain: 15,
    xpReward: 38,
    price: 68,
    requiredWarungLevel: 4,
    category: "healthy",
  },
];

export const SHOP_TOYS: ShopToyItem[] = [
  {
    id: "bounce-ball",
    name: "Bola Pantul Karet",
    desc: "Melompat tinggi saat dilempar, melatih refleks Juro.",
    happinessGain: 20,
    affectionGain: 8,
    energyCost: 3,
    xpReward: 20,
    price: 0,
    requiredWarungLevel: 1,
  },
  {
    id: "bubble-blower",
    name: "Peniup Gelembung",
    desc: "Menciptakan gelembung pelangi yang bisa dikejar Juro.",
    happinessGain: 26,
    affectionGain: 12,
    energyCost: 4,
    xpReward: 30,
    price: 130,
    requiredWarungLevel: 1,
  },
  {
    id: "spin-top",
    name: "Gasing Kayu Pelangi",
    desc: "Gasing kayu warna-warni yang berputar kencang dan membuat Juro ikut berputar gembira.",
    happinessGain: 30,
    affectionGain: 14,
    energyCost: 4,
    xpReward: 35,
    price: 180,
    requiredWarungLevel: 2,
  },
  {
    id: "music-box",
    name: "Radio Nostalgia",
    desc: "Memutar melodi chiptune klasik untuk menemani waktu santai Juro.",
    happinessGain: 34,
    affectionGain: 16,
    energyCost: 4,
    xpReward: 42,
    price: 240,
    requiredWarungLevel: 3,
  },
  {
    id: "plush-duck",
    name: "Boneka Bebek Empuk",
    desc: "Boneka bebek lembut yang selalu dipeluk erat oleh Juro untuk menambah rasa sayang.",
    happinessGain: 38,
    affectionGain: 22,
    energyCost: 2,
    xpReward: 46,
    price: 300,
    requiredWarungLevel: 3,
  },
  {
    id: "mini-skateboard",
    name: "Papan Luncur Mini",
    desc: "Papan luncur kayu mungil yang membuat Juro meluncur lincah sambil menjaga keseimbangan.",
    happinessGain: 46,
    affectionGain: 20,
    energyCost: 6,
    xpReward: 56,
    price: 420,
    requiredWarungLevel: 4,
  },
];

export const PICKAXE_TIERS: PickaxeTier[] = [
  {
    level: 1,
    illustrationId: "pickaxe-wood",
    name: "Beliung Kayu",
    power: 1,
    bonusChance: 0,
    price: 0,
    desc: "Beliung standar untuk mulai menggali lapisan tanah dangkal.",
  },
  {
    level: 2,
    illustrationId: "pickaxe-stone",
    name: "Beliung Batu",
    power: 2,
    bonusChance: 0.15,
    price: 120,
    desc: "Memecah batu 2× lebih cepat dengan peluang +15% bonus kristal.",
  },
  {
    level: 3,
    illustrationId: "pickaxe-iron",
    name: "Beliung Besi",
    power: 3,
    bonusChance: 0.25,
    price: 260,
    desc: "Kuat menembus lapisan tambang dalam dengan +25% bonus kristal.",
  },
  {
    level: 4,
    illustrationId: "pickaxe-gold",
    name: "Beliung Emas",
    power: 4,
    bonusChance: 0.4,
    price: 520,
    desc: "Kilau emas menarik urat permata langka dengan +40% bonus kristal.",
  },
  {
    level: 5,
    illustrationId: "pickaxe-crystal",
    name: "Beliung Kristal",
    power: 6,
    bonusChance: 0.6,
    price: 960,
    desc: "Beliung legendaris penghancur batu keras seketika dengan +60% bonus kristal.",
  },
];

export const DEFAULT_FOOD_INVENTORY: Record<string, number> = {
  "french-fries": 0,
  "honey-drop": 3,
  "biscuit": 0,
  "fizz-soda": 0,
  "orange-slice": 2,
  "cheese-burger": 0,
  "warm-milk": 0,
  "boba-milk-tea": 0,
  "melon-cubes": 1,
};

export const DEFAULT_CRYSTALS: Record<CrystalId, number> = {
  quartz: 0,
  amber: 0,
  emerald: 0,
  amethyst: 0,
  diamond: 0,
};

export const DEFAULT_OWNED_TOYS: string[] = ["bounce-ball"];

export function getCrystalById(id: CrystalId): CrystalInfo {
  return CRYSTAL_CATALOG.find((c) => c.id === id) ?? CRYSTAL_CATALOG[0];
}

export function getPickaxeTier(level: number): PickaxeTier {
  return PICKAXE_TIERS.find((p) => p.level === level) ?? PICKAXE_TIERS[0];
}

export interface StatPotionItem {
  id: string;
  name: string;
  price: number;
  requiredWarungLevel?: 1 | 2 | 3 | 4;
  liquidColor: string;
  highlightColor: string;
  shortEffect: string;
  effects: {
    energy?: number;
    hunger?: number;
    affection?: number;
    happiness?: number;
  };
}

/**
 * Premium stat-restoring potions sold in the Shop (excludes cleanliness/bath).
 */
export const POTION_CATALOG: StatPotionItem[] = [
  {
    id: "potion-sleep",
    name: "Ramuan Tidur",
    price: 240,
    requiredWarungLevel: 1,
    liquidColor: "#6366F1",
    highlightColor: "#A5B4FC",
    shortEffect: "Energi +100",
    effects: { energy: 100 },
  },
  {
    id: "potion-hunger",
    name: "Ramuan Kenyang",
    price: 220,
    requiredWarungLevel: 2,
    liquidColor: "#F97316",
    highlightColor: "#FDBA74",
    shortEffect: "Lapar +100",
    effects: { hunger: 100 },
  },
  {
    id: "potion-affection",
    name: "Ramuan Kasih Sayang",
    price: 320,
    requiredWarungLevel: 3,
    liquidColor: "#F43F5E",
    highlightColor: "#FDA4AF",
    shortEffect: "Sayang +50 · Bahagia +35",
    effects: { affection: 50, happiness: 35 },
  },
];

export const DEFAULT_POTION_INVENTORY: Record<string, number> = {
  "potion-sleep": 0,
  "potion-hunger": 0,
  "potion-affection": 0,
};

export function getPotionById(id: string): StatPotionItem | null {
  return POTION_CATALOG.find((p) => p.id === id) ?? null;
}

export type PantryShopItemId = "chicken" | "egg" | "tapioca" | "seasoning";

export interface ShopPantryItem {
  id: PantryShopItemId;
  illustrationId: string;
  name: string;
  desc: string;
  price: number;
  requiredWarungLevel: 1 | 2 | 3 | 4;
}

/**
 * Base dumpling kitchen ingredients sold in Warung Pak Koko.
 * Direct vegetables are sold at Bibi Flora and common river fish at Rubah Lentera.
 */
export const SHOP_PANTRY_ITEMS: ShopPantryItem[] = [
  {
    id: "chicken",
    illustrationId: "pantry-chicken",
    name: "Daging Ayam",
    desc: "Daging ayam cincang segar untuk bahan utama adonan pangsit.",
    price: 20,
    requiredWarungLevel: 1,
  },
  {
    id: "egg",
    illustrationId: "pantry-egg",
    name: "Telur Segar",
    desc: "Telur segar untuk mengikat tekstur adonan pangsit.",
    price: 12,
    requiredWarungLevel: 1,
  },
  {
    id: "tapioca",
    illustrationId: "pantry-tapioca",
    name: "Tepung Tapioka",
    desc: "Tepung tapioka halus agar isian pangsit terasa kenyal.",
    price: 10,
    requiredWarungLevel: 1,
  },
  {
    id: "seasoning",
    illustrationId: "pantry-seasoning",
    name: "Bumbu Kecap",
    desc: "Racikan kecap asin dan merica gurih untuk adonan pangsit.",
    price: 10,
    requiredWarungLevel: 1,
  },
];

export const DEFAULT_PANTRY_INVENTORY: Record<PantryShopItemId, number> = {
  chicken: 3,
  egg: 3,
  tapioca: 3,
  seasoning: 3,
};

export function getPantryItemById(id: string): ShopPantryItem | null {
  return SHOP_PANTRY_ITEMS.find((p) => p.id === id) ?? null;
}
