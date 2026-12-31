import { create } from "zustand";
import {
  RECIPE_CATALOG,
  getRecipeById,
  type CookingRecipe,
  type PangsitCookMethod,
  type RecipeId,
} from "../data/recipeCatalog";
import { getPangsitTier, type PangsitShopLevel } from "../data/pangsitUpgradeCatalog";
import { getPangsitCustomerById } from "../data/pangsitCustomerCatalog";
import { sanitizeCookedInventory } from "../domain/validators/saveSanitizers";
import { useFarmStore } from "./farmStore";
import { useGameStore } from "./gameStore";
import { usePersonalityStore } from "./personalityStore";
import { useSocialRitualStore } from "./socialRitualStore";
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

export function countAvailablePantry(pantryId: string): number {
  return useGameStore.getState().pantryInventory?.[pantryId] ?? 0;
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

/**
 * Permanently consumes committed Toko Pangsit ingredient keys when discarding dough,
 * chopped ingredients, or failed pangsit into the 3D Trash Bin (no free recycling).
 */
export function consumePangsitIngredientKeys(keys: readonly string[]): void {
  const uniqueKeys = new Set(keys);
  for (const key of uniqueKeys) {
    if (key.startsWith("pantry:")) {
      const pantryId = key.slice("pantry:".length);
      useGameStore.getState().consumePantryItem(pantryId, 1);
    } else if (key.startsWith("crop:")) {
      const seedId = key.slice("crop:".length);
      consumeCrop(seedId, 1);
    } else if (key === "fish:any") {
      consumeAnyFish(1);
    }
  }
}

export interface CookRecipeOptions {
  extraPortions?: number;
  qualityLabel?: string;
}

export type PangsitCookQuality = "perfect" | "normal" | "poor";

export interface ServePangsitOrderInput {
  recipeId: RecipeId;
  customerId: string;
  method: PangsitCookMethod;
  expectedMethod?: PangsitCookMethod;
  quality: PangsitCookQuality;
  pangsitLevel?: PangsitShopLevel;
  ingredientsAlreadyConsumed?: boolean;
}

export interface ServePangsitOrderResult {
  ok: boolean;
  coinsEarned: number;
  baseCoins: number;
  tipCoins: number;
  affinityLeveledUp: boolean;
  affinityTitle: string | null;
  unlockedSecretRecipeId: RecipeId | null;
}

export interface CookingState {
  cookedInventory: CookedMap;
  canCook: (recipeId: RecipeId) => boolean;
  consumePangsitIngredients: (recipeId: RecipeId) => boolean;
  cookRecipe: (recipeId: RecipeId, options?: CookRecipeOptions) => boolean;
  cookPangsitForJuro: (
    recipeId: RecipeId,
    quality: PangsitCookQuality,
    ingredientsAlreadyConsumed?: boolean
  ) => { ok: boolean; portionsAdded: number };
  servePangsitOrder: (input: ServePangsitOrderInput) => ServePangsitOrderResult;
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
    if (recipe.cookingMethod === "pangsit-pot" && recipe.pantrySteps?.length) {
      const hasPantry = recipe.pantrySteps.every((pid) => countAvailablePantry(pid) >= 1);
      if (!hasPantry) return false;
    }
    return recipe.ingredients.every((ing) =>
      ing.kind === "any_fish"
        ? countAvailableFish() >= ing.qty
        : ing.seedId
        ? countAvailableCrop(ing.seedId) >= ing.qty
        : false
    );
  },

  consumePangsitIngredients: (recipeId) => {
    const recipe = getRecipeById(recipeId);
    if (!recipe || recipe.cookingMethod !== "pangsit-pot") return false;
    if (!get().canCook(recipeId)) return false;

    if (recipe.pantrySteps?.length) {
      for (const pid of recipe.pantrySteps) {
        if (!useGameStore.getState().consumePantryItem(pid, 1)) return false;
      }
    }

    for (const ing of recipe.ingredients) {
      if (ing.kind === "any_fish") {
        if (!consumeAnyFish(ing.qty)) return false;
      } else if (ing.seedId) {
        if (!consumeCrop(ing.seedId, ing.qty)) return false;
      }
    }
    return true;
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
    const qualitySuffix = options?.qualityLabel ? ` kualitas ${options.qualityLabel}` : "";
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

  cookPangsitForJuro: (recipeId, quality, ingredientsAlreadyConsumed = false) => {
    const recipe = getRecipeById(recipeId);
    if (!recipe || recipe.cookingMethod !== "pangsit-pot") {
      return { ok: false, portionsAdded: 0 };
    }
    if (!ingredientsAlreadyConsumed) {
      if (!get().consumePangsitIngredients(recipeId)) {
        return { ok: false, portionsAdded: 0 };
      }
    }

    const portionsAdded = quality === "perfect" ? 2 : 1;
    const next = {
      ...get().cookedInventory,
      [recipeId]: (get().cookedInventory[recipeId] ?? 0) + portionsAdded,
    };
    saveCooked(next);
    set({ cookedInventory: next });

    const qualityLabel =
      quality === "perfect" ? "Sempurna" : quality === "normal" ? "Matang" : "Kurang Sempurna";

    recordActivityProgress("cook", 1, undefined, true);
    domainEvents.emit("dish:cooked", {
      recipeId,
      grade: quality,
    });
    recordUnifiedCareAction({
      actionType: "interaction",
      fallbackLogType: "interaction",
      description: `Memasak ${recipe.name} kualitas ${qualityLabel} untuk Juro di Toko Pangsit.`,
    });
    emitFeedback({
      text: portionsAdded > 1 ? `${recipe.name} x${portionsAdded}` : recipe.name,
      type: "affection",
      colorClass: "bg-amber-50 text-amber-800",
      iconType: "food",
    });
    farmAudio.levelUp();
    return { ok: true, portionsAdded };
  },

  servePangsitOrder: (input) => {
    const {
      recipeId,
      customerId,
      method,
      quality,
      ingredientsAlreadyConsumed = false,
    } = input;

    const recipe = getRecipeById(recipeId);
    if (!recipe || recipe.cookingMethod !== "pangsit-pot") {
      return {
        ok: false,
        coinsEarned: 0,
        baseCoins: 0,
        tipCoins: 0,
        affinityLeveledUp: false,
        affinityTitle: null,
        unlockedSecretRecipeId: null,
      };
    }

    if (!ingredientsAlreadyConsumed) {
      if (!get().consumePangsitIngredients(recipeId)) {
        return {
          ok: false,
          coinsEarned: 0,
          baseCoins: 0,
          tipCoins: 0,
          affinityLeveledUp: false,
          affinityTitle: null,
          unlockedSecretRecipeId: null,
        };
      }
    }

    const level = input.pangsitLevel ?? useGameStore.getState().pangsitLevel ?? 1;
    const tierSpec = getPangsitTier(level);
    const customer = getPangsitCustomerById(customerId);
    const socialStore = useSocialRitualStore.getState();
    const affinityBefore = socialStore.getPangsitCustomerAffinityTier(customerId);

    const targetMethod = input.expectedMethod ?? recipe.pangsitMethod;
    const methodMatched = !targetMethod || targetMethod === method;
    let baseCoins = recipe.sellPrice;
    let tipCoins = 0;

    if (quality === "poor") {
      baseCoins = Math.max(10, Math.round(recipe.sellPrice * 0.5));
      tipCoins = 0;
    } else {
      const levelTip = Math.round(recipe.sellPrice * (tierSpec.tipBonusPct / 100));
      const customerFactor = customer?.tipMultiplier ?? 1;
      const qualityTip =
        quality === "perfect"
          ? Math.round(recipe.sellPrice * 0.12 * customerFactor) + affinityBefore.bonusTipCoins
          : Math.round(recipe.sellPrice * 0.05 * customerFactor) +
            Math.round(affinityBefore.bonusTipCoins * 0.5);
      tipCoins = methodMatched ? levelTip + qualityTip : Math.round((levelTip + qualityTip) * 0.35);
    }

    const coinsEarned = baseCoins + tipCoins;
    earnCoins(coinsEarned, `pangsit_serve:${recipeId}`);

    const affinityOutcome = socialStore.recordPangsitCustomerServed(
      customerId,
      quality === "perfect"
    );

    recordActivityProgress("cook", 1, undefined, true);
    domainEvents.emit("pangsit:served", {
      recipeId,
      customerId,
      method,
      quality,
      coinsEarned,
    });

    const customerName = customer?.name ?? "Pelanggan";
    const methodText = method === "boil" ? "kuah" : "goreng";
    const qualityText =
      quality === "perfect"
        ? "sempurna"
        : quality === "normal"
        ? "matang"
        : "kurang sempurna";

    recordUnifiedCareAction({
      actionType: "shop",
      fallbackLogType: "interaction",
      description: `Menyajikan ${recipe.name} ${methodText} ${qualityText} untuk ${customerName} senilai ${coinsEarned} koin.`,
      statChanges: { coins: coinsEarned },
    });

    // Fase 6: catat memori episodik kategori "pangsit" pada momen penting
    const personality = usePersonalityStore.getState();
    if (affinityOutcome.newlyUnlockedSecretRecipeId) {
      personality.recordMoment(
        `${customerName} membagikan resep rahasia kedai pangsit karena sangat puas.`,
        "pangsit"
      );
    } else if (affinityOutcome.leveledUp) {
      personality.recordMoment(
        `${customerName} kini menjadi ${affinityOutcome.tier.title} di Toko Pangsit.`,
        "pangsit"
      );
    } else if (affinityOutcome.stat.servedCount === 1 || quality === "perfect") {
      personality.recordMoment(
        `Berhasil menyajikan ${recipe.name} kualitas ${qualityText} untuk ${customerName} di Toko Pangsit.`,
        "pangsit"
      );
    }

    emitFeedback({
      text: `+${coinsEarned} Koin`,
      type: "affection",
      colorClass: "bg-amber-50 text-amber-800",
      iconType: "food",
    });
    farmAudio.cash();

    return {
      ok: true,
      coinsEarned,
      baseCoins,
      tipCoins,
      affinityLeveledUp: affinityOutcome.leveledUp,
      affinityTitle: affinityOutcome.leveledUp ? affinityOutcome.tier.title : null,
      unlockedSecretRecipeId: affinityOutcome.newlyUnlockedSecretRecipeId,
    };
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
      description: `Menjual ${safeQty}x ${recipe.name} senilai ${earned} koin.`,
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
