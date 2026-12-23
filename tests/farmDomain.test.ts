import { describe, it, expect, beforeEach } from "vitest";
import {
  calculateCropSellPrice,
  computeGrowthProgress,
  computePlotStage,
  createEmptyPlot,
} from "../src/domain/farm/farmRules";
import { rollCropMutation } from "../src/domain/farm/mutationRules";
import {
  generateNpcSeedStock,
  getStockWindowId,
} from "../src/domain/farm/seedStockEngine";
import { INITIAL_UNLOCKED_PLOTS, getSeedById } from "../src/data/farmCatalog";
import { useFarmStore } from "../src/stores/farmStore";
import { useGameStore } from "../src/stores/gameStore";
import { usePetStore } from "../src/stores/petStore";
import {
  FARM_PLOT_OFFSETS,
  JURO_FARM_POS,
  JURO_SEED_NPC_POS,
  MAP_OBSTACLES,
  WALKABLE_RADIUS,
  generateWorldProps,
  getFarmPlotWorldPos,
  groundHeightAt,
} from "../src/engine/world/mapTerrain";

describe("Farm 3D Domain, Store & World Invariants", () => {
  beforeEach(() => {
    useFarmStore.getState().resetFarm();
    useGameStore.setState({ coins: 300 });
    usePetStore.setState({ hunger: 50, happiness: 50, xp: 0 });
  });

  it("computes real-time timestamp growth stages with watering speed bonus", () => {
    const strawberry = getSeedById("strawberry")!;
    const start = 1_000_000;
    const plot = { ...createEmptyPlot(0), seedId: strawberry.id, plantedAt: start, watered: false };

    expect(computePlotStage(plot, strawberry, start + 5_000)).toBe("sprout");
    expect(computePlotStage(plot, strawberry, start + 16_000)).toBe("growing");
    expect(computePlotStage(plot, strawberry, start + 30_000)).toBe("ready");

    // Watered accelerates growth by 25% (30s / 1.25 = 24s)
    const wateredPlot = { ...plot, watered: true };
    expect(computeGrowthProgress(wateredPlot, strawberry, start + 24_000)).toBe(1);
    expect(computePlotStage(wateredPlot, strawberry, start + 24_000)).toBe("ready");
  });

  it("applies mutation multipliers and weather rolls deterministically", () => {
    const carrot = getSeedById("carrot")!;
    expect(rollCropMutation({ isRaining: false, isNight: false, rngValue: 0.02 })).toBe("golden");
    expect(rollCropMutation({ isRaining: true, isNight: false, rngValue: 0.2 })).toBe("dewy");
    expect(rollCropMutation({ isRaining: false, isNight: true, rngValue: 0.2 })).toBe("moonlit");
    expect(rollCropMutation({ isRaining: false, isNight: false, rngValue: 0.6 })).toBe("normal");

    expect(calculateCropSellPrice(carrot, "golden")).toBe(carrot.sellPrice * 3);
    expect(calculateCropSellPrice(carrot, "dewy")).toBe(Math.round(carrot.sellPrice * 1.5));
  });

  it("generates deterministic NPC rotating seed stock per 5-minute window", () => {
    const w1 = getStockWindowId(1_000_000);
    const stockA = generateNpcSeedStock(w1);
    const stockB = generateNpcSeedStock(w1);
    expect(stockA).toEqual(stockB);
    expect(stockA.strawberry).toBeGreaterThan(0);
    expect(stockA.carrot).toBeGreaterThan(0);
  });

  it("completes full loop: buy seed -> plant -> water -> harvest -> sell", () => {
    const now = 5_000_000;
    const farm = useFarmStore.getState();

    expect(farm.buySeed("strawberry", 1, now)).toBe(true);
    expect(useFarmStore.getState().seedInventory.strawberry).toBe(1);

    expect(useFarmStore.getState().plantSeed(0, "strawberry", { nowMs: now })).toBe(true);
    expect(useFarmStore.getState().seedInventory.strawberry).toBe(0);

    expect(useFarmStore.getState().waterPlot(0)).toBe(true);
    expect(useFarmStore.getState().harvestPlot(0, now + 5_000)).toBeNull();

    const harvested = useFarmStore.getState().harvestPlot(0, now + 25_000);
    expect(harvested).not.toBeNull();

    const coinsBeforeSell = useGameStore.getState().coins;
    const earned = useFarmStore.getState().sellAllCrops();
    expect(earned).toBeGreaterThan(0);
    expect(useGameStore.getState().coins).toBe(coinsBeforeSell + earned);
  });

  it("rejects invalid inputs, locked plots, insufficient coins, and feeds harvested crops to Juro", () => {
    const now = 6_000_000;
    const farm = useFarmStore.getState();

    // Invalid quantities rejected
    expect(farm.buySeed("strawberry", 0, now)).toBe(false);
    expect(farm.buySeed("strawberry", -2, now)).toBe(false);

    // Insufficient coins rejected
    useGameStore.setState({ coins: 5 });
    expect(useFarmStore.getState().buySeed("strawberry", 1, now)).toBe(false);

    // Locked plot rejected (plot index >= INITIAL_UNLOCKED_PLOTS)
    useGameStore.setState({ coins: 300 });
    expect(useFarmStore.getState().buySeed("strawberry", 1, now)).toBe(true);
    expect(useFarmStore.getState().plantSeed(INITIAL_UNLOCKED_PLOTS, "strawberry", { nowMs: now })).toBe(false);

    // Rain auto-waters planted crops & feeding restores hunger + XP
    expect(useFarmStore.getState().plantSeed(1, "strawberry", { nowMs: now })).toBe(true);
    useFarmStore.getState().waterAllPlotsForRain();
    expect(useFarmStore.getState().plots[1].watered).toBe(true);

    const harvested = useFarmStore.getState().harvestPlot(1, now + 30_000);
    expect(harvested).not.toBeNull();
    const cropKey = Object.keys(useFarmStore.getState().cropInventory)[0];
    expect(useFarmStore.getState().feedCropToJuro(cropKey)).toBe(true);
    expect(usePetStore.getState().hunger).toBeGreaterThan(50);
    expect(usePetStore.getState().xp).toBeGreaterThan(0);
  });

  it("maintains flat farm terrain, cleared props, and Bibi Flora obstacle invariants", () => {
    const { trees, rocks } = generateWorldProps();

    // No tree or rock clips into the farm or Bibi Flora kiosk
    for (const t of trees) {
      expect(Math.hypot(t.x - JURO_FARM_POS.x, t.z - JURO_FARM_POS.z)).toBeGreaterThanOrEqual(7.2);
      expect(Math.hypot(t.x - JURO_SEED_NPC_POS.x, t.z - JURO_SEED_NPC_POS.z)).toBeGreaterThanOrEqual(3.6);
    }
    for (const r of rocks) {
      expect(Math.hypot(r.x - JURO_FARM_POS.x, r.z - JURO_FARM_POS.z)).toBeGreaterThanOrEqual(7.0);
      expect(Math.hypot(r.x - JURO_SEED_NPC_POS.x, r.z - JURO_SEED_NPC_POS.z)).toBeGreaterThanOrEqual(3.4);
    }

    // All 9 plots are inside the walkable island and lie on a level terrace
    const centerY = groundHeightAt(JURO_FARM_POS.x, JURO_FARM_POS.z);
    for (let i = 0; i < FARM_PLOT_OFFSETS.length; i++) {
      const p = getFarmPlotWorldPos(i);
      expect(Math.hypot(p.x, p.z)).toBeLessThan(WALKABLE_RADIUS);
      expect(Math.abs(groundHeightAt(p.x, p.z) - centerY)).toBeLessThan(0.05);
    }

    // Bibi Flora kiosk obstacle is registered so Juro does not clip through her stall
    const hasNpcObstacle = MAP_OBSTACLES.some(
      (o) => Math.hypot(o.x - JURO_SEED_NPC_POS.x, o.z - JURO_SEED_NPC_POS.z) < 0.2
    );
    expect(hasNpcObstacle).toBe(true);
  });
});
