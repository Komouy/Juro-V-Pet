import { getDirectFishBuyPrice, getFishById } from "../../engine/fishing/fishCatalog";
import { canAfford, parseStrictPositiveInt, toPositiveInt } from "../../domain/validators/economyValidators";
import {
  emitCoinEarned,
  type CaughtFishRecord,
  type FishingSlice,
  type GameSliceCreator,
} from "./types";

export const createFishingSlice: GameSliceCreator<FishingSlice> = (set, get) => ({
  caughtFish: {},

  addCaughtFish: (fishId, weightKg) => {
    const fish = getFishById(fishId);
    if (!fish || !Number.isFinite(weightKg) || weightKg <= 0) return false;

    const cleanWeight = Math.round(weightKg * 10) / 10;
    const firstFishingSkinId = "cat-cream-cake";
    const shouldGrantSkin = !get().unlockedSkins.includes(firstFishingSkinId);

    set((s) => {
      const prev = s.caughtFish[fishId];
      return {
        caughtFish: {
          ...s.caughtFish,
          [fishId]: {
            count: (prev?.count ?? 0) + 1,
            bestWeight: Math.max(prev?.bestWeight ?? 0, cleanWeight),
          },
        },
        ...(shouldGrantSkin && !s.unlockedSkins.includes(firstFishingSkinId)
          ? { unlockedSkins: [...s.unlockedSkins, firstFishingSkinId] }
          : {}),
      };
    });
    return true;
  },

  buyFish: (fishId, quantity = 1) => {
    const qty = parseStrictPositiveInt(quantity);
    if (qty === null) return false;

    const fish = getFishById(fishId);
    const unitPrice = getDirectFishBuyPrice(fishId);
    if (!fish || unitPrice === null) return false;

    const state = get();
    const totalCost = unitPrice * qty;
    if (!canAfford(state.coins, totalCost)) return false;

    set((s) => {
      const prev = s.caughtFish[fishId];
      return {
        coins: s.coins - totalCost,
        caughtFish: {
          ...s.caughtFish,
          [fishId]: {
            count: (prev?.count ?? 0) + qty,
            bestWeight: prev?.bestWeight ?? 0,
          },
        },
      };
    });
    return true;
  },

  consumeFish: (fishId) => {
    const state = get();
    const rec = state.caughtFish[fishId];
    if (!rec || rec.count <= 0) return false;

    set((s) => {
      const cur = s.caughtFish[fishId];
      if (!cur || cur.count <= 0) return s;
      return {
        caughtFish: {
          ...s.caughtFish,
          [fishId]: {
            count: Math.max(0, cur.count - 1),
            bestWeight: cur.bestWeight,
          },
        },
      };
    });
    return true;
  },

  sellFish: (fishId, amount = 1) => {
    const requested = toPositiveInt(amount);
    if (requested <= 0) return 0;

    const fish = getFishById(fishId);
    if (!fish) return 0;

    const state = get();
    const rec = state.caughtFish[fishId];
    const owned = rec?.count ?? 0;
    const sellQty = Math.min(owned, requested);
    if (sellQty <= 0) return 0;

    const earned = sellQty * fish.sellPrice;
    set((s) => {
      const cur = s.caughtFish[fishId];
      return {
        coins: s.coins + earned,
        caughtFish: {
          ...s.caughtFish,
          [fishId]: {
            count: Math.max(0, (cur?.count ?? 0) - sellQty),
            bestWeight: cur?.bestWeight ?? 0,
          },
        },
      };
    });
    emitCoinEarned(earned);
    return earned;
  },

  sellAllFish: () => {
    const state = get();
    let totalEarned = 0;
    const nextCaught: Record<string, CaughtFishRecord> = {};

    for (const [id, rec] of Object.entries(state.caughtFish)) {
      const fish = getFishById(id);
      if (fish && rec && rec.count > 0) {
        totalEarned += rec.count * fish.sellPrice;
        nextCaught[id] = { count: 0, bestWeight: rec.bestWeight };
      } else if (rec) {
        nextCaught[id] = { ...rec };
      }
    }

    if (totalEarned <= 0) return 0;

    set((s) => ({
      coins: s.coins + totalEarned,
      caughtFish: nextCaught,
    }));
    emitCoinEarned(totalEarned);
    return totalEarned;
  },
});
