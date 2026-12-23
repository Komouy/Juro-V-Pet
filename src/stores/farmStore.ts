import { create } from "zustand";
import {
  EXTRA_PLOT_UNLOCK_COST,
  INITIAL_UNLOCKED_PLOTS,
  MUTATION_CATALOG,
  SEED_CATALOG,
  TOTAL_FARM_PLOTS,
  getSeedById,
  type CropMutation,
  type SeedId,
} from "../data/farmCatalog";
import {
  calculateCropSellPrice,
  computePlotStage,
  createEmptyPlot,
  type FarmPlotState,
} from "../domain/farm/farmRules";
import { rollCropMutation } from "../domain/farm/mutationRules";
import { generateNpcSeedStock, getStockWindowId } from "../domain/farm/seedStockEngine";
import {
  localStorageFarmAdapter,
  type FarmSnapshot,
  type HarvestedCropEntry,
} from "../ports/farmSyncPort";
import { useGameStore } from "./gameStore";
import { usePetStore } from "./petStore";
import { useCaregiverStore } from "./caregiverStore";
import { useJournalStore } from "./journalStore";
import { useMilestoneStore } from "./milestoneStore";
import { useFloatingFeedbackStore } from "./floatingFeedbackStore";
import { soundEffects } from "../engine/audio/soundEffects";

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
    };
  }

  return {
    plots: createInitialPlots(),
    unlockedPlotCount: INITIAL_UNLOCKED_PLOTS,
    seedInventory: createEmptySeedMap(),
    cropInventory: {},
    stockWindowId: nowWindow,
    purchasedThisWindow: createEmptySeedMap(),
  };
}

function persistFarmState(state: FarmSnapshot): void {
  localStorageFarmAdapter.saveSnapshot(state);
}

export interface FarmState extends FarmSnapshot {
  refreshStockIfNeeded: (nowMs?: number) => void;
  getAvailableNpcStock: (nowMs?: number) => Record<SeedId, number>;
  buySeed: (seedId: SeedId, qty?: number, nowMs?: number) => boolean;
  plantSeed: (plotId: number, seedId: SeedId, opts?: { isRaining?: boolean; isNight?: boolean; nowMs?: number }) => boolean;
  waterPlot: (plotId: number) => boolean;
  waterAllPlotsForRain: () => void;
  harvestPlot: (plotId: number, nowMs?: number) => { seedId: SeedId; mutation: CropMutation } | null;
  sellCrop: (cropKey: string, qty?: number) => number;
  sellAllCrops: () => number;
  feedCropToJuro: (cropKey: string) => boolean;
  unlockExtraPlot: () => boolean;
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
  };
}

