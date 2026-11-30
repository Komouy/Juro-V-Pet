// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from "vitest";
import {
  useJournalStore,
  DAILY_ALL_CLEAR_REWARD_COINS,
  DAILY_ALL_CLEAR_REWARD_AFFECTION,
} from "../src/stores/journalStore";
import { useGameStore } from "../src/stores/gameStore";
import { usePetStore } from "../src/stores/petStore";
import { generateDailyQuests, getTodayDateString } from "../src/data/dailyQuests";

describe("Daily Quests & Caregiver Mission System", () => {
  beforeEach(() => {
    localStorage.clear();
    useJournalStore.getState().resetJournalProgress();
    useGameStore.setState({ coins: 50 });
    usePetStore.setState({ affection: 50 });
  });

  it("initializes with exactly 3 daily quests for today", () => {
    const today = getTodayDateString();
    const generated = generateDailyQuests(today);
    expect(generated.length).toBe(3);

    const store = useJournalStore.getState();
    expect(store.dailyQuests.length).toBe(3);
    expect(store.currentDate).toBe(today);
    expect(store.isAllClearClaimed).toBe(false);
    expect(store.isJournalOpen).toBe(false);
  });

  it("tracks progress accurately for daily activities and marks completion", () => {
    const store = useJournalStore.getState();
    const quests = store.dailyQuests;

    // Pick first quest
    const quest = quests[0];
    expect(quest.currentCount).toBe(0);
    expect(quest.isCompleted).toBe(false);

    // Record partial progress
    store.recordProgress(quest.targetType, 1, quest.subType);
    let updatedQuest = useJournalStore.getState().dailyQuests.find((q) => q.id === quest.id)!;
    expect(updatedQuest.currentCount).toBe(1);

    // Complete target
    store.recordProgress(quest.targetType, quest.targetCount, quest.subType);
    updatedQuest = useJournalStore.getState().dailyQuests.find((q) => q.id === quest.id)!;
    expect(updatedQuest.currentCount).toBe(quest.targetCount);
    expect(updatedQuest.isCompleted).toBe(true);
    expect(updatedQuest.isClaimed).toBe(false);
  });

  it("claims a completed daily quest and awards coins and affection", () => {
    const store = useJournalStore.getState();
    const quest = store.dailyQuests[0];

    // Attempt claim before completion -> returns false
    const claimBefore = store.claimDailyQuest(quest.id);
    expect(claimBefore).toBe(false);

    // Complete quest
    store.recordProgress(quest.targetType, quest.targetCount, quest.subType);

    // Claim completed quest
    const claimed = store.claimDailyQuest(quest.id);
    expect(claimed).toBe(true);

    const updated = useJournalStore.getState().dailyQuests.find((q) => q.id === quest.id)!;
    expect(updated.isClaimed).toBe(true);
    expect(useGameStore.getState().coins).toBe(50 + quest.rewardCoins);
    expect(usePetStore.getState().affection).toBe(50 + quest.rewardAffection);

    // Duplicate claim -> returns false
    const duplicate = store.claimDailyQuest(quest.id);
    expect(duplicate).toBe(false);
  });

  it("tracks earn_coins progress when coins are added through economy", () => {
    const coinQuest = useJournalStore.getState().dailyQuests.find((q) => q.targetType === "earn_coins");
    expect(coinQuest).toBeDefined();

    if (coinQuest) {
      useGameStore.getState().addCoins(15);
      const after15 = useJournalStore.getState().dailyQuests.find((q) => q.id === coinQuest.id)!;
      expect(after15.currentCount).toBe(15);

      useGameStore.getState().addCoins(coinQuest.targetCount);
      const afterTarget = useJournalStore.getState().dailyQuests.find((q) => q.id === coinQuest.id)!;
      expect(afterTarget.currentCount).toBe(coinQuest.targetCount);
      expect(afterTarget.isCompleted).toBe(true);
    }
  });

  it("allows claiming all-clear daily bonus when all quests are claimed", () => {
    const store = useJournalStore.getState();

    // Cannot claim all-clear if not all quests are claimed
    expect(store.claimAllClearBonus()).toBe(false);

    // Complete and claim all quests
    for (const q of store.dailyQuests) {
      store.recordProgress(q.targetType, q.targetCount, q.subType);
      store.claimDailyQuest(q.id);
    }

    const state = useJournalStore.getState();
    expect(state.dailyQuests.every((q) => q.isClaimed)).toBe(true);

    usePetStore.setState({ affection: 20 });
    const initialCoins = useGameStore.getState().coins;
    const initialAffection = usePetStore.getState().affection;

    // Claim all-clear bonus
    const allClearClaimed = store.claimAllClearBonus();
    expect(allClearClaimed).toBe(true);
    expect(useJournalStore.getState().isAllClearClaimed).toBe(true);
    expect(useGameStore.getState().coins).toBe(initialCoins + DAILY_ALL_CLEAR_REWARD_COINS);
    expect(usePetStore.getState().affection).toBe(initialAffection + DAILY_ALL_CLEAR_REWARD_AFFECTION);

    // Duplicate all-clear claim -> false
    expect(store.claimAllClearBonus()).toBe(false);
  });

  it("opens and closes daily missions modal", () => {
    const store = useJournalStore.getState();
    store.openJournal();
    expect(useJournalStore.getState().isJournalOpen).toBe(true);

    store.closeJournal();
    expect(useJournalStore.getState().isJournalOpen).toBe(false);
  });
});
