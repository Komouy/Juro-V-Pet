import { describe, it, expect, beforeEach } from "vitest";
import {
  POST_NAP_DAYTIME_ENERGY_FLOOR,
  getLocalDateKey,
  integrateCircadianNeeds,
  isStatAtOneBar,
} from "../src/domain/pet/circadianSchedule";
import { evaluatePersonalityState } from "../src/domain/cognition/personalityEngine";
import { evaluateUrgentNeedSpeech } from "../src/domain/cognition/needSpeechEngine";
import { usePetStore } from "../src/stores/petStore";

function localTimeMs(year: number, month: number, day: number, hour: number, minute = 0): number {
  return new Date(year, month - 1, day, hour, minute, 0, 0).getTime();
}

describe("1-Bar Expression Threshold & Real-Clock Circadian Schedule", () => {
  beforeEach(() => {
    usePetStore.setState({
      hunger: 80,
      energy: 80,
      happiness: 80,
      cleanliness: 80,
      affection: 80,
      currentState: "idle",
      lastDaytimeSleepDate: null,
      lastUpdated: Date.now(),
    });
  });

  it("only switches personality expression, mood, and need speech at 1 bar remaining (<= 25%)", () => {
    expect(isStatAtOneBar(26)).toBe(false);
    expect(isStatAtOneBar(25)).toBe(true);

    const twoBars = { hunger: 26, energy: 26, cleanliness: 26, happiness: 26, affection: 26 };
    expect(evaluatePersonalityState(twoBars).mood).toBe("calm");
    expect(evaluateUrgentNeedSpeech(twoBars)).toBeNull();

    usePetStore.setState(twoBars);
    expect(usePetStore.getState().getMood()).toBe("content");

    const oneBarHunger = { ...twoBars, hunger: 25 };
    expect(evaluatePersonalityState(oneBarHunger).expressionKey).toBe("hungry");
    expect(evaluateUrgentNeedSpeech(oneBarHunger)?.kind).toBe("hungry");

    usePetStore.setState(oneBarHunger);
    expect(usePetStore.getState().getMood()).toBe("hungry");
  });

  it("syncs hunger to 3 meals per day (Pagi, Siang, Malam) with slow overnight decay", () => {
    const breakfastEnd = localTimeMs(2026, 12, 25, 7, 30);
    const lunchTime = localTimeMs(2026, 12, 25, 13, 0);
    const dinnerTime = localTimeMs(2026, 12, 25, 19, 30);
    const midnight = localTimeMs(2026, 12, 26, 0, 0);
    const nextMorning = localTimeMs(2026, 12, 26, 7, 45);

    const atLunch = integrateCircadianNeeds({
      hunger: 100,
      energy: 100,
      happiness: 100,
      cleanliness: 100,
      affection: 100,
      isSleeping: false,
      lastDaytimeSleepDate: null,
      fromMs: breakfastEnd,
      toMs: lunchTime,
    });
    expect(atLunch.hunger).toBeLessThanOrEqual(25);

    const atDinner = integrateCircadianNeeds({
      hunger: 100,
      energy: 100,
      happiness: 100,
      cleanliness: 100,
      affection: 100,
      isSleeping: false,
      lastDaytimeSleepDate: null,
      fromMs: lunchTime,
      toMs: dinnerTime,
    });
    expect(atDinner.hunger).toBeLessThanOrEqual(25);

    const atMidnight = integrateCircadianNeeds({
      hunger: 100,
      energy: 100,
      happiness: 100,
      cleanliness: 100,
      affection: 100,
      isSleeping: false,
      lastDaytimeSleepDate: null,
      fromMs: dinnerTime,
      toMs: midnight,
    });
    expect(atMidnight.hunger).toBeGreaterThan(50);

    const atNextMorning = integrateCircadianNeeds({
      hunger: 100,
      energy: 100,
      happiness: 100,
      cleanliness: 100,
      affection: 100,
      isSleeping: false,
      lastDaytimeSleepDate: null,
      fromMs: dinnerTime,
      toMs: nextMorning,
    });
    expect(atNextMorning.hunger).toBeLessThanOrEqual(25);
  });

  it("allows only 1 daytime nap and drains energy rapidly at night", () => {
    const morningStart = localTimeMs(2026, 12, 25, 6, 0);
    const afternoonNap = localTimeMs(2026, 12, 25, 15, 0);
    const eveningBeforeBed = localTimeMs(2026, 12, 25, 20, 59);
    const nightStart = localTimeMs(2026, 12, 25, 21, 0);
    const lateNight = localTimeMs(2026, 12, 25, 22, 45);

    const beforeFirstNap = integrateCircadianNeeds({
      hunger: 100,
      energy: 100,
      happiness: 100,
      cleanliness: 100,
      affection: 100,
      isSleeping: false,
      lastDaytimeSleepDate: null,
      fromMs: morningStart,
      toMs: afternoonNap,
    });
    expect(beforeFirstNap.energy).toBeLessThanOrEqual(25);

    const afterNapThroughEvening = integrateCircadianNeeds({
      hunger: 100,
      energy: 95,
      happiness: 100,
      cleanliness: 100,
      affection: 100,
      isSleeping: false,
      lastDaytimeSleepDate: getLocalDateKey(afternoonNap),
      fromMs: afternoonNap,
      toMs: eveningBeforeBed,
    });
    expect(afterNapThroughEvening.energy).toBeGreaterThanOrEqual(POST_NAP_DAYTIME_ENERGY_FLOOR);

    const awakeAtNight = integrateCircadianNeeds({
      hunger: 100,
      energy: 75,
      happiness: 100,
      cleanliness: 100,
      affection: 100,
      isSleeping: false,
      lastDaytimeSleepDate: getLocalDateKey(afternoonNap),
      fromMs: nightStart,
      toMs: lateNight,
    });
    expect(awakeAtNight.energy).toBeLessThanOrEqual(25);
  });

  it("syncs cleanliness to 2 baths per day (Pagi & Sore)", () => {
    const morningBath = localTimeMs(2026, 12, 25, 7, 30);
    const soreBath = localTimeMs(2026, 12, 25, 16, 30);
    const midnight = localTimeMs(2026, 12, 26, 0, 0);
    const nextMorningBath = localTimeMs(2026, 12, 26, 7, 30);

    const atSore = integrateCircadianNeeds({
      hunger: 100,
      energy: 100,
      happiness: 100,
      cleanliness: 100,
      affection: 100,
      isSleeping: false,
      lastDaytimeSleepDate: null,
      fromMs: morningBath,
      toMs: soreBath,
    });
    expect(atSore.cleanliness).toBeLessThanOrEqual(25);

    const overnightFromSore = integrateCircadianNeeds({
      hunger: 100,
      energy: 100,
      happiness: 100,
      cleanliness: 100,
      affection: 100,
      isSleeping: false,
      lastDaytimeSleepDate: null,
      fromMs: soreBath,
      toMs: midnight,
    });
    expect(overnightFromSore.cleanliness).toBeGreaterThan(50);

    const atNextMorning = integrateCircadianNeeds({
      hunger: 100,
      energy: 100,
      happiness: 100,
      cleanliness: 100,
      affection: 100,
      isSleeping: false,
      lastDaytimeSleepDate: null,
      fromMs: soreBath,
      toMs: nextMorningBath,
    });
    expect(atNextMorning.cleanliness).toBeLessThanOrEqual(25);
  });

  it("matches single offline jump when stepped in 30-second live ticks", () => {
    const start = localTimeMs(2026, 12, 25, 8, 15);
    const end = localTimeMs(2026, 12, 25, 14, 45);

    const oneShot = integrateCircadianNeeds({
      hunger: 92,
      energy: 88,
      happiness: 95,
      cleanliness: 90,
      affection: 85,
      isSleeping: false,
      lastDaytimeSleepDate: null,
      fromMs: start,
      toMs: end,
    });

    let stepped = {
      hunger: 92,
      energy: 88,
      happiness: 95,
      cleanliness: 90,
      affection: 85,
      lastDaytimeSleepDate: null as string | null,
      lastUpdated: start,
    };
    for (let t = start; t < end; t += 30_000) {
      const nextT = Math.min(end, t + 30_000);
      stepped = integrateCircadianNeeds({
        ...stepped,
        isSleeping: false,
        fromMs: t,
        toMs: nextT,
      });
    }

    expect(stepped.hunger).toBeCloseTo(oneShot.hunger, 6);
    expect(stepped.energy).toBeCloseTo(oneShot.energy, 6);
    expect(stepped.cleanliness).toBeCloseTo(oneShot.cleanliness, 6);
    expect(stepped.happiness).toBeCloseTo(oneShot.happiness, 6);
    expect(stepped.affection).toBeCloseTo(oneShot.affection, 6);
  });
});
