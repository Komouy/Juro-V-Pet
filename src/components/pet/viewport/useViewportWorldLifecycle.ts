import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useCaregiverStore } from "../../../stores/caregiverStore";
import { soundEffects } from "../../../engine/audio/soundEffects";
import {
  isBedtimeHour,
  TIME_THEMES,
  type TimePhase,
} from "../../../utils/timeOfDay";
import {
  getDayTimeWeather,
  isRainingWeather,
  normalizeWeather,
  type DayTimeWeather,
  type WeatherMode,
} from "../../../types/ui";
import {
  readGraphicsEnvironment,
  resolveGraphicsProfile,
  stepDownGraphicsTier,
  type GraphicsQualitySetting,
  type GraphicsTier,
} from "../../../engine/world/graphicsProfile";
import { getEffectiveWeatherPalette } from "./viewportConstants";

interface UseViewportWorldLifecycleParams {
  weather: WeatherMode;
  autoRaining: boolean;
  syncAutoWeather: (nowMs?: number) => void;
  graphicsQuality: GraphicsQualitySetting;
  currentState: string;
  energy: number;
  level: number;
  recentlyLeveledUp: boolean;
  clearLevelUpAlert: () => void;
  pendingEvolutionAlert: unknown;
  clearEvolutionAlert: () => void;
  recoverSleepEnergy: (amount: number) => void;
  recalculateFromTimestamp: () => void;
  addCoins: (amount: number) => void;
  addLog: (type: "clean" | "feed" | "interaction" | "play" | "sleep", message: string) => void;
}

/**
 * Manages real-time valley clock, weather/rain ambience, sleep energy recovery,
 * level-up rewards, tab visibility, and adaptive graphics tier scaling.
 */
export function useViewportWorldLifecycle({
  weather,
  autoRaining,
  syncAutoWeather,
  graphicsQuality,
  currentState,
  energy,
  level,
  recentlyLeveledUp,
  clearLevelUpAlert,
  pendingEvolutionAlert,
  clearEvolutionAlert,
  recoverSleepEnergy,
  recalculateFromTimestamp,
  addCoins,
  addLog,
}: UseViewportWorldLifecycleParams) {
  const [isSoftwareGl, setIsSoftwareGl] = useState(false);
  const [adaptiveTierCap, setAdaptiveTierCap] = useState<GraphicsTier | null>(null);
  const [isTabHidden, setIsTabHidden] = useState(() =>
    typeof document !== "undefined" ? document.visibilityState === "hidden" : false
  );
  const [viewportWidth, setViewportWidth] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth : 1024
  );
  const [now, setNow] = useState(() => new Date());
  const isNightSleep = isBedtimeHour(now);

  useEffect(() => {
    if (pendingEvolutionAlert) {
      clearEvolutionAlert();
    }
  }, [pendingEvolutionAlert, clearEvolutionAlert]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onResize = () => setViewportWidth(window.innerWidth);
    const onVisibilityChange = () => setIsTabHidden(document.visibilityState === "hidden");
    window.addEventListener("resize", onResize, { passive: true });
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  const effectiveGraphicsSetting = useMemo<GraphicsQualitySetting>(() => {
    if (!adaptiveTierCap) return graphicsQuality;
    if (graphicsQuality === "auto") return adaptiveTierCap;
    const rank: Record<GraphicsTier, number> = { low: 0, balanced: 1, high: 2 };
    return rank[adaptiveTierCap] < rank[graphicsQuality] ? adaptiveTierCap : graphicsQuality;
  }, [graphicsQuality, adaptiveTierCap]);

  const graphicsProfile = useMemo(
    () =>
      resolveGraphicsProfile(
        effectiveGraphicsSetting,
        readGraphicsEnvironment({ isSoftwareRenderer: isSoftwareGl, viewportWidth })
      ),
    [effectiveGraphicsSetting, isSoftwareGl, viewportWidth]
  );

  const handleAdaptiveDowngrade = useCallback(() => {
    setAdaptiveTierCap((prev) => stepDownGraphicsTier(prev ?? graphicsProfile.tier));
  }, [graphicsProfile.tier]);

  // Level-up reward bonus
  useEffect(() => {
    if (recentlyLeveledUp) {
      clearLevelUpAlert();
      addCoins(25);
      addLog("interaction", `Juro mencapai Level ${level}! Bonus +25 koin otomatis ditambahkan.`);
      useCaregiverStore.getState().recordAction(
        "interaction",
        `Juro mencapai Level ${level}! (+25 Koin Bonus)`,
        { coins: 25 }
      );
    }
  }, [recentlyLeveledUp, clearLevelUpAlert, addCoins, addLog, level]);

  useEffect(() => {
    syncAutoWeather();
    const interval = setInterval(() => {
      const curr = new Date();
      setNow(curr);
      syncAutoWeather(curr.getTime());
    }, 15000);
    return () => clearInterval(interval);
  }, [syncAutoWeather]);

  useEffect(() => {
    if (currentState !== "sleep") return;
    const timer = setInterval(() => recoverSleepEnergy(3), 2500);
    return () => clearInterval(timer);
  }, [currentState, recoverSleepEnergy]);

  useEffect(() => {
    const timer = setInterval(() => {
      recalculateFromTimestamp();
    }, 30_000);
    return () => clearInterval(timer);
  }, [recalculateFromTimestamp]);

  const lastLowEnergyLogAtRef = useRef(0);
  useEffect(() => {
    if (currentState === "sleep" || Math.round(energy) > 25) return;
    if (Date.now() - lastLowEnergyLogAtRef.current > 120_000) {
      lastLowEnergyLogAtRef.current = Date.now();
      addLog(
        "sleep",
        isNightSleep
          ? `Malam semakin larut dan bar tidur Juro menipis (${Math.round(energy)}%). Silakan tekan tombol "Tidur" agar Juro dapat beristirahat.`
          : `Energi Juro menipis (${Math.round(energy)}%). Silakan tekan tombol "Tidur" agar Juro dapat beristirahat.`
      );
    }
  }, [currentState, energy, isNightSleep, addLog]);

  const isRaining = isRainingWeather(weather, autoRaining);

  useEffect(() => {
    if (!isRaining) return;
    const interval = setInterval(() => soundEffects.playRainDrop(), 2800);
    return () => clearInterval(interval);
  }, [isRaining]);

  const dayTimeWeather: DayTimeWeather =
    weather === "hujan" || weather === "rain"
      ? getDayTimeWeather(now)
      : (normalizeWeather(weather, now) as DayTimeWeather);

  const activePhase: TimePhase = useMemo(() => {
    if (dayTimeWeather === "pagi") return "morning";
    if (dayTimeWeather === "cerah") return "day";
    if (dayTimeWeather === "senja") return "sunset";
    return "night";
  }, [dayTimeWeather]);

  const activeTheme = TIME_THEMES[activePhase];
  const activePalette = useMemo(
    () => getEffectiveWeatherPalette(dayTimeWeather, isRaining),
    [dayTimeWeather, isRaining]
  );

  return {
    now,
    isNightSleep,
    isTabHidden,
    isRaining,
    dayTimeWeather,
    activeTheme,
    activePalette,
    graphicsProfile,
    setIsSoftwareGl,
    handleAdaptiveDowngrade,
  };
}
