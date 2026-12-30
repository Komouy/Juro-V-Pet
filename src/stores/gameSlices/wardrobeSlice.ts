import {
  DEFAULT_UNLOCKED_HATS,
  DEFAULT_UNLOCKED_SKINS,
  HAT_CATALOG,
  SKIN_CATALOG,
} from "../../data/economyCatalog";
import type { GameSliceCreator, WardrobeSlice } from "./types";

export const createWardrobeSlice: GameSliceCreator<WardrobeSlice> = (set, get) => ({
  unlockedSkins: [...DEFAULT_UNLOCKED_SKINS],
  activeSkin: "classic-orange",
  unlockedHats: [...DEFAULT_UNLOCKED_HATS],
  activeHat: "hat-none",
  claimedEvolutionRewards: [],

  unlockSkin: (skinId) => {
    const skin = SKIN_CATALOG.find((s) => s.id === skinId);
    if (!skin) return false;

    const state = get();
    if (state.unlockedSkins.includes(skinId)) return false;

    if ((skin.isEvolutionReward || skin.isFishingReward) && !skin.crystalCost) return false;

    if (skin.crystalCost) {
      const { crystalId, amount } = skin.crystalCost;
      const owned = state.crystals[crystalId] ?? 0;
      if (owned < amount) return false;

      set((s) => ({
        crystals: {
          ...s.crystals,
          [crystalId]: Math.max(0, (s.crystals[crystalId] ?? 0) - amount),
        },
        unlockedSkins: [...s.unlockedSkins, skinId],
        activeSkin: skinId,
        activeHat: "hat-none",
      }));
      return true;
    }

    set((s) => ({
      unlockedSkins: [...s.unlockedSkins, skinId],
      activeSkin: skinId,
      activeHat: "hat-none",
    }));
    return true;
  },

  equipSkin: (skinId) => {
    const state = get();
    if (!state.unlockedSkins.includes(skinId)) return false;
    set({
      activeSkin: skinId,
      activeHat: "hat-none",
    });
    return true;
  },

  unlockHat: (hatId) => {
    const hat = HAT_CATALOG.find((h) => h.id === hatId);
    if (!hat) return false;

    const state = get();
    if ((state.warungLevel ?? 1) < (hat.requiredWarungLevel ?? 1)) return false;
    if (state.unlockedHats.includes(hatId)) return false;

    if (state.coins < hat.price) return false;

    const activeSkinInfo = SKIN_CATALOG.find((s) => s.id === state.activeSkin);
    const shouldResetCostumeSkin = hatId !== "hat-none" && Boolean(activeSkinInfo?.hidesHat);

    if (hat.crystalCost) {
      const { crystalId, amount } = hat.crystalCost;
      const owned = state.crystals[crystalId] ?? 0;
      if (owned < amount) return false;

      set((s) => ({
        coins: s.coins - hat.price,
        crystals: {
          ...s.crystals,
          [crystalId]: Math.max(0, (s.crystals[crystalId] ?? 0) - amount),
        },
        unlockedHats: [...s.unlockedHats, hatId],
        activeHat: hatId,
        ...(shouldResetCostumeSkin ? { activeSkin: "classic-orange" } : {}),
      }));
      return true;
    }

    set((s) => ({
      coins: s.coins - hat.price,
      unlockedHats: [...s.unlockedHats, hatId],
      activeHat: hatId,
      ...(shouldResetCostumeSkin ? { activeSkin: "classic-orange" } : {}),
    }));
    return true;
  },

  equipHat: (hatId) => {
    const state = get();
    if (!state.unlockedHats.includes(hatId)) return false;
    const activeSkinInfo = SKIN_CATALOG.find((s) => s.id === state.activeSkin);
    const shouldResetCostumeSkin = hatId !== "hat-none" && Boolean(activeSkinInfo?.hidesHat);
    set({
      activeHat: hatId,
      ...(shouldResetCostumeSkin ? { activeSkin: "classic-orange" } : {}),
    });
    return true;
  },

  claimEvolutionReward: (stage, currentLevel) => {
    const state = get();
    if (state.claimedEvolutionRewards.includes(stage)) {
      return { success: false, message: "Hadiah evolusi tahap ini sudah diklaim sebelumnya." };
    }

    if (stage === 2) {
      if (currentLevel < 5) {
        return { success: false, message: "Juro belum mencapai Level 5 untuk membuka hadiah ini." };
      }
      const newSkinId = "sakura-petal";
      const nextSkins = state.unlockedSkins.includes(newSkinId)
        ? state.unlockedSkins
        : [...state.unlockedSkins, newSkinId];
      set({
        coins: state.coins + 250,
        unlockedSkins: nextSkins,
        claimedEvolutionRewards: [...state.claimedEvolutionRewards, 2],
      });
      get().addLog("interaction", "Mengklaim hadiah evolusi tahap 2: Warna Sakura Lembut dan 250 Koin.");
      return { success: true, message: "Berhasil mengklaim Warna Sakura Lembut dan 250 Koin!" };
    }

    if (stage === 3) {
      if (currentLevel < 10) {
        return { success: false, message: "Juro belum mencapai Level 10 untuk membuka hadiah ini." };
      }
      const newHatId = "hat-crown";
      const nextHats = state.unlockedHats.includes(newHatId)
        ? state.unlockedHats
        : [...state.unlockedHats, newHatId];
      const prevAmethyst = state.crystals["amethyst"] ?? 0;
      set({
        coins: state.coins + 500,
        crystals: {
          ...state.crystals,
          amethyst: prevAmethyst + 2,
        },
        unlockedHats: nextHats,
        claimedEvolutionRewards: [...state.claimedEvolutionRewards, 3],
      });
      get().addLog(
        "interaction",
        "Mengklaim hadiah evolusi tahap 3: Topi Mahkota Mulia, 2 Kristal Ametis, dan 500 Koin."
      );
      return {
        success: true,
        message: "Berhasil mengklaim Topi Mahkota Mulia, 2 Kristal Ametis, dan 500 Koin!",
      };
    }

    return { success: false, message: "Tahap evolusi tidak valid." };
  },
});
