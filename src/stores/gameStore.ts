import { create } from "zustand";
import { createFishingSlice } from "./gameSlices/fishingSlice";
import { createInventorySlice } from "./gameSlices/inventorySlice";
import { createMiningSlice } from "./gameSlices/miningSlice";
import {
  emitCoinEarned,
  registerCoinListener,
  type ActivityLog,
  type CaughtFishRecord,
  type DigTileResult,
  type GameState,
  type ResetFloorResult,
} from "./gameSlices/types";
import { createWardrobeSlice } from "./gameSlices/wardrobeSlice";

export {
  registerCoinListener,
  type ActivityLog,
  type CaughtFishRecord,
  type DigTileResult,
  type ResetFloorResult,
};

export const useGameStore = create<GameState>()((set, get, api) => ({
  coins: 50,
  logs: [
    {
      id: "log-1",
      type: "interaction",
      message: "Juro baru saja bangun dan menyapa Anda dengan riang.",
      timestamp: Date.now() - 1000 * 60 * 5,
    },
  ],

  addLog: (type, message) =>
    set((s) => ({
      logs: [
        {
          id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          type,
          message,
          timestamp: Date.now(),
        },
        ...s.logs.slice(0, 19),
      ],
    })),

  addCoins: (amount, trackQuest = true) => {
    if (!Number.isFinite(amount) || amount === 0) return;
    set((s) => ({ coins: Math.max(0, s.coins + amount) }));
    if (trackQuest && amount > 0) {
      emitCoinEarned(amount);
    }
  },

  ...createMiningSlice(set, get, api),
  ...createFishingSlice(set, get, api),
  ...createInventorySlice(set, get, api),
  ...createWardrobeSlice(set, get, api),
}));

// Preserve live gameStore data across Vite HMR reloads so editing economy/slice files never resets local progress
if (import.meta.hot) {
  const hmrData = import.meta.hot.data as { snapshot?: Partial<GameState> };
  if (hmrData.snapshot) {
    useGameStore.setState(hmrData.snapshot);
  }
  import.meta.hot.dispose((data: { snapshot?: Partial<GameState> }) => {
    const state = useGameStore.getState();
    const snapshot: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(state)) {
      if (typeof value !== "function") {
        snapshot[key] = value;
      }
    }
    data.snapshot = snapshot as Partial<GameState>;
  });
}
