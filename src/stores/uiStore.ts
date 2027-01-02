import { create } from "zustand";
import type { ThemeMode, WeatherMode } from "../types/ui";
import type { GraphicsQualitySetting } from "../engine/world/graphicsProfile";

export type ToastTone = "success" | "warn" | "info";
export type ActionMenuStyle = "floating" | "dock";
export type MinigameGuideId = "fishing" | "mining" | "farm";
export type MinigameGuideSteps = Record<MinigameGuideId, number>;

export interface UIToast {
  id: number;
  text: string;
  tone: ToastTone;
}

let toastSeq = 0;

const ATMOSPHERE_CYCLE: WeatherMode[] = [
  "auto",
  "pagi",
  "cerah",
  "senja",
  "malam",
  "hujan",
  "salju",
];

const AUTO_RAIN_PROBABILITY = 0.24;
const AUTO_RAIN_MIN_MS = 120_000;
const AUTO_RAIN_RANGE_MS = 120_000;
const AUTO_CLEAR_MIN_MS = 240_000;
const AUTO_CLEAR_RANGE_MS = 240_000;
const AUTO_WEATHER_STORAGE_KEY = "juro_auto_weather_window";

export interface AutoWeatherWindow {
  isRaining: boolean;
  nextChangeAt: number;
}

export function rollAutoWeatherWindow(
  nowMs: number = Date.now(),
  rng: () => number = Math.random
): AutoWeatherWindow {
  const isRaining = rng() < AUTO_RAIN_PROBABILITY;
  const duration = isRaining
    ? AUTO_RAIN_MIN_MS + Math.round(rng() * AUTO_RAIN_RANGE_MS)
    : AUTO_CLEAR_MIN_MS + Math.round(rng() * AUTO_CLEAR_RANGE_MS);
  return {
    isRaining,
    nextChangeAt: nowMs + duration,
  };
}

function loadOrCreateAutoWeather(nowMs: number = Date.now()): AutoWeatherWindow {
  if (typeof window !== "undefined" && window.localStorage) {
    try {
      const raw = window.localStorage.getItem(AUTO_WEATHER_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AutoWeatherWindow>;
        if (
          typeof parsed.isRaining === "boolean" &&
          typeof parsed.nextChangeAt === "number" &&
          nowMs < parsed.nextChangeAt
        ) {
          return { isRaining: parsed.isRaining, nextChangeAt: parsed.nextChangeAt };
        }
      }
    } catch {
      // ignore corrupted storage entry
    }
  }
  const rolled = rollAutoWeatherWindow(nowMs);
  persistAutoWeather(rolled);
  return rolled;
}

function persistAutoWeather(win: AutoWeatherWindow): void {
  if (typeof window !== "undefined" && window.localStorage) {
    try {
      window.localStorage.setItem(AUTO_WEATHER_STORAGE_KEY, JSON.stringify(win));
    } catch {
      // ignore storage quota errors
    }
  }
}

import { STORY_TUTORIAL_STEPS } from "../data/storyTutorialCatalog";

const VALLEY_TOUR_SEEN_STORAGE_KEY = "juro_valley_tour_seen_v1";
const STORY_CLAIMED_STEPS_STORAGE_KEY = "juro_story_tutorial_claimed_v1";
const MINIGAME_GUIDES_STORAGE_KEY = "juro_minigame_guides_v1";

function loadClaimedStorySteps(): string[] {
  if (typeof window === "undefined" || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(STORY_CLAIMED_STEPS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === "string")
      : [];
  } catch {
    return [];
  }
}

function persistClaimedStorySteps(ids: string[]): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    window.localStorage.setItem(STORY_CLAIMED_STEPS_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // ignore storage quota errors
  }
}

const DEFAULT_MINIGAME_GUIDES: MinigameGuideSteps = {
  fishing: 0,
  mining: 0,
  farm: 0,
};

function sanitizeGuideStep(val: unknown): number {
  if (typeof val !== "number" || !Number.isFinite(val)) return 0;
  const rounded = Math.trunc(val);
  return rounded < 0 ? -1 : Math.min(5, rounded);
}

function loadMinigameGuides(): MinigameGuideSteps {
  if (typeof window === "undefined" || !window.localStorage) {
    return { ...DEFAULT_MINIGAME_GUIDES };
  }
  try {
    const raw = window.localStorage.getItem(MINIGAME_GUIDES_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_MINIGAME_GUIDES };
    const parsed = JSON.parse(raw) as Partial<MinigameGuideSteps>;
    return {
      fishing: sanitizeGuideStep(parsed.fishing),
      mining: sanitizeGuideStep(parsed.mining),
      farm: sanitizeGuideStep(parsed.farm),
    };
  } catch {
    return { ...DEFAULT_MINIGAME_GUIDES };
  }
}

