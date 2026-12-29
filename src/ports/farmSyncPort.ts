import type { CropMutation, FloraKioskLevel, SeedId } from "../data/farmCatalog";
import type { FarmPlotState } from "../domain/farm/farmRules";

export interface HarvestedCropEntry {
  key: string; // `${seedId}::${mutation}`
  seedId: SeedId;
  mutation: CropMutation;
  count: number;
}

export interface FarmSnapshot {
  plots: FarmPlotState[];
  unlockedPlotCount: number;
  seedInventory: Record<SeedId, number>;
  cropInventory: Record<string, HarvestedCropEntry>;
  stockWindowId: number;
  purchasedThisWindow: Record<SeedId, number>;
  floraLevel?: FloraKioskLevel;
}

/**
 * Hexagonal port for persisting and syncing farm state across solo localStorage
 * and future co-op Firebase room synchronization.
 */
export interface FarmSyncPort {
  loadSnapshot: () => FarmSnapshot | null;
  saveSnapshot: (snapshot: FarmSnapshot) => void;
}

const FARM_STORAGE_KEY = "juro_farm_state_v1";

export const localStorageFarmAdapter: FarmSyncPort = {
  loadSnapshot: () => {
    if (typeof window === "undefined" || typeof localStorage === "undefined") {
      return null;
    }
    try {
      const raw = localStorage.getItem(FARM_STORAGE_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as FarmSnapshot;
    } catch {
      return null;
    }
  },
  saveSnapshot: (snapshot) => {
    if (typeof window === "undefined" || typeof localStorage === "undefined") {
      return;
    }
    try {
      localStorage.setItem(FARM_STORAGE_KEY, JSON.stringify(snapshot));
    } catch {
      // Abaikan error penyimpanan
    }
  },
};
