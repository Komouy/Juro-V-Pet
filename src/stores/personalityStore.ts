import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  BUTTERFLY_DURATION_MS,
  USER_MOVE_STAY_MS,
} from "../domain/cognition/personalityEngine";

export type EpisodicMemoryCategory =
  | "farm"
  | "fishing"
  | "mining"
  | "care"
  | "butterfly"
  | "social"
  | "pangsit";

export interface EpisodicMemoryEntry {
  id: string;
  summary: string;
  category: EpisodicMemoryCategory;
  timestamp: number;
}

const MAX_EPISODIC_MEMORIES = 5;

export interface PersonalityStoreState {
  butterflyActiveUntil: number;
  lastButterflyAt: number;
  userStayUntil: number;
  episodicMemory: EpisodicMemoryEntry[];
  triggerButterflyMoment: (durationMs?: number, nowMs?: number) => void;
  clearButterflyMoment: () => void;
  setUserMoveStayPause: (durationMs?: number, nowMs?: number) => void;
  clearUserMoveStayPause: () => void;
  recordMoment: (
    summary: string,
    category: EpisodicMemoryCategory,
    nowMs?: number
  ) => void;
  resetPersonality: () => void;
}

export const usePersonalityStore = create<PersonalityStoreState>()(
  persist(
    (set) => ({
      butterflyActiveUntil: 0,
      lastButterflyAt: 0,
      userStayUntil: 0,
      episodicMemory: [],

      triggerButterflyMoment: (
        durationMs = BUTTERFLY_DURATION_MS,
        nowMs = Date.now()
      ) =>
        set({
          butterflyActiveUntil: nowMs + Math.max(1000, durationMs),
          lastButterflyAt: nowMs,
        }),

      clearButterflyMoment: () => set({ butterflyActiveUntil: 0 }),

      setUserMoveStayPause: (
        durationMs = USER_MOVE_STAY_MS,
        nowMs = Date.now()
      ) =>
        set({
          userStayUntil: nowMs + Math.max(0, durationMs),
        }),

      clearUserMoveStayPause: () => set({ userStayUntil: 0 }),

      recordMoment: (summary, category, nowMs = Date.now()) => {
        const clean = summary.trim();
        if (!clean) return;
        set((state) => {
          const entry: EpisodicMemoryEntry = {
            id: `ep-${nowMs}-${Math.random().toString(36).slice(2, 6)}`,
            summary: clean,
            category,
            timestamp: nowMs,
          };
          return {
            episodicMemory: [entry, ...state.episodicMemory].slice(
              0,
              MAX_EPISODIC_MEMORIES
            ),
          };
        });
      },

      resetPersonality: () =>
        set({
          butterflyActiveUntil: 0,
          lastButterflyAt: 0,
          userStayUntil: 0,
          episodicMemory: [],
        }),
    }),
    {
      name: "juro_personality_v1",
      partialize: (state) => ({
        lastButterflyAt: state.lastButterflyAt,
        episodicMemory: state.episodicMemory,
      }),
    }
  )
);
