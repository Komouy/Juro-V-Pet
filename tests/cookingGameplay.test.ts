// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from "vitest";
import { RECIPE_CATALOG, getRecipeById } from "../src/data/recipeCatalog";
import {
  FLIP_GOOD_MAX,
  FLIP_GOOD_MIN,
  FLIP_PERFECT_MAX,
  FLIP_PERFECT_MIN,
  createCampfireSimulation,
  evaluateCookingOutcome,
  getFlipZoneQuality,
  getHeatProfileSpec,
  isFlipInGoodZone,
  isFlipInPerfectZone,
  stepCampfireSimulation,
  triggerSkilletFlip,
} from "../src/engine/cooking/cookingEngine";
import { useCookingStore } from "../src/stores/cookingStore";
import { useFarmStore } from "../src/stores/farmStore";
import { useGameStore } from "../src/stores/gameStore";

describe("Enhanced Campfire Cooking Engine & Recipes", () => {
  beforeEach(() => {
    localStorage.clear();
    useCookingStore.getState().resetCooking();
    useFarmStore.getState().resetFarm();
    useGameStore.setState({ coins: 100, caughtFish: {}, logs: [] });
  });

  it("includes expanded recipes with valid heat profiles covering melon, mushroom, and star-flower", () => {
    expect(RECIPE_CATALOG.length).toBeGreaterThanOrEqual(8);
    expect(getRecipeById("melon-honey-glaze")?.heatProfile).toBe("gentle");
    expect(getRecipeById("grilled-mushroom-skewer")?.heatProfile).toBe("sear");
    expect(getRecipeById("starlight-fish-stew")?.heatProfile).toBe("sear");
  });

  it("validates exact flip timing boundaries and handles non-finite inputs safely", () => {
    expect(getFlipZoneQuality(FLIP_GOOD_MIN - 1)).toBe("miss");
    expect(getFlipZoneQuality(FLIP_GOOD_MIN)).toBe("good");
    expect(getFlipZoneQuality(FLIP_PERFECT_MIN - 1)).toBe("good");
    expect(isFlipInPerfectZone(FLIP_PERFECT_MIN)).toBe(true);
    expect(getFlipZoneQuality(FLIP_PERFECT_MIN)).toBe("perfect");
    expect(getFlipZoneQuality(FLIP_PERFECT_MAX)).toBe("perfect");
    expect(isFlipInGoodZone(FLIP_GOOD_MAX)).toBe(true);
    expect(getFlipZoneQuality(FLIP_GOOD_MAX)).toBe("good");
    expect(getFlipZoneQuality(FLIP_GOOD_MAX + 1)).toBe("miss");
    expect(getFlipZoneQuality(Number.NaN)).toBe("miss");

    const recipe = getRecipeById("roasted-carrot")!;
    const sim = createCampfireSimulation(recipe);
    const stepped = stepCampfireSimulation(sim, recipe, true, Number.NaN, Number.NaN);
    expect(Number.isFinite(stepped.heat)).toBe(true);
    expect(Number.isFinite(stepped.doneness)).toBe(true);
  });

  it("raises heat when fanning, cools when released, and transitions from heat to flip phase at 100% doneness", () => {
    const recipe = getRecipeById("grilled-river-fish")!;
    const spec = getHeatProfileSpec(recipe.heatProfile);
    let sim = createCampfireSimulation(recipe);
    expect(sim.phase).toBe("heat");

    const initialHeat = sim.heat;
    sim = stepCampfireSimulation(sim, recipe, true, 0.05);
    expect(sim.heat).toBeGreaterThan(initialHeat);

    const heated = sim.heat;
    sim = stepCampfireSimulation(sim, recipe, false, 0.05);
    expect(sim.heat).toBeLessThan(heated);

    // Keep heat inside ideal band until doneness completes
    const midIdeal = (spec.idealMin + spec.idealMax) / 2;
    for (let i = 0; i < 120 && sim.phase === "heat"; i++) {
      const shouldFan = sim.heat < midIdeal;
      sim = stepCampfireSimulation(sim, recipe, shouldFan, 0.04);
    }

    expect(sim.phase).toBe("flip");
    expect(sim.doneness).toBe(1);
    expect(sim.idealSeconds).toBeGreaterThan(1.5);
  });

  it("grades 2 perfect flips and steady ideal heat as Istimewa with extra portion and rare diamond on special recipes", () => {
    const specialRecipe = getRecipeById("starlight-fish-stew")!;
    const spec = getHeatProfileSpec(specialRecipe.heatProfile);
    let sim = createCampfireSimulation(specialRecipe);

    const midIdeal = (spec.idealMin + spec.idealMax) / 2;
    for (let i = 0; i < 120 && sim.phase === "heat"; i++) {
      sim = stepCampfireSimulation(sim, specialRecipe, sim.heat < midIdeal, 0.04);
    }
    expect(sim.phase).toBe("flip");

    // Perfect Flip 1
    sim = { ...sim, flipCursor: FLIP_PERFECT_MIN + 5 };
    sim = triggerSkilletFlip(sim, specialRecipe, 1);
    expect(sim.phase).toBe("flip");
    expect(sim.lastFlipQuality).toBe("perfect");

    // Perfect Flip 2
    sim = { ...sim, flipCursor: FLIP_PERFECT_MIN + 5 };
    sim = triggerSkilletFlip(sim, specialRecipe, 1);
    expect(sim.phase).toBe("done");
    expect(sim.outcome).not.toBeNull();
    expect(sim.outcome!.grade).toBe("istimewa");
    expect(sim.outcome!.extraPortions).toBe(1);
    expect(sim.outcome!.bonusCoins).toBeGreaterThanOrEqual(24);
    expect(sim.outcome!.diamondBonus).toBe(true);
  });

  it("downgrades scorched and missed flips to Matang without bonus coins", () => {
    const recipe = getRecipeById("strawberry-jam")!;
    const outcome = evaluateCookingOutcome(
      {
        idealSeconds: 0.4,
        heatElapsed: 4.0,
        scorchSeconds: 1.5,
        flipResults: ["miss", "miss"],
      },
      recipe,
      0
    );
    expect(outcome.grade).toBe("matang");
    expect(outcome.bonusCoins).toBe(0);
    expect(outcome.extraPortions).toBe(0);
  });

  it("cooks new Starlight Fish Stew, prefers normal crops & cheapest fish, and preserves fish bestWeight", () => {
    useGameStore.getState().addCaughtFish("iwak-tempe", 6.4);
    useGameStore.getState().addCaughtFish("mas-lembah", 1.2);
    useFarmStore.setState({
      cropInventory: {
        "star-flower::golden": {
          key: "star-flower::golden",
          seedId: "star-flower",
          mutation: "golden",
          count: 1,
        },
        "star-flower::normal": {
          key: "star-flower::normal",
          seedId: "star-flower",
          mutation: "normal",
          count: 1,
        },
      },
    });

    expect(useCookingStore.getState().canCook("starlight-fish-stew")).toBe(true);
    const ok = useCookingStore
      .getState()
      .cookRecipe("starlight-fish-stew", { extraPortions: 1, qualityLabel: "Istimewa" });
    expect(ok).toBe(true);
    expect(useCookingStore.getState().cookedInventory["starlight-fish-stew"]).toBe(2);

    // Normal crop was consumed first, golden mutation preserved
    expect(useFarmStore.getState().cropInventory["star-flower::normal"]).toBeUndefined();
    expect(useFarmStore.getState().cropInventory["star-flower::golden"]?.count).toBe(1);

    // Common fish was consumed first, Legendary Iwak Tempe untouched, and bestWeight kept intact
    expect(useGameStore.getState().caughtFish["iwak-tempe"]?.count).toBe(1);
    expect(useGameStore.getState().caughtFish["mas-lembah"]?.count).toBe(0);
    expect(useGameStore.getState().caughtFish["mas-lembah"]?.bestWeight).toBe(1.2);
  });
});
