import { create, type StoreApi, type UseBoundStore } from "zustand";
import {
  findMilestoneTier,
  type MilestoneCategoryId,
} from "../data/valleyMilestonesCatalog";
import { useGameStore } from "./gameStore";
import { usePetStore } from "./petStore";
import { useCaregiverStore, triggerDebouncedPetSync } from "./caregiverStore";
import { useFloatingFeedbackStore } from "./floatingFeedbackStore";
import { soundEffects } from "../engine/audio/soundEffects";

const MILESTONE_STORAGE_KEY = "juro_valley_milestones_v1";

export type MilestoneCounters = Record<MilestoneCategoryId, number>;

interface StoredMilestoneData {
  localCounters: MilestoneCounters;
  partnerCounters: MilestoneCounters;
  claimedTierIds: string[];
}

const EMPTY_COUNTERS: MilestoneCounters = {
  care: 0,
  fish: 0,
  crystal: 0,
  cook: 0,
  coins: 0,
};

function sanitizeCounters(input: Partial<MilestoneCounters> | undefined): MilestoneCounters {
  return {
    care: Math.max(0, Math.floor(Number(input?.care ?? 0) || 0)),
    fish: Math.max(0, Math.floor(Number(input?.fish ?? 0) || 0)),
    crystal: Math.max(0, Math.floor(Number(input?.crystal ?? 0) || 0)),
    cook: Math.max(0, Math.floor(Number(input?.cook ?? 0) || 0)),
    coins: Math.max(0, Math.floor(Number(input?.coins ?? 0) || 0)),
  };
}