function persistMinigameGuides(guides: MinigameGuideSteps): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    window.localStorage.setItem(MINIGAME_GUIDES_STORAGE_KEY, JSON.stringify(guides));
  } catch {
    // ignore storage quota errors
  }
}

const getInitialHasSeenValleyTour = (): boolean => {
  if (typeof window !== "undefined" && window.localStorage) {
    return window.localStorage.getItem(VALLEY_TOUR_SEEN_STORAGE_KEY) === "true";
  }
  return false;
};

const AUDIO_VOLUMES_STORAGE_KEY = "juro_audio_volumes_v1";

interface AudioVolumes {
  masterVolume: number;
  bgmVolume: number;
  sfxVolume: number;
}

function clampVolume(v: unknown, fallback = 100): number {
  if (typeof v !== "number" || !Number.isFinite(v)) return fallback;
  return Math.max(0, Math.min(100, Math.round(v)));
}

function loadAudioVolumes(): AudioVolumes {
  const defaults: AudioVolumes = { masterVolume: 100, bgmVolume: 100, sfxVolume: 100 };
  if (typeof window === "undefined" || !window.localStorage) return defaults;
  try {
    const raw = window.localStorage.getItem(AUDIO_VOLUMES_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<AudioVolumes>;
    return {
      masterVolume: clampVolume(parsed.masterVolume, 100),
      bgmVolume: clampVolume(parsed.bgmVolume, 100),
      sfxVolume: clampVolume(parsed.sfxVolume, 100),
    };
  } catch {
    return defaults;
  }
}

function persistAudioVolumes(vols: AudioVolumes): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    window.localStorage.setItem(AUDIO_VOLUMES_STORAGE_KEY, JSON.stringify(vols));
  } catch {
    // ignore storage quota errors
  }
}

interface UIState {
  theme: ThemeMode;
  weather: WeatherMode;
  autoRaining: boolean;
  autoWeatherNextChangeAt: number;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  masterVolume: number;
  bgmVolume: number;
  sfxVolume: number;
  hasSeenIntro: boolean;
  hasSeenValleyTour: boolean;
  isValleyTourActive: boolean;
  valleyTourStep: number;
  claimedStoryStepIds: string[];
  minigameGuides: MinigameGuideSteps;
  actionMenuStyle: ActionMenuStyle;
  graphicsQuality: GraphicsQualitySetting;
  toast: UIToast | null;
  toggleTheme: () => void;
  toggleWeather: () => void;
  cycleAtmosphere: () => void;
  setWeather: (weather: WeatherMode) => void;
  syncAutoWeather: (nowMs?: number, rng?: () => number) => void;
  toggleSound: () => void;
  toggleHaptics: () => void;
  setMasterVolume: (value: number) => void;
  setBgmVolume: (value: number) => void;
  setSfxVolume: (value: number) => void;
  markIntroSeen: () => void;
  resetIntro: () => void;
  resetStoryClaimedSteps: () => void;
  startValleyTour: () => void;
  nextValleyTourStep: () => void;
  prevValleyTourStep: () => void;
  advanceStoryTutorialProgress: (
    completedStepId: string,
    nextStepIndex: number,
    finishedAll: boolean
  ) => void;
  finishValleyTour: () => void;
  advanceMinigameGuide: (
    game: MinigameGuideId,
    completedStep: number,
    totalSteps?: number
  ) => void;
  dismissMinigameGuide: (game: MinigameGuideId) => void;
  setActionMenuStyle: (style: ActionMenuStyle) => void;
  setGraphicsQuality: (quality: GraphicsQualitySetting) => void;
  showToast: (text: string, tone?: ToastTone) => void;
  clearToast: () => void;
}

const getInitialActionMenuStyle = (): ActionMenuStyle => {
  if (typeof window !== "undefined" && window.localStorage) {
    const saved = window.localStorage.getItem("juro_action_menu_style");
    if (saved === "floating" || saved === "dock") {
      return saved;
    }
  }
  return "floating";
};

const getInitialGraphicsQuality = (): GraphicsQualitySetting => {
  if (typeof window !== "undefined" && window.localStorage) {
    const saved = window.localStorage.getItem("juro_graphics_quality");
    if (saved === "auto" || saved === "low" || saved === "balanced" || saved === "high") {
      return saved;
    }
  }
  return "auto";
};

