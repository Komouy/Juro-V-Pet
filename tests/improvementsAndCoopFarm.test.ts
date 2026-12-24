// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from "vitest";
import { computeNextCareStreak } from "../src/stores/journalStore";
import { useFarmStore, setFarmRealtimePublisher } from "../src/stores/farmStore";
import {
  sanitizeFarmSnapshot,
  sanitizeJournalRecord,
  sanitizeMilestoneRecord,
} from "../src/domain/validators/saveSanitizers";
import { TOTAL_FARM_PLOTS } from "../src/data/farmCatalog";

describe("Track 2-4 Improvements: Streak, Save Sanitizers & Co-op Farm Sync", () => {
  beforeEach(() => {
    setFarmRealtimePublisher(null);
    useFarmStore.getState().resetFarm();
  });

  it("computes consecutive daily care streaks accurately", () => {
    expect(computeNextCareStreak(0, null, "2026-12-24")).toEqual({
      careStreakCount: 1,
      lastCareDate: "2026-12-24",
    });
    expect(computeNextCareStreak(3, "2026-12-23", "2026-12-24")).toEqual({
      careStreakCount: 4,
      lastCareDate: "2026-12-24",
    });
    expect(computeNextCareStreak(5, "2026-12-24", "2026-12-24")).toEqual({
      careStreakCount: 5,
      lastCareDate: "2026-12-24",
    });
    expect(computeNextCareStreak(7, "2026-12-20", "2026-12-24")).toEqual({
      careStreakCount: 1,
      lastCareDate: "2026-12-24",
    });
  });

  it("sanitizes corrupted farm, journal, and milestone records safely", () => {
    const farm = sanitizeFarmSnapshot({
      unlockedPlotCount: 999,
      seedInventory: { carrot: -3, strawberry: "bad" },
      plots: [{ seedId: "invalid-seed", watered: 1 }],
    });
    expect(farm.unlockedPlotCount).toBe(TOTAL_FARM_PLOTS);
    expect(farm.seedInventory.carrot).toBe(0);
    expect(farm.seedInventory.strawberry).toBe(0);
    expect(farm.plots).toHaveLength(TOTAL_FARM_PLOTS);
    expect(farm.plots[0].seedId).toBeNull();

    const journal = sanitizeJournalRecord({
      careStreakCount: -5,
      lastCareDate: "2026-12-24",
    });
    expect(journal.careStreakCount).toBe(0);
    expect(journal.lastCareDate).toBe("2026-12-24");

    const ms = sanitizeMilestoneRecord({
      localCounters: { care: -1, fish: 3 },
      claimedTierIds: ["a", "a", 123],
    });
    expect(ms.localCounters.care).toBe(0);
    expect(ms.localCounters.fish).toBe(3);
    expect(ms.claimedTierIds).toEqual(["a"]);
  });

  it("publishes plot mutations only when paired and applies remote co-op updates without wiping local seeds", () => {
    const publisher = vi.fn();
    useFarmStore.setState({
      seedInventory: { ...useFarmStore.getState().seedInventory, carrot: 2 },
    });

    // Solo mode: no publisher attached
    expect(useFarmStore.getState().plantSeed(0, "carrot", { nowMs: 1_700_000_000_000 })).toBe(true);
    expect(publisher).not.toHaveBeenCalled();

    // Co-op mode: publisher attached
    setFarmRealtimePublisher(publisher);
    expect(useFarmStore.getState().waterPlot(0)).toBe(true);
    expect(publisher).toHaveBeenCalledTimes(1);
    expect(publisher.mock.calls[0][0].plots[0].watered).toBe(true);

    // Apply incoming remote update from partner
    const remotePlots = useFarmStore.getState().plots.map((p, i) =>
      i === 1
        ? {
            id: 1,
            seedId: "strawberry",
            plantedAt: 1_700_000_000_000,
            watered: true,
            mutation: "dewy" as const,
            ownerId: "partner-1",
          }
        : p
    );
    useFarmStore.getState().applyRemotePlots({ plots: remotePlots, unlockedPlotCount: 6 });

    expect(useFarmStore.getState().plots[1].seedId).toBe("strawberry");
    expect(useFarmStore.getState().seedInventory.carrot).toBe(1);
  });
});
