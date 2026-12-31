import { useMemo } from "react";
import type { PangsitOrderTicket } from "../../data/pangsitCustomerCatalog";
import { PANGSIT_PANTRY_INGREDIENTS } from "../../data/recipeCatalog";
import {
  countAvailableCrop,
  countAvailableFish,
} from "../../stores/cookingStore";
import type { CounterIngredientToken } from "./PangsitShopScene3D";

/**
 * Permanent, fixed catalog of extra ingredients (vegetables & fish) on the Toko Pangsit counter.
 * Keeping every slot permanently assigned prevents ingredients from jumping, swapping, or disappearing
 * whenever customer order tickets rotate.
 */
const FIXED_EXTRA_INGREDIENTS: ReadonlyArray<
  | { key: `crop:${string}`; kind: "crop"; seedId: string; label: string; color: string }
  | { key: "fish:any"; kind: "fish"; label: string; color: string }
> = [
  { key: "crop:garlic", kind: "crop", seedId: "garlic", label: "Bawang Putih", color: "#F5EFE6" },
  { key: "crop:scallion", kind: "crop", seedId: "scallion", label: "Daun Bawang", color: "#22C55E" },
  { key: "crop:carrot", kind: "crop", seedId: "carrot", label: "Wortel", color: "#F97316" },
  { key: "fish:any", kind: "fish", label: "Ikan", color: "#38BDF8" },
  { key: "crop:cabbage", kind: "crop", seedId: "cabbage", label: "Sawi Putih", color: "#86EFAC" },
  { key: "crop:ginger", kind: "crop", seedId: "ginger", label: "Jahe", color: "#D99B52" },
  { key: "crop:chili", kind: "crop", seedId: "chili", label: "Cabai", color: "#DC2626" },
];

interface UsePangsitCounterTokensParams {
  tickets: PangsitOrderTicket[];
  mixingAddedKeys: string[];
  activeChopKey?: string | null;
  pantryInventory: Record<string, number> | undefined;
  cropInventory: Record<string, unknown>;
  caughtFish: Record<string, unknown>;
}

/**
 * Builds the 11 permanently positioned 3D counter ingredient tokens
 * (4 base pantry staples + 7 fixed vegetables/fish) with live stock and used-state tracking.
 */
export function usePangsitCounterTokens({
  mixingAddedKeys,
  activeChopKey = null,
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
        isUsed: mixingAddedKeys.includes(key) || activeChopKey === key,
        hasStock: stock > 0,
        stockCount: stock,
        isExtra: false,
      });
    }

    for (const extra of FIXED_EXTRA_INGREDIENTS) {
      const stock =
        extra.kind === "fish" ? countAvailableFish() : countAvailableCrop(extra.seedId);
      tokens.push({
        key: extra.key,
        label: extra.label,
        color: extra.color,
        isUsed: mixingAddedKeys.includes(extra.key) || activeChopKey === extra.key,
        hasStock: stock > 0,
        stockCount: stock,
        isExtra: true,
      });
    }

    return tokens;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeChopKey, mixingAddedKeys, pantryInventory, cropInventory, caughtFish]);
}
