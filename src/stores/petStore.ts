import { create } from "zustand";
import type { PetMood, PetBehaviorState, PetAttributes, FoodItem, ToyItem } from "../types/pet";
import { soundEffects } from "../engine/audio/soundEffects";
import { SHOP_FOODS, SHOP_TOYS } from "../data/economyCatalog";
import {
  POST_NAP_DAYTIME_ENERGY_FLOOR,
  getLocalDateKey,
  integrateCircadianNeeds,
  isDaytimeHour,
} from "../domain/pet/circadianSchedule";
import { evaluatePersonalityState } from "../domain/cognition/personalityEngine";
import { domainEvents } from "../core/events/domainEvents";

export const FULL_BELLY_THRESHOLD = 100;
export const FULL_BELLY_ANIM_DURATION_MS = 1500;
export const SUGAR_RUSH_DURATION_MS = 13_000;
export const JUNK_BLOAT_DURATION_MS = 14_000;

export function isPetFull(hunger: number): boolean {
  return Math.round(hunger) >= FULL_BELLY_THRESHOLD;
}

export function getFullBellyLine(level = 1): string {
  if (level >= 10) {
    return "Terima kasih ya, tapi perut Juro benar-benar sudah penuh.";
  }
  if (level >= 5) {
    return "Aduh, perut Juro sudah kenyang banget! Simpan untuk nanti ya.";
  }
  return "Perut Juro sudah penuh sekali... tidak muat lagi!";
}

const DEFAULT_FOOD_IDS = ["honey-drop", "orange-slice", "melon-cubes"] as const;
const DEFAULT_TOY_IDS = ["bounce-ball", "bubble-blower"] as const;

export const DEFAULT_FOODS: FoodItem[] = DEFAULT_FOOD_IDS.flatMap((id) => {
  const match = SHOP_FOODS.find((f) => f.id === id);
  if (!match) return [];
  const { price: _price, ...food } = match;
  return [food];
});

export const DEFAULT_TOYS: ToyItem[] = DEFAULT_TOY_IDS.flatMap((id) => {
  const match = SHOP_TOYS.find((t) => t.id === id);
  if (!match) return [];
  const { price: _price, ...toy } = match;
  return [toy];
});

export interface EvolutionAlertData {
  stageNumber: 2 | 3;
  stageName: string;
  level: number;
}

interface PetState {
  name: string;
  level: number;
  xp: number;
  xpToNextLevel: number;
  hunger: number;
  energy: number;
  happiness: number;
  cleanliness: number;
  affection: number;
  currentState: PetBehaviorState;
  currentFoodBeingEaten: FoodItem | null;
  currentToyBeingPlayed: ToyItem | null;
  lastUpdated: number;
  lastDaytimeSleepDate: string | null;
  lastSleepRewardAt: number;
  lastCleanRewardAt: number;
  lastPetRewardAt: number;
  fullBellyAnimUntil: number;
  sugarRushUntil: number;
  junkBloatUntil: number;
  junkBloatIntensity: number;
  lastPosition?: { x: number; y: number; z: number };

  // Level Up & Evolution Alert State
  recentlyLeveledUp: boolean;
  clearLevelUpAlert: () => void;
  pendingEvolutionAlert: EvolutionAlertData | null;
  clearEvolutionAlert: () => void;

  // Actions
  addXP: (amount: number) => boolean;
  feed: () => boolean;
  feedWithItem: (food: FoodItem) => boolean;
  triggerFullBellyReaction: () => void;
  play: () => void;
  playWithItem: (toy: ToyItem) => void;
  clearToyBeingPlayed: () => void;
  sleep: () => void;
  wakeUp: () => void;
  recoverSleepEnergy: (amount?: number) => void;
  decayNightSleep: (amount?: number) => void;
  clean: (amount?: number) => void;
  strokePet: () => void;
  setLastPosition: (pos: { x: number; y: number; z: number }) => void;
  setBehaviorState: (state: PetBehaviorState) => void;
  recalculateFromTimestamp: (nowMs?: number) => void;
  getMood: () => PetMood;
  getAttributes: () => PetAttributes;
}

