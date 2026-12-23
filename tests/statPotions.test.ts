import { describe, it, expect, beforeEach } from "vitest";
import { POTION_CATALOG, getPotionById } from "../src/data/economyCatalog";
import { useGameStore } from "../src/stores/gameStore";

describe("Premium Stat Potions", () => {
  beforeEach(() => {
    useGameStore.setState({
      coins: 500,
      potionInventory: {
        "potion-sleep": 0,
        "potion-hunger": 0,
        "potion-affection": 0,
      },
    });
  });

  it("includes sleep, hunger, and affection potions at premium prices and excludes bath/cleanliness", () => {
    const ids = POTION_CATALOG.map((p) => p.id);
    expect(ids).toEqual(["potion-sleep", "potion-hunger", "potion-affection"]);
    for (const potion of POTION_CATALOG) {
      expect(potion.price).toBeGreaterThanOrEqual(200);
      expect("cleanliness" in potion.effects).toBe(false);
    }
  });

  it("validates coins and potion IDs on purchase and consumes stock cleanly", () => {
    const sleep = getPotionById("potion-sleep")!;
    expect(useGameStore.getState().buyPotion("unknown-id")).toBe(false);
    expect(useGameStore.getState().buyPotion(sleep.id)).toBe(true);
    expect(useGameStore.getState().coins).toBe(500 - sleep.price);
    expect(useGameStore.getState().potionInventory[sleep.id]).toBe(1);

    expect(useGameStore.getState().consumePotion(sleep.id)).toBe(true);
    expect(useGameStore.getState().potionInventory[sleep.id]).toBe(0);
    expect(useGameStore.getState().consumePotion(sleep.id)).toBe(false);

    // Rejects purchase when coins are insufficient
    useGameStore.setState({ coins: 50 });
    expect(useGameStore.getState().buyPotion("potion-affection")).toBe(false);
  });
});
