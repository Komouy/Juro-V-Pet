// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from "vitest";
import { useCookingStore } from "../src/stores/cookingStore";
import { useMilestoneStore } from "../src/stores/milestoneStore";
import { useFarmStore } from "../src/stores/farmStore";
import { useGameStore } from "../src/stores/gameStore";
import { usePetStore } from "../src/stores/petStore";
import { getSeedById } from "../src/data/farmCatalog";
import { getRecipeById } from "../src/data/recipeCatalog";
import {
  JURO_CAMPFIRE_POS,
  LANDMARKS,
  MAP_OBSTACLES,
  resolveHorizontalCollisions,
  BASE_GROUND_Y,
} from "../src/engine/world/mapTerrain";

describe("Campfire Landmark & Cooking System (Pilar 2)", () => {
  beforeEach(() => {
    useCookingStore.getState().resetCooking();
    useMilestoneStore.getState().resetMilestones();
    useFarmStore.getState().resetFarm();
    useGameStore.setState({ coins: 100, caughtFish: {}, logs: [] });
    usePetStore.setState({ hunger: 30, happiness: 30, xp: 0 });
  });

  it("places Api Unggun behind the clearing rotated 90 degrees with solid obstacles", () => {
    expect(JURO_CAMPFIRE_POS.x).toBe(-5.5);
    expect(JURO_CAMPFIRE_POS.z).toBe(15.0);
    expect(JURO_CAMPFIRE_POS.rotationY).toBeCloseTo(Math.PI / 2);
    expect(LANDMARKS.some((l) => l.id === "campfire")).toBe(true);
    expect(
      MAP_OBSTACLES.some(
        (o) => Math.hypot(o.x - JURO_CAMPFIRE_POS.x, o.z - JURO_CAMPFIRE_POS.z) < 0.1
      )
    ).toBe(true);
    expect(
      MAP_OBSTACLES.some(
        (o) => Math.hypot(o.x - JURO_CAMPFIRE_POS.x, o.z - (JURO_CAMPFIRE_POS.z - 1.75)) < 0.1
      )
    ).toBe(true);
    expect(
      MAP_OBSTACLES.some(
        (o) => Math.hypot(o.x - JURO_CAMPFIRE_POS.x, o.z - (JURO_CAMPFIRE_POS.z + 1.75)) < 0.1
      )
    ).toBe(true);
    const col = resolveHorizontalCollisions(JURO_CAMPFIRE_POS.x, JURO_CAMPFIRE_POS.z, BASE_GROUND_Y, 0.4);
    expect(col.hitObstacle).toBe(true);
  });

  it("cooks higher-value dishes than raw crops for both feeding stats and sell price", () => {
    const rawCarrot = getSeedById("carrot")!;
    const roasted = getRecipeById("roasted-carrot")!;
    expect(roasted.sellPrice).toBeGreaterThan(rawCarrot.sellPrice);
    expect(roasted.hungerRestore).toBeGreaterThan(rawCarrot.hungerRestore);
    expect(roasted.happinessRestore).toBeGreaterThan(rawCarrot.happinessRestore);
    expect(roasted.xpReward).toBeGreaterThan(rawCarrot.xpReward);

    useFarmStore.setState({
      cropInventory: {
        "carrot::normal": {
          key: "carrot::normal",
          seedId: "carrot",
          mutation: "normal",
          count: 2,
        },
      },
    });

    expect(useCookingStore.getState().cookRecipe("roasted-carrot")).toBe(true);
    expect(useCookingStore.getState().cookRecipe("roasted-carrot")).toBe(true);
    expect(useCookingStore.getState().cookRecipe("roasted-carrot")).toBe(false);
    expect(useCookingStore.getState().cookedInventory["roasted-carrot"]).toBe(2);
    // Each cookRecipe must increment cook milestone exactly once (+1 per dish, not +2)
    expect(useMilestoneStore.getState().localCounters.cook).toBe(2);

    // Feed 1 roasted carrot
    expect(useCookingStore.getState().feedDishToJuro("roasted-carrot")).toBe(true);
    expect(usePetStore.getState().hunger).toBe(30 + roasted.hungerRestore);
    expect(usePetStore.getState().happiness).toBe(30 + roasted.happinessRestore);

    // Sell 1 roasted carrot
    const earned = useCookingStore.getState().sellDish("roasted-carrot", 1);
    expect(earned).toBe(roasted.sellPrice);
    expect(useGameStore.getState().coins).toBe(100 + earned);
  });
});
