import { describe, it, expect, beforeEach } from "vitest";
import {
  canAfford,
  parseStrictPositiveInt,
  toNonNegativeFinite,
  toPositiveInt,
} from "../src/domain/validators/economyValidators";
import { registerCoinListener, useGameStore } from "../src/stores/gameStore";

describe("Economy validators & store guards", () => {
  beforeEach(() => {
    registerCoinListener(null);
    useGameStore.setState({
      coins: 100,
      foodInventory: { "orange-slice": 1 },
      crystals: { quartz: 3, ruby: 0, sapphire: 0, amethyst: 0, prism: 0 },
      caughtFish: {},
      unlockedSkins: ["classic-orange"],
      activeSkin: "classic-orange",
    });
  });

  it("rejects non-finite, negative, and fractional values cleanly", () => {
    expect(toPositiveInt(NaN)).toBe(0);
    expect(toPositiveInt(Infinity)).toBe(0);
    expect(toPositiveInt(-5)).toBe(0);
    expect(toPositiveInt(2.9)).toBe(2);

    expect(parseStrictPositiveInt(1.5)).toBeNull();
    expect(parseStrictPositiveInt(0)).toBeNull();
    expect(parseStrictPositiveInt(NaN)).toBeNull();
    expect(parseStrictPositiveInt(3)).toBe(3);

    expect(toNonNegativeFinite(NaN, 10)).toBe(10);
    expect(toNonNegativeFinite(-12, 10)).toBe(0);
    expect(toNonNegativeFinite(42)).toBe(42);

    expect(canAfford(100, NaN)).toBe(false);
    expect(canAfford(100, -1)).toBe(false);
    expect(canAfford(100, 100)).toBe(true);
    expect(canAfford(50, 100)).toBe(false);
  });

  it("blocks invalid buyFood, addCoins, addCrystal, and sellCrystal inputs", () => {
    const store = useGameStore.getState();

    expect(store.buyFood("orange-slice", 1.5)).toBe(false);
    expect(store.buyFood("orange-slice", NaN)).toBe(false);
    expect(store.buyFood("orange-slice", Infinity)).toBe(false);
    expect(useGameStore.getState().coins).toBe(100);

    store.addCoins(NaN);
    store.addCoins(Infinity);
    expect(useGameStore.getState().coins).toBe(100);

    store.addCrystal("quartz", 1.5);
    store.addCrystal("quartz", -2);
    expect(useGameStore.getState().crystals.quartz).toBe(3);

    expect(store.sellCrystal("quartz", NaN)).toBe(0);
    expect(store.sellCrystal("quartz", 0.5)).toBe(0);
    expect(useGameStore.getState().crystals.quartz).toBe(3);
  });

  it("prevents unlocking evolution-reward skins directly via unlockSkin", () => {
    const ok = useGameStore.getState().unlockSkin("sakura-petal");
    expect(ok).toBe(false);
    expect(useGameStore.getState().unlockedSkins).not.toContain("sakura-petal");
  });

  it("supports multiple coin listeners and clean unsubscribe", () => {
    const callsA: number[] = [];
    const callsB: number[] = [];
    const unsubA = registerCoinListener((amt) => callsA.push(amt));
    registerCoinListener((amt) => callsB.push(amt));

    useGameStore.getState().addCoins(25, true);
    expect(callsA).toEqual([25]);
    expect(callsB).toEqual([25]);

    unsubA();
    useGameStore.getState().addCoins(10, true);
    expect(callsA).toEqual([25]);
    expect(callsB).toEqual([25, 10]);
  });

  it("preserves unknown fish records when selling all fish", () => {
    useGameStore.setState({
      caughtFish: {
        "mystery-fish": { count: 2, bestWeight: 1.4 },
      },
    });
    const earned = useGameStore.getState().sellAllFish();
    expect(earned).toBe(0);
    expect(useGameStore.getState().caughtFish["mystery-fish"]).toEqual({
      count: 2,
      bestWeight: 1.4,
    });
  });
});
