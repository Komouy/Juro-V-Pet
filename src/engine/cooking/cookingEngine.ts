import type { CookingRecipe, RecipeHeatProfile } from "../../data/recipeCatalog";

export type CookingPhase = "heat" | "flip" | "done";
export type FlipQuality = "perfect" | "good" | "miss";
export type CookingGrade = "istimewa" | "lezat" | "matang";

export interface HeatProfileSpec {
  label: string;
  idealMin: number;
  idealMax: number;
  scorchThreshold: number;
  heatRisePerSec: number;
  heatCoolPerSec: number;
  flipSpeedBase: number;
}

export interface CookingOutcome {
  score: number;
  grade: CookingGrade;
  gradeLabel: string;
  bonusCoins: number;
  bonusXp: number;
  extraPortions: number;
  diamondBonus: boolean;
}

export interface CampfireSimState {
  phase: CookingPhase;
  /** Current fire heat in [0..100]. */
  heat: number;
  /** Doneness progress in [0..1] during heat phase. */
  doneness: number;
  /** True when heat is currently inside recipe's ideal ember band. */
  inIdealZone: boolean;
  /** True when heat exceeds scorch threshold. */
  isScorching: boolean;
  /** Accumulated ideal-zone time vs total heat-phase time. */
  idealSeconds: number;
  heatElapsed: number;
  scorchSeconds: number;
  /** Flip rhythm state for Phase 2. */
  flipCursor: number;
  flipDir: 1 | -1;
  flipCount: number;
  totalFlips: number;
  flipResults: FlipQuality[];
  lastFlipQuality: FlipQuality | null;
  /** Final graded result once phase === "done". */
  outcome: CookingOutcome | null;
}

export const FLIP_PERFECT_MIN = 41;
export const FLIP_PERFECT_MAX = 59;
export const FLIP_GOOD_MIN = 26;
export const FLIP_GOOD_MAX = 74;

const HEAT_PROFILES: Record<RecipeHeatProfile, HeatProfileSpec> = {
  gentle: {
    label: "Api Kecil",
    idealMin: 30,
    idealMax: 58,
    scorchThreshold: 80,
    heatRisePerSec: 44,
    heatCoolPerSec: 25,
    flipSpeedBase: 102,
  },
  medium: {
    label: "Bara Sedang",
    idealMin: 42,
    idealMax: 70,
    scorchThreshold: 86,
    heatRisePerSec: 50,
    heatCoolPerSec: 30,
    flipSpeedBase: 116,
  },
  sear: {
    label: "Bara Besar",
    idealMin: 52,
    idealMax: 80,
    scorchThreshold: 91,
    heatRisePerSec: 56,
    heatCoolPerSec: 35,
    flipSpeedBase: 128,
  },
};

function clamp(v: number, min: number, max: number): number {
  const safe = Number.isFinite(v) ? v : min;
  return Math.max(min, Math.min(max, safe));
}

export function isFlipInPerfectZone(cursor: number): boolean {
  const c = clamp(cursor, 0, 100);
  return c >= FLIP_PERFECT_MIN && c <= FLIP_PERFECT_MAX;
}

export function isFlipInGoodZone(cursor: number): boolean {
  const c = clamp(cursor, 0, 100);
  return c >= FLIP_GOOD_MIN && c <= FLIP_GOOD_MAX;
}

export function getFlipZoneQuality(cursor: number): FlipQuality {
  if (isFlipInPerfectZone(cursor)) return "perfect";
  if (isFlipInGoodZone(cursor)) return "good";
  return "miss";
}

export function getHeatProfileSpec(profile: RecipeHeatProfile): HeatProfileSpec {
  return HEAT_PROFILES[profile];
}

export function createCampfireSimulation(recipe: CookingRecipe): CampfireSimState {
  const spec = getHeatProfileSpec(recipe.heatProfile);
  const startHeat = Math.round((spec.idealMin + spec.idealMax) * 0.42);
  return {
    phase: "heat",
    heat: startHeat,
    doneness: 0,
    inIdealZone: startHeat >= spec.idealMin && startHeat <= spec.idealMax,
    isScorching: false,
    idealSeconds: 0,
    heatElapsed: 0,
    scorchSeconds: 0,
    flipCursor: 10,
    flipDir: 1,
    flipCount: 0,
    totalFlips: 2,
    flipResults: [],
    lastFlipQuality: null,
    outcome: null,
  };
}

