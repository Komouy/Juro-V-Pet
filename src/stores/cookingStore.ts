import { create } from "zustand";
import {
  RECIPE_CATALOG,
  getRecipeById,
  type CookingRecipe,
  type RecipeId,
} from "../data/recipeCatalog";
import { sanitizeCookedInventory } from "../domain/validators/saveSanitizers";
import { useFarmStore } from "./farmStore";
import { useGameStore } from "./gameStore";
import { getFishById, type FishRarity } from "../engine/fishing/fishCatalog";
import { domainEvents } from "../core/events/domainEvents";
import {
  earnCoins,
  emitFeedback,
  farmAudio,
  isPetCurrentlyFull,
  recordActivityProgress,
  recordUnifiedCareAction,
  restorePetFromFood,
  triggerPetFullBelly,
} from "../application/useCases/careUseCases";
import { triggerJuroDailyRitual } from "../application/useCases/dailyRitualTrigger";

const COOKING_STORAGE_KEY = "juro_cooked_dishes_v1";

type CookedMap = Record<RecipeId, number>;

function createEmptyCooked(): CookedMap {
  const map = {} as CookedMap;
  for (const r of RECIPE_CATALOG) {
    map[r.id] = 0;
  }
  return map;
}

function loadCooked(): CookedMap {
  const fallback = createEmptyCooked();
  if (typeof window === "undefined" || typeof localStorage === "undefined") {
    return fallback;
  }
  try {
    const raw = localStorage.getItem(COOKING_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    for (const r of RECIPE_CATALOG) {
      const val = parsed[r.id];
      if (typeof val === "number" && Number.isFinite(val) && val > 0) {
        fallback[r.id] = Math.floor(val);
      }
    }
  } catch {
    // ignore storage errors
  }
  return fallback;
}

function saveCooked(data: CookedMap): void {
  if (typeof window === "undefined" || typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(COOKING_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage errors
  }
}

export function countAvailableCrop(seedId: string): number {
  const inv = useFarmStore.getState().cropInventory;
  let total = 0;
  for (const entry of Object.values(inv)) {
    if (entry.seedId === seedId) total += entry.count;
  }
  return total;
}

export function countAvailableFish(): number {
  const fish = useGameStore.getState().caughtFish;
  let total = 0;
  for (const entry of Object.values(fish)) {
    total += entry.count;
  }
  return total;
}

function consumeCrop(seedId: string, qty: number): boolean {
  return useFarmStore.getState().consumeCropForRecipe(seedId, qty);
}

const FISH_RARITY_ORDER: Record<FishRarity, number> = {
  Umum: 0,
  Langka: 1,
  "Sangat Langka": 2,
  Epik: 3,
  Legendaris: 4,
};

function consumeAnyFish(qty: number): boolean {
  const safeQty = Math.floor(qty);
  if (!Number.isFinite(safeQty) || safeQty <= 0) return false;
  if (countAvailableFish() < safeQty) return false;

  // Consume lowest-rarity and lowest-value fish first while preserving bestWeight records via gameStore.consumeFish
  const fishEntries = Object.entries(useGameStore.getState().caughtFish)
    .filter(([, entry]) => entry.count > 0)
    .sort(([idA], [idB]) => {
      const fishA = getFishById(idA);
      const fishB = getFishById(idB);
      const orderDiff =
        FISH_RARITY_ORDER[fishA?.rarity ?? "Umum"] -
        FISH_RARITY_ORDER[fishB?.rarity ?? "Umum"];
      if (orderDiff !== 0) return orderDiff;
      return (fishA?.sellPrice ?? 0) - (fishB?.sellPrice ?? 0);
    });

  let remaining = safeQty;
  for (const [id, entry] of fishEntries) {
    let available = entry.count;
    while (remaining > 0 && available > 0) {
      if (!useGameStore.getState().consumeFish(id)) break;
      remaining -= 1;
      available -= 1;
    }
    if (remaining <= 0) break;
  }

  return remaining === 0;
}

export interface CookRecipeOptions {
  extraPortions?: number;
  qualityLabel?: string;
}

export interface CookingState {
  cookedInventory: CookedMap;
  canCook: (recipeId: RecipeId) => boolean;
  cookRecipe: (recipeId: RecipeId, options?: CookRecipeOptions) => boolean;
  feedDishToJuro: (recipeId: RecipeId) => boolean;
  sellDish: (recipeId: RecipeId, qty?: number) => number;
  consumeDish: (recipeId: RecipeId, qty?: number) => boolean;
  consumeAnyDish: () => boolean;
  peekLowestValueOwnedDish: () => CookingRecipe | null;
  hydrateCooking: (raw: unknown) => void;
  resetCooking: () => void;
}

export const useCookingStore = create<CookingState>((set, get) => ({
  cookedInventory: loadCooked(),

  canCook: (recipeId) => {
    const recipe = getRecipeById(recipeId);
    if (!recipe) return false;
    return recipe.ingredients.every((ing) =>
      ing.kind === "any_fish"
        ? countAvailableFish() >= ing.qty
        : ing.seedId
        ? countAvailableCrop(ing.seedId) >= ing.qty
        : false
    );
  },

  cookRecipe: (recipeId, options) => {
    const recipe = getRecipeById(recipeId);
    if (!recipe || !get().canCook(recipeId)) return false;

    for (const ing of recipe.ingredients) {
      if (ing.kind === "any_fish") {
        if (!consumeAnyFish(ing.qty)) return false;
      } else if (ing.seedId) {
        if (!consumeCrop(ing.seedId, ing.qty)) return false;
      }
    }

    const rawExtra = Number.isFinite(options?.extraPortions) ? options!.extraPortions! : 0;
    const extraPortions = Math.max(0, Math.min(2, Math.floor(rawExtra)));
    const totalAdded = 1 + extraPortions;

    const next = {
      ...get().cookedInventory,
      [recipeId]: (get().cookedInventory[recipeId] ?? 0) + totalAdded,
    };
    saveCooked(next);
    set({ cookedInventory: next });

    recordActivityProgress("cook", 1, undefined, true);
    domainEvents.emit("dish:cooked", {
      recipeId,
      grade: options?.qualityLabel ?? "normal",
    });
    const qualitySuffix = options?.qualityLabel ? ` (${options.qualityLabel})` : "";
    const extraSuffix = extraPortions > 0 ? ` +${extraPortions} porsi ekstra` : "";
    recordUnifiedCareAction({
      actionType: "interaction",
      fallbackLogType: "interaction",
      description: `Memasak ${recipe.name}${qualitySuffix}${extraSuffix} di Api Unggun.`,
    });
    emitFeedback({
      text: extraPortions > 0 ? `${recipe.name} x${totalAdded}` : `${recipe.name}`,
      type: "affection",
      colorClass: "bg-amber-50 text-amber-800",
      iconType: "food",
    });
    farmAudio.levelUp();
    return true;
  },

  feedDishToJuro: (recipeId) => {
    const recipe = getRecipeById(recipeId);
    if (!recipe || (get().cookedInventory[recipeId] ?? 0) < 1) return false;
    if (isPetCurrentlyFull()) {
      triggerPetFullBelly();
      emitFeedback({
        text: "Perut Juro sudah penuh",
        type: "hunger",
        colorClass: "bg-[#FFF7ED] text-amber-800 dark:bg-[#29170C] dark:text-amber-300",
        iconType: "food",
      });
      return false;
    }

    const next = {
      ...get().cookedInventory,
      [recipeId]: get().cookedInventory[recipeId] - 1,
    };
    saveCooked(next);
    set({ cookedInventory: next });

    restorePetFromFood(recipe.hungerRestore, recipe.happinessRestore, recipe.xpReward);
    recordActivityProgress("feed", 1, undefined, true);
    triggerJuroDailyRitual("feed");
    recordUnifiedCareAction({
      actionType: "feed",
      fallbackLogType: "feed",
      description: `Memberikan ${recipe.name} hangat kepada Juro.`,
      statChanges: {
        hunger: recipe.hungerRestore,
        happiness: recipe.happinessRestore,
      },
    });
    emitFeedback({
      text: `+${recipe.hungerRestore} Kenyang`,
      type: "hunger",
      colorClass: "bg-[#FFF7ED] text-juro-orange",
      iconType: "food",
    });
    farmAudio.pop();
    return true;
  },

  sellDish: (recipeId, qty = 1) => {
    const recipe = getRecipeById(recipeId);
    const safeQty = Math.floor(qty);
    const owned = get().cookedInventory[recipeId] ?? 0;
    if (!recipe || safeQty <= 0 || owned < safeQty) return 0;

    const earned = recipe.sellPrice * safeQty;
    const next = {
      ...get().cookedInventory,
      [recipeId]: owned - safeQty,
    };
    saveCooked(next);
    set({ cookedInventory: next });

    earnCoins(earned, `sell_dish:${recipeId}`);
    recordUnifiedCareAction({
      actionType: "shop",
      fallbackLogType: "interaction",
      description: `Menjual ${safeQty}x ${recipe.name} (${earned} koin).`,
      statChanges: { coins: earned },
    });
    farmAudio.cash();
    return earned;
  },

  peekLowestValueOwnedDish: () => {
    const inv = get().cookedInventory;
    const owned = RECIPE_CATALOG.filter((r) => (inv[r.id] ?? 0) > 0).sort(
      (a, b) => a.sellPrice - b.sellPrice
    );
    return owned[0] ?? null;
  },

  consumeDish: (recipeId, qty = 1) => {
    const safeQty = Math.floor(qty);
    if (!Number.isFinite(safeQty) || safeQty <= 0) return false;
    const owned = get().cookedInventory[recipeId] ?? 0;
    if (owned < safeQty) return false;
    const next = {
      ...get().cookedInventory,
      [recipeId]: owned - safeQty,
    };
    saveCooked(next);
    set({ cookedInventory: next });
    return true;
  },

  consumeAnyDish: () => {
    const found = get().peekLowestValueOwnedDish();
    if (!found) return false;
    const next = {
      ...get().cookedInventory,
      [found.id]: get().cookedInventory[found.id] - 1,
    };
    saveCooked(next);
    set({ cookedInventory: next });
    return true;
  },

  hydrateCooking: (raw) => {
    const clean = sanitizeCookedInventory(raw);
    saveCooked(clean);
    set({ cookedInventory: clean });
  },

  resetCooking: () => {
    const empty = createEmptyCooked();
    saveCooked(empty);
    set({ cookedInventory: empty });
  },
}));
