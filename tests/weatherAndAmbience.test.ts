// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from "vitest";
import { rollAutoWeatherWindow, useUIStore } from "../src/stores/uiStore";
import { getEffectiveWeatherPalette } from "../src/components/pet/viewport/viewportConstants";
import {
  getDayTimeWeather,
  isNightWeather,
  isRainingWeather,
  getDaysUntilNextSnow,
  isSnowSeasonDate,
  isSnowingWeather,
  normalizeWeather,
} from "../src/types/ui";
import { getTimePhaseFromDate } from "../src/utils/timeOfDay";
import { isWaterAt } from "../src/engine/world/mapTerrain";
import { shouldShowRainLeaf } from "../src/features/character/juroHelpers";

describe("Dynamic Weather & Ambience System", () => {
  beforeEach(() => {
    useUIStore.setState({
      weather: "auto",
      autoRaining: false,
      autoWeatherNextChangeAt: Date.now() + 60_000,
    });
  });

  it("defaults to auto weather mode", () => {
    expect(useUIStore.getState().weather).toBe("auto");
  });

  it("evaluates automatic random rain windows and rolls new state on expiry", () => {
    const now = 1_700_000_000_000;
    const rainyRoll = rollAutoWeatherWindow(now, () => 0.1);
    expect(rainyRoll.isRaining).toBe(true);
    expect(rainyRoll.nextChangeAt).toBeGreaterThan(now);

    const clearRoll = rollAutoWeatherWindow(now, () => 0.9);
    expect(clearRoll.isRaining).toBe(false);
    expect(clearRoll.nextChangeAt).toBeGreaterThan(now);

    useUIStore.setState({
      weather: "auto",
      autoRaining: false,
      autoWeatherNextChangeAt: now - 1,
    });
    useUIStore.getState().syncAutoWeather(now, () => 0.05);
    expect(useUIStore.getState().autoRaining).toBe(true);
    const midYearNormalDay = new Date(2026, 6, 16, 12, 0, 0);
    expect(
      isRainingWeather(
        useUIStore.getState().weather,
        useUIStore.getState().autoRaining,
        midYearNormalDay
      )
    ).toBe(true);
  });

  it("aligns rainy atmosphere lighting and night flag with the active time-of-day", () => {
    const morningRain = getEffectiveWeatherPalette("pagi", true);
    const dayRain = getEffectiveWeatherPalette("cerah", true);
    const sunsetRain = getEffectiveWeatherPalette("senja", true);
    const nightRain = getEffectiveWeatherPalette("malam", true);

    expect(morningRain.isNight).toBe(false);
    expect(dayRain.isNight).toBe(false);
    expect(sunsetRain.isNight).toBe(false);
    expect(nightRain.isNight).toBe(true);
    expect(nightRain.sunIntensity).toBeLessThan(dayRain.sunIntensity);
    expect(nightRain.sky).not.toBe(dayRain.sky);

    expect(getDayTimeWeather(new Date(2026, 0, 1, 22, 0, 0))).toBe("malam");
    expect(isNightWeather("hujan", new Date(2026, 0, 1, 22, 0, 0))).toBe(true);
    expect(isNightWeather("hujan", new Date(2026, 0, 1, 13, 0, 0))).toBe(false);
  });

  it("transitions across auto morning, day, sunset, and night phases accurately", () => {
    const morningDate = new Date(2026, 0, 1, 7, 30, 0);
    const dayDate = new Date(2026, 0, 1, 13, 0, 0);
    const sunsetDate = new Date(2026, 0, 1, 17, 15, 0);
    const nightDate = new Date(2026, 0, 1, 22, 0, 0);
    const lateNightDate = new Date(2026, 0, 1, 3, 0, 0);

    expect(getTimePhaseFromDate(morningDate)).toBe("morning");
    expect(getTimePhaseFromDate(dayDate)).toBe("day");
    expect(getTimePhaseFromDate(sunsetDate)).toBe("sunset");
    expect(getTimePhaseFromDate(nightDate)).toBe("night");
    expect(getTimePhaseFromDate(lateNightDate)).toBe("night");

    expect(normalizeWeather("auto", morningDate)).toBe("pagi");
    expect(normalizeWeather("auto", dayDate)).toBe("cerah");
    expect(normalizeWeather("auto", sunsetDate)).toBe("senja");
    expect(normalizeWeather("auto", nightDate)).toBe("malam");
    expect(normalizeWeather("auto", lateNightDate)).toBe("malam");

    expect(isNightWeather("auto", morningDate)).toBe(false);
    expect(isNightWeather("auto", nightDate)).toBe(true);
  });

  it("detects river and pond water boundaries accurately on mapTerrain", () => {
    expect(isWaterAt(11.1, 3.3)).toBe(false); // Dry cafe plaza (JURO_SHOP_POS)
    expect(isWaterAt(-3.2, -3.2)).toBe(true); // Open canal crossing (bridge removed)
    expect(isWaterAt(0, 0)).toBe(true); // Center of diagonal canal
    expect(isWaterAt(9.5, 9.5)).toBe(true); // Lotus & duck pond
  });

  it("runs a periodic 3-day snow cycle (2 normal green days followed by 1 snow day)", () => {
    // 2026-12-31 (day 20818 % 3 === 1) -> normal green valley
    const dec31 = new Date(2026, 11, 31, 12, 0, 0);
    // 2027-01-01 (day 20819 % 3 === 2) -> normal green valley
    const jan1 = new Date(2027, 0, 1, 12, 0, 0);
    // 2027-01-02 (day 20820 % 3 === 0) -> periodic snow day
    const jan2 = new Date(2027, 0, 2, 12, 0, 0);
    // 2027-01-03 (day 20821 % 3 === 1) -> back to normal green valley
    const jan3 = new Date(2027, 0, 3, 12, 0, 0);
    // 2027-01-05 (day 20823 % 3 === 0) -> next snow day (3 days later)
    const jan5 = new Date(2027, 0, 5, 12, 0, 0);

    expect(isSnowSeasonDate(dec31)).toBe(false);
    expect(isSnowSeasonDate(jan1)).toBe(false);
    expect(isSnowSeasonDate(jan2)).toBe(true);
    expect(isSnowSeasonDate(jan3)).toBe(false);
    expect(isSnowSeasonDate(jan5)).toBe(true);

    expect(getDaysUntilNextSnow(dec31)).toBe(2);
    expect(getDaysUntilNextSnow(jan1)).toBe(1);
    expect(getDaysUntilNextSnow(jan2)).toBe(0);

    expect(isSnowingWeather("auto", dec31)).toBe(false);
    expect(isRainingWeather("auto", true, dec31)).toBe(true);
    expect(isSnowingWeather("auto", jan2)).toBe(true);
    expect(isRainingWeather("auto", true, jan2)).toBe(false);
  });

  it("only shows green leaf parasol in the rain when Juro is not wearing any hat", () => {
    expect(shouldShowRainLeaf(false, null)).toBe(false);
    expect(shouldShowRainLeaf(false, "hat-none")).toBe(false);
    expect(shouldShowRainLeaf(false, "hat-straw")).toBe(false);

    expect(shouldShowRainLeaf(true, null)).toBe(true);
    expect(shouldShowRainLeaf(true, undefined)).toBe(true);
    expect(shouldShowRainLeaf(true, "")).toBe(true);
    expect(shouldShowRainLeaf(true, "hat-none")).toBe(true);

    expect(shouldShowRainLeaf(true, "hat-straw")).toBe(false);
    expect(shouldShowRainLeaf(true, "hat-propeller")).toBe(false);
    expect(shouldShowRainLeaf(true, "hat-wizard")).toBe(false);
    expect(shouldShowRainLeaf(true, "hat-chef")).toBe(false);
    expect(shouldShowRainLeaf(true, "hat-crown")).toBe(false);
  });
});