export const useFarmStore = create<FarmState>((set, get) => ({
  ...initial,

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

    const available = get().getAvailableNpcStock(nowMs)[seedId] ?? 0;
    if (available < safeQty) return false;

    const cost = spec.seedPrice * safeQty;
    const game = useGameStore.getState();
    if (game.coins < cost) return false;

    useGameStore.setState((s) => ({ coins: s.coins - cost }));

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

    const logText = `Membeli ${safeQty}× ${spec.name} dari Bibi Flora (${cost} koin).`;
    const cg = useCaregiverStore.getState();
    if (cg.myProfile) {
      void cg.recordAction("shop", logText, { coins: -cost });
    } else {
      useGameStore.getState().addLog("interaction", logText);
    }
    soundEffects.playCash();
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
    const ownerId = useCaregiverStore.getState().myProfile?.id ?? null;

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
    const cg = useCaregiverStore.getState();
    if (cg.myProfile) {
      void cg.recordAction("interaction", `Menanam ${spec.name} di petak ${plotId + 1}.`);
    }
    soundEffects.playPop();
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
    persistFarmState({ ...snapshotOf(state), plots: nextPlots });
    set({ plots: nextPlots });
    const cg = useCaregiverStore.getState();
    if (cg.myProfile) {
      void cg.recordAction("interaction", `Menyiram tanaman di petak ${plotId + 1}.`);
    }
    soundEffects.playSplash();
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
    persistFarmState({ ...snapshotOf(state), plots: nextPlots });
    set({ plots: nextPlots });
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

    persistFarmState({
      ...snapshotOf(state),
      plots: nextPlots,
      cropInventory: nextCropInv,
    });
    set({ plots: nextPlots, cropInventory: nextCropInv });

    const mutLabel = mutation === "normal" ? "" : ` (${MUTATION_CATALOG[mutation].label})`;
    const logText = `Memanen ${spec.cropName}${mutLabel} dari Kebun Lembah.`;
    const cg = useCaregiverStore.getState();
    if (cg.myProfile) {
      void cg.recordAction("interaction", logText);
    } else {
      useGameStore.getState().addLog("interaction", logText);
    }
    useMilestoneStore.getState().recordActivity("care", 1);
    useFloatingFeedbackStore.getState().triggerFeedback({
      text: `${spec.cropName}${mutLabel}`,
      type: "affection",
      colorClass: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300",
      iconType: "food",
    });
    soundEffects.playLevelUp();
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
    useGameStore.getState().addCoins(earned);
    const logText = `Menjual ${safeQty}× ${spec.cropName} (${earned} koin).`;
    const cg = useCaregiverStore.getState();
    if (cg.myProfile) {
      void cg.recordAction("shop", logText, { coins: earned });
    } else {
      useGameStore.getState().addLog("interaction", logText);
    }
    soundEffects.playCash();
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
    useGameStore.getState().addCoins(total);
    const logText = `Menjual seluruh hasil panen (${total} koin).`;
    const cg = useCaregiverStore.getState();
    if (cg.myProfile) {
      void cg.recordAction("shop", logText, { coins: total });
    } else {
      useGameStore.getState().addLog("interaction", logText);
    }
    soundEffects.playCash();
    return total;
  },

  feedCropToJuro: (cropKey) => {
    const state = get();
    const entry = state.cropInventory[cropKey];
    if (!entry || entry.count < 1) return false;
    const spec = getSeedById(entry.seedId);
    if (!spec) return false;

    const nextCropInv = { ...state.cropInventory };
    if (entry.count <= 1) {
      delete nextCropInv[cropKey];
    } else {
      nextCropInv[cropKey] = { ...entry, count: entry.count - 1 };
    }

    persistFarmState({ ...snapshotOf(state), cropInventory: nextCropInv });
    set({ cropInventory: nextCropInv });

    usePetStore.setState((s) => ({
      hunger: Math.min(100, s.hunger + spec.hungerRestore),
      happiness: Math.min(100, s.happiness + spec.happinessRestore),
    }));
    usePetStore.getState().addXP(spec.xpReward);
    useJournalStore.getState().recordProgress("feed", 1);
    const logText = `Memberikan ${spec.cropName} segar hasil kebun kepada Juro.`;
    const cg = useCaregiverStore.getState();
    if (cg.myProfile) {
      void cg.recordAction("feed", logText, {
        hunger: spec.hungerRestore,
        happiness: spec.happinessRestore,
      });
    } else {
      useGameStore.getState().addLog("feed", logText);
    }
    useFloatingFeedbackStore.getState().triggerFeedback({
      text: `+${spec.hungerRestore} Kenyang`,
      type: "hunger",
      colorClass: "bg-[#FFF7ED] text-juro-orange dark:bg-[#2A1708] dark:text-orange-300",
      iconType: "food",
    });
    soundEffects.playPop();
    return true;
  },

  unlockExtraPlot: () => {
    const state = get();
    if (state.unlockedPlotCount >= TOTAL_FARM_PLOTS) return false;
    if (useGameStore.getState().coins < EXTRA_PLOT_UNLOCK_COST) return false;

    useGameStore.setState((s) => ({ coins: s.coins - EXTRA_PLOT_UNLOCK_COST }));
    const nextCount = state.unlockedPlotCount + 1;
    persistFarmState({ ...snapshotOf(state), unlockedPlotCount: nextCount });
    set({ unlockedPlotCount: nextCount });
    soundEffects.playUnlock();
    return true;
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
