// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from "vitest";
import { useJournalStore } from "../src/stores/journalStore";
import { useMilestoneStore } from "../src/stores/milestoneStore";
import { domainEvents } from "../src/core/events/domainEvents";
import {
  clearWorldOverlaysForTests,
  getWorldOverlaysSnapshot,
  removeWorldOverlay,
  upsertWorldOverlay,
} from "../src/components/pet/viewport/worldOverlayStore";
import type { ActiveDailyQuest } from "../src/data/dailyQuests";

describe("Pre-Tahap 4 System Sync & Integrity", () => {
  beforeEach(() => {
    localStorage.clear();
    useJournalStore.getState().resetJournalProgress();
    useMilestoneStore.getState().resetMilestones();
    clearWorldOverlaysForTests();
    domainEvents.clear();
  });

  it("advances only mining_dig on rock break without inflating crystal milestones or subType quests", () => {
    const quests: ActiveDailyQuest[] = [
      {
        id: "q-dig",
        category: "mining",
        title: "Gali Lapisan Tambang",
        description: "Gali 3 kali",
        targetType: "mining_dig",
        targetCount: 3,
        rewardCoins: 25,
        rewardAffection: 15,
        iconName: "pickaxe",
        currentCount: 0,
        isCompleted: false,
        isClaimed: false,
      },
      {
        id: "q-amber",
        category: "mining",
        title: "Kristal Keemasan",
        description: "Dapatkan 1 Amber",
        targetType: "mining_crystal",
        subType: "amber",
        targetCount: 1,
        rewardCoins: 35,
        rewardAffection: 20,
        iconName: "pickaxe",
        currentCount: 0,
        isCompleted: false,
        isClaimed: false,
      },
      {
        id: "q-quartz",
        category: "mining",
        title: "Kilau Kuarsa",
        description: "Dapatkan 1 Kuarsa",
        targetType: "mining_crystal",
        subType: "quartz",
        targetCount: 1,
        rewardCoins: 30,
        rewardAffection: 20,
        iconName: "pickaxe",
        currentCount: 0,
        isCompleted: false,
        isClaimed: false,
      },
    ];

    useJournalStore.setState({ dailyQuests: quests });

    // Breaking an empty rock records mining_dig only
    useJournalStore.getState().recordProgress("mining_dig", 1);

    let updated = useJournalStore.getState().dailyQuests;
    expect(updated.find((q) => q.id === "q-dig")?.currentCount).toBe(1);
    expect(updated.find((q) => q.id === "q-amber")?.currentCount).toBe(0);
    expect(updated.find((q) => q.id === "q-quartz")?.currentCount).toBe(0);
    expect(useMilestoneStore.getState().localCounters.crystal).toBe(0);

    // Mining amber advances only amber quest & crystal milestone by 2
    useJournalStore.getState().recordProgress("mining_crystal", 2, "amber");

    updated = useJournalStore.getState().dailyQuests;
    expect(updated.find((q) => q.id === "q-amber")?.isCompleted).toBe(true);
    expect(updated.find((q) => q.id === "q-quartz")?.currentCount).toBe(0);
    expect(useMilestoneStore.getState().localCounters.crystal).toBe(2);
  });

  it("maintains referential snapshot stability in worldOverlayStore for useSyncExternalStore", () => {
    const snap0 = getWorldOverlaysSnapshot();
    expect(snap0).toHaveLength(0);

    upsertWorldOverlay("bibi", 15, "Bibi Flora");
    const snap1 = getWorldOverlaysSnapshot();
    expect(snap1).toHaveLength(1);
    expect(snap1[0].id).toBe("bibi");

    // Re-upserting identical values preserves snapshot reference
    upsertWorldOverlay("bibi", 15, "Bibi Flora");
    expect(getWorldOverlaysSnapshot()).toBe(snap1);

    removeWorldOverlay("bibi");
    expect(getWorldOverlaysSnapshot()).toHaveLength(0);
  });

  it("dispatches all 6 typed domainEvents to registered listeners", () => {
    const received: string[] = [];
    const unsubs = [
      domainEvents.on("coin:earned", (p) => received.push(`coin:${p.amount}`)),
      domainEvents.on("fish:caught", (p) => received.push(`fish:${p.fishId}:${p.weightKg}`)),
      domainEvents.on("dish:cooked", (p) => received.push(`dish:${p.recipeId}:${p.grade}`)),
      domainEvents.on("crop:harvested", (p) => received.push(`crop:${p.seedId}:${p.mutation}`)),
      domainEvents.on("crystal:mined", (p) => received.push(`crystal:${p.crystalId}:${p.amount}`)),
      domainEvents.on("pet:slept", (p) => received.push(`sleep:${p.energy}`)),
    ];

    domainEvents.emit("coin:earned", { amount: 25 });
    domainEvents.emit("fish:caught", { fishId: "koi", weightKg: 2.4 });
    domainEvents.emit("dish:cooked", { recipeId: "stew", grade: "Sempurna" });
    domainEvents.emit("crop:harvested", { seedId: "strawberry", mutation: "golden" });
    domainEvents.emit("crystal:mined", { crystalId: "amber", amount: 2 });
    domainEvents.emit("pet:slept", { energy: 35 });

    unsubs.forEach((u) => u());

    expect(received).toEqual([
      "coin:25",
      "fish:koi:2.4",
      "dish:stew:Sempurna",
      "crop:strawberry:golden",
      "crystal:amber:2",
      "sleep:35",
    ]);
  });
});
