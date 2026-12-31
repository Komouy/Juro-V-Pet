// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from "vitest";
import {
  VISITOR_CATALOG,
  getActiveVisitorForDate,
  getActiveVisitorsForDate,
  getVisitorDateKey,
  isDualVisitorYearEndEvent,
} from "../src/data/visitorCatalog";
import { useVisitorStore, peekVisitorOfferItemName } from "../src/stores/visitorStore";
import { useGameStore } from "../src/stores/gameStore";
import { useCookingStore } from "../src/stores/cookingStore";
import { useMilestoneStore } from "../src/stores/milestoneStore";
import { DEFAULT_CRYSTALS } from "../src/data/economyCatalog";
import { MAP_OBSTACLES, ISLAND_RADIUS } from "../src/engine/world/mapTerrain";

describe("Valley Mysterious Visitors (Rubah Lentera & Pengelana Musim)", () => {
  beforeEach(() => {
    localStorage.clear();
    useVisitorStore.getState().resetVisitorTrades();
    useMilestoneStore.getState().resetMilestones();
    useGameStore.setState({ coins: 50, caughtFish: {}, crystals: { ...DEFAULT_CRYSTALS } });
    useCookingStore.getState().resetCooking();
  });

  it("includes only Rubah Lentera and Pengelana Musim with safe world coordinates and solid obstacles", () => {
    expect(VISITOR_CATALOG.map((v) => v.id)).toEqual(["lantern-fox", "season-traveler"]);
    for (const v of VISITOR_CATALOG) {
      expect(Math.hypot(v.position.x, v.position.z)).toBeLessThan(ISLAND_RADIUS);
      const hasOwnObstacle = MAP_OBSTACLES.some(
        (o) => o.tag === "visitor" && Math.hypot(o.x - v.position.x, o.z - v.position.z) < 0.05
      );
      expect(hasOwnObstacle).toBe(true);

      const overlapsOther = MAP_OBSTACLES.some(
        (o) => o.tag !== "visitor" && Math.hypot(o.x - v.position.x, o.z - v.position.z) < o.radius
      );
      expect(overlapsOther).toBe(false);

      const standX = v.position.x + Math.sin(v.rotationY) * 1.65;
      const standZ = v.position.z + Math.cos(v.rotationY) * 1.65;
      const standBlocked = MAP_OBSTACLES.some(
        (o) => Math.hypot(o.x - standX, o.z - standZ) < o.radius + 0.35
      );
      expect(standBlocked).toBe(false);
    }
  });

  it("keeps both visitors active simultaneously through the end of 2026", () => {
    const dec24 = new Date(2026, 11, 24);
    const dec31 = new Date(2026, 11, 31);
    const jan01 = new Date(2027, 0, 1);
    expect(isDualVisitorYearEndEvent(dec24)).toBe(true);
    expect(isDualVisitorYearEndEvent(dec31)).toBe(true);
    expect(isDualVisitorYearEndEvent(jan01)).toBe(false);
    expect(getActiveVisitorsForDate(dec24)).toHaveLength(2);
    expect(getActiveVisitorsForDate(dec31)).toHaveLength(2);
    expect(getActiveVisitorsForDate(jan01)).toHaveLength(1);
  });

  it("rotates visitors deterministically by date for Solo and Pairing parity", () => {
    const d1 = new Date(2026, 11, 24);
    const d2 = new Date(2026, 11, 25);
    expect(getActiveVisitorForDate(d1).id).toBe(getActiveVisitorForDate(new Date(2026, 11, 24)).id);
    expect(getActiveVisitorForDate(d1).id).not.toBe(getActiveVisitorForDate(d2).id);
  });

  it("allows trading only Epic or Legendary fish with Rubah Lentera once per day", () => {
    const fox = VISITOR_CATALOG.find((v) => v.id === "lantern-fox")!;
    const dateKey = getVisitorDateKey(new Date(2026, 11, 24));

    // Common fish must be rejected
    useGameStore.setState({
      caughtFish: { "mas-lembah": { count: 2, bestWeight: 1.5 } },
    });
    expect(useVisitorStore.getState().tradeWithVisitor(fox, dateKey)).toBe(false);
    expect(useGameStore.getState().caughtFish["mas-lembah"]?.count).toBe(2);

    // Epic fish (pelangi-air-terjun) is also accepted by Rubah Lentera
    // Epic fish (pelangi-air-terjun, koi-mistis) are NOT accepted; only Legendaris fish is accepted
    useGameStore.setState({
      caughtFish: {
        "mas-lembah": { count: 2, bestWeight: 1.5 },
        "pelangi-air-terjun": { count: 1, bestWeight: 1.2 },
        "koi-mistis": { count: 1, bestWeight: 4.0 },
      },
    });
    expect(useVisitorStore.getState().tradeWithVisitor(fox, getVisitorDateKey(new Date(2026, 11, 27)))).toBe(false);
    expect(useGameStore.getState().caughtFish["pelangi-air-terjun"]?.count).toBe(1);
    expect(useGameStore.getState().caughtFish["koi-mistis"]?.count).toBe(1);

    // Legendary fish (iwak-tempe) is accepted
    useGameStore.setState({
      caughtFish: {
        "mas-lembah": { count: 2, bestWeight: 1.5 },
        "iwak-tempe": { count: 1, bestWeight: 4.0 },
      },
    });
    expect(useVisitorStore.getState().tradeWithVisitor(fox, dateKey)).toBe(true);
    expect(useGameStore.getState().crystals.diamond).toBe(fox.rewardDiamonds);
    expect(useGameStore.getState().caughtFish["iwak-tempe"]?.count).toBe(0);
    expect(useGameStore.getState().caughtFish["iwak-tempe"]?.bestWeight).toBe(4.0);
    expect(useGameStore.getState().caughtFish["mas-lembah"]?.count).toBe(2);

    // Cannot trade twice on the same day
    useGameStore.setState({
      caughtFish: { "iwak-tempe": { count: 1, bestWeight: 3.0 } },
    });
    expect(useVisitorStore.getState().tradeWithVisitor(fox, dateKey)).toBe(false);
  });

  it("allows trading 1 cooked dish with Pengelana Musim and awards crystal currency instead of diamonds", () => {
    const traveler = VISITOR_CATALOG.find((v) => v.id === "season-traveler")!;
    const dateKey = getVisitorDateKey(new Date(2026, 11, 25));

    useCookingStore.setState((s) => ({
      cookedInventory: { ...s.cookedInventory, "roasted-garlic-skewers": 1 },
    }));
    expect(useVisitorStore.getState().tradeWithVisitor(traveler, dateKey)).toBe(true);
    expect(useGameStore.getState().crystals.diamond).toBe(0);
    expect(useGameStore.getState().crystals[traveler.rewardCrystalId!]).toBe(
      traveler.rewardCrystalQty
    );
    expect(useCookingStore.getState().cookedInventory["roasted-garlic-skewers"]).toBe(0);
  });

  it("consumes only Legendaris fish and lowest-value dish first while recording crystal milestones", () => {
    const fox = VISITOR_CATALOG.find((v) => v.id === "lantern-fox")!;
    const traveler = VISITOR_CATALOG.find((v) => v.id === "season-traveler")!;
    const dateKey = getVisitorDateKey(new Date(2026, 11, 26));

    // Only Legendaris fish (iwak-tempe) is eligible; Epik fish (koi-mistis) stays untouched
    useGameStore.setState({
      caughtFish: {
        "iwak-tempe": { count: 1, bestWeight: 6.2 },
        "koi-mistis": { count: 1, bestWeight: 3.4 },
      },
    });
    expect(peekVisitorOfferItemName(fox)).toBe("Iwak Tempe");
    expect(useVisitorStore.getState().tradeWithVisitor(fox, dateKey)).toBe(true);
    expect(useGameStore.getState().caughtFish["iwak-tempe"]?.count).toBe(0);
    expect(useGameStore.getState().caughtFish["iwak-tempe"]?.bestWeight).toBe(6.2);
    expect(useGameStore.getState().caughtFish["koi-mistis"]?.count).toBe(1);

    useCookingStore.setState((s) => ({
      cookedInventory: {
        ...s.cookedInventory,
        "spicy-fish-stew": 1,
        "roasted-carrot": 1,
      },
    }));
    expect(peekVisitorOfferItemName(traveler)).toBe("Wortel Panggang");
    expect(useVisitorStore.getState().tradeWithVisitor(traveler, dateKey)).toBe(true);
    expect(useCookingStore.getState().cookedInventory["roasted-carrot"]).toBe(0);
    expect(useCookingStore.getState().cookedInventory["spicy-fish-stew"]).toBe(1);
    expect(useMilestoneStore.getState().localCounters.crystal).toBe(
      fox.rewardDiamonds + (traveler.rewardCrystalQty ?? 0)
    );
  });
});
