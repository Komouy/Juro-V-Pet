import type { SeedId } from "./farmCatalog";
import type { PangsitShopLevel } from "./pangsitUpgradeCatalog";

export type CookingMethod = "campfire" | "pangsit-pot";
export type PangsitCookMethod = "boil" | "fry";
export type PangsitPantryIngredientId =
  | "chicken"
  | "egg"
  | "tapioca"
  | "seasoning";

export interface PangsitPantrySpec {
  id: PangsitPantryIngredientId;
  name: string;
  shortLabel: string;
  color: string;
}

export const PANGSIT_PANTRY_INGREDIENTS: readonly PangsitPantrySpec[] = [
  { id: "chicken", name: "Ayam Cincang", shortLabel: "Ayam", color: "#F4A261" },
  { id: "egg", name: "Telur Segar", shortLabel: "Telur", color: "#FACC15" },
  { id: "tapioca", name: "Tepung Tapioka", shortLabel: "Tapioka", color: "#F5EFE6" },
  { id: "seasoning", name: "Bumbu Dasar", shortLabel: "Bumbu", color: "#B45309" },
] as const;

export type RecipeId =
  | "roasted-garlic-skewers"
  | "roasted-carrot"
  | "cabbage-warm-soup"
  | "grilled-river-fish"
  | "valley-feast-skewer"
  | "ginger-herb-tea"
  | "grilled-mushroom-skewer"
  | "spicy-fish-stew"
  | "pangsit-ayam-klasik"
  | "pangsit-kuah-bawang"
  | "pangsit-goreng-renyah"
  | "pangsit-kuah-ikan"
  | "pangsit-kuah-sawi"
  | "pangsit-goreng-emas"
  | "pangsit-goreng-pedas"
  | "pangsit-kuah-rempah"
  | "pangsit-kuah-rahasia"
  | "pangsit-goreng-rahasia";

export type RecipeHeatProfile = "gentle" | "medium" | "sear";

export interface RecipeIngredient {
  kind: "crop" | "any_fish";
  seedId?: SeedId;
  qty: number;
  label: string;
}

export interface CookingRecipe {
  id: RecipeId;
  name: string;
  description: string;
  cookingMethod: CookingMethod;
  heatProfile: RecipeHeatProfile;
  ingredients: RecipeIngredient[];
  sellPrice: number;
  hungerRestore: number;
  happinessRestore: number;
  xpReward: number;
  /** Khusus resep Toko Pangsit */
  pangsitMethod?: PangsitCookMethod;
  requiredPangsitLevel?: PangsitShopLevel;
  pantrySteps?: readonly PangsitPantryIngredientId[];
  secretUnlockCustomerId?: string;
}