export const usePetStore = create<PetState>((set, get) => ({
  name: "Juro",
  level: 1,
  xp: 35,
  xpToNextLevel: 100,
  hunger: 80,
  energy: 70,
  happiness: 90,
  cleanliness: 85,
  affection: 50,
  currentState: "idle",
  currentFoodBeingEaten: null,
  currentToyBeingPlayed: null,
  lastUpdated: Date.now(),
  lastDaytimeSleepDate: null,
  lastSleepRewardAt: 0,
  lastCleanRewardAt: 0,
  lastPetRewardAt: 0,
  fullBellyAnimUntil: 0,
  sugarRushUntil: 0,
  junkBloatUntil: 0,
  junkBloatIntensity: 0,
  lastPosition: undefined,
  recentlyLeveledUp: false,
  pendingEvolutionAlert: null,

  setLastPosition: (pos) => set({ lastPosition: pos }),

  clearLevelUpAlert: () => set({ recentlyLeveledUp: false }),
  clearEvolutionAlert: () => set({ pendingEvolutionAlert: null }),

  clearToyBeingPlayed: () => set({ currentToyBeingPlayed: null }),

  getAttributes: () => {
    const { hunger, energy, happiness, cleanliness, affection } = get();
    return { hunger, energy, happiness, cleanliness, affection };
  },

  getMood: () => {
    const state = get();
    const evalState = evaluatePersonalityState(state, {
      isSleeping: state.currentState === "sleep",
    });
    switch (evalState.mood) {
      case "angry":
        return "angry";
      case "hungry":
        return "hungry";
      case "dirty":
        return "dirty";
      case "sleepy":
        return "sleepy";
      case "bored":
        return "bored";
      case "happy":
      case "butterfly_joy":
        return state.happiness > 80 && state.affection > 60 ? "excited" : "happy";
      default:
        return state.happiness > 60 ? "happy" : "content";
    }
  },

  addXP: (amount: number) => {
    if (!Number.isFinite(amount) || amount <= 0) return false;
    const state = get();
    let currentXP = state.xp + Math.round(amount);
    let currentLevel = state.level;
    let targetXP = state.xpToNextLevel;
    let leveledUp = false;
    let evolutionAlert: EvolutionAlertData | null = state.pendingEvolutionAlert;

    while (currentXP >= targetXP) {
      currentXP -= targetXP;
      const prevLvl = currentLevel;
      currentLevel += 1;
      targetXP = currentLevel * 100;
      leveledUp = true;

      // Detect major evolution milestones
      if (prevLvl < 5 && currentLevel >= 5) {
        evolutionAlert = { stageNumber: 2, stageName: "Pangsit Kenyal", level: currentLevel };
      } else if (prevLvl < 10 && currentLevel >= 10) {
        evolutionAlert = { stageNumber: 3, stageName: "Juro Mulia", level: currentLevel };
      }
    }

    set({
      xp: currentXP,
      level: currentLevel,
      xpToNextLevel: targetXP,
      recentlyLeveledUp: leveledUp ? true : state.recentlyLeveledUp,
      pendingEvolutionAlert: evolutionAlert,
    });

    if (leveledUp) {
      soundEffects.playLevelUp();
    }

    return leveledUp;
  },

  setBehaviorState: (currentState) =>
    set((s) => ({
      currentState,
      currentFoodBeingEaten: currentState === "eating" ? s.currentFoodBeingEaten : null,
    })),

  triggerFullBellyReaction: () => {
    const level = get().level;
    const now = Date.now();
    set((s) => ({
      fullBellyAnimUntil: now + FULL_BELLY_ANIM_DURATION_MS,
      currentState: s.currentState === "eating" ? "idle" : s.currentState,
      currentFoodBeingEaten: null,
    }));
    soundEffects.playSquish();
    domainEvents.emit("pet:full_belly", { text: getFullBellyLine(level) });
  },

  feed: () => {
    const food = DEFAULT_FOODS[0];
    return get().feedWithItem(food);
  },

  feedWithItem: (food: FoodItem) => {
    if (isPetFull(get().hunger)) {
      get().triggerFullBellyReaction();
      return false;
    }
    const now = Date.now();
    const cleanDelta = food.cleanlinessDelta ?? 0;
    const isSugarRush = food.bodyEffect === "sugar-rush";
    const isBloat = food.bodyEffect === "chubby-bloat";
    const nextBloatIntensity = food.id === "cheese-burger" ? 1.0 : 0.55;

    set((s) => ({
      hunger: Math.max(0, Math.min(100, s.hunger + food.hungerRestore)),
      happiness: Math.max(0, Math.min(100, s.happiness + food.happinessGain)),
      energy: Math.max(0, Math.min(100, s.energy + food.energyGain)),
      cleanliness: Math.max(0, Math.min(100, s.cleanliness + cleanDelta)),
      currentState: "eating",
      currentFoodBeingEaten: food,
      fullBellyAnimUntil: 0,
      sugarRushUntil: isSugarRush ? now + SUGAR_RUSH_DURATION_MS : s.sugarRushUntil,
      junkBloatUntil: isBloat ? now + JUNK_BLOAT_DURATION_MS : s.junkBloatUntil,
      junkBloatIntensity: isBloat
        ? Math.min(1.25, Math.max(nextBloatIntensity, s.junkBloatUntil > now ? s.junkBloatIntensity + 0.35 : nextBloatIntensity))
        : s.junkBloatIntensity,
      lastUpdated: now,
    }));
    get().addXP(food.xpReward);
    return true;
  },

  play: () => {
    const toy = DEFAULT_TOYS[0];
    get().playWithItem(toy);
  },

  playWithItem: (toy: ToyItem) => {
    const now = Date.now();
    const dateKey = getLocalDateKey(now);
    const hour = new Date(now).getHours();
    set((s) => {
      const nappedToday = s.lastDaytimeSleepDate === dateKey && isDaytimeHour(hour);
      const minEnergy =
        nappedToday && s.energy >= POST_NAP_DAYTIME_ENERGY_FLOOR
          ? POST_NAP_DAYTIME_ENERGY_FLOOR
          : 10;
      return {
        happiness: Math.min(100, s.happiness + toy.happinessGain),
        energy: Math.max(minEnergy, s.energy - toy.energyCost),
        affection: Math.min(100, s.affection + toy.affectionGain),
        hunger: Math.max(10, s.hunger - 2),
        currentState: "play",
        currentToyBeingPlayed: toy,
        lastUpdated: now,
      };
    });
    get().addXP(toy.xpReward);
  },

  sleep: () => {
    const state = get();
    if (state.currentState === "sleep") return;

    const now = Date.now();
    const canReward = now - state.lastSleepRewardAt >= 15_000;
    const hour = new Date(now).getHours();
    const isDaytimeNap = hour >= 6 && hour < 20;

    set((s) => ({
      energy: canReward ? Math.min(100, s.energy + 35) : s.energy,
      hunger: canReward ? Math.max(10, s.hunger - 2) : s.hunger,
      currentState: "sleep",
      lastUpdated: now,
      lastDaytimeSleepDate: isDaytimeNap ? getLocalDateKey(now) : s.lastDaytimeSleepDate,
      lastSleepRewardAt: canReward ? now : s.lastSleepRewardAt,
    }));

    if (canReward) {
      get().addXP(10);
    }
  },

  wakeUp: () => {
    set({
      currentState: "idle",
      lastUpdated: Date.now(),
    });
  },

  recoverSleepEnergy: (amount = 2) => {
    if (!Number.isFinite(amount) || amount <= 0) return;
    const now = Date.now();
    const hour = new Date(now).getHours();
    set((s) => {
      if (s.currentState !== "sleep" || s.energy >= 100) return s;
      const nextEnergy = Math.min(100, s.energy + amount);
      return {
        energy: nextEnergy,
        lastDaytimeSleepDate:
          nextEnergy >= 60 && hour >= 6 && hour < 20
            ? getLocalDateKey(now)
            : s.lastDaytimeSleepDate,
        lastUpdated: now,
      };
    });
  },

  decayNightSleep: (amount = 2) => {
    if (!Number.isFinite(amount) || amount <= 0) return;
    set((s) => {
      if (s.currentState === "sleep" || s.energy <= 0) return s;
      return {
        energy: Math.max(0, s.energy - amount),
        lastUpdated: Date.now(),
      };
    });
  },

  clean: (amount = 35) => {
    const now = Date.now();
    const canRewardXp = now - get().lastCleanRewardAt >= 10_000;
    const safeAmount = Number.isFinite(amount) && amount > 0 ? amount : 35;

    set((s) => ({
      cleanliness: Math.min(100, s.cleanliness + safeAmount),
      happiness: Math.min(100, s.happiness + 8),
      affection: Math.min(100, s.affection + 5),
      currentState: "happy",
      lastUpdated: now,
      lastCleanRewardAt: canRewardXp ? now : s.lastCleanRewardAt,
    }));

    if (canRewardXp) {
      get().addXP(15);
    }
  },

  strokePet: () => {
    const now = Date.now();
    const canRewardXp = now - get().lastPetRewardAt >= 4_000;

    set((s) => ({
      affection: Math.min(100, s.affection + 6),
      happiness: Math.min(100, s.happiness + 4),
      currentState: s.currentState === "sleep" ? "sleep" : "happy",
      lastUpdated: now,
      lastPetRewardAt: canRewardXp ? now : s.lastPetRewardAt,
    }));

    if (canRewardXp) {
      get().addXP(6);
    }
  },

  recalculateFromTimestamp: (nowMs = Date.now()) => {
    set((s) => {
      const next = integrateCircadianNeeds({
        hunger: s.hunger,
        energy: s.energy,
        happiness: s.happiness,
        cleanliness: s.cleanliness,
        affection: s.affection,
        isSleeping: s.currentState === "sleep",
        lastDaytimeSleepDate: s.lastDaytimeSleepDate,
        fromMs: s.lastUpdated,
        toMs: nowMs,
      });
      return {
        hunger: next.hunger,
        energy: next.energy,
        happiness: next.happiness,
        cleanliness: next.cleanliness,
        affection: next.affection,
        lastDaytimeSleepDate: next.lastDaytimeSleepDate,
        lastUpdated: next.lastUpdated,
      };
    });
  },
}));

// Preserve live petStore data across Vite HMR reloads so editing pet modules never resets local progress
if (import.meta.hot) {
  const hmrData = import.meta.hot.data as { snapshot?: Record<string, unknown> };
  if (hmrData.snapshot) {
    usePetStore.setState(hmrData.snapshot);
  }
  import.meta.hot.dispose((data: { snapshot?: Record<string, unknown> }) => {
    const state = usePetStore.getState();
    const snapshot: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(state)) {
      if (typeof value !== "function") {
        snapshot[key] = value;
      }
    }
    data.snapshot = snapshot;
  });
}