const INTRO_SEEN_STORAGE_KEY = "juro_has_seen_intro";
const HAPTICS_ENABLED_STORAGE_KEY = "juro_haptics_enabled_v1";

const getInitialHapticsEnabled = (): boolean => {
  if (typeof window !== "undefined" && window.localStorage) {
    const saved = window.localStorage.getItem(HAPTICS_ENABLED_STORAGE_KEY);
    if (saved === "false") return false;
  }
  return true;
};

const getInitialHasSeenIntro = (): boolean => {
  if (typeof window !== "undefined" && window.localStorage) {
    return window.localStorage.getItem(INTRO_SEEN_STORAGE_KEY) === "true";
  }
  return false;
};

const initialAutoWeather = loadOrCreateAutoWeather();
const initialVolumes = loadAudioVolumes();

export const useUIStore = create<UIState>((set, get) => ({
  theme: "light",
  weather: "auto",
  autoRaining: initialAutoWeather.isRaining,
  autoWeatherNextChangeAt: initialAutoWeather.nextChangeAt,
  soundEnabled: initialVolumes.masterVolume > 0,
  hapticsEnabled: getInitialHapticsEnabled(),
  masterVolume: initialVolumes.masterVolume,
  bgmVolume: initialVolumes.bgmVolume,
  sfxVolume: initialVolumes.sfxVolume,
  hasSeenIntro: getInitialHasSeenIntro(),
  hasSeenValleyTour: getInitialHasSeenValleyTour(),
  isValleyTourActive: false,
  valleyTourStep: 0,
  claimedStoryStepIds: loadClaimedStorySteps(),
  minigameGuides: loadMinigameGuides(),
  actionMenuStyle: getInitialActionMenuStyle(),
  graphicsQuality: getInitialGraphicsQuality(),
  toast: null,
  toggleTheme: () => {
    if (typeof document !== "undefined") {
      document.documentElement.classList.remove("dark");
    }
    set({ theme: "light" });
  },
  toggleWeather: () =>
    set((s) => {
      if (s.weather === "clear") {
        return { weather: "rain" };
      }
      if (s.weather === "rain") {
        return { weather: "clear" };
      }
      const idx = ATMOSPHERE_CYCLE.indexOf(s.weather);
      const next = ATMOSPHERE_CYCLE[(idx + 1) % ATMOSPHERE_CYCLE.length];
      return { weather: next };
    }),
  cycleAtmosphere: () =>
    set((s) => {
      const normalizedCurrent: WeatherMode =
        s.weather === "clear" ? "cerah" : s.weather === "rain" ? "hujan" : s.weather;
      const idx = ATMOSPHERE_CYCLE.indexOf(normalizedCurrent);
      const next = ATMOSPHERE_CYCLE[(idx + 1) % ATMOSPHERE_CYCLE.length];
      return { weather: next };
    }),
  setWeather: (weather) => set({ weather }),
  syncAutoWeather: (nowMs = Date.now(), rng = Math.random) => {
    const { autoWeatherNextChangeAt } = get();
    if (nowMs >= autoWeatherNextChangeAt) {
      const rolled = rollAutoWeatherWindow(nowMs, rng);
      persistAutoWeather(rolled);
      set({
        autoRaining: rolled.isRaining,
        autoWeatherNextChangeAt: rolled.nextChangeAt,
      });
    }
  },
  toggleSound: () =>
    set((s) => {
      const nextEnabled = !s.soundEnabled;
      if (nextEnabled && s.masterVolume === 0) {
        persistAudioVolumes({
          masterVolume: 80,
          bgmVolume: s.bgmVolume,
          sfxVolume: s.sfxVolume,
        });
        return { soundEnabled: true, masterVolume: 80 };
      }
      return { soundEnabled: nextEnabled };
    }),
  toggleHaptics: () =>
    set((s) => {
      const next = !s.hapticsEnabled;
      if (typeof window !== "undefined" && window.localStorage) {
        try {
          window.localStorage.setItem(HAPTICS_ENABLED_STORAGE_KEY, String(next));
        } catch {
          // ignore storage quota errors
        }
      }
      return { hapticsEnabled: next };
    }),
  setMasterVolume: (value) =>
    set((s) => {
      const next = clampVolume(value, s.masterVolume);
      persistAudioVolumes({
        masterVolume: next,
        bgmVolume: s.bgmVolume,
        sfxVolume: s.sfxVolume,
      });
      return { masterVolume: next, soundEnabled: next > 0 };
    }),
  setBgmVolume: (value) =>
    set((s) => {
      const next = clampVolume(value, s.bgmVolume);
      persistAudioVolumes({
        masterVolume: s.masterVolume,
        bgmVolume: next,
        sfxVolume: s.sfxVolume,
      });
      return { bgmVolume: next };
    }),
  setSfxVolume: (value) =>
    set((s) => {
      const next = clampVolume(value, s.sfxVolume);
      persistAudioVolumes({
        masterVolume: s.masterVolume,
        bgmVolume: s.bgmVolume,
        sfxVolume: next,
      });
      return { sfxVolume: next };
    }),
  markIntroSeen: () => {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(INTRO_SEEN_STORAGE_KEY, "true");
    }
    set({ hasSeenIntro: true });
  },
  resetIntro: () => {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.removeItem(INTRO_SEEN_STORAGE_KEY);
      window.localStorage.removeItem(VALLEY_TOUR_SEEN_STORAGE_KEY);
      window.localStorage.removeItem(MINIGAME_GUIDES_STORAGE_KEY);
    }
    set({
      hasSeenIntro: false,
      hasSeenValleyTour: false,
      isValleyTourActive: false,
      valleyTourStep: 0,
      minigameGuides: { ...DEFAULT_MINIGAME_GUIDES },
    });
  },
  resetStoryClaimedSteps: () => {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.removeItem(STORY_CLAIMED_STEPS_STORAGE_KEY);
    }
    set({ claimedStoryStepIds: [] });
  },
  advanceMinigameGuide: (game, completedStep, totalSteps = 3) =>
    set((s) => {
      const current = s.minigameGuides[game];
      if (current !== completedStep) return s;
      const nextStep = completedStep + 1 < totalSteps ? completedStep + 1 : -1;
      const updated: MinigameGuideSteps = {
        ...s.minigameGuides,
        [game]: nextStep,
      };
      persistMinigameGuides(updated);
      return { minigameGuides: updated };
    }),
  dismissMinigameGuide: (game) =>
    set((s) => {
      if (s.minigameGuides[game] === -1) return s;
      const updated: MinigameGuideSteps = {
        ...s.minigameGuides,
        [game]: -1,
      };
      persistMinigameGuides(updated);
      return { minigameGuides: updated };
    }),
  startValleyTour: () => {
    set({ isValleyTourActive: true, valleyTourStep: 0 });
  },
  nextValleyTourStep: () => {
    const { valleyTourStep } = get();
    if (valleyTourStep + 1 >= STORY_TUTORIAL_STEPS.length) {
      get().finishValleyTour();
    } else {
      set({ valleyTourStep: valleyTourStep + 1 });
    }
  },
  prevValleyTourStep: () => {
    set((s) => ({ valleyTourStep: Math.max(0, s.valleyTourStep - 1) }));
  },
  advanceStoryTutorialProgress: (completedStepId, nextStepIndex, finishedAll) => {
    set((s) => {
      const nextClaimed = s.claimedStoryStepIds.includes(completedStepId)
        ? s.claimedStoryStepIds
        : [...s.claimedStoryStepIds, completedStepId];
      persistClaimedStorySteps(nextClaimed);
      if (finishedAll) {
        if (typeof window !== "undefined" && window.localStorage) {
          window.localStorage.setItem(VALLEY_TOUR_SEEN_STORAGE_KEY, "true");
        }
        return {
          claimedStoryStepIds: nextClaimed,
          hasSeenValleyTour: true,
          isValleyTourActive: false,
          valleyTourStep: 0,
        };
      }
      return {
        claimedStoryStepIds: nextClaimed,
        valleyTourStep: nextStepIndex,
      };
    });
  },
  finishValleyTour: () => {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(VALLEY_TOUR_SEEN_STORAGE_KEY, "true");
    }
    set({ hasSeenValleyTour: true, isValleyTourActive: false, valleyTourStep: 0 });
  },
  setActionMenuStyle: (style) => {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem("juro_action_menu_style", style);
    }
    set({ actionMenuStyle: style });
  },
  setGraphicsQuality: (quality) => {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem("juro_graphics_quality", quality);
    }
    set({ graphicsQuality: quality });
  },
  showToast: (text, tone = "success") =>
    set({
      toast: {
        id: ++toastSeq,
        text,
        tone,
      },
    }),
  clearToast: () => set({ toast: null }),
}));
