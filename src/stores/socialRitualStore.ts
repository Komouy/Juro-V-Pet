import { create, type StoreApi, type UseBoundStore } from "zustand";
import {
  DAILY_WISH_CATALOG,
  FULL_RITUAL_BONUS_AFFECTION,
  FULL_RITUAL_BONUS_COINS,
  FULL_RITUAL_BONUS_XP,
  RITUAL_STEPS,
  type DailyWishTrigger,
  type RitualStepId,
} from "../data/dailyRitualCatalog";
import { getLocalDateKey } from "../domain/pet/circadianSchedule";
import {
  computeNextRitualStreak,
  createEmptyDailyRitualState,
  getDailyWishForDate,
  mapTriggerToRitualStep,
  mergeSocialRitualStates,
  sanitizeSocialRitualState,
  type AffinityVisitorId,
  type DailyRitualPersistedState,
  type PangsitCustomerAffinityStat,
  type SocialNpcId,
} from "../domain/pet/dailyRitualEngine";
import { resolveVisitorAffinityTier } from "../domain/social/npcDailyEngine";
import type { VisitorAffinityTier } from "../data/npcSocialCatalog";
import {
  PANGSIT_CUSTOMER_CATALOG,
  getPangsitCustomerById,
  resolvePangsitAffinityTier,
  type PangsitAffinityTier,
} from "../data/pangsitCustomerCatalog";
import type { RecipeId } from "../data/recipeCatalog";

const STORAGE_KEY = "juro_social_ritual_v1";

function loadInitialState(): DailyRitualPersistedState {
  const today = getLocalDateKey();
  const fallback = createEmptyDailyRitualState(today);
  if (typeof window === "undefined" || typeof localStorage === "undefined") {
    return fallback;
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = sanitizeSocialRitualState(JSON.parse(raw), today);
    if (parsed.dateKey !== today) {
      return {
        ...parsed,
        dateKey: today,
        completedSteps: [],
        wishCompleted: false,
        allStepsBonusGranted: false,
        completedNpcRequests: parsed.completedNpcRequests.slice(-40),
      };
    }
    return parsed;
  } catch {
    return fallback;
  }
}