export function evaluateCookingOutcome(
  state: Pick<CampfireSimState, "idealSeconds" | "heatElapsed" | "scorchSeconds" | "flipResults">,
  recipe: CookingRecipe,
  streak: number = 0
): CookingOutcome {
  const safeHeatElapsed = Number.isFinite(state.heatElapsed) ? Math.max(0, state.heatElapsed) : 0;
  const safeIdealSeconds = Number.isFinite(state.idealSeconds) ? Math.max(0, state.idealSeconds) : 0;
  const safeScorchSeconds = Number.isFinite(state.scorchSeconds) ? Math.max(0, state.scorchSeconds) : 0;
  const heatRatio =
    safeHeatElapsed > 0 ? clamp(safeIdealSeconds / safeHeatElapsed, 0, 1) : 0.7;
  const scorchPenalty = clamp(safeScorchSeconds * 16, 0, 28);
  const heatScore = clamp(Math.round(heatRatio * 100 - scorchPenalty), 15, 100);

  const flipPoints =
    state.flipResults.length > 0
      ? state.flipResults.reduce(
          (sum, q) => sum + (q === "perfect" ? 100 : q === "good" ? 74 : 42),
          0
        ) / state.flipResults.length
      : 70;

  const score = clamp(Math.round(heatScore * 0.55 + flipPoints * 0.45), 0, 100);
  const safeStreak = Number.isFinite(streak) ? Math.max(0, Math.floor(streak)) : 0;
  const streakBonus = Math.min(4, safeStreak) * 4;

  if (score >= 85) {
    const isSpecialRecipe = recipe.ingredients.length >= 2;
    return {
      score,
      grade: "istimewa",
      gradeLabel: "Istimewa",
      bonusCoins: 24 + streakBonus,
      bonusXp: 18,
      extraPortions: 1,
      diamondBonus: isSpecialRecipe && score >= 94,
    };
  }

  if (score >= 60) {
    return {
      score,
      grade: "lezat",
      gradeLabel: "Lezat",
      bonusCoins: 12 + Math.floor(streakBonus / 2),
      bonusXp: 8,
      extraPortions: 0,
      diamondBonus: false,
    };
  }

  return {
    score,
    grade: "matang",
    gradeLabel: "Matang",
    bonusCoins: 0,
    bonusXp: 0,
    extraPortions: 0,
    diamondBonus: false,
  };
}

/**
 * Advances the active campfire skillet simulation by dt seconds.
 */
export function stepCampfireSimulation(
  state: CampfireSimState,
  recipe: CookingRecipe,
  isFanning: boolean,
  dtRaw: number,
  streak: number = 0
): CampfireSimState {
  if (state.phase === "done") return state;

  const dt = clamp(dtRaw, 0.001, 0.05);
  const spec = getHeatProfileSpec(recipe.heatProfile);

  if (state.phase === "heat") {
    const deltaHeat = isFanning
      ? spec.heatRisePerSec * dt
      : -spec.heatCoolPerSec * dt;
    const heat = clamp(state.heat + deltaHeat, 6, 100);
    const inIdealZone = heat >= spec.idealMin && heat <= spec.idealMax;
    const isScorching = heat >= spec.scorchThreshold;

    // Ideal heat cooks swiftly (~2.65s); outside still advances slowly so player never gets stuck
    const cookRate = inIdealZone ? 0.38 : isScorching ? 0.24 : heat >= 20 ? 0.14 : 0.05;
    const doneness = clamp(state.doneness + cookRate * dt, 0, 1);

    const idealSeconds = state.idealSeconds + (inIdealZone ? dt : 0);
    const heatElapsed = state.heatElapsed + dt;
    const scorchSeconds = state.scorchSeconds + (isScorching ? dt : 0);

    if (doneness >= 1) {
      return {
        ...state,
        phase: "flip",
        heat,
        doneness: 1,
        inIdealZone,
        isScorching,
        idealSeconds,
        heatElapsed,
        scorchSeconds,
        flipCursor: 8,
        flipDir: 1,
      };
    }

    return {
      ...state,
      heat,
      doneness,
      inIdealZone,
      isScorching,
      idealSeconds,
      heatElapsed,
      scorchSeconds,
    };
  }

  // Phase 2: rhythmic skillet flip bar oscillation
  const safeStreak = Number.isFinite(streak) ? Math.max(0, Math.floor(streak)) : 0;
  const streakDamp = 1 - Math.min(3, safeStreak) * 0.035;
  const speed = spec.flipSpeedBase * (state.flipCount === 1 ? 1.12 : 1.0) * streakDamp;
  let flipCursor = state.flipCursor + state.flipDir * speed * dt;
  let flipDir = state.flipDir;
  if (flipCursor >= 100) {
    flipCursor = 100;
    flipDir = -1;
  } else if (flipCursor <= 0) {
    flipCursor = 0;
    flipDir = 1;
  }

  return {
    ...state,
    flipCursor,
    flipDir,
  };
}

/**
 * Evaluates a skillet flip hit during Phase 2 and advances to the next flip or final grading.
 */
export function triggerSkilletFlip(
  state: CampfireSimState,
  recipe: CookingRecipe,
  streak: number = 0
): CampfireSimState {
  if (state.phase !== "flip") return state;

  const quality: FlipQuality = getFlipZoneQuality(state.flipCursor);

  const flipResults = [...state.flipResults, quality];
  const flipCount = state.flipCount + 1;

  if (flipCount >= state.totalFlips) {
    const outcome = evaluateCookingOutcome(
      {
        idealSeconds: state.idealSeconds,
        heatElapsed: state.heatElapsed,
        scorchSeconds: state.scorchSeconds,
        flipResults,
      },
      recipe,
      streak
    );
    return {
      ...state,
      phase: "done",
      flipCount,
      flipResults,
      lastFlipQuality: quality,
      outcome,
    };
  }

  return {
    ...state,
    flipCount,
    flipResults,
    lastFlipQuality: quality,
    // Reverse and jump slightly away from center so second flip feels snappy and readable
    flipCursor: state.flipDir > 0 ? 92 : 8,
    flipDir: state.flipDir > 0 ? -1 : 1,
  };
}
