// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { describe, it, expect, beforeEach } from "vitest";
import {
  CRYSTAL_CATALOG,
  DEFAULT_CRYSTALS,
  SHOP_FOODS,
  SHOP_TOYS,
  SKIN_CATALOG,
  HAT_CATALOG,
  DEFAULT_UNLOCKED_SKINS,
} from "../src/data/economyCatalog";
import { RECIPE_CATALOG } from "../src/data/recipeCatalog";
import { SEED_CATALOG } from "../src/data/farmCatalog";
import { VALLEY_MILESTONE_TRACKS } from "../src/data/valleyMilestonesCatalog";
import { DAILY_QUEST_TEMPLATES } from "../src/data/dailyQuests";
import { FISH_CATALOG, sanitizeCaughtFishRecord } from "../src/engine/fishing/fishCatalog";
import {
  JURO_CAMPFIRE_POS,
  JURO_FISHING_PIER_SLOT_1,
  JURO_FISHING_PIER_SLOT_2,
  JURO_SEED_NPC_ENTRY_POS,
  WALKABLE_RADIUS,
  getFarmPlotWorldPos,
  isInsideObstacle,
  isWaterAt,
} from "../src/engine/world/mapTerrain";
import { VISITOR_CATALOG } from "../src/data/visitorCatalog";
import { JuroCostumeAccessory } from "../src/features/character/JuroCostumeAccessory";
import { costumeReplacesDefaultArms } from "../src/features/character/costumeRules";
import { persistenceService, sanitizeCaughtFish } from "../src/services/persistenceService";
import { useGameStore } from "../src/stores/gameStore";
import { useCookingStore } from "../src/stores/cookingStore";
import { DEFAULT_FOODS, DEFAULT_TOYS, usePetStore } from "../src/stores/petStore";

describe("Catalog Cross-Reference Integrity", () => {
  it("keeps every recipe ingredient pointing to an existing seed and valid quantity", () => {
    const seedIds = new Set<string>(SEED_CATALOG.map((s) => s.id));
    for (const recipe of RECIPE_CATALOG) {
      const totalIngredientCount =
        recipe.ingredients.length + (recipe.pantrySteps?.length ?? 0);
      expect(totalIngredientCount).toBeGreaterThan(0);
      if (recipe.cookingMethod === "campfire") {
        expect(recipe.ingredients.length).toBeGreaterThan(0);
      }
      for (const ing of recipe.ingredients) {
        expect(ing.qty).toBeGreaterThanOrEqual(1);
        if (ing.kind === "crop") {
          expect(ing.seedId && seedIds.has(ing.seedId), `${recipe.id}: ${ing.seedId}`).toBe(true);
        }
      }
      expect(recipe.sellPrice).toBeGreaterThan(0);
      expect(recipe.hungerRestore).toBeGreaterThan(0);
    }
    expect(new Set(RECIPE_CATALOG.map((r) => r.id)).size).toBe(RECIPE_CATALOG.length);
  });

  it("keeps every milestone reward crystal inside the crystal catalog with ascending tier targets", () => {
    const crystalIds = new Set<string>(CRYSTAL_CATALOG.map((c) => c.id));
    for (const track of VALLEY_MILESTONE_TRACKS) {
      let prevTarget = 0;
      for (const tier of track.tiers) {
        expect(tier.target).toBeGreaterThan(prevTarget);
        prevTarget = tier.target;
        if (tier.reward.crystal) {
          expect(crystalIds.has(tier.reward.crystal.id)).toBe(true);
        }
      }
    }
    expect(Object.keys(DEFAULT_CRYSTALS).sort()).toEqual([...crystalIds].sort());
  });

  it("keeps daily quest templates unique and always completable", () => {
    const ids = DAILY_QUEST_TEMPLATES.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const t of DAILY_QUEST_TEMPLATES) {
      expect(t.targetCount).toBeGreaterThanOrEqual(1);
      expect(t.rewardCoins).toBeGreaterThan(0);
    }
  });

  it("keeps every fish species spawnable with a sellable price and valid weight range", () => {
    expect(new Set(FISH_CATALOG.map((f) => f.id)).size).toBe(FISH_CATALOG.length);
    for (const f of FISH_CATALOG) {
      expect(f.spawnWeight).toBeGreaterThan(0);
      expect(f.sellPrice).toBeGreaterThan(0);
      expect(f.maxWeightKg).toBeGreaterThan(f.minWeightKg);
      expect(f.difficulty).toBeGreaterThanOrEqual(0);
      expect(f.difficulty).toBeLessThanOrEqual(100);
    }
  });

  it("renders a 3D costume for every non-default skin model variant", () => {
    const renderCostume = (
      JuroCostumeAccessory as unknown as {
        type: (props: { modelVariant: string }) => unknown;
      }
    ).type;
    for (const skin of SKIN_CATALOG) {
      if (!skin.modelVariant || skin.modelVariant === "dumpling") continue;
      const element = renderCostume({ modelVariant: skin.modelVariant });
      expect(element, `skin ${skin.id} has no 3D costume`).not.toBeNull();
      expect(skin.hidesHat, `skin ${skin.id} should hide hats`).toBe(true);
    }
    expect(costumeReplacesDefaultArms("classic")).toBe(false);
  });

  it("never auto-grants reward-only skins and keeps default skins valid", () => {
    const skinIds = new Set(SKIN_CATALOG.map((s) => s.id));
    for (const id of DEFAULT_UNLOCKED_SKINS) {
      expect(skinIds.has(id)).toBe(true);
    }
    expect(DEFAULT_UNLOCKED_SKINS).not.toContain("cat-cream-cake");
    expect(HAT_CATALOG.some((h) => h.id === "hat-none")).toBe(true);
  });

  it("keeps diamond bundle skin costs non-negative integers", () => {
    for (const skin of SKIN_CATALOG.filter((s) => s.crystalCost?.crystalId === "diamond")) {
      expect(Number.isInteger(skin.crystalCost!.amount), `skin ${skin.id} cost integer`).toBe(true);
      expect(skin.crystalCost!.amount, `skin ${skin.id} negative cost`).toBeGreaterThanOrEqual(0);
    }
  });

  it("keeps petStore default items and fish sanitizer linked to single sources of truth", () => {
    for (const food of DEFAULT_FOODS) {
      const catalogFood = SHOP_FOODS.find((f) => f.id === food.id);
      expect(catalogFood, food.id).toBeDefined();
      expect(food.name).toBe(catalogFood!.name);
      expect(food.hungerRestore).toBe(catalogFood!.hungerRestore);
      expect(food.happinessGain).toBe(catalogFood!.happinessGain);
      expect(food.xpReward).toBe(catalogFood!.xpReward);
    }
    for (const toy of DEFAULT_TOYS) {
      const catalogToy = SHOP_TOYS.find((t) => t.id === toy.id);
      expect(catalogToy, toy.id).toBeDefined();
      expect(toy.name).toBe(catalogToy!.name);
      expect(toy.energyCost).toBe(catalogToy!.energyCost);
      expect(toy.happinessGain).toBe(catalogToy!.happinessGain);
      expect(toy.xpReward).toBe(catalogToy!.xpReward);
    }
    expect(sanitizeCaughtFish).toBe(sanitizeCaughtFishRecord);
  });
});