function loadStoredMilestoneData(): StoredMilestoneData {
  const fallback: StoredMilestoneData = {
    localCounters: { ...EMPTY_COUNTERS },
    partnerCounters: { ...EMPTY_COUNTERS },
    claimedTierIds: [],
  };

  if (typeof window === "undefined" || typeof localStorage === "undefined") {
    return fallback;
  }

  try {
    const raw = localStorage.getItem(MILESTONE_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<StoredMilestoneData>;
    return {
      localCounters: sanitizeCounters(parsed.localCounters),
      partnerCounters: sanitizeCounters(parsed.partnerCounters),
      claimedTierIds: Array.isArray(parsed.claimedTierIds)
        ? parsed.claimedTierIds.filter((id): id is string => typeof id === "string")
        : [],
    };
  } catch {
    return fallback;
  }
}

function saveStoredMilestoneData(data: StoredMilestoneData): void {
  if (typeof window === "undefined" || typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(MILESTONE_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Abaikan error penyimpanan
  }
}

export function mapActivityToMilestoneCategory(
  targetType: string
): MilestoneCategoryId | null {
  switch (targetType) {
    case "care":
    case "feed":
    case "food":
    case "bath":
    case "trampoline":
    case "toy":
    case "play":
    case "bench":
    case "sleep":
      return "care";
    case "fish":
    case "fishing":
      return "fish";
    case "mining":
    case "mining_crystal":
    case "crystal":
      return "crystal";
    case "cook":
    case "cooking":
    case "campfire":
      return "cook";
    case "earn_coins":
    case "coins":
      return "coins";
    default:
      return null;
  }
}

export interface MilestoneState {
  localCounters: MilestoneCounters;
  partnerCounters: MilestoneCounters;
  claimedTierIds: string[];

  recordActivity: (targetType: string, amount?: number) => void;
  mergePartnerCounters: (incoming: Partial<MilestoneCounters>) => void;
  mergeClaimedTiers: (incomingIds: unknown) => void;
  getCombinedCount: (category: MilestoneCategoryId) => number;
  claimTier: (tierId: string) => boolean;
  resetMilestones: () => void;
}

const initial = loadStoredMilestoneData();

export const useMilestoneStore: UseBoundStore<StoreApi<MilestoneState>> = create<MilestoneState>(
  (set, get) => ({
  localCounters: initial.localCounters,
  partnerCounters: initial.partnerCounters,
  claimedTierIds: initial.claimedTierIds,

  recordActivity: (targetType, amount = 1) => {
    const category = mapActivityToMilestoneCategory(targetType);
    if (!category || !Number.isFinite(amount) || amount <= 0) return;

    const { localCounters, partnerCounters, claimedTierIds } = get();

    const nextLocal: MilestoneCounters = {
      ...localCounters,
      [category]: localCounters[category] + Math.floor(amount),
    };

    const nextData: StoredMilestoneData = {
      localCounters: nextLocal,
      partnerCounters,
      claimedTierIds,
    };

    saveStoredMilestoneData(nextData);
    set({
      localCounters: nextLocal,
    });
    if (useCaregiverStore.getState().activeRoomCode) {
      triggerDebouncedPetSync();
    }
  },

  mergePartnerCounters: (incoming) => {
    const { localCounters, partnerCounters, claimedTierIds } = get();
    const clean = sanitizeCounters(incoming);
    const merged: MilestoneCounters = {
      care: Math.max(partnerCounters.care, clean.care),
      fish: Math.max(partnerCounters.fish, clean.fish),
      crystal: Math.max(partnerCounters.crystal, clean.crystal),
      cook: Math.max(partnerCounters.cook, clean.cook),
      coins: Math.max(partnerCounters.coins, clean.coins),
    };

    const nextData: StoredMilestoneData = {
      localCounters,
      partnerCounters: merged,
      claimedTierIds,
    };

    saveStoredMilestoneData(nextData);
    set({ partnerCounters: merged });
  },

  mergeClaimedTiers: (incomingIds) => {
    if (!Array.isArray(incomingIds)) return;
    const valid = incomingIds.filter((id): id is string => typeof id === "string" && id.length > 0);
    if (valid.length === 0) return;

    const { localCounters, partnerCounters, claimedTierIds } = get();
    const merged = Array.from(new Set([...claimedTierIds, ...valid]));
    if (merged.length === claimedTierIds.length) return;

    saveStoredMilestoneData({
      localCounters,
      partnerCounters,
      claimedTierIds: merged,
    });
    set({ claimedTierIds: merged });
  },

  getCombinedCount: (category) => {
    const { localCounters, partnerCounters } = get();
    const isPaired = Boolean(useCaregiverStore.getState().activeRoomCode);
    return localCounters[category] + (isPaired ? partnerCounters[category] : 0);
  },

  claimTier: (tierId) => {
    const tier = findMilestoneTier(tierId);
    if (!tier) return false;

    const { localCounters, partnerCounters, claimedTierIds } = get();
    if (claimedTierIds.includes(tierId)) return false;

    const currentTotal = get().getCombinedCount(tier.trackId);
    if (currentTotal < tier.target) return false;

    const nextClaimed = [...claimedTierIds, tierId];
    saveStoredMilestoneData({
      localCounters,
      partnerCounters,
      claimedTierIds: nextClaimed,
    });

    set({ claimedTierIds: nextClaimed });

    if (tier.reward.coins > 0) {
      useGameStore.getState().addCoins(tier.reward.coins, false);
    }

    if (tier.reward.crystal) {
      const { id, amount } = tier.reward.crystal;
      useGameStore.setState((s) => ({
        crystals: {
          ...s.crystals,
          [id]: (s.crystals[id] ?? 0) + amount,
        },
      }));
    }

    if (tier.reward.affection && tier.reward.affection > 0) {
      usePetStore.setState((s) => ({
        affection: Math.min(100, s.affection + (tier.reward.affection ?? 0)),
      }));
    }

    const logText = `Mencapai Tonggak Lembah dan mengklaim hadiah ${tier.reward.coins} koin.`;
    useGameStore.getState().addLog("interaction", logText);
    useCaregiverStore.getState().recordAction("interaction", logText, {
      coins: tier.reward.coins,
    });

    useFloatingFeedbackStore.getState().triggerFeedback({
      text: `+${tier.reward.coins} Koin`,
      type: "coins",
      colorClass: "bg-[#FEFCE8] text-amber-600 dark:bg-[#451A03] dark:text-amber-300",
      iconType: "coin",
    });

    soundEffects.playLevelUp();
    return true;
  },

  resetMilestones: () => {
    const empty: StoredMilestoneData = {
      localCounters: { ...EMPTY_COUNTERS },
      partnerCounters: { ...EMPTY_COUNTERS },
      claimedTierIds: [],
    };
    saveStoredMilestoneData(empty);
    set(empty);
  },
}));
