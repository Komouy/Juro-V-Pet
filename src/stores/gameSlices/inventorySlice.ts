import {
  DEFAULT_FOOD_INVENTORY,
  DEFAULT_OWNED_TOYS,
  DEFAULT_PANTRY_INVENTORY,
  DEFAULT_POTION_INVENTORY,
  SHOP_FOODS,
  SHOP_TOYS,
  getPantryItemById,
  getPotionById,
} from "../../data/economyCatalog";
import { canAfford, parseStrictPositiveInt } from "../../domain/validators/economyValidators";
import {
  getEffectiveConsumablePrice,
  sanitizeWarungLevel,
} from "../../domain/economy/warungUpgrades";
import {
  evaluatePangsitUpgrade,
  sanitizePangsitLevel,
} from "../../data/pangsitUpgradeCatalog";
import type { GameSliceCreator, InventorySlice } from "./types";

export const createInventorySlice: GameSliceCreator<InventorySlice> = (set, get) => ({
  foodInventory: { ...DEFAULT_FOOD_INVENTORY },
  potionInventory: { ...DEFAULT_POTION_INVENTORY },
  pantryInventory: { ...DEFAULT_PANTRY_INVENTORY },
  ownedToys: [...DEFAULT_OWNED_TOYS],
  warungLevel: 1,
  pangsitLevel: 1,

  setWarungLevel: (level) => set({ warungLevel: sanitizeWarungLevel(level) }),

  setPangsitLevel: (level) => set({ pangsitLevel: sanitizePangsitLevel(level) }),

  upgradePangsitShop: () => {
    const state = get();
    const evaluation = evaluatePangsitUpgrade(state.pangsitLevel ?? 1, state.coins);
    if (!evaluation.nextTier) {
      return { ok: false, reason: "max" as const };
    }
    if (!evaluation.canUpgrade) {
      return { ok: false, reason: "coins" as const };
    }

    const nextLevel = evaluation.nextTier.level;
    const cost = evaluation.nextTier.coinCost;
    let applied = false;
    set((s) => {
      if (sanitizePangsitLevel(s.pangsitLevel) !== evaluation.currentTier.level || s.coins < cost) {
        return s;
      }
      applied = true;
      return {
        coins: Math.max(0, s.coins - cost),
        pangsitLevel: nextLevel,
      };
    });
    if (!applied) {
      return { ok: false, reason: "coins" as const };
    }
    return { ok: true, newLevel: nextLevel, cost };
  },

  buyFood: (foodId, quantity = 1) => {
    const qty = parseStrictPositiveInt(quantity);
    if (qty === null) return false;
    const item = SHOP_FOODS.find((f) => f.id === foodId);
    if (!item) return false;

    const state = get();
    if ((state.warungLevel ?? 1) < (item.requiredWarungLevel ?? 1)) return false;
    const unitPrice = getEffectiveConsumablePrice(item.price, state.warungLevel);
    const totalCost = unitPrice * qty;
    if (!canAfford(state.coins, totalCost)) return false;

    set((s) => ({
      coins: s.coins - totalCost,
      foodInventory: {
        ...s.foodInventory,
        [foodId]: (s.foodInventory[foodId] ?? 0) + qty,
      },
    }));
    return true;
  },

  consumeFood: (foodId) => {
    const state = get();
    const currentStock = state.foodInventory[foodId] ?? 0;
    if (currentStock <= 0) return false;

    set((s) => ({
      foodInventory: {
        ...s.foodInventory,
        [foodId]: Math.max(0, (s.foodInventory[foodId] ?? 0) - 1),
      },
    }));
    return true;
  },

  buyPantryItem: (pantryId, quantity = 1) => {
    const qty = parseStrictPositiveInt(quantity);
    if (qty === null) return false;
    const item = getPantryItemById(pantryId);
    if (!item) return false;

    const state = get();
    if ((state.warungLevel ?? 1) < (item.requiredWarungLevel ?? 1)) return false;
    const unitPrice = getEffectiveConsumablePrice(item.price, state.warungLevel);
    const totalCost = unitPrice * qty;
    if (!canAfford(state.coins, totalCost)) return false;

    set((s) => ({
      coins: s.coins - totalCost,
      pantryInventory: {
        ...s.pantryInventory,
        [pantryId]: (s.pantryInventory[pantryId] ?? 0) + qty,
      },
    }));
    return true;
  },

  consumePantryItem: (pantryId, quantity = 1) => {
    const qty = parseStrictPositiveInt(quantity);
    if (qty === null) return false;
    if (!getPantryItemById(pantryId)) return false;

    const state = get();
    const currentStock = state.pantryInventory[pantryId] ?? 0;
    if (currentStock < qty) return false;

    set((s) => ({
      pantryInventory: {
        ...s.pantryInventory,
        [pantryId]: Math.max(0, (s.pantryInventory[pantryId] ?? 0) - qty),
      },
    }));
    return true;
  },

  buyToy: (toyId) => {
    const toy = SHOP_TOYS.find((t) => t.id === toyId);
    if (!toy) return false;

    const state = get();
    if ((state.warungLevel ?? 1) < (toy.requiredWarungLevel ?? 1)) return false;
    if (state.ownedToys.includes(toyId)) return false;
    if (state.coins < toy.price) return false;

    set((s) => ({
      coins: s.coins - toy.price,
      ownedToys: [...s.ownedToys, toyId],
    }));
    return true;
  },

  buyPotion: (potionId) => {
    const potion = getPotionById(potionId);
    if (!potion) return false;
    const state = get();
    if (!canAfford(state.coins, potion.price)) return false;

    set((s) => ({
      coins: s.coins - potion.price,
      potionInventory: {
        ...s.potionInventory,
        [potionId]: (s.potionInventory[potionId] ?? 0) + 1,
      },
    }));
    return true;
  },

  consumePotion: (potionId) => {
    const potion = getPotionById(potionId);
    if (!potion) return false;
    const state = get();
    const qty = state.potionInventory[potionId] ?? 0;
    if (qty <= 0) return false;

    set((s) => ({
      potionInventory: {
        ...s.potionInventory,
        [potionId]: Math.max(0, (s.potionInventory[potionId] ?? 0) - 1),
      },
    }));
    return true;
  },
});