export const RECIPE_CATALOG: CookingRecipe[] = [
  {
    id: "roasted-garlic-skewers",
    name: "Bawang Panggang Harum",
    description: "Bawang putih panggang lembut beraroma gurih hangat di atas bara kecil.",
    cookingMethod: "campfire",
    heatProfile: "gentle",
    ingredients: [{ kind: "crop", seedId: "garlic", qty: 1, label: "Bawang Putih" }],
    sellPrice: 30,
    hungerRestore: 30,
    happinessRestore: 26,
    xpReward: 24,
  },
  {
    id: "roasted-carrot",
    name: "Wortel Panggang",
    description: "Wortel panggang renyah dengan aroma kayu.",
    cookingMethod: "campfire",
    heatProfile: "medium",
    ingredients: [{ kind: "crop", seedId: "carrot", qty: 1, label: "Wortel" }],
    sellPrice: 42,
    hungerRestore: 36,
    happinessRestore: 20,
    xpReward: 26,
  },
  {
    id: "cabbage-warm-soup",
    name: "Sup Sawi Hangat",
    description: "Sup sawi putih bening penghangat malam di lembah.",
    cookingMethod: "campfire",
    heatProfile: "medium",
    ingredients: [{ kind: "crop", seedId: "cabbage", qty: 1, label: "Sawi Putih" }],
    sellPrice: 78,
    hungerRestore: 52,
    happinessRestore: 34,
    xpReward: 40,
  },
  {
    id: "grilled-river-fish",
    name: "Ikan Bakar",
    description: "Ikan sungai segar dibakar matang gurih dengan bara besar.",
    cookingMethod: "campfire",
    heatProfile: "sear",
    ingredients: [{ kind: "any_fish", qty: 1, label: "Ikan Apa Saja" }],
    sellPrice: 28,
    hungerRestore: 46,
    happinessRestore: 28,
    xpReward: 35,
  },
  {
    id: "valley-feast-skewer",
    name: "Sate Sayur Lembah",
    description: "Paduan wortel dan daun bawang panggang spesial.",
    cookingMethod: "campfire",
    heatProfile: "medium",
    ingredients: [
      { kind: "crop", seedId: "carrot", qty: 1, label: "Wortel" },
      { kind: "crop", seedId: "scallion", qty: 1, label: "Daun Bawang" },
    ],
    sellPrice: 74,
    hungerRestore: 60,
    happinessRestore: 42,
    xpReward: 48,
  },
  {
    id: "ginger-herb-tea",
    name: "Wedang Jahe Hangat",
    description: "Seduhan jahe hangat dengan aroma rempah bawang yang menenangkan.",
    cookingMethod: "campfire",
    heatProfile: "gentle",
    ingredients: [
      { kind: "crop", seedId: "ginger", qty: 1, label: "Jahe Hangat" },
      { kind: "crop", seedId: "garlic", qty: 1, label: "Bawang Putih" },
    ],
    sellPrice: 138,
    hungerRestore: 58,
    happinessRestore: 54,
    xpReward: 56,
  },
  {
    id: "grilled-mushroom-skewer",
    name: "Sate Jamur Pelangi",
    description: "Tusukan jamur pelangi harum bersama wortel panggang.",
    cookingMethod: "campfire",
    heatProfile: "sear",
    ingredients: [
      { kind: "crop", seedId: "rainbow-mushroom", qty: 1, label: "Jamur Pelangi" },
      { kind: "crop", seedId: "carrot", qty: 1, label: "Wortel" },
    ],
    sellPrice: 230,
    hungerRestore: 72,
    happinessRestore: 62,
    xpReward: 74,
  },
  {
    id: "spicy-fish-stew",
    name: "Sup Ikan Cabai",
    description: "Sup ikan sungai istimewa berkuah pedas harum cabai merah lembah.",
    cookingMethod: "campfire",
    heatProfile: "sear",
    ingredients: [
      { kind: "any_fish", qty: 1, label: "Ikan Apa Saja" },
      { kind: "crop", seedId: "chili", qty: 1, label: "Cabai Merah" },
    ],
    sellPrice: 285,
    hungerRestore: 88,
    happinessRestore: 76,
    xpReward: 96,
  },
  // === Resep Toko Pangsit (cookingMethod: "pangsit-pot") ===
  {
    id: "pangsit-ayam-klasik",
    name: "Pangsit Ayam Klasik",
    description: "Pangsit ayam gurih siap racik dari bahan dapur dasar kedai.",
    cookingMethod: "pangsit-pot",
    heatProfile: "gentle",
    requiredPangsitLevel: 1,
    pantrySteps: ["chicken", "egg", "tapioca", "seasoning"],
    ingredients: [],
    sellPrice: 55,
    hungerRestore: 28,
    happinessRestore: 22,
    xpReward: 20,
  },
  {
    id: "pangsit-kuah-bawang",
    name: "Pangsit Kuah Bawang",
    description: "Pangsit rebus kaldu bening harum bawang putih dan daun bawang.",
    cookingMethod: "pangsit-pot",
    heatProfile: "gentle",
    pangsitMethod: "boil",
    requiredPangsitLevel: 1,
    pantrySteps: ["chicken", "egg", "tapioca", "seasoning"],
    ingredients: [
      { kind: "crop", seedId: "garlic", qty: 1, label: "Bawang Putih" },
      { kind: "crop", seedId: "scallion", qty: 1, label: "Daun Bawang" },
    ],
    sellPrice: 124,
    hungerRestore: 42,
    happinessRestore: 30,
    xpReward: 32,
  },
  {
    id: "pangsit-goreng-renyah",
    name: "Pangsit Goreng Renyah",
    description: "Pangsit goreng keemasan dengan isian ayam, bawang putih, dan wortel.",
    cookingMethod: "pangsit-pot",
    heatProfile: "sear",
    pangsitMethod: "fry",
    requiredPangsitLevel: 1,
    pantrySteps: ["chicken", "egg", "tapioca", "seasoning"],
    ingredients: [
      { kind: "crop", seedId: "garlic", qty: 1, label: "Bawang Putih" },
      { kind: "crop", seedId: "carrot", qty: 1, label: "Wortel" },
    ],
    sellPrice: 135,
    hungerRestore: 46,
    happinessRestore: 34,
    xpReward: 36,
  },
  {
    id: "pangsit-kuah-ikan",
    name: "Pangsit Kuah Ikan Segar",
    description: "Pangsit kuah lembut berisian ikan sungai cincang dan daun bawang.",
    cookingMethod: "pangsit-pot",
    heatProfile: "medium",
    pangsitMethod: "boil",
    requiredPangsitLevel: 2,
    pantrySteps: ["chicken", "egg", "tapioca", "seasoning"],
    ingredients: [
      { kind: "crop", seedId: "scallion", qty: 1, label: "Daun Bawang" },
      { kind: "any_fish", qty: 1, label: "Ikan Apa Saja" },
    ],
    sellPrice: 144,
    hungerRestore: 56,
    happinessRestore: 42,
    xpReward: 48,
  },
  {
    id: "pangsit-kuah-sawi",
    name: "Pangsit Kuah Sawi",
    description: "Pangsit kuah bening gurih berpadu sawi putih renyah dan bawang putih harum.",
    cookingMethod: "pangsit-pot",
    heatProfile: "gentle",
    pangsitMethod: "boil",
    requiredPangsitLevel: 2,
    pantrySteps: ["chicken", "egg", "tapioca", "seasoning"],
    ingredients: [
      { kind: "crop", seedId: "garlic", qty: 1, label: "Bawang Putih" },
      { kind: "crop", seedId: "cabbage", qty: 1, label: "Sawi Putih" },
    ],
    sellPrice: 210,
    hungerRestore: 54,
    happinessRestore: 40,
    xpReward: 46,
  },
  {
    id: "pangsit-goreng-emas",
    name: "Pangsit Goreng Ikan Emas",
    description: "Pangsit goreng garing beraroma bawang putih, daun bawang, dan ikan segar.",
    cookingMethod: "pangsit-pot",
    heatProfile: "sear",
    pangsitMethod: "fry",
    requiredPangsitLevel: 3,
    pantrySteps: ["chicken", "egg", "tapioca", "seasoning"],
    ingredients: [
      { kind: "crop", seedId: "garlic", qty: 1, label: "Bawang Putih" },
      { kind: "crop", seedId: "scallion", qty: 1, label: "Daun Bawang" },
      { kind: "any_fish", qty: 1, label: "Ikan Apa Saja" },
    ],
    sellPrice: 176,
    hungerRestore: 64,
    happinessRestore: 50,
    xpReward: 58,
  },
  {
    id: "pangsit-goreng-pedas",
    name: "Pangsit Goreng Pedas",
    description: "Pangsit goreng renyah berbalut minyak cabai merah dan bawang putih gurih.",
    cookingMethod: "pangsit-pot",
    heatProfile: "sear",
    pangsitMethod: "fry",
    requiredPangsitLevel: 3,
    pantrySteps: ["chicken", "egg", "tapioca", "seasoning"],
    ingredients: [
      { kind: "crop", seedId: "garlic", qty: 1, label: "Bawang Putih" },
      { kind: "crop", seedId: "chili", qty: 1, label: "Cabai Merah" },
    ],
    sellPrice: 430,
    hungerRestore: 62,
    happinessRestore: 48,
    xpReward: 56,
  },
  {
    id: "pangsit-kuah-rempah",
    name: "Pangsit Kuah Rempah Lembah",
    description: "Pangsit kuah kental berpadu sawi putih, jahe hangat, bawang, dan ikan pilihan.",
    cookingMethod: "pangsit-pot",
    heatProfile: "medium",
    pangsitMethod: "boil",
    requiredPangsitLevel: 4,
    pantrySteps: ["chicken", "egg", "tapioca", "seasoning"],
    ingredients: [
      { kind: "crop", seedId: "garlic", qty: 1, label: "Bawang Putih" },
      { kind: "crop", seedId: "cabbage", qty: 1, label: "Sawi Putih" },
      { kind: "crop", seedId: "ginger", qty: 1, label: "Jahe Hangat" },
      { kind: "any_fish", qty: 1, label: "Ikan Apa Saja" },
    ],
    sellPrice: 350,
    hungerRestore: 78,
    happinessRestore: 64,
    xpReward: 76,
  },
  {
    id: "pangsit-kuah-rahasia",
    name: "Pangsit Kuah Rahasia Koki",
    description: "Resep khusus pelanggan setia dengan sentuhan pedas harum cabai merah lembah.",
    cookingMethod: "pangsit-pot",
    heatProfile: "gentle",
    pangsitMethod: "boil",
    requiredPangsitLevel: 1,
    pantrySteps: ["chicken", "egg", "tapioca", "seasoning"],
    ingredients: [
      { kind: "crop", seedId: "garlic", qty: 1, label: "Bawang Putih" },
      { kind: "crop", seedId: "scallion", qty: 1, label: "Daun Bawang" },
      { kind: "crop", seedId: "chili", qty: 1, label: "Cabai Merah" },
      { kind: "any_fish", qty: 1, label: "Ikan Apa Saja" },
    ],
    sellPrice: 478,
    hungerRestore: 84,
    happinessRestore: 72,
    xpReward: 88,
    secretUnlockCustomerId: "chef-bima",
  },
  {
    id: "pangsit-goreng-rahasia",
    name: "Pangsit Goreng Istana",
    description: "Resep rahasia pangsit goreng renyah berbalut bumbu jahe dan cabai merah pilihan.",
    cookingMethod: "pangsit-pot",
    heatProfile: "sear",
    pangsitMethod: "fry",
    requiredPangsitLevel: 1,
    pantrySteps: ["chicken", "egg", "tapioca", "seasoning"],
    ingredients: [
      { kind: "crop", seedId: "garlic", qty: 1, label: "Bawang Putih" },
      { kind: "crop", seedId: "carrot", qty: 1, label: "Wortel" },
      { kind: "crop", seedId: "ginger", qty: 1, label: "Jahe Hangat" },
      { kind: "crop", seedId: "chili", qty: 1, label: "Cabai Merah" },
    ],
    sellPrice: 640,
    hungerRestore: 86,
    happinessRestore: 75,
    xpReward: 92,
    secretUnlockCustomerId: "tara-musisi",
  },
];

