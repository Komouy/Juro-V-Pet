import { create } from "zustand";
import { STARTER_QUESTS, type QuestTargetType } from "../data/journalQuests";
import { useGameStore } from "./gameStore";
import { usePetStore } from "./petStore";
import { useCaregiverStore } from "./caregiverStore";
import { useFloatingFeedbackStore } from "./floatingFeedbackStore";
import { soundEffects } from "../engine/audio/soundEffects";

const JOURNAL_STORAGE_KEY = "juro_completed_quests";

function getStoredCompletedQuests(): string[] {
  if (typeof window === "undefined" || typeof localStorage === "undefined") return [];
  try {
    const raw = localStorage.getItem(JOURNAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // fallback
  }
  return [];
}

function saveCompletedQuests(ids: string[]): void {
  if (typeof window === "undefined" || typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(JOURNAL_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // fallback
  }
}

export interface JournalState {
  completedQuestIds: string[];
  isJournalOpen: boolean;
  openJournal: () => void;
  closeJournal: () => void;
  isQuestCompleted: (questId: string) => boolean;
  completeQuest: (questId: string) => boolean;
  triggerQuestProgress: (targetType: QuestTargetType) => void;
  resetJournalProgress: () => void;
}

export const useJournalStore = create<JournalState>((set, get) => ({
  completedQuestIds: getStoredCompletedQuests(),
  isJournalOpen: false,

  openJournal: () => {
    soundEffects.playPop();
    set({ isJournalOpen: true });
  },

  closeJournal: () => {
    soundEffects.playDismiss();
    set({ isJournalOpen: false });
  },

  isQuestCompleted: (questId: string) => {
    return get().completedQuestIds.includes(questId);
  },

  completeQuest: (questId: string) => {
    const { completedQuestIds } = get();
    if (completedQuestIds.includes(questId)) return false;

    const quest = STARTER_QUESTS.find((q) => q.id === questId);
    if (!quest) return false;

    const nextIds = [...completedQuestIds, questId];
    saveCompletedQuests(nextIds);
    set({ completedQuestIds: nextIds });

    // Berikan hadiah koin & log pengasuh
    useGameStore.getState().addCoins(quest.rewardCoins);
    useGameStore.getState().addLog("interaction", `Menyelesaikan panduan: ${quest.title} (+${quest.rewardCoins} Koin).`);
    useCaregiverStore.getState().recordAction(
      "interaction",
      `Menyelesaikan panduan: ${quest.title} (+${quest.rewardCoins} Koin)`,
      { coins: quest.rewardCoins }
    );

    // Tambahkan afeksi Juro
    usePetStore.setState((s) => ({
      affection: Math.min(100, s.affection + quest.rewardAffection),
    }));

    // Umpan balik visual koin & kasih sayang melayang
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

  triggerQuestProgress: (targetType: QuestTargetType) => {
    const { completedQuestIds, completeQuest } = get();
    const pendingQuests = STARTER_QUESTS.filter(
      (q) => q.targetType === targetType && !completedQuestIds.includes(q.id)
    );

    for (const q of pendingQuests) {
      completeQuest(q.id);
    }
  },

  resetJournalProgress: () => {
    saveCompletedQuests([]);
    set({ completedQuestIds: [] });
  },
}));
