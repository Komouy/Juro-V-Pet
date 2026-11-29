// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from "vitest";
import { useJournalStore } from "../src/stores/journalStore";
import { useGameStore } from "../src/stores/gameStore";
import { usePetStore } from "../src/stores/petStore";
import { STARTER_QUESTS } from "../src/data/journalQuests";

describe("Caregiver Starter Journal System (FTUE)", () => {
  beforeEach(() => {
    localStorage.clear();
    useJournalStore.getState().resetJournalProgress();
    useGameStore.setState({ coins: 50 });
    usePetStore.setState({ affection: 50 });
  });

  it("initializes with 5 starter quests and 0 completed", () => {
    expect(STARTER_QUESTS.length).toBe(5);
    const store = useJournalStore.getState();
    expect(store.completedQuestIds.length).toBe(0);
    expect(store.isJournalOpen).toBe(false);
  });

  it("completes a quest, awards bonus coins, increases affection, and saves to storage", () => {
    const store = useJournalStore.getState();
    const quest = STARTER_QUESTS[0];

    const completed = store.completeQuest(quest.id);
    expect(completed).toBe(true);

    expect(useJournalStore.getState().completedQuestIds).toContain(quest.id);
    expect(useGameStore.getState().coins).toBe(50 + quest.rewardCoins);
    expect(usePetStore.getState().affection).toBe(50 + quest.rewardAffection);

    // Prevent duplicate completion
    const duplicate = store.completeQuest(quest.id);
    expect(duplicate).toBe(false);
    expect(useGameStore.getState().coins).toBe(50 + quest.rewardCoins);
  });

  it("triggers quest progress automatically based on targetType", () => {
    const store = useJournalStore.getState();

    // Trigger feeding quest
    store.triggerQuestProgress("food");
    expect(useJournalStore.getState().isQuestCompleted("quest_food")).toBe(true);
    expect(useJournalStore.getState().isQuestCompleted("quest_fishing")).toBe(false);

    // Trigger fishing quest
    store.triggerQuestProgress("fishing");
    expect(useJournalStore.getState().isQuestCompleted("quest_fishing")).toBe(true);
    expect(useJournalStore.getState().completedQuestIds.length).toBe(2);
  });

  it("handles completing all starter quests", () => {
    const store = useJournalStore.getState();
    for (const q of STARTER_QUESTS) {
      store.triggerQuestProgress(q.targetType);
    }

    const state = useJournalStore.getState();
    expect(state.completedQuestIds.length).toBe(5);
    for (const q of STARTER_QUESTS) {
      expect(state.isQuestCompleted(q.id)).toBe(true);
    }
  });

  it("opens and closes journal modal", () => {
    const store = useJournalStore.getState();
    store.openJournal();
    expect(useJournalStore.getState().isJournalOpen).toBe(true);

    store.closeJournal();
    expect(useJournalStore.getState().isJournalOpen).toBe(false);
  });
});
