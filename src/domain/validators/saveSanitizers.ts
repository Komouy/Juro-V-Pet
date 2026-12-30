import {
  INITIAL_UNLOCKED_PLOTS,
  MUTATION_CATALOG,
  SEED_CATALOG,
  TOTAL_FARM_PLOTS,
  type CropMutation,
  type SeedId,
} from "../../data/farmCatalog";
import { createEmptyPlot, type FarmPlotState } from "../farm/farmRules";
import { sanitizeFloraLevel } from "../farm/floraUpgrades";
import { getStockWindowId } from "../farm/seedStockEngine";
import type { FarmSnapshot, HarvestedCropEntry } from "../../ports/farmSyncPort";
import { generateDailyQuests, getTodayDateString, type ActiveDailyQuest } from "../../data/dailyQuests";
import type {
  JournalSaveRecord,
  MilestoneSaveRecord,
  PersonalitySaveRecord,
} from "../../services/db";
import type { MilestoneCategoryId } from "../../data/valleyMilestonesCatalog";
import type { EpisodicMemoryEntry } from "../../stores/personalityStore";

type MilestoneCounters = Record<MilestoneCategoryId, number>;
import { RECIPE_CATALOG, type RecipeId } from "../../data/recipeCatalog";

export function safeNum(value: unknown, fallback: number, min = 0, max = Infinity): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, value));
}

export function sanitizeSeedMap(raw: unknown): Record<SeedId, number> {
  const result = {} as Record<SeedId, number>;
  const source = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  for (const s of SEED_CATALOG) {
    result[s.id] = Math.round(safeNum(source[s.id], 0, 0, 9999));
  }
  return result;
}

export function sanitizeFarmSnapshot(raw: unknown): FarmSnapshot {
  const validSeedIds = new Set<string>(SEED_CATALOG.map((s) => s.id));
  const validMutations = new Set<string>(Object.keys(MUTATION_CATALOG));
  const nowWindow = getStockWindowId(Date.now());
  const source = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};

  const plots: FarmPlotState[] = Array.from({ length: TOTAL_FARM_PLOTS }, (_, i) => {
    const candidate = Array.isArray(source.plots) ? source.plots[i] : null;
    if (!candidate || typeof candidate !== "object") return createEmptyPlot(i);
    const p = candidate as Record<string, unknown>;
    const seedId =
      typeof p.seedId === "string" && validSeedIds.has(p.seedId) ? (p.seedId as SeedId) : null;
    if (!seedId) return createEmptyPlot(i);
    return {
      id: i,
      seedId,
      plantedAt: safeNum(p.plantedAt, Date.now(), 0),
      watered: Boolean(p.watered),
      mutation:
        typeof p.mutation === "string" && validMutations.has(p.mutation)
          ? (p.mutation as CropMutation)
          : "normal",
      ownerId: typeof p.ownerId === "string" ? p.ownerId : null,
    };
  });

  const cropInventory: Record<string, HarvestedCropEntry> = {};
  if (source.cropInventory && typeof source.cropInventory === "object") {
    for (const entry of Object.values(source.cropInventory as Record<string, unknown>)) {
      if (!entry || typeof entry !== "object") continue;
      const obj = entry as Record<string, unknown>;
      const seedId =
        typeof obj.seedId === "string" && validSeedIds.has(obj.seedId)
          ? (obj.seedId as SeedId)
          : null;
      const mutation =
        typeof obj.mutation === "string" && validMutations.has(obj.mutation)
          ? (obj.mutation as CropMutation)
          : "normal";
      const count = Math.round(safeNum(obj.count, 0, 0, 9999));
      if (seedId && count > 0) {
        const cleanKey = `${seedId}::${mutation}`;
        cropInventory[cleanKey] = { key: cleanKey, seedId, mutation, count };
      }
    }
  }

  const stockWindowId = Math.round(safeNum(source.stockWindowId, nowWindow, 0));
  const sameWindow = stockWindowId === nowWindow;

  return {
    plots,
    unlockedPlotCount: Math.round(
      safeNum(source.unlockedPlotCount, INITIAL_UNLOCKED_PLOTS, INITIAL_UNLOCKED_PLOTS, TOTAL_FARM_PLOTS)
    ),
    seedInventory: sanitizeSeedMap(source.seedInventory),
    cropInventory,
    stockWindowId: nowWindow,
    purchasedThisWindow: sameWindow ? sanitizeSeedMap(source.purchasedThisWindow) : sanitizeSeedMap({}),
    floraLevel: sanitizeFloraLevel(source.floraLevel),
  };
}