describe("World Walk Target Integrity", () => {
  const spots: Array<{ name: string; x: number; z: number }> = [
    { name: "Campfire stand", x: JURO_CAMPFIRE_POS.x + 2.2, z: JURO_CAMPFIRE_POS.z },
    { name: "Bibi Flora entry", x: JURO_SEED_NPC_ENTRY_POS.x, z: JURO_SEED_NPC_ENTRY_POS.z },
    { name: "Pier slot 1", x: JURO_FISHING_PIER_SLOT_1.x, z: JURO_FISHING_PIER_SLOT_1.z },
    { name: "Pier slot 2", x: JURO_FISHING_PIER_SLOT_2.x, z: JURO_FISHING_PIER_SLOT_2.z },
    ...VISITOR_CATALOG.map((v) => ({
      name: `${v.name} stand`,
      x: v.position.x + Math.sin(v.rotationY) * 1.65,
      z: v.position.z + Math.cos(v.rotationY) * 1.65,
    })),
  ];

  it("keeps every interaction stand point inside the walkable island", () => {
    for (const s of spots) {
      expect(Math.hypot(s.x, s.z), s.name).toBeLessThanOrEqual(WALKABLE_RADIUS);
    }
  });

  it("keeps campfire, Bibi Flora and visitor stand points on dry land and unblocked", () => {
    for (const s of spots.filter((p) => !p.name.startsWith("Pier"))) {
      expect(isWaterAt(s.x, s.z), `${s.name} in water`).toBe(false);
      expect(isInsideObstacle(s.x, s.z, 0.3), `${s.name} blocked`).toBe(false);
    }
  });

  it("keeps every unlocked farm plot centre reachable on dry land", () => {
    for (let i = 0; i < 9; i++) {
      const p = getFarmPlotWorldPos(i);
      expect(isWaterAt(p.x, p.z), `plot ${i}`).toBe(false);
      expect(Math.hypot(p.x, p.z)).toBeLessThanOrEqual(WALKABLE_RADIUS);
    }
  });
});

describe("Save File Round Trip", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("preserves diamonds, cooked dishes, fish records and daytime-nap date through export and import", async () => {
    useGameStore.setState({
      coins: 777,
      crystals: { ...DEFAULT_CRYSTALS, diamond: 4, amethyst: 2 },
      caughtFish: { "mas-lembah": { count: 0, bestWeight: 2.4 } },
    });
    useCookingStore.getState().hydrateCooking({ "roasted-garlic-skewers": 3 });
    usePetStore.setState({ lastDaytimeSleepDate: "2026-12-28" });

    const json = await persistenceService.exportSaveFile();

    useGameStore.setState({ coins: 0, crystals: { ...DEFAULT_CRYSTALS }, caughtFish: {} });
    useCookingStore.getState().resetCooking();
    usePetStore.setState({ lastDaytimeSleepDate: null });

    const ok = await persistenceService.importSaveFile(json);
    expect(ok).toBe(true);
    expect(useGameStore.getState().coins).toBe(777);
    expect(useGameStore.getState().crystals.diamond).toBe(4);
    expect(useGameStore.getState().crystals.amethyst).toBe(2);
    expect(useGameStore.getState().caughtFish["mas-lembah"]?.bestWeight).toBe(2.4);
    expect(useCookingStore.getState().cookedInventory["roasted-garlic-skewers"]).toBe(3);
    expect(usePetStore.getState().lastDaytimeSleepDate).toBe("2026-12-28");
  });

  it("rejects corrupted save files without touching current progress", async () => {
    useGameStore.setState({ coins: 321 });
    expect(await persistenceService.importSaveFile("{not json")).toBe(false);
    expect(await persistenceService.importSaveFile("[]")).toBe(false);
    expect(useGameStore.getState().coins).toBe(321);
  });
});
