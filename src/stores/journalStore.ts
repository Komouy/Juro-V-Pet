import { create } from "zustand";
import {
  generateDailyQuests,
  getTodayDateString,
  type ActiveDailyQuest,
  type DailyQuestTargetType,
} from "../data/dailyQuests";
import { type QuestTargetType } from "../data/journalQuests";
import { registerCoinListener, useGameStore } from "./gameStore";
import { usePetStore } from "./petStore";
import { getCaregiverBridge } from "../core/bridges/caregiverBridge";
import { useFloatingFeedbackStore } from "./floatingFeedbackStore";
import { useMilestoneStore } from "./milestoneStore";
import { soundEffects } from "../engine/audio/soundEffects";

const DAILY_STORAGE_KEY = "juro_daily_quests_v1";

export const DAILY_ALL_CLEAR_REWARD_COINS = 75;
export const DAILY_ALL_CLEAR_REWARD_AFFECTION = 30;

interface StoredDailyData {
  date: string;
  quests: ActiveDailyQuest[];
  isAllClearClaimed: boolean;
  careStreakCount?: number;
  lastCareDate?: string | null;
}

function getPreviousDateString(todayIso: string): string {
  const parts = todayIso.split("-").map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return "";
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  d.setDate(d.getDate() - 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function computeNextCareStreak(
  currentStreak: number,
  lastCareDate: string | null,
  todayDate: string
): { careStreakCount: number; lastCareDate: string } {
  if (lastCareDate === todayDate) {
    return {
      careStreakCount: Math.max(1, currentStreak),
      lastCareDate: todayDate,
    };
  }
  const yesterday = getPreviousDateString(todayDate);
  if (lastCareDate === yesterday) {
    return {
      careStreakCount: Math.max(1, currentStreak) + 1,
      lastCareDate: todayDate,
    };
  }
  return {
    careStreakCount: 1,
    lastCareDate: todayDate,
  };
}

function loadStoredDailyData(): StoredDailyData {
  const today = getTodayDateString();
  const fallback: StoredDailyData = {
    date: today,
    quests: generateDailyQuests(today),
    isAllClearClaimed: false,
    careStreakCount: 0,
    lastCareDate: null,
  };

  if (typeof window === "undefined" || typeof localStorage === "undefined") {
    return fallback;
  }

  try {
    const raw = localStorage.getItem(DAILY_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as StoredDailyData;
    if (parsed && parsed.date === today && Array.isArray(parsed.quests) && parsed.quests.length > 0) {
      return parsed;
    }
  } catch {
    // Abaikan error parsing dan gunakan fallback
  }

  return fallback;
}

function saveStoredDailyData(data: StoredDailyData): void {
  if (typeof window === "undefined" || typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(DAILY_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Abaikan error storage
  }
}

export type JournalTabId = "daily" | "orders" | "milestones";

export interface JournalState {
  currentDate: string;
  dailyQuests: ActiveDailyQuest[];
  isAllClearClaimed: boolean;
  careStreakCount: number;
  lastCareDate: string | null;
  isJournalOpen: boolean;
  activeTab: JournalTabId;
  openedViaNoticeBoard: boolean;

  // Backward compatibility getter
  completedQuestIds: string[];

  openJournal: (tab?: JournalTabId, viaNoticeBoard?: boolean) => void;
  setActiveTab: (tab: JournalTabId) => void;
  closeJournal: () => void;
  checkAndRefreshDailyQuests: () => void;

  recordProgress: (
    targetType: DailyQuestTargetType | QuestTargetType,
    amount?: number,
    subType?: string
  ) => void;

  claimDailyQuest: (questId: string) => boolean;
  claimAllClearBonus: () => boolean;

  // Backward compatibility methods
  isQuestCompleted: (questId: string) => boolean;
  completeQuest: (questId: string) => boolean;
  triggerQuestProgress: (targetType: DailyQuestTargetType | QuestTargetType) => void;
  resetJournalProgress: () => void;
}

const initialData = loadStoredDailyData();

export const useJournalStore = create<JournalState>((set, get) => ({
  currentDate: initialData.date,
  dailyQuests: initialData.quests,
  isAllClearClaimed: initialData.isAllClearClaimed,
  careStreakCount: Math.max(0, Math.floor(Number(initialData.careStreakCount ?? 0) || 0)),
  lastCareDate: typeof initialData.lastCareDate === "string" ? initialData.lastCareDate : null,
  isJournalOpen: false,
  activeTab: "daily",
  openedViaNoticeBoard: false,

  completedQuestIds: initialData.quests.filter((q) => q.isClaimed).map((q) => q.id),

  openJournal: (tab, viaNoticeBoard = false) => {
    get().checkAndRefreshDailyQuests();
    soundEffects.playPop();
    set({
      isJournalOpen: true,
      activeTab: tab ?? "daily",
      openedViaNoticeBoard: viaNoticeBoard,
    });
  },

  setActiveTab: (tab) => {
    set({ activeTab: tab });
  },

  closeJournal: () => {
    soundEffects.playDismiss();
    set({ isJournalOpen: false, openedViaNoticeBoard: false });
  },

  checkAndRefreshDailyQuests: () => {
    const today = getTodayDateString();
    const { currentDate, careStreakCount, lastCareDate } = get();
    if (currentDate !== today) {
      const newQuests = generateDailyQuests(today);
      const nextData: StoredDailyData = {
        date: today,
        quests: newQuests,
        isAllClearClaimed: false,
        careStreakCount,
        lastCareDate,
      };
      saveStoredDailyData(nextData);
      set({
        currentDate: today,
        dailyQuests: newQuests,
        isAllClearClaimed: false,
        completedQuestIds: [],
      });
    }
  },

  recordProgress: (targetType, amount = 1, subType) => {
    get().checkAndRefreshDailyQuests();
    useMilestoneStore.getState().recordActivity(targetType, amount);
    const { dailyQuests, currentDate, isAllClearClaimed } = get();

    // Pemetaan tipe target kompatibilitas lama
    const effectiveTypes: DailyQuestTargetType[] = [];
    if (targetType === "mining") {
      effectiveTypes.push("mining_dig", "mining_crystal");
    } else if (targetType === "food") {
      effectiveTypes.push("feed");
    } else {
      effectiveTypes.push(targetType as DailyQuestTargetType);
    }

    let hasChanged = false;
    const updatedQuests = dailyQuests.map((quest) => {
      if (quest.isCompleted) return quest;

      if (!effectiveTypes.includes(quest.targetType)) return quest;

      // Cek kecocokan subType jika misi membutuhkan subType tertentu
      if (quest.subType && quest.subType !== subType) {
        return quest;
      }

      hasChanged = true;
      const nextCount = Math.min(quest.targetCount, quest.currentCount + amount);
      const isCompleted = nextCount >= quest.targetCount;

      return {
        ...quest,
        currentCount: nextCount,
        isCompleted,
      };
    });

    if (hasChanged) {
      saveStoredDailyData({
        date: currentDate,
        quests: updatedQuests,
        isAllClearClaimed,
        careStreakCount: get().careStreakCount,
        lastCareDate: get().lastCareDate,
      });

      set({
        dailyQuests: updatedQuests,
        completedQuestIds: updatedQuests.filter((q) => q.isClaimed).map((q) => q.id),
      });
    }
  },

  claimDailyQuest: (questId: string) => {
    get().checkAndRefreshDailyQuests();
    const { dailyQuests, currentDate, isAllClearClaimed } = get();

    const quest = dailyQuests.find((q) => q.id === questId);
    if (!quest || !quest.isCompleted || quest.isClaimed) {
      return false;
    }

    const updatedQuests = dailyQuests.map((q) =>
      q.id === questId ? { ...q, isClaimed: true } : q
    );

    const nextStreak = computeNextCareStreak(
      get().careStreakCount,
      get().lastCareDate,
      currentDate
    );

    saveStoredDailyData({
      date: currentDate,
      quests: updatedQuests,
      isAllClearClaimed,
      careStreakCount: nextStreak.careStreakCount,
      lastCareDate: nextStreak.lastCareDate,
    });

    set({
      dailyQuests: updatedQuests,
      careStreakCount: nextStreak.careStreakCount,
      lastCareDate: nextStreak.lastCareDate,
      completedQuestIds: updatedQuests.filter((q) => q.isClaimed).map((q) => q.id),
    });

    // Hadiah Koin
    useGameStore.getState().addCoins(quest.rewardCoins, false);
    useGameStore
      .getState()
      .addLog("interaction", `Menyelesaikan misi harian: ${quest.title} (+${quest.rewardCoins} Koin).`);
    getCaregiverBridge().recordAction(
      "interaction",
      `Menyelesaikan misi harian: ${quest.title} (+${quest.rewardCoins} Koin)`,
      { coins: quest.rewardCoins }
    );

    // Hadiah Kasih Sayang
    if (quest.rewardAffection > 0) {
      usePetStore.setState((s) => ({
        affection: Math.min(100, s.affection + quest.rewardAffection),
      }));
    }

    // Umpan Balik Visual Melayang
    useFloatingFeedbackStore.getState().triggerFeedback({
      text: `+${quest.rewardCoins} Koin`,
      type: "coins",
      colorClass: "bg-[#FEFCE8] text-amber-600 dark:bg-[#451A03] dark:text-amber-300",
      iconType: "coin",
    });

    if (quest.rewardAffection > 0) {
      setTimeout(() => {
        useFloatingFeedbackStore.getState().triggerFeedback({
          text: `+${quest.rewardAffection} Kasih Sayang`,
          type: "affection",
          colorClass: "bg-[#FFF1F2] text-rose-600 dark:bg-[#380D15] dark:text-rose-300",
          iconType: "heart",
        });
      }, 160);
    }

    soundEffects.playCash();
    return true;
  },

  claimAllClearBonus: () => {
    get().checkAndRefreshDailyQuests();
    const { dailyQuests, currentDate, isAllClearClaimed } = get();

    if (isAllClearClaimed) return false;
    const allClaimed = dailyQuests.length > 0 && dailyQuests.every((q) => q.isClaimed);
    if (!allClaimed) return false;

    saveStoredDailyData({
      date: currentDate,
      quests: dailyQuests,
      isAllClearClaimed: true,
      careStreakCount: get().careStreakCount,
      lastCareDate: get().lastCareDate,
    });

    set({ isAllClearClaimed: true });

    useGameStore.getState().addCoins(DAILY_ALL_CLEAR_REWARD_COINS, false);
    useGameStore
      .getState()
      .addLog(
        "interaction",
        `Menyelesaikan seluruh misi harian lembah! Bonus +${DAILY_ALL_CLEAR_REWARD_COINS} Koin ditambahkan.`
      );
    getCaregiverBridge().recordAction(
      "interaction",
      `Menyelesaikan seluruh misi harian lembah! (+${DAILY_ALL_CLEAR_REWARD_COINS} Koin Bonus)`,
      { coins: DAILY_ALL_CLEAR_REWARD_COINS }
    );

    usePetStore.setState((s) => ({
      affection: Math.min(100, s.affection + DAILY_ALL_CLEAR_REWARD_AFFECTION),
    }));

    useFloatingFeedbackStore.getState().triggerFeedback({
      text: `+${DAILY_ALL_CLEAR_REWARD_COINS} Koin Harian!`,
      type: "coins",
      colorClass: "bg-[#FEFCE8] text-amber-600 dark:bg-[#451A03] dark:text-amber-300",
      iconType: "coin",
    });

    setTimeout(() => {
      useFloatingFeedbackStore.getState().triggerFeedback({
        text: `+${DAILY_ALL_CLEAR_REWARD_AFFECTION} Kasih Sayang!`,
        type: "affection",
        colorClass: "bg-[#FFF1F2] text-rose-600 dark:bg-[#380D15] dark:text-rose-300",
        iconType: "heart",
      });
    }, 180);

    soundEffects.playLevelUp();
    return true;
  },

  // Backward compatibility implementations
  isQuestCompleted: (questId: string) => {
    return get().dailyQuests.some((q) => q.id === questId && (q.isCompleted || q.isClaimed));
  },

  completeQuest: (questId: string) => {
    // Jika belum completed, tandai completed dulu
    const { dailyQuests } = get();
    const q = dailyQuests.find((item) => item.id === questId);
    if (q && !q.isCompleted) {
      q.currentCount = q.targetCount;
      q.isCompleted = true;
    }
    return get().claimDailyQuest(questId);
  },

  triggerQuestProgress: (targetType) => {
    get().recordProgress(targetType, 1);
  },

  resetJournalProgress: () => {
    const today = getTodayDateString();
    const newQuests = generateDailyQuests(today);
    const data: StoredDailyData = {
      date: today,
      quests: newQuests,
      isAllClearClaimed: false,
      careStreakCount: 0,
      lastCareDate: null,
    };
    saveStoredDailyData(data);
    set({
      currentDate: today,
      dailyQuests: newQuests,
      isAllClearClaimed: false,
      careStreakCount: 0,
      lastCareDate: null,
      completedQuestIds: [],
    });
  },
}));

registerCoinListener((amount) => {
  useJournalStore.getState().recordProgress("earn_coins", amount);
});
