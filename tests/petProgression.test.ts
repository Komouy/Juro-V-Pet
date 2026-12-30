import { describe, it, expect, beforeEach } from "vitest";
import { usePetStore, DEFAULT_FOODS, DEFAULT_TOYS } from "../src/stores/petStore";
import { useGameStore } from "../src/stores/gameStore";

describe("Virtual Pet Core & Progression", () => {
  beforeEach(() => {
    usePetStore.setState({
      level: 1,
      xp: 0,
      xpToNextLevel: 100,
      hunger: 50,
      energy: 50,
      happiness: 50,
      cleanliness: 50,
      affection: 50,
      recentlyLeveledUp: false,
      pendingEvolutionAlert: null,
    });
  });

  it("accumulates XP correctly without level up", () => {
    const leveledUp = usePetStore.getState().addXP(40);
    expect(leveledUp).toBe(false);
    expect(usePetStore.getState().xp).toBe(40);
    expect(usePetStore.getState().level).toBe(1);
  });

  it("triggers level up and updates target XP when threshold is crossed", () => {
    const leveledUp = usePetStore.getState().addXP(120);
    expect(leveledUp).toBe(true);

    const state = usePetStore.getState();
    expect(state.level).toBe(2);
    expect(state.xp).toBe(20); // 120 - 100 = 20 rollover
    expect(state.xpToNextLevel).toBe(200); // 2 * 100 = 200
    expect(state.recentlyLeveledUp).toBe(true);
  });

  it("feedWithItem applies food-specific bonuses and adds XP", () => {
    const melon = DEFAULT_FOODS[2]; // Potongan Melon Embun (synced from SHOP_FOODS)
    usePetStore.getState().feedWithItem(melon);

    const state = usePetStore.getState();
    expect(state.hunger).toBe(50 + melon.hungerRestore);
    expect(state.happiness).toBe(50 + melon.happinessGain);
    expect(state.energy).toBe(50 + (melon.energyGain ?? 0));
    expect(state.xp).toBe(melon.xpReward);
    expect(state.currentState).toBe("eating");
  });

  it("playWithItem applies toy bonuses and reduces energy", () => {
    const ball = DEFAULT_TOYS[0]; // Bola Pantul Karet (synced from SHOP_TOYS)
    usePetStore.getState().playWithItem(ball);

    const state = usePetStore.getState();
    expect(state.happiness).toBe(50 + ball.happinessGain);
    expect(state.affection).toBe(50 + ball.affectionGain);
    expect(state.energy).toBe(50 - ball.energyCost);
    expect(state.xp).toBe(ball.xpReward);
    expect(state.currentState).toBe("play");
  });

  it("sleep action restores energy and sets sleep state", () => {
    usePetStore.getState().sleep();
    const state = usePetStore.getState();
    expect(state.energy).toBe(85); // 50 + 35
    expect(state.currentState).toBe("sleep");
  });

  it("clean action restores cleanliness and boosts affection", () => {
    usePetStore.getState().clean();
    const state = usePetStore.getState();
    expect(state.cleanliness).toBe(85); // 50 + 35
    expect(state.affection).toBe(55); // 50 + 5
    expect(state.currentState).toBe("happy");
  });

  it("does not trigger evolution alert on standard level ups (e.g. Lv 2)", () => {
    usePetStore.getState().addXP(150);
    const state = usePetStore.getState();
    expect(state.level).toBe(2);
    expect(state.pendingEvolutionAlert).toBeNull();
  });

  it("triggers evolution alert for Stage 2 (Pangsit Kenyal) upon reaching Level 5", () => {
    usePetStore.setState({ level: 4, xp: 350, xpToNextLevel: 400 });
    usePetStore.getState().addXP(60); // Crosses into Level 5

    const state = usePetStore.getState();
    expect(state.level).toBe(5);
    expect(state.pendingEvolutionAlert).not.toBeNull();
    expect(state.pendingEvolutionAlert?.stageNumber).toBe(2);
    expect(state.pendingEvolutionAlert?.stageName).toBe("Pangsit Kenyal");

    usePetStore.getState().clearEvolutionAlert();
    expect(usePetStore.getState().pendingEvolutionAlert).toBeNull();
  });

  it("triggers evolution alert for Stage 3 (Juro Mulia) upon reaching Level 10", () => {
    usePetStore.setState({ level: 9, xp: 880, xpToNextLevel: 900 });
    usePetStore.getState().addXP(50); // Crosses into Level 10

    const state = usePetStore.getState();
    expect(state.level).toBe(10);
    expect(state.pendingEvolutionAlert).not.toBeNull();
    expect(state.pendingEvolutionAlert?.stageNumber).toBe(3);
    expect(state.pendingEvolutionAlert?.stageName).toBe("Juro Mulia");
  });

  it("computes physical growth scale accurately from Level 1 to 10+", () => {
    const calcGrowth = (lvl: number) =>
      Number((0.68 + (Math.min(10, Math.max(1, lvl)) - 1) * (0.52 / 9)).toFixed(3));

    expect(calcGrowth(1)).toBe(0.68);
    expect(calcGrowth(5)).toBeCloseTo(0.911, 2);
    expect(calcGrowth(10)).toBe(1.2);
    expect(calcGrowth(15)).toBe(1.2); // Capped at adult maximum
  });

  it("handles claiming Stage 2 evolution reward (+250 coins and Sakura Lembut skin)", () => {
    useGameStore.setState({
      coins: 100,
      unlockedSkins: ["classic-orange"],
      claimedEvolutionRewards: [],
    });

    // Fails when level is below 5
    const failRes = useGameStore.getState().claimEvolutionReward(2, 3);
    expect(failRes.success).toBe(false);
    expect(useGameStore.getState().coins).toBe(100);

    // Succeeds when level >= 5
    const okRes = useGameStore.getState().claimEvolutionReward(2, 5);
    expect(okRes.success).toBe(true);
    expect(useGameStore.getState().coins).toBe(350); // 100 + 250
    expect(useGameStore.getState().unlockedSkins).toContain("sakura-petal");
    expect(useGameStore.getState().claimedEvolutionRewards).toContain(2);

    // Prevents double claiming
    const dupeRes = useGameStore.getState().claimEvolutionReward(2, 5);
    expect(dupeRes.success).toBe(false);
    expect(useGameStore.getState().coins).toBe(350);
  });

  it("handles claiming Stage 3 evolution reward (+500 coins, 2 amethyst, and Mahkota Mulia hat)", () => {
    useGameStore.setState({
      coins: 200,
      crystals: { quartz: 0, amber: 0, emerald: 0, amethyst: 1 },
      unlockedHats: ["hat-none"],
      claimedEvolutionRewards: [],
    });

    // Fails when level is below 10
    const failRes = useGameStore.getState().claimEvolutionReward(3, 8);
    expect(failRes.success).toBe(false);
    expect(useGameStore.getState().coins).toBe(200);

    // Succeeds when level >= 10
    const okRes = useGameStore.getState().claimEvolutionReward(3, 10);
    expect(okRes.success).toBe(true);
    expect(useGameStore.getState().coins).toBe(700); // 200 + 500
    expect(useGameStore.getState().crystals.amethyst).toBe(3); // 1 + 2
    expect(useGameStore.getState().unlockedHats).toContain("hat-crown");
    expect(useGameStore.getState().claimedEvolutionRewards).toContain(3);

    // Prevents double claiming
    const dupeRes = useGameStore.getState().claimEvolutionReward(3, 10);
    expect(dupeRes.success).toBe(false);
    expect(useGameStore.getState().coins).toBe(700);
  });
});