export function sanitizeJournalRecord(raw: unknown): JournalSaveRecord {
  const today = getTodayDateString();
  const source = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const rawDate =
    typeof source.currentDate === "string"
      ? source.currentDate
      : typeof source.date === "string"
      ? source.date
      : "";
  const rawQuests = Array.isArray(source.dailyQuests)
    ? source.dailyQuests
    : Array.isArray(source.quests)
    ? source.quests
    : [];

  const careStreakCount = Math.round(safeNum(source.careStreakCount, 0, 0, 9999));
  const lastCareDate = typeof source.lastCareDate === "string" ? source.lastCareDate : null;

  if (rawDate === today && rawQuests.length > 0) {
    const cleanQuests = rawQuests
      .filter(
        (q): q is ActiveDailyQuest =>
          Boolean(q && typeof q === "object" && typeof (q as ActiveDailyQuest).id === "string")
      )
      .map((q) => {
        const targetCount = Math.max(1, Math.round(safeNum(q.targetCount, 1, 1, 9999)));
        const currentCount = Math.round(safeNum(q.currentCount, 0, 0, targetCount));
        return {
          ...q,
          targetCount,
          currentCount,
          isCompleted: Boolean(q.isCompleted || currentCount >= targetCount),
          isClaimed: Boolean(q.isClaimed),
        };
      });
    if (cleanQuests.length > 0) {
      return {
        id: "current",
        currentDate: today,
        dailyQuests: cleanQuests,
        isAllClearClaimed: Boolean(source.isAllClearClaimed),
        careStreakCount,
        lastCareDate,
      };
    }
  }

  return {
    id: "current",
    currentDate: today,
    dailyQuests: generateDailyQuests(today),
    isAllClearClaimed: false,
    careStreakCount,
    lastCareDate,
  };
}

export function sanitizeCounters(raw: unknown): MilestoneCounters {
  const obj = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    care: Math.round(safeNum(obj.care, 0, 0, 999_999)),
    fish: Math.round(safeNum(obj.fish, 0, 0, 999_999)),
    crystal: Math.round(safeNum(obj.crystal, 0, 0, 999_999)),
    cook: Math.round(safeNum(obj.cook, 0, 0, 999_999)),
    coins: Math.round(safeNum(obj.coins, 0, 0, 999_999_999)),
  };
}

export function sanitizeMilestoneRecord(raw: unknown): MilestoneSaveRecord {
  const source = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    id: "current",
    localCounters: sanitizeCounters(source.localCounters),
    partnerCounters: sanitizeCounters(source.partnerCounters),
    claimedTierIds: Array.isArray(source.claimedTierIds)
      ? Array.from(new Set(source.claimedTierIds.filter((id): id is string => typeof id === "string")))
      : [],
  };
}

export function sanitizePersonalityRecord(raw: unknown): PersonalitySaveRecord {
  const source = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const inner =
    source.state && typeof source.state === "object"
      ? (source.state as Record<string, unknown>)
      : source;
  const validCategories = new Set([
    "farm",
    "fishing",
    "mining",
    "care",
    "butterfly",
    "social",
    "pangsit",
  ]);
  const episodicMemory: EpisodicMemoryEntry[] = Array.isArray(inner.episodicMemory)
    ? inner.episodicMemory
        .filter((e): e is Record<string, unknown> =>
          Boolean(
            e &&
              typeof e === "object" &&
              typeof (e as Record<string, unknown>).summary === "string"
          )
        )
        .slice(0, 5)
        .map((e, i) => ({
          id: typeof e.id === "string" && e.id ? e.id : `ep-restored-${i}`,
          summary: String(e.summary).trim(),
          category: validCategories.has(String(e.category))
            ? (e.category as EpisodicMemoryEntry["category"])
            : "care",
          timestamp: safeNum(e.timestamp, Date.now(), 0),
        }))
        .filter((e) => e.summary.length > 0)
    : [];

  return {
    id: "current",
    lastButterflyAt: safeNum(inner.lastButterflyAt, 0, 0),
    episodicMemory,
  };
}

export function sanitizeCookedInventory(raw: unknown): Record<RecipeId, number> {
  const result = {} as Record<RecipeId, number>;
  const source = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  for (const r of RECIPE_CATALOG) {
    result[r.id] = Math.round(safeNum(source[r.id], 0, 0, 9999));
  }
  return result;
}

export function sanitizeVisitorTradedDates(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const validPattern = /^\d{4}-\d{2}-\d{2}(:[a-z0-9-]+)?$/;
  return Array.from(
    new Set(raw.filter((item): item is string => typeof item === "string" && validPattern.test(item)))
  ).slice(-60);
}
