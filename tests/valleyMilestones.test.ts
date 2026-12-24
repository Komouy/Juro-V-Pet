import { describe, it, expect, beforeEach } from "vitest";
import { useMilestoneStore } from "../src/stores/milestoneStore";
import { useGameStore } from "../src/stores/gameStore";
import { useCaregiverStore } from "../src/stores/caregiverStore";
import { VALLEY_MILESTONE_TRACKS, getActiveTierForTrack } from "../src/data/valleyMilestonesCatalog";

describe("Valley Milestones (Solo & Co-op)", () => {
  beforeEach(() => {
    useMilestoneStore.getState().resetMilestones();
    useCaregiverStore.setState({ activeRoomCode: null });
    useGameStore.setState({ coins: 100 });
  });

  it("accumulates local activity counters", () => {
    const store = useMilestoneStore.getState();
    store.recordActivity("feed", 3);
    store.recordActivity("fish", 2);
    store.recordActivity("mining_crystal", 4);
    store.recordActivity("cook", 3);
    store.recordActivity("earn_coins", 50);

    const state = useMilestoneStore.getState();
    expect(state.localCounters.care).toBe(3);
    expect(state.localCounters.fish).toBe(2);
    expect(state.localCounters.crystal).toBe(4);
    expect(state.localCounters.cook).toBe(3);
    expect(state.localCounters.coins).toBe(50);
  });

  it("supports single-player reward claiming and prevents double claim", () => {
    useMilestoneStore.getState().recordActivity("fish", 5);
    const coinsBefore = useGameStore.getState().coins;

    expect(useMilestoneStore.getState().claimTier("fish_1")).toBe(true);
    expect(useGameStore.getState().coins).toBe(coinsBefore + 90);
    expect(useMilestoneStore.getState().claimTier("fish_1")).toBe(false);

    const fishTrack = VALLEY_MILESTONE_TRACKS.find((t) => t.id === "fish")!;
    const active = getActiveTierForTrack(fishTrack, useMilestoneStore.getState().claimedTierIds);
    expect(active.id).toBe("fish_2");
  });

  it("combines partner counters only when Pairing Mode is active", () => {
    useMilestoneStore.getState().recordActivity("care", 6);
    useMilestoneStore.getState().mergePartnerCounters({ care: 5 });

    // Solo mode ignores partner counters
    expect(useMilestoneStore.getState().getCombinedCount("care")).toBe(6);
    expect(useMilestoneStore.getState().claimTier("care_1")).toBe(false);

    // Pairing mode combines both caregivers' progress
    useCaregiverStore.setState({ activeRoomCode: "ABC123" });
    expect(useMilestoneStore.getState().getCombinedCount("care")).toBe(11);
    expect(useMilestoneStore.getState().claimTier("care_1")).toBe(true);
  });
});
