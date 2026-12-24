// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from "vitest";
import { gameEventBus } from "../src/application/events/gameEventBus";
import { useFarmStore } from "../src/stores/farmStore";
import { useGameStore } from "../src/stores/gameStore";
import { usePetStore } from "../src/stores/petStore";
import { useMilestoneStore } from "../src/stores/milestoneStore";
import { getSeedById } from "../src/data/farmCatalog";

describe("Application Use Cases & GameEventBus Integration", () => {
  beforeEach(() => {
    gameEventBus.clear();
    useFarmStore.getState().resetFarm();
    useMilestoneStore.getState().resetMilestones();
    useGameStore.setState({ coins: 500, logs: [] });
    usePetStore.setState({ hunger: 40, happiness: 50, xp: 0 });
  });

  it("emits domain events consistently through full farm loop (plant -> water -> harvest -> sell & feed)", () => {
    const coinEvents: number[] = [];
    const activityEvents: string[] = [];
    const logEvents: string[] = [];

    const offCoins = gameEventBus.on("COINS_CHANGED", (e) => coinEvents.push(e.delta));
    const offActivity = gameEventBus.on("ACTIVITY_RECORDED", (e) => activityEvents.push(e.targetType));
    const offLog = gameEventBus.on("CARE_ACTION_LOGGED", (e) => logEvents.push(e.description));

    const carrot = getSeedById("carrot")!;
    // Give 2 carrot seeds directly so test does not depend on random NPC restock window
    useFarmStore.setState({
      seedInventory: { ...useFarmStore.getState().seedInventory, carrot: 2 },
    });

    const startTime = 1_700_000_000_000;
    expect(useFarmStore.getState().plantSeed(0, "carrot", { nowMs: startTime })).toBe(true);
    expect(useFarmStore.getState().waterPlot(0)).toBe(true);

    const readyTime = startTime + carrot.growDurationMs + 1000;
    const harvest1 = useFarmStore.getState().harvestPlot(0, readyTime);
    expect(harvest1).not.toBeNull();
    expect(useMilestoneStore.getState().localCounters.care).toBe(1);

    const key = `${harvest1!.seedId}::${harvest1!.mutation}`;
    const earned = useFarmStore.getState().sellCrop(key, 1);
    expect(earned).toBeGreaterThan(0);
    expect(useGameStore.getState().coins).toBe(500 + earned);

    // Second carrot fed to Juro
    expect(useFarmStore.getState().plantSeed(1, "carrot", { nowMs: startTime })).toBe(true);
    const harvest2 = useFarmStore.getState().harvestPlot(1, readyTime);
    expect(harvest2).not.toBeNull();
    const key2 = `${harvest2!.seedId}::${harvest2!.mutation}`;
    const prevHunger = usePetStore.getState().hunger;
    expect(useFarmStore.getState().feedCropToJuro(key2)).toBe(true);
    expect(usePetStore.getState().hunger).toBeGreaterThan(prevHunger);

    expect(coinEvents).toContain(earned);
    expect(activityEvents).toContain("care");
    expect(activityEvents).toContain("feed");
    expect(logEvents.length).toBeGreaterThanOrEqual(5);

    offCoins();
    offActivity();
    offLog();
  });
});
