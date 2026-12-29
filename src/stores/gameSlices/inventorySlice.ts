import {
  DEFAULT_FOOD_INVENTORY,
  DEFAULT_OWNED_TOYS,
  DEFAULT_POTION_INVENTORY,
  SHOP_FOODS,
  SHOP_TOYS,
  getPotionById,
} from "../../data/economyCatalog";
import { canAfford, parseStrictPositiveInt } from "../../domain/validators/economyValidators";
import type { GameSliceCreator, InventorySlice } from "./types";

export const createInventorySlice: GameSliceCreator<InventorySlice> = (set, get) => ({
  foodInventory: { ...DEFAULT_FOOD_INVENTORY },
  potionInventory: { ...DEFAULT_POTION_INVENTORY },
  ownedToys: [...DEFAULT_OWNED_TOYS],

  buyFood: (foodId, quantity = 1) => {
    const qty = parseStrictPositiveInt(quantity);
    if (qty === null) return false;
    const item = SHOP_FOODS.find((f) => f.id === foodId);
    if (!item) return false;

    const totalCost = item.price * qty;
    const state = get();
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