export function getRecipeById(id: string): CookingRecipe | undefined {
  return RECIPE_CATALOG.find((r) => r.id === id);
}

export function getCampfireRecipes(): CookingRecipe[] {
  return RECIPE_CATALOG.filter((r) => r.cookingMethod === "campfire");
}

export function getPangsitRecipes(): CookingRecipe[] {
  return RECIPE_CATALOG.filter((r) => r.cookingMethod === "pangsit-pot");
}

/**
 * Returns the concise dish name shown on a customer's order bubble.
 * Distinguishes Kuah vs Goreng for Pangsit Ayam Klasik so players know the target appliance at a glance.
 */
export function getPangsitOrderDisplayName(
  recipe: CookingRecipe,
  method: PangsitCookMethod
): string {
  if (recipe.id === "pangsit-ayam-klasik") {
    return method === "boil" ? "Pangsit Ayam Kuah" : "Pangsit Ayam Goreng";
  }
  return recipe.name;
}

/**
 * Extracts canonical extra-ingredient keys (`crop:<seedId>` or `fish:any`) for a pangsit recipe.
 */
export function getPangsitRecipeExtraKeys(recipe: CookingRecipe): string[] {
  return recipe.ingredients
    .map((ing) =>
      ing.kind === "any_fish" ? "fish:any" : ing.seedId ? `crop:${ing.seedId}` : ""
    )
    .filter(Boolean)
    .sort();
}

/**
 * Resolves which pangsit recipe matches the ingredients currently added to the mixing bowl.
 * Requires all 4 pantry bases (`pantry:chicken`, `pantry:egg`, `pantry:tapioca`, `pantry:seasoning`)
 * plus an exact match on extra farm/fish ingredients (`[]` resolves to `pangsit-ayam-klasik`).
 */
export function resolvePangsitRecipeFromMix(
  addedKeys: readonly string[]
): CookingRecipe | null {
  const keySet = new Set(addedKeys);
  const hasAllPantry = PANGSIT_PANTRY_INGREDIENTS.every((p) =>
    keySet.has(`pantry:${p.id}`)
  );
  if (!hasAllPantry) return null;

  const addedExtras = [...keySet]
    .filter((k) => !k.startsWith("pantry:"))
    .sort();

  for (const recipe of getPangsitRecipes()) {
    const expectedExtras = getPangsitRecipeExtraKeys(recipe);
    if (
      expectedExtras.length === addedExtras.length &&
      expectedExtras.every((k, idx) => k === addedExtras[idx])
    ) {
      return recipe;
    }
  }
  return null;
}