function saveState(state: DailyRitualPersistedState): void {
  if (typeof window === "undefined" || typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
}

function snapshotOf(state: DailyRitualPersistedState): DailyRitualPersistedState {
  return {
    dateKey: state.dateKey,
    completedSteps: [...state.completedSteps],
    wishCompleted: state.wishCompleted,
    allStepsBonusGranted: state.allStepsBonusGranted,
    ritualStreak: state.ritualStreak,
    lastFullRitualDate: state.lastFullRitualDate,
    completedNpcRequests: [...state.completedNpcRequests],
    npcQuestCounts: {
      flora: state.npcQuestCounts?.flora ?? 0,
      koko: state.npcQuestCounts?.koko ?? 0,
    },
    visitorAffinity: { ...state.visitorAffinity },
    pangsitCustomerStats: Object.fromEntries(
      Object.entries(state.pangsitCustomerStats ?? {}).map(([k, v]) => [k, { ...v }])
    ),
  };
}

export interface RitualTriggerOutcome {
  changed: boolean;
  stepJustCompleted: RitualStepId | null;
  justCompletedWish: boolean;
  justCompletedAllSteps: boolean;
  coinsEarned: number;
  xpEarned: number;
  affectionEarned: number;
  wishTitle: string | null;
  newStreak: number;
}

export interface SocialRitualStoreState extends DailyRitualPersistedState {
  refreshForDate: (dateKey?: string) => void;
  hasCompletedNpcRequest: (npcId: SocialNpcId, dateKey?: string) => boolean;
  markNpcRequestCompleted: (npcId: SocialNpcId, dateKey?: string) => boolean;
  getNpcQuestCount: (npcId: SocialNpcId) => number;
  incrementNpcQuestCount: (npcId: SocialNpcId) => number;
  getVisitorAffinityCount: (visitorId: AffinityVisitorId) => number;
  incrementVisitorAffinity: (visitorId: AffinityVisitorId) => VisitorAffinityTier;
  getPangsitCustomerStat: (customerId: string) => PangsitCustomerAffinityStat;
  getPangsitCustomerAffinityTier: (customerId: string) => PangsitAffinityTier;
  getUnlockedSecretPangsitRecipeIds: () => RecipeId[];
  recordPangsitCustomerServed: (
    customerId: string,
    isPerfect: boolean
  ) => {
    stat: PangsitCustomerAffinityStat;
    tier: PangsitAffinityTier;
    leveledUp: boolean;
    newlyUnlockedSecretRecipeId: RecipeId | null;
  };
  recordCareTrigger: (trigger: DailyWishTrigger, dateKey?: string) => RitualTriggerOutcome;
  getPersistedSnapshot: () => DailyRitualPersistedState;
  mergeRemoteSocialRitual: (raw: unknown) => void;
  hydrateSocialRitual: (raw: unknown) => void;
  resetSocialRitual: (dateKey?: string) => void;
}

const initial = loadInitialState();

export const useSocialRitualStore: UseBoundStore<StoreApi<SocialRitualStoreState>> = create<SocialRitualStoreState>(
  (set, get) => ({
    ...initial,

    refreshForDate: (dateKey = getLocalDateKey()) => {
      const state = get();
      if (state.dateKey === dateKey) return;
      const next: DailyRitualPersistedState = {
        ...snapshotOf(state),
        dateKey,
        completedSteps: [],
        wishCompleted: false,
        allStepsBonusGranted: false,
        completedNpcRequests: state.completedNpcRequests.slice(-40),
      };
      saveState(next);
      set(next);
    },

    hasCompletedNpcRequest: (npcId, dateKey = getLocalDateKey()) => {
      return get().completedNpcRequests.includes(`${dateKey}:${npcId}`);
    },

    markNpcRequestCompleted: (npcId, dateKey = getLocalDateKey()) => {
      const key = `${dateKey}:${npcId}`;
      const state = get();
      if (state.completedNpcRequests.includes(key)) return false;
      const next: DailyRitualPersistedState = {
        ...snapshotOf(state),
        completedNpcRequests: [...state.completedNpcRequests, key].slice(-40),
      };
      saveState(next);
      set(next);
      return true;
    },

    getNpcQuestCount: (npcId) => {
      return get().npcQuestCounts?.[npcId] ?? 0;
    },

    incrementNpcQuestCount: (npcId) => {
      const state = get();
      const nextCount = (state.npcQuestCounts?.[npcId] ?? 0) + 1;
      const next: DailyRitualPersistedState = {
        ...snapshotOf(state),
        npcQuestCounts: {
          flora: state.npcQuestCounts?.flora ?? 0,
          koko: state.npcQuestCounts?.koko ?? 0,
          [npcId]: nextCount,
        },
      };
      saveState(next);
      set(next);
      return nextCount;
    },

    getVisitorAffinityCount: (visitorId) => {
      return get().visitorAffinity[visitorId] ?? 0;
    },

    incrementVisitorAffinity: (visitorId) => {
      const state = get();
      const nextCount = (state.visitorAffinity[visitorId] ?? 0) + 1;
      const next: DailyRitualPersistedState = {
        ...snapshotOf(state),
        visitorAffinity: {
          ...state.visitorAffinity,
          [visitorId]: nextCount,
        },
      };
      saveState(next);
      set(next);
      return resolveVisitorAffinityTier(nextCount);
    },

    getPangsitCustomerStat: (customerId) => {
      return get().pangsitCustomerStats?.[customerId] ?? { servedCount: 0, perfectCount: 0 };
    },

    getPangsitCustomerAffinityTier: (customerId) => {
      const stat = get().pangsitCustomerStats?.[customerId];
      return resolvePangsitAffinityTier(stat?.servedCount ?? 0);
    },

    getUnlockedSecretPangsitRecipeIds: () => {
      const stats = get().pangsitCustomerStats ?? {};
      const unlocked: RecipeId[] = [];
      for (const customer of PANGSIT_CUSTOMER_CATALOG) {
        if (!customer.secretRecipeId) continue;
        const served = stats[customer.id]?.servedCount ?? 0;
        if (resolvePangsitAffinityTier(served).unlocksSecret) {
          unlocked.push(customer.secretRecipeId);
        }
      }
      return unlocked;
    },

    recordPangsitCustomerServed: (customerId, isPerfect) => {
      const state = get();
      const prev = state.pangsitCustomerStats?.[customerId] ?? {
        servedCount: 0,
        perfectCount: 0,
      };
      const prevTier = resolvePangsitAffinityTier(prev.servedCount);
      const nextStat: PangsitCustomerAffinityStat = {
        servedCount: prev.servedCount + 1,
        perfectCount: prev.perfectCount + (isPerfect ? 1 : 0),
      };
      const nextTier = resolvePangsitAffinityTier(nextStat.servedCount);
      const customer = getPangsitCustomerById(customerId);
      const newlyUnlockedSecretRecipeId =
        !prevTier.unlocksSecret && nextTier.unlocksSecret && customer?.secretRecipeId
          ? customer.secretRecipeId
          : null;

      const next: DailyRitualPersistedState = {
        ...snapshotOf(state),
        pangsitCustomerStats: {
          ...(state.pangsitCustomerStats ?? {}),
          [customerId]: nextStat,
        },
      };
      saveState(next);
      set(next);

      return {
        stat: nextStat,
        tier: nextTier,
        leveledUp: nextTier.level > prevTier.level,
        newlyUnlockedSecretRecipeId,
      };
    },

    recordCareTrigger: (trigger, dateKey = getLocalDateKey()) => {
      const current = get();
      const base: DailyRitualPersistedState =
        current.dateKey === dateKey
          ? snapshotOf(current)
          : {
              ...snapshotOf(current),
              dateKey,
              completedSteps: [],
              wishCompleted: false,
              allStepsBonusGranted: false,
            };

      const stepId = mapTriggerToRitualStep(trigger);
      const hadStep = base.completedSteps.includes(stepId);
      const nextSteps = hadStep ? base.completedSteps : [...base.completedSteps, stepId];

      const todayWish = getDailyWishForDate(dateKey);
      const matchedWish = todayWish.trigger === trigger;
      const justCompletedWish = matchedWish && !base.wishCompleted;
      const nextWishCompleted = base.wishCompleted || matchedWish;

      const allStepsDone = RITUAL_STEPS.every((s) => nextSteps.includes(s.id));
      const justCompletedAllSteps = allStepsDone && !base.allStepsBonusGranted;
      const nextAllStepsBonusGranted = base.allStepsBonusGranted || allStepsDone;

      const changed =
        base.dateKey !== current.dateKey ||
        !hadStep ||
        justCompletedWish ||
        justCompletedAllSteps;

      if (!changed) {
        return {
          changed: false,
          stepJustCompleted: null,
          justCompletedWish: false,
          justCompletedAllSteps: false,
          coinsEarned: 0,
          xpEarned: 0,
          affectionEarned: 0,
          wishTitle: null,
          newStreak: base.ritualStreak,
        };
      }

      const nextStreak = justCompletedAllSteps
        ? computeNextRitualStreak(base.ritualStreak, base.lastFullRitualDate, dateKey)
        : base.ritualStreak;
      const nextLastFullDate = justCompletedAllSteps ? dateKey : base.lastFullRitualDate;

      const wishSpec = DAILY_WISH_CATALOG.find((w) => w.id === todayWish.id) ?? todayWish;
      const coinsEarned =
        (justCompletedWish ? wishSpec.rewardCoins : 0) +
        (justCompletedAllSteps ? FULL_RITUAL_BONUS_COINS : 0);
      const xpEarned =
        (justCompletedWish ? wishSpec.rewardXp : 0) +
        (justCompletedAllSteps ? FULL_RITUAL_BONUS_XP : 0);
      const affectionEarned =
        (justCompletedWish ? wishSpec.rewardAffection : 0) +
        (justCompletedAllSteps ? FULL_RITUAL_BONUS_AFFECTION : 0);

      const nextState: DailyRitualPersistedState = {
        ...base,
        completedSteps: nextSteps,
        wishCompleted: nextWishCompleted,
        allStepsBonusGranted: nextAllStepsBonusGranted,
        ritualStreak: nextStreak,
        lastFullRitualDate: nextLastFullDate,
      };
      saveState(nextState);
      set(nextState);

      return {
        changed: true,
        stepJustCompleted: hadStep ? null : stepId,
        justCompletedWish,
        justCompletedAllSteps,
        coinsEarned,
        xpEarned,
        affectionEarned,
        wishTitle: justCompletedWish ? wishSpec.title : null,
        newStreak: nextStreak,
      };
    },

    getPersistedSnapshot: () => snapshotOf(get()),

    mergeRemoteSocialRitual: (raw) => {
      if (!raw || typeof raw !== "object") return;
      const local = snapshotOf(get());
      const { state: merged, changed } = mergeSocialRitualStates(local, raw, getLocalDateKey());
      if (!changed) return;
      saveState(merged);
      set(merged);
    },

    hydrateSocialRitual: (raw) => {
      const clean = sanitizeSocialRitualState(raw, getLocalDateKey());
      saveState(clean);
      set(clean);
    },

    resetSocialRitual: (dateKey = getLocalDateKey()) => {
      const fresh = createEmptyDailyRitualState(dateKey);
      saveState(fresh);
      set(fresh);
    },
  })
);
