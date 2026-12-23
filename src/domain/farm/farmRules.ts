import { MUTATION_CATALOG, type CropMutation, type SeedSpec } from "../../data/farmCatalog";

export type PlotGrowthStage = "empty" | "sprout" | "growing" | "ready";

export interface FarmPlotState {
  id: number;
  seedId: string | null;
  plantedAt: number | null;
  watered: boolean;
  mutation: CropMutation;
  ownerId: string | null;
}

export const WATERING_SPEED_BONUS = 1.25; // +25% growth speed when watered

export function createEmptyPlot(id: number): FarmPlotState {
  return {
    id,
    seedId: null,
    plantedAt: null,
    watered: false,
    mutation: "normal",
    ownerId: null,
  };
}

/**
 * Computes effective growth progress in range [0, 1] using real-time timestamps
 * so crops continue growing even while the app is closed.
 */
export function computeGrowthProgress(
  plot: FarmPlotState,
  seed: SeedSpec | null,
  nowMs: number
): number {
  if (!plot.seedId || plot.plantedAt === null || !seed) return 0;
  const elapsed = Math.max(0, nowMs - plot.plantedAt);
  const effectiveDuration = plot.watered
    ? seed.growDurationMs / WATERING_SPEED_BONUS
    : seed.growDurationMs;
  if (effectiveDuration <= 0) return 1;
  return Math.min(1, elapsed / effectiveDuration);
}

export function computeRemainingMs(
  plot: FarmPlotState,
  seed: SeedSpec | null,
  nowMs: number
): number {
  if (!plot.seedId || plot.plantedAt === null || !seed) return 0;
  const effectiveDuration = plot.watered
    ? seed.growDurationMs / WATERING_SPEED_BONUS
    : seed.growDurationMs;
  const elapsed = Math.max(0, nowMs - plot.plantedAt);
  return Math.max(0, Math.round(effectiveDuration - elapsed));
}

export function computePlotStage(
  plot: FarmPlotState,
  seed: SeedSpec | null,
  nowMs: number
): PlotGrowthStage {
  if (!plot.seedId || plot.plantedAt === null || !seed) return "empty";
  const progress = computeGrowthProgress(plot, seed, nowMs);
  if (progress >= 1) return "ready";
  if (progress >= 0.5) return "growing";
  return "sprout";
}

export function calculateCropSellPrice(seed: SeedSpec, mutation: CropMutation): number {
  const mult = MUTATION_CATALOG[mutation]?.priceMultiplier ?? 1;
  return Math.max(1, Math.round(seed.sellPrice * mult));
}
