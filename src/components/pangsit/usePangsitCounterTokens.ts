import { useMemo } from "react";
import type { PangsitOrderTicket } from "../../data/pangsitCustomerCatalog";
import {
  PANGSIT_PANTRY_INGREDIENTS,
  getRecipeById,
  type RecipeId,
} from "../../data/recipeCatalog";
import {
  countAvailableCrop,
  countAvailableFish,
} from "../../stores/cookingStore";
import type { CounterIngredientToken } from "./PangsitShopScene3D";

const CROP_COLORS: Record<string, string> = {
  garlic: "#F5EFE6",
  scallion: "#22C55E",
  carrot: "#F97316",
  cabbage: "#86EFAC",
  ginger: "#D99B52",
  "rainbow-mushroom": "#A855F7",
  chili: "#DC2626",
};

interface UsePangsitCounterTokensParams {
  tickets: PangsitOrderTicket[];
  mixingAddedKeys: string[];
  pantryInventory: Record<string, number> | undefined;
  cropInventory: Record<string, unknown>;
  caughtFish: Record<string, unknown>;
}

/**
 * Builds the 3D counter ingredient tokens (base pantry staples + active order extras)
 * with live stock status and used-state tracking.
 */
export function usePangsitCounterTokens({
  tickets,
  mixingAddedKeys,
  pantryInventory,
  cropInventory,
  caughtFish,
}: UsePangsitCounterTokensParams): CounterIngredientToken[] {
  return useMemo<CounterIngredientToken[]>(() => {
    const tokens: CounterIngredientToken[] = [];

    for (const spec of PANGSIT_PANTRY_INGREDIENTS) {
      const key = `pantry:${spec.id}`;
      const stock = pantryInventory?.[spec.id] ?? 0;
      tokens.push({
        key,
        label: spec.shortLabel,
        color: spec.color,
        isUsed: mixingAddedKeys.includes(key),
        hasStock: stock > 0,
        stockCount: stock,
        isExtra: false,
      });
    }

    const seenExtras = new Set<string>();
    const extraTokens: CounterIngredientToken[] = [];

    const addExtraByRecipe = (recipeId: RecipeId) => {
      const recipe = getRecipeById(recipeId);
      if (!recipe) return;
      for (const ing of recipe.ingredients) {
        if (ing.kind === "any_fish") {
          if (seenExtras.has("fish:any")) continue;
          seenExtras.add("fish:any");
          const fishStock = countAvailableFish();
          extraTokens.push({
            key: "fish:any",
            label: "Ikan",
            color: "#38BDF8",
            isUsed: mixingAddedKeys.includes("fish:any"),
            hasStock: fishStock >= ing.qty,
            stockCount: fishStock,
            isExtra: true,
          });
        } else if (ing.seedId) {
          const key = `crop:${ing.seedId}`;
          if (seenExtras.has(key)) continue;
          seenExtras.add(key);
          const cropStock = countAvailableCrop(ing.seedId);
          extraTokens.push({
            key,
            label: ing.label,
            color: CROP_COLORS[ing.seedId] ?? "#4ADE80",
            isUsed: mixingAddedKeys.includes(key),
            hasStock: cropStock >= ing.qty,
            stockCount: cropStock,
            isExtra: true,
          });
        }
      }
    };

    for (const ticket of tickets) {
      addExtraByRecipe(ticket.recipeId);
    }

    for (const addedKey of mixingAddedKeys) {
      if (addedKey.startsWith("pantry:") || seenExtras.has(addedKey)) continue;
      seenExtras.add(addedKey);
      if (addedKey === "fish:any") {
        extraTokens.push({
          key: "fish:any",
          label: "Ikan",
          color: "#38BDF8",
          isUsed: true,
          hasStock: true,
          stockCount: countAvailableFish(),
          isExtra: true,
        });
      } else if (addedKey.startsWith("crop:")) {
        const seedId = addedKey.slice("crop:".length);
        extraTokens.push({
          key: addedKey,
          label: seedId,
          color: CROP_COLORS[seedId] ?? "#4ADE80",
          isUsed: true,
          hasStock: true,
          stockCount: countAvailableCrop(seedId),
          isExtra: true,
        });
      }
    }

    return [...tokens, ...extraTokens.slice(0, 4)];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tickets, mixingAddedKeys, pantryInventory, cropInventory, caughtFish]);
}
