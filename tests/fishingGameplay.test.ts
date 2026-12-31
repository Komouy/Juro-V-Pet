// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { FISH_CATALOG } from "../src/engine/fishing/fishCatalog";
import {
  CAST_CHARGE_MIN,
  CAST_SWEET_MAX,
  CAST_SWEET_MIN,
  DEFAULT_QUICK_CAST_POWER,
  QUICK_TAP_THRESHOLD_MS,
  computeFishingRewards,
  createFishingSimulation,
  getCastZone,
  getCastZoneLabel,
  isCastOvercast,
  isCastSweetSpot,
  resolveCastPower,
  rollFishForCast,
  rollTreasureLoot,
  stepCastCharge,
  stepFishingSimulation,
} from "../src/engine/fishing/fishingPhysics";

describe("Enhanced Fishing Gameplay Physics & Rewards", () => {
  it("classifies cast power into shallow, medium, and deep zones with exact sweet-spot & overcast validation", () => {
    expect(getCastZone(0.2)).toBe("shallow");
    expect(getCastZone(0.6)).toBe("medium");
    expect(getCastZone(CAST_SWEET_MIN - 0.01)).toBe("medium");
    expect(getCastZone(CAST_SWEET_MIN)).toBe("deep");
    expect(getCastZone(0.95)).toBe("deep");
    expect(getCastZone(CAST_SWEET_MAX)).toBe("deep");
    // Overshooting past CAST_SWEET_MAX must not falsely grant Arus Dalam
    expect(isCastOvercast(0.99)).toBe(true);
    expect(isCastSweetSpot(0.99)).toBe(false);
    expect(getCastZone(0.99)).toBe("medium");
    expect(getCastZone(1.0)).toBe("medium");

    expect(getCastZoneLabel("shallow")).toBe("Tepi Dermaga");
    expect(getCastZoneLabel("medium")).toBe("Tengah Sungai");
    expect(getCastZoneLabel("deep")).toBe("Arus Dalam");
  });

  it("validates quick-tap cast power resolution and bounded oscillating cast meter sweep", () => {
    expect(resolveCastPower(QUICK_TAP_THRESHOLD_MS - 10, 0.1)).toBe(DEFAULT_QUICK_CAST_POWER);
    expect(resolveCastPower(Number.NaN, 0.9)).toBe(DEFAULT_QUICK_CAST_POWER);
    expect(resolveCastPower(450, 0.88)).toBe(0.88);
    expect(resolveCastPower(450, 1.4)).toBe(1);
    expect(resolveCastPower(450, -0.2)).toBe(CAST_CHARGE_MIN);

    const upper = stepCastCharge(0.99, 1, 0.05);
    expect(upper.power).toBe(1);
    expect(upper.direction).toBe(-1);

    const lower = stepCastCharge(CAST_CHARGE_MIN + 0.01, -1, 0.05);
    expect(lower.power).toBe(CAST_CHARGE_MIN);
    expect(lower.direction).toBe(1);
  });

  it("widens the green catch bar slightly for deep casts and active streaks", () => {
    const fish = FISH_CATALOG[0];
    const shallowSim = createFishingSimulation(fish, () => 0.5, {
      castPower: 0.2,
      streak: 0,
      spawnTreasure: false,
    });
    const deepStreakSim = createFishingSimulation(fish, () => 0.5, {
      castPower: 0.9,
      streak: 4,
      spawnTreasure: false,
    });

    expect(deepStreakSim.barHeight).toBeGreaterThan(shallowSim.barHeight);
    expect(deepStreakSim.barHeight).toBeLessThanOrEqual(0.29);
  });

  it("increases rare fish share on deep casts and streaks compared to shallow casts", () => {
    let shallowRare = 0;
    let deepRare = 0;
    const samples = 200;
    for (let i = 0; i < samples; i++) {
      const r = i / samples;
      if (rollFishForCast(0.2, 0, () => r).rarity !== "Umum") shallowRare++;
      if (rollFishForCast(0.9, 4, () => r).rarity !== "Umum") deepRare++;
    }
    expect(deepRare).toBeGreaterThan(shallowRare);
  });

  it("captures treasure chest when player keeps catch bar over chest after spawn delay", () => {
    const fish = FISH_CATALOG[1];
    let sim = createFishingSimulation(fish, () => 0.5, {
      castPower: 0.9,
      streak: 1,
      spawnTreasure: true,
    });
    expect(sim.hasTreasure).toBe(true);
    expect(sim.treasureCaptured).toBe(false);

    // Advance past treasureDelaySec while positioning bar directly over treasure
    sim = {
      ...sim,
      elapsed: sim.treasureDelaySec + 0.1,
      barBottom: Math.max(0, Math.min(1 - sim.barHeight, sim.treasureY - sim.barHeight / 2)),
      progress: 0.55,
    };

    for (let i = 0; i < 55 && !sim.treasureCaptured; i++) {
      sim = {
        ...sim,
        barBottom: Math.max(0, Math.min(1 - sim.barHeight, sim.treasureY - sim.barHeight / 2)),
        barVelocity: 0,
        fishY: sim.treasureY,
      };
      sim = stepFishingSimulation(sim, fish, false, 0.04, () => 0.5);
    }

    expect(sim.treasureCaptured).toBe(true);
    expect(sim.treasureProgress).toBe(1);
  });

  it("computes perfect, deep cast, streak, and treasure loot rewards accurately", () => {
    const rareFish = FISH_CATALOG[3]; // Sangat Langka
    const summary = computeFishingRewards(
      rareFish,
      {
        isPerfect: true,
        castZone: "deep",
        nextStreak: 3,
        treasureCaptured: true,
      },
      () => 0.01 // triggers very rare diamond chance on epic/rare fish
    );

    expect(summary.perfectBonusXp).toBe(10);
    expect(summary.deepCastBonusXp).toBe(6);
    expect(summary.streakBonusXp).toBe(6);
    expect(summary.totalXp).toBe(rareFish.xpReward + 22);
    expect(summary.streakBonusCoins).toBeGreaterThan(0);
    expect(summary.treasureLoot).not.toBeNull();
    expect(summary.treasureLoot!.coins).toBeGreaterThan(40);
    expect(summary.treasureLoot!.diamondAwarded).toBe(true);
    expect(summary.treasureLoot!.crystalReward.amount).toBeGreaterThanOrEqual(1);

    // Mid-roll (0.10) should no longer drop diamonds even on epic fish
    const rareNoDiamond = rollTreasureLoot(rareFish, "deep", () => 0.1);
    expect(rareNoDiamond.diamondAwarded).toBe(false);

    const commonNoDiamond = rollTreasureLoot(FISH_CATALOG[0], "shallow", () => 0.95);
    expect(commonNoDiamond.diamondAwarded).toBe(false);
    expect(commonNoDiamond.coins).toBeGreaterThan(20);
    expect(["quartz", "amber", "emerald", "amethyst"]).toContain(
      commonNoDiamond.crystalReward.id
    );
    expect(commonNoDiamond.crystalReward.amount).toBeGreaterThanOrEqual(1);
  });
});
