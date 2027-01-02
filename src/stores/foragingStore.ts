import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  getActiveForageSpots,
  getForageWindowId,
  type ActiveForageSpot,
} from "../domain/world/foragingEngine";
import type { ForageItemSpec } from "../data/foragingCatalog";

export interface ForagingSyncSnapshot {
  windowId: number;
  collectedSpotIds: string[];
}

export interface ForagingStoreState {
  windowId: number;
  collectedSpotIds: string[];
  totalCollectedCount: number;
  syncWindow: (nowMs?: number) => void;
  getVisibleSpots: (nowMs?: number) => ActiveForageSpot[];
  collectSpot: (spotId: string, nowMs?: number) => ForageItemSpec | null;
  mergeRemoteForaging: (remote: ForagingSyncSnapshot) => void;
  resetForaging: () => void;
}

export const useForagingStore = create<ForagingStoreState>()(
  persist(
    (set, get) => ({
      windowId: getForageWindowId(),
      collectedSpotIds: [],
      totalCollectedCount: 0,

      syncWindow: (nowMs = Date.now()) => {
        const nextWindow = getForageWindowId(nowMs);
        if (get().windowId !== nextWindow) {
          set({
            windowId: nextWindow,
            collectedSpotIds: [],
          });
        }
      },

      getVisibleSpots: (nowMs = Date.now()) => {
        const currentWindow = getForageWindowId(nowMs);
        const state = get();
        const collected =
          state.windowId === currentWindow ? state.collectedSpotIds : [];
        return getActiveForageSpots(currentWindow, collected);
      },

      collectSpot: (spotId, nowMs = Date.now()) => {
        const currentWindow = getForageWindowId(nowMs);
        const state = get();
        const baseCollected =
          state.windowId === currentWindow ? state.collectedSpotIds : [];
        if (baseCollected.includes(spotId)) return null;

        const visible = getActiveForageSpots(currentWindow, baseCollected);
        const match = visible.find((spot) => spot.id === spotId);
        if (!match) return null;

        set({
          windowId: currentWindow,
          collectedSpotIds: [...baseCollected, spotId],
          totalCollectedCount: state.totalCollectedCount + 1,
        });
        return match.spec;
      },

      mergeRemoteForaging: (remote) => {
        if (
          !remote ||
          typeof remote.windowId !== "number" ||
          !Array.isArray(remote.collectedSpotIds)
        ) {
          return;
        }
        const safeRemoteIds = remote.collectedSpotIds.filter(
          (id): id is string => typeof id === "string"
        );
        const state = get();
        if (remote.windowId > state.windowId) {
          set({
            windowId: remote.windowId,
            collectedSpotIds: Array.from(new Set(safeRemoteIds)),
          });
          return;
        }
        if (remote.windowId === state.windowId) {
          const merged = Array.from(
            new Set([...state.collectedSpotIds, ...safeRemoteIds])
          );
          if (merged.length !== state.collectedSpotIds.length) {
            set({ collectedSpotIds: merged });
          }
        }
      },

      resetForaging: () =>
        set({
          windowId: getForageWindowId(),
          collectedSpotIds: [],
          totalCollectedCount: 0,
        }),
    }),
    {
      name: "juro_foraging_v1",
      partialize: (state) => ({
        windowId: state.windowId,
        collectedSpotIds: state.collectedSpotIds,
        totalCollectedCount: state.totalCollectedCount,
      }),
    }
  )
);
