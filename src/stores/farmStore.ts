import { create } from "zustand";
import {
  EXTRA_PLOT_UNLOCK_COST,
  INITIAL_UNLOCKED_PLOTS,
  SEED_CATALOG,
  TOTAL_FARM_PLOTS,
  getDirectCropBuyPrice,
  getSeedById,
  type CropMutation,
  type FloraKioskLevel,
  type SeedId,
} from "../data/farmCatalog";
import {
  calculateCropSellPrice,
  computePlotStage,
  createEmptyPlot,
  type FarmPlotState,
} from "../domain/farm/farmRules";
import { sanitizeFloraLevel } from "../domain/farm/floraUpgrades";
import { rollCropMutation } from "../domain/farm/mutationRules";
import { generateNpcSeedStock, getStockWindowId } from "../domain/farm/seedStockEngine";
import {
  localStorageFarmAdapter,
  type FarmSnapshot,
  type HarvestedCropEntry,
} from "../ports/farmSyncPort";
import {
  emitFeedback,
  getActiveCaregiverId,
  getCurrentCoins,
  isPetCurrentlyFull,
  triggerPetFullBelly,
  trySpendCoins,
} from "../application/useCases/careUseCases";
import {
  onAllCropsSold,
  onCropFedToJuro,
  onCropSold,
  onDirectCropPurchased,
  onExtraPlotUnlocked,
  onPlotHarvested,
  onPlotWatered,
  onSeedPlanted,
  onSeedPurchased,
} from "../application/useCases/farmUseCases";

function createEmptySeedMap(): Record<SeedId, number> {
  const map = {} as Record<SeedId, number>;
  for (const s of SEED_CATALOG) {
    map[s.id] = 0;
  }
  return map;
}

function createInitialPlots(): FarmPlotState[] {
  return Array.from({ length: TOTAL_FARM_PLOTS }, (_, i) => createEmptyPlot(i));
}

function buildCropKey(seedId: SeedId, mutation: CropMutation): string {
  return `${seedId}::${mutation}`;
}

function loadInitialSnapshot(): FarmSnapshot {
  const nowWindow = getStockWindowId(Date.now());
  const stored = localStorageFarmAdapter.loadSnapshot();
  if (stored && Array.isArray(stored.plots) && stored.plots.length === TOTAL_FARM_PLOTS) {
    const sameWindow = stored.stockWindowId === nowWindow;
    return {
      plots: stored.plots,
      unlockedPlotCount: Math.max(
        INITIAL_UNLOCKED_PLOTS,
        Math.min(TOTAL_FARM_PLOTS, stored.unlockedPlotCount || INITIAL_UNLOCKED_PLOTS)
      ),
      seedInventory: { ...createEmptySeedMap(), ...(stored.seedInventory ?? {}) },
      cropInventory: stored.cropInventory ?? {},
      stockWindowId: nowWindow,
      purchasedThisWindow: sameWindow
        ? { ...createEmptySeedMap(), ...(stored.purchasedThisWindow ?? {}) }
        : createEmptySeedMap(),
      floraLevel: sanitizeFloraLevel(stored.floraLevel),
    };
  }

  return {
    plots: createInitialPlots(),
    unlockedPlotCount: INITIAL_UNLOCKED_PLOTS,
    seedInventory: createEmptySeedMap(),
    cropInventory: {},
    stockWindowId: nowWindow,
    purchasedThisWindow: createEmptySeedMap(),
    floraLevel: 1,
  };
}

function persistFarmState(state: FarmSnapshot): void {
  localStorageFarmAdapter.saveSnapshot(state);
}

type FarmRealtimePublisher = (snapshot: Pick<FarmSnapshot, "plots" | "unlockedPlotCount">) => void;
let realtimePublisher: FarmRealtimePublisher | null = null;

export function setFarmRealtimePublisher(publisher: FarmRealtimePublisher | null): void {
  realtimePublisher = publisher;
}

function publishSharedPlots(state: FarmSnapshot): void {
  if (realtimePublisher) {
    realtimePublisher({
      plots: state.plots,
      unlockedPlotCount: state.unlockedPlotCount,
    });
  }
}

export interface FarmState extends FarmSnapshot {
  floraLevel: FloraKioskLevel;
  setFloraLevel: (level: number) => void;
  refreshStockIfNeeded: (nowMs?: number) => void;
  getAvailableNpcStock: (nowMs?: number) => Record<SeedId, number>;
  buySeed: (seedId: SeedId, qty?: number, nowMs?: number) => boolean;
  buyDirectCrop: (seedId: SeedId, qty?: number) => boolean;
  plantSeed: (plotId: number, seedId: SeedId, opts?: { isRaining?: boolean; isNight?: boolean; nowMs?: number }) => boolean;
  waterPlot: (plotId: number) => boolean;
  waterAllPlotsForRain: () => void;
  harvestPlot: (plotId: number, nowMs?: number) => { seedId: SeedId; mutation: CropMutation } | null;
  sellCrop: (cropKey: string, qty?: number) => number;
  sellAllCrops: () => number;
  feedCropToJuro: (cropKey: string) => boolean;
  consumeCropForRecipe: (seedId: string, qty: number) => boolean;
  unlockExtraPlot: () => boolean;
  applyRemotePlots: (remote: { plots: FarmPlotState[]; unlockedPlotCount: number }) => void;
  resetFarm: () => void;
}

