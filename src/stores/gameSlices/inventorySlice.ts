import {
  DEFAULT_FOOD_INVENTORY,
  DEFAULT_OWNED_TOYS,
  DEFAULT_POTION_INVENTORY,
  SHOP_FOODS,
  SHOP_TOYS,
  getPotionById,
} from "../../data/economyCatalog";
import { canAfford, parseStrictPositiveInt } from "../../domain/validators/economyValidators";
import {
  getEffectiveConsumablePrice,
  sanitizeWarungLevel,
} from "../../domain/economy/warungUpgrades";
import type { GameSliceCreator, InventorySlice } from "./types";

export const createInventorySlice: GameSliceCreator<InventorySlice> = (set, get) => ({
  foodInventory: { ...DEFAULT_FOOD_INVENTORY },
  potionInventory: { ...DEFAULT_POTION_INVENTORY },
  ownedToys: [...DEFAULT_OWNED_TOYS],
  warungLevel: 1,

  setWarungLevel: (level) => set({ warungLevel: sanitizeWarungLevel(level) }),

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
    if ((state.warungLevel ?? 1) < (potion.requiredWarungLevel ?? 1)) return false;
    const effectivePrice = getEffectiveConsumablePrice(potion.price, state.warungLevel);
    if (!canAfford(state.coins, effectivePrice)) return false;

    set((s) => ({
      coins: s.coins - effectivePrice,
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
