import type { SeedId } from "./farmCatalog";

export type RecipeId =
  | "strawberry-jam"
  | "roasted-carrot"
  | "honey-pumpkin-soup"
  | "grilled-river-fish"
  | "valley-feast-skewer";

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
  ingredients: RecipeIngredient[];
  sellPrice: number;
  hungerRestore: number;
  happinessRestore: number;
  xpReward: number;
}

export const RECIPE_CATALOG: CookingRecipe[] = [
  {
    id: "strawberry-jam",
    name: "Selai Stroberi",
    description: "Manis hangat dimasak di atas api unggun.",
    ingredients: [{ kind: "crop", seedId: "strawberry", qty: 1, label: "Stroberi" }],
    sellPrice: 52,
    hungerRestore: 30,
    happinessRestore: 26,
    xpReward: 24,
  },
  {
    id: "roasted-carrot",
    name: "Wortel Panggang",
    description: "Wortel panggang renyah dengan aroma kayu.",
    ingredients: [{ kind: "crop", seedId: "carrot", qty: 1, label: "Wortel" }],
    sellPrice: 68,
    hungerRestore: 36,
    happinessRestore: 20,
    xpReward: 26,
  },
  {
    id: "honey-pumpkin-soup",
    name: "Sup Labu Madu",
    description: "Sup labu kental penghangat malam di lembah.",
    ingredients: [{ kind: "crop", seedId: "honey-pumpkin", qty: 1, label: "Labu Madu" }],
    sellPrice: 140,
    hungerRestore: 52,
    happinessRestore: 34,
    xpReward: 40,
  },
  {
    id: "grilled-river-fish",
    name: "Ikan Bakar",
    description: "Ikan sungai segar dibakar matang gurih.",
    ingredients: [{ kind: "any_fish", qty: 1, label: "Ikan Apa Saja" }],
    sellPrice: 95,
    hungerRestore: 46,
    happinessRestore: 28,
    xpReward: 35,
  },
  {
    id: "valley-feast-skewer",
    name: "Sate Lembah",
    description: "Paduan wortel dan stroberi panggang spesial.",
    ingredients: [
      { kind: "crop", seedId: "carrot", qty: 1, label: "Wortel" },
      { kind: "crop", seedId: "strawberry", qty: 1, label: "Stroberi" },
    ],
    sellPrice: 125,
    hungerRestore: 60,
    happinessRestore: 42,
    xpReward: 48,
  },
];

export function getRecipeById(id: string): CookingRecipe | undefined {
  return RECIPE_CATALOG.find((r) => r.id === id);
}