const initial = loadInitialSnapshot();

function snapshotOf(state: FarmState): FarmSnapshot {
  return {
    plots: state.plots,
    unlockedPlotCount: state.unlockedPlotCount,
    seedInventory: state.seedInventory,
    cropInventory: state.cropInventory,
    stockWindowId: state.stockWindowId,
    purchasedThisWindow: state.purchasedThisWindow,
    floraLevel: state.floraLevel,
  };
}

export const useFarmStore = create<FarmState>((set, get) => ({
  ...initial,
  floraLevel: sanitizeFloraLevel(initial.floraLevel),

  setFloraLevel: (level) => {
    const nextLevel = sanitizeFloraLevel(level);
    const nextSnap: FarmSnapshot = { ...snapshotOf(get()), floraLevel: nextLevel };
    persistFarmState(nextSnap);
    set({ floraLevel: nextLevel });
  },

  refreshStockIfNeeded: (nowMs = Date.now()) => {
    const windowId = getStockWindowId(nowMs);
    if (get().stockWindowId !== windowId) {
      const next = {
        ...snapshotOf(get()),
        stockWindowId: windowId,
        purchasedThisWindow: createEmptySeedMap(),
      };
      persistFarmState(next);
      set({
        stockWindowId: windowId,
        purchasedThisWindow: next.purchasedThisWindow,
      });
    }
  },

  getAvailableNpcStock: (nowMs = Date.now()) => {
    const windowId = getStockWindowId(nowMs);
    const total = generateNpcSeedStock(windowId);
    const purchased = get().stockWindowId === windowId ? get().purchasedThisWindow : createEmptySeedMap();
    const remaining = {} as Record<SeedId, number>;
    for (const seed of SEED_CATALOG) {
      remaining[seed.id] = Math.max(0, (total[seed.id] ?? 0) - (purchased[seed.id] ?? 0));
    }
    return remaining;
  },

  buySeed: (seedId, qty = 1, nowMs = Date.now()) => {
    get().refreshStockIfNeeded(nowMs);
    const spec = getSeedById(seedId);
    const safeQty = Math.floor(qty);
    if (!spec || !Number.isFinite(safeQty) || safeQty <= 0) return false;
    if ((get().floraLevel ?? 1) < spec.requiredFloraLevel) return false;

    const available = get().getAvailableNpcStock(nowMs)[seedId] ?? 0;
    if (available < safeQty) return false;

    const cost = spec.seedPrice * safeQty;
    if (!trySpendCoins(cost, `buy_seed:${seedId}`)) return false;

    const nextSeedInv = {
      ...get().seedInventory,
      [seedId]: (get().seedInventory[seedId] ?? 0) + safeQty,
    };
    const nextPurchased = {
      ...get().purchasedThisWindow,
      [seedId]: (get().purchasedThisWindow[seedId] ?? 0) + safeQty,
    };
    const nextSnap: FarmSnapshot = {
      ...snapshotOf(get()),
      seedInventory: nextSeedInv,
      purchasedThisWindow: nextPurchased,
    };
    persistFarmState(nextSnap);
    set({
      seedInventory: nextSeedInv,
      purchasedThisWindow: nextPurchased,
    });

    onSeedPurchased(spec, safeQty, cost);
    return true;
  },

  buyDirectCrop: (seedId, qty = 1) => {
    const spec = getSeedById(seedId);
    const safeQty = Math.floor(qty);
    if (!spec || !Number.isFinite(qty) || !Number.isInteger(qty) || safeQty <= 0) return false;
    if ((get().floraLevel ?? 1) < spec.requiredFloraLevel) return false;

    const cost = getDirectCropBuyPrice(spec) * safeQty;
    if (!trySpendCoins(cost, `buy_direct_crop:${seedId}`)) return false;

    const state = get();
    const key = buildCropKey(spec.id, "normal");
    const existing = state.cropInventory[key];
    const nextCropInv: Record<string, HarvestedCropEntry> = {
      ...state.cropInventory,
      [key]: existing
        ? { ...existing, count: existing.count + safeQty }
        : { key, seedId: spec.id, mutation: "normal", count: safeQty },
    };
    const nextSnap: FarmSnapshot = {
      ...snapshotOf(state),
      cropInventory: nextCropInv,
    };
    persistFarmState(nextSnap);
    set({ cropInventory: nextCropInv });

    onDirectCropPurchased(spec, safeQty, cost);
    return true;
  },

  plantSeed: (plotId, seedId, opts) => {
    const spec = getSeedById(seedId);
    if (!spec || !Number.isInteger(plotId)) return false;
    const state = get();
    if (plotId < 0 || plotId >= state.unlockedPlotCount) return false;
    const plot = state.plots[plotId];
    if (!plot || plot.seedId !== null) return false;
    if ((state.seedInventory[seedId] ?? 0) < 1) return false;

    const nowMs = opts?.nowMs ?? Date.now();
    const isRaining = Boolean(opts?.isRaining);
    const isNight = Boolean(opts?.isNight);
    const mutation = rollCropMutation({ isRaining, isNight });
    const ownerId = getActiveCaregiverId();

    const nextPlots = state.plots.map((p) =>
      p.id === plotId
        ? {
            ...p,
            seedId,
            plantedAt: nowMs,
            watered: isRaining,
            mutation,
            ownerId,
          }
        : p
    );
    const nextSeedInv = {
      ...state.seedInventory,
      [seedId]: Math.max(0, (state.seedInventory[seedId] ?? 0) - 1),
    };
    const nextSnap: FarmSnapshot = {
      ...snapshotOf(state),
      plots: nextPlots,
      seedInventory: nextSeedInv,
    };
    persistFarmState(nextSnap);
    set({ plots: nextPlots, seedInventory: nextSeedInv });
    publishSharedPlots(nextSnap);
    onSeedPlanted(spec, plotId);
    return true;
  },

  waterPlot: (plotId) => {
    if (!Number.isInteger(plotId)) return false;
    const state = get();
    const plot = state.plots[plotId];
    if (!plot || !plot.seedId || plot.watered) return false;

    const nextPlots = state.plots.map((p) =>
      p.id === plotId ? { ...p, watered: true } : p
    );
    const nextSnap = { ...snapshotOf(state), plots: nextPlots };
    persistFarmState(nextSnap);
    set({ plots: nextPlots });
    publishSharedPlots(nextSnap);
    onPlotWatered(plotId);
    return true;
  },

  waterAllPlotsForRain: () => {
    const state = get();
    let changed = false;
    const nextPlots = state.plots.map((p) => {
      if (!p.seedId) return p;
      const needsWater = !p.watered;
      const canMutateDewy = p.mutation === "normal" && Math.random() < 0.35;
      if (!needsWater && !canMutateDewy) return p;
      changed = true;
      return {
        ...p,
        watered: true,
        mutation: canMutateDewy ? "dewy" : p.mutation,
      };
    });
    if (!changed) return;
    const nextSnap = { ...snapshotOf(state), plots: nextPlots };
    persistFarmState(nextSnap);
    set({ plots: nextPlots });
    publishSharedPlots(nextSnap);
  },

  harvestPlot: (plotId, nowMs = Date.now()) => {
    if (!Number.isInteger(plotId)) return null;
    const state = get();
    const plot = state.plots[plotId];
    if (!plot || !plot.seedId) return null;

    const spec = getSeedById(plot.seedId);
    if (!spec) return null;
    if (computePlotStage(plot, spec, nowMs) !== "ready") return null;

    const mutation: CropMutation = plot.mutation ?? "normal";
    const key = buildCropKey(spec.id, mutation);
    const existing = state.cropInventory[key];
    const nextCropInv: Record<string, HarvestedCropEntry> = {
      ...state.cropInventory,
      [key]: existing
        ? { ...existing, count: existing.count + 1 }
        : { key, seedId: spec.id, mutation, count: 1 },
    };
    const nextPlots = state.plots.map((p) =>
      p.id === plotId ? createEmptyPlot(plotId) : p
    );

    const nextSnap = {
      ...snapshotOf(state),
      plots: nextPlots,
      cropInventory: nextCropInv,
    };
    persistFarmState(nextSnap);
    set({ plots: nextPlots, cropInventory: nextCropInv });
    publishSharedPlots(nextSnap);

    onPlotHarvested(spec, mutation);
    return { seedId: spec.id, mutation };
  },

  sellCrop: (cropKey, qty = 1) => {
    const state = get();
    const entry = state.cropInventory[cropKey];
    const safeQty = Math.floor(qty);
    if (!entry || !Number.isFinite(safeQty) || safeQty <= 0 || entry.count < safeQty) return 0;
    const spec = getSeedById(entry.seedId);
    if (!spec) return 0;

    const earned = calculateCropSellPrice(spec, entry.mutation) * safeQty;
    const nextCropInv = { ...state.cropInventory };
    if (entry.count - safeQty <= 0) {
      delete nextCropInv[cropKey];
    } else {
      nextCropInv[cropKey] = { ...entry, count: entry.count - safeQty };
    }

    persistFarmState({ ...snapshotOf(state), cropInventory: nextCropInv });
    set({ cropInventory: nextCropInv });
    onCropSold(spec, safeQty, earned);
    return earned;
  },

  sellAllCrops: () => {
    const state = get();
    const entries = Object.values(state.cropInventory);
    if (entries.length === 0) return 0;

    let total = 0;
    for (const entry of entries) {
      const spec = getSeedById(entry.seedId);
      if (!spec) continue;
      total += calculateCropSellPrice(spec, entry.mutation) * entry.count;
    }
    if (total <= 0) return 0;

    persistFarmState({ ...snapshotOf(state), cropInventory: {} });
    set({ cropInventory: {} });
    onAllCropsSold(total);
    return total;
  },

  feedCropToJuro: (cropKey) => {
    const state = get();
    const entry = state.cropInventory[cropKey];
    if (!entry || entry.count < 1) return false;
    const spec = getSeedById(entry.seedId);
    if (!spec) return false;
    if (isPetCurrentlyFull()) {
      triggerPetFullBelly();
      emitFeedback({
        text: "Perut Juro sudah penuh",
        type: "hunger",
        colorClass: "bg-[#FFF7ED] text-amber-800 dark:bg-[#29170C] dark:text-amber-300",
        iconType: "food",
      });
      return false;
    }

    const nextCropInv = { ...state.cropInventory };
    if (entry.count <= 1) {
      delete nextCropInv[cropKey];
    } else {
      nextCropInv[cropKey] = { ...entry, count: entry.count - 1 };
    }

    persistFarmState({ ...snapshotOf(state), cropInventory: nextCropInv });
    set({ cropInventory: nextCropInv });

    onCropFedToJuro(spec);
    return true;
  },

  consumeCropForRecipe: (seedId, qty) => {
    const safeQty = Math.floor(qty);
    if (!Number.isFinite(safeQty) || safeQty <= 0) return false;
    const state = get();
    const matching = Object.entries(state.cropInventory)
      .filter(([, entry]) => entry.seedId === seedId && entry.count > 0)
      .sort(([, a], [, b]) => {
        // Prefer consuming normal crops before rare mutated crops
        if (a.mutation === "normal" && b.mutation !== "normal") return -1;
        if (a.mutation !== "normal" && b.mutation === "normal") return 1;
        return 0;
      });

    const total = matching.reduce((sum, [, entry]) => sum + entry.count, 0);
    if (total < safeQty) return false;

    let remaining = safeQty;
    const nextCropInv = { ...state.cropInventory };
    for (const [key, entry] of matching) {
      if (remaining <= 0) break;
      const take = Math.min(entry.count, remaining);
      remaining -= take;
      if (entry.count - take <= 0) {
        delete nextCropInv[key];
      } else {
        nextCropInv[key] = { ...entry, count: entry.count - take };
      }
    }

    persistFarmState({ ...snapshotOf(state), cropInventory: nextCropInv });
    set({ cropInventory: nextCropInv });
    return true;
  },

  unlockExtraPlot: () => {
    const state = get();
    if (state.unlockedPlotCount >= TOTAL_FARM_PLOTS) return false;
    if (getCurrentCoins() < EXTRA_PLOT_UNLOCK_COST) return false;
    if (!trySpendCoins(EXTRA_PLOT_UNLOCK_COST, "unlock_extra_plot")) return false;

    const nextCount = state.unlockedPlotCount + 1;
    const nextSnap = { ...snapshotOf(state), unlockedPlotCount: nextCount };
    persistFarmState(nextSnap);
    set({ unlockedPlotCount: nextCount });
    publishSharedPlots(nextSnap);
    onExtraPlotUnlocked();
    return true;
  },

  applyRemotePlots: (remote) => {
    const nextUnlocked = Math.max(
      INITIAL_UNLOCKED_PLOTS,
      Math.min(TOTAL_FARM_PLOTS, remote.unlockedPlotCount || INITIAL_UNLOCKED_PLOTS)
    );
    const nextSnap: FarmSnapshot = {
      ...snapshotOf(get()),
      plots: remote.plots,
      unlockedPlotCount: nextUnlocked,
    };
    persistFarmState(nextSnap);
    set({
      plots: remote.plots,
      unlockedPlotCount: nextUnlocked,
    });
  },

  resetFarm: () => {
    const empty: FarmSnapshot = {
      plots: createInitialPlots(),
      unlockedPlotCount: INITIAL_UNLOCKED_PLOTS,
      seedInventory: createEmptySeedMap(),
      cropInventory: {},
      stockWindowId: getStockWindowId(Date.now()),
      purchasedThisWindow: createEmptySeedMap(),
    };
    persistFarmState(empty);
    set(empty);
  },
}));
