import { FISH_CATALOG, type FishBehavior, type FishSpecies } from "./fishCatalog";

export type FishingPlayStatus = "playing" | "caught" | "escaped";
export type CastZone = "shallow" | "medium" | "deep";

export interface FishingSimulationOptions {
  /** Cast power in [0..1]; higher power widens catch bar slightly and boosts treasure chance. */
  castPower?: number;
  /** Consecutive catches in current fishing session. */
  streak?: number;
  /** Explicit override for treasure chest spawning (useful for deterministic tests). */
  spawnTreasure?: boolean;
}

export interface FishingSimulationState {
  status: FishingPlayStatus;
  /** Vertical bottom coordinate of the green catch bar [0 .. 1 - barHeight]. */
  barBottom: number;
  barHeight: number;
  barVelocity: number;
  /** Vertical center coordinate of the fish [0.04 .. 0.96]. */
  fishY: number;
  fishTargetY: number;
  fishVelocity: number;
  /** -1 swimming downward, 1 swimming upward (for subtle visual tilt & bubbles). */
  fishDirection: -1 | 1;
  /** True during a sharp dart/surge move by the fish. */
  fishSurging: boolean;
  decisionTimer: number;
  /** Catch tension progress [0 .. 1]. 1 = caught, 0 = escaped. */
  progress: number;
  elapsed: number;
  /** True when the fish is currently overlapping the green catch bar. */
  isCatching: boolean;
  /** Remains true if the player kept the fish inside the bar after initial grace window. */
  isPerfect: boolean;
  /** Optional bonus treasure chest floating in the water column. */
  hasTreasure: boolean;
  /** Vertical center of the treasure chest [0.12 .. 0.88]. */
  treasureY: number;
  /** Seconds elapsed before treasure becomes visible & collectible. */
  treasureDelaySec: number;
  /** Progress [0..1] filling while catch bar overlaps the visible treasure chest. */
  treasureProgress: number;
  /** True when player overlaps the active treasure chest. */
  isOverTreasure: boolean;
  /** True once treasureProgress reaches 1. */
  treasureCaptured: boolean;
}

export interface FishingTreasureLoot {
  coins: number;
  diamondAwarded: boolean;
  crystalReward: {
    id: "quartz" | "amber" | "emerald" | "amethyst";
    amount: number;
    label: string;
  };
}

export interface FishingRewardSummary {
  baseXp: number;
  perfectBonusXp: number;
  deepCastBonusXp: number;
  streakBonusXp: number;
  totalXp: number;
  streakBonusCoins: number;
  treasureLoot: FishingTreasureLoot | null;
}

const BAR_HEIGHT = 0.24;
const BAR_GRAVITY = 1.48;
const BAR_THRUST = 3.25;
const BAR_MAX_UP_SPEED = 1.05;
const BAR_MAX_DOWN_SPEED = -1.1;
const BOTTOM_BOUNCE_FACTOR = 0.34;
const PROGRESS_GAIN_RATE = 0.25;
const PROGRESS_DECAY_RATE = 0.145;
const FISH_HALF_HITBOX = 0.032;
const TREASURE_HALF_HITBOX = 0.042;
const TREASURE_FILL_RATE = 0.56;
const TREASURE_DECAY_RATE = 0.14;

export const CAST_MEDIUM_MIN = 0.45;
export const CAST_SWEET_MIN = 0.78;
export const CAST_SWEET_MAX = 0.96;
export const CAST_CHARGE_MIN = 0.06;
export const CAST_CHARGE_SPEED = 1.08;
export const QUICK_TAP_THRESHOLD_MS = 120;
export const DEFAULT_QUICK_CAST_POWER = 0.58;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function isCastSweetSpot(castPower: number): boolean {
  const p = clamp(Number.isFinite(castPower) ? castPower : 0, 0, 1);
  return p >= CAST_SWEET_MIN && p <= CAST_SWEET_MAX;
}

export function isCastOvercast(castPower: number): boolean {
  const p = clamp(Number.isFinite(castPower) ? castPower : 0, 0, 1);
  return p > CAST_SWEET_MAX;
}

export function getCastZone(castPower: number): CastZone {
  const p = clamp(Number.isFinite(castPower) ? castPower : 0, 0, 1);
  if (isCastSweetSpot(p)) return "deep";
  if (p >= CAST_MEDIUM_MIN) return "medium";
  return "shallow";
}

export function getCastZoneLabel(zone: CastZone): string {
  if (zone === "deep") return "Arus Dalam";
  if (zone === "medium") return "Tengah Sungai";
  return "Tepi Dermaga";
}

export function stepCastCharge(
  power: number,
  direction: 1 | -1,
  dtRaw: number
): { power: number; direction: 1 | -1 } {
  const dt = Math.max(0, Math.min(0.05, Number.isFinite(dtRaw) ? dtRaw : 0));
  let next = (Number.isFinite(power) ? power : CAST_CHARGE_MIN) + direction * dt * CAST_CHARGE_SPEED;
  let nextDir: 1 | -1 = direction;
  if (next >= 1) {
    next = 1;
    nextDir = -1;
  } else if (next <= CAST_CHARGE_MIN) {
    next = CAST_CHARGE_MIN;
    nextDir = 1;
  }
  return { power: next, direction: nextDir };
}

export function resolveCastPower(heldMs: number, chargedPower: number): number {
  if (!Number.isFinite(heldMs) || heldMs < QUICK_TAP_THRESHOLD_MS) {
    return DEFAULT_QUICK_CAST_POWER;
  }
  return clamp(Number.isFinite(chargedPower) ? chargedPower : DEFAULT_QUICK_CAST_POWER, CAST_CHARGE_MIN, 1);
}

/**
 * Rolls a fish species with cast depth and streak bonuses favoring rarer fish.
 */
export function rollFishForCast(
  castPower: number,
  streak: number = 0,
  rng: () => number = Math.random
): FishSpecies {
  const zone = getCastZone(castPower);
  const rareMultiplier =
    (zone === "deep" ? 1.55 : zone === "medium" ? 1.2 : 1.0) +
    Math.min(5, Math.max(0, streak)) * 0.08;

  const weighted = FISH_CATALOG.map((fish) => {
    const isRare = fish.rarity !== "Umum";
    const weight = isRare ? fish.spawnWeight * rareMultiplier : fish.spawnWeight;
    return { fish, weight };
  });

  const totalWeight = weighted.reduce((sum, entry) => sum + entry.weight, 0);
  let roll = Math.max(0, Math.min(0.999999, rng())) * totalWeight;
  for (const entry of weighted) {
    roll -= entry.weight;
    if (roll <= 0) return entry.fish;
  }
  return FISH_CATALOG[0];
}

export function rollTreasureLoot(
  species: FishSpecies,
  castZone: CastZone,
  rng: () => number = Math.random
): FishingTreasureLoot {
  const rarityTier =
    species.rarity === "Legendaris"
      ? 4
      : species.rarity === "Epik"
      ? 3
      : species.rarity === "Sangat Langka"
      ? 2
      : species.rarity === "Langka"
      ? 1
      : 0;

  const baseCoins = 22 + rarityTier * 14 + (castZone === "deep" ? 12 : 0);
  const variance = Math.round(clamp(rng(), 0, 1) * 18);
  const diamondChance =
    rarityTier >= 4
      ? 0.08
      : rarityTier >= 2
      ? 0.04
      : rarityTier === 1
      ? 0.02
      : castZone === "deep"
      ? 0.015
      : 0.008;
  const diamondAwarded = rng() < diamondChance;

  const crystalRoll = rng();
  const crystalReward: FishingTreasureLoot["crystalReward"] =
    rarityTier >= 3 || (rarityTier >= 2 && crystalRoll < 0.45)
      ? { id: "amethyst", amount: rarityTier >= 4 ? 2 : 1, label: "Ametis" }
      : rarityTier >= 2 || (castZone === "deep" && crystalRoll < 0.4)
      ? { id: "emerald", amount: 1, label: "Zamrud" }
      : rarityTier === 1 || crystalRoll < 0.55
      ? { id: "amber", amount: 1, label: "Amber" }
      : { id: "quartz", amount: 1, label: "Kuarsa" };

  return {
    coins: baseCoins + variance,
    diamondAwarded,
    crystalReward,
  };
}

export function computeFishingRewards(
  species: FishSpecies,
  params: {
    isPerfect: boolean;
    castZone: CastZone;
    nextStreak: number;
    treasureCaptured: boolean;
  },
  rng: () => number = Math.random
): FishingRewardSummary {
  const baseXp = species.xpReward;
  const perfectBonusXp = params.isPerfect ? 10 : 0;
  const deepCastBonusXp = params.castZone === "deep" ? 6 : 0;
  const streakLevel = Math.max(0, Math.min(5, params.nextStreak - 1));
  const streakBonusXp = streakLevel * 3;
  const streakBonusCoins = streakLevel > 0 ? Math.round(species.sellPrice * streakLevel * 0.08) : 0;
  const treasureLoot = params.treasureCaptured
    ? rollTreasureLoot(species, params.castZone, rng)
    : null;

  return {
    baseXp,
    perfectBonusXp,
    deepCastBonusXp,
    streakBonusXp,
    totalXp: baseXp + perfectBonusXp + deepCastBonusXp + streakBonusXp,
    streakBonusCoins,
    treasureLoot,
  };
}

function pickNextFishTarget(
  currentY: number,
  behavior: FishBehavior,
  difficulty: number,
  rng: () => number
): { targetY: number; waitSec: number } {
  const spanScale = 0.25 + (difficulty / 100) * 0.65;
  let bias = 0;

  if (behavior === "sinker") bias = -0.22;
  else if (behavior === "floater") bias = 0.22;

  const delta = (rng() * 2 - 1 + bias) * spanScale;
  const targetY = clamp(currentY + delta, 0.06, 0.94);

  let baseWait = 1.35 - (difficulty / 100) * 0.72;
  if (behavior === "dart") baseWait *= 0.65;
  else if (behavior === "smooth") baseWait *= 1.35;

  const waitSec = clamp(baseWait * (0.65 + rng() * 0.7), 0.24, 1.85);
  return { targetY, waitSec };
}

export function createFishingSimulation(
  species: FishSpecies,
  rng: () => number = Math.random,
  options?: FishingSimulationOptions
): FishingSimulationState {
  const initialFishY = 0.45 + (rng() - 0.5) * 0.2;
  const next = pickNextFishTarget(initialFishY, species.behavior, species.difficulty, rng);

  const castZone = getCastZone(options?.castPower ?? 0.5);
  const streak = Math.max(0, options?.streak ?? 0);
  // Subtle skill reward: deep cast + streak gently widen the catch bar (max +0.04)
  const bonusBarHeight =
    (castZone === "deep" ? 0.02 : 0) + Math.min(4, streak) * 0.005;
  const barHeight = clamp(BAR_HEIGHT + bonusBarHeight, BAR_HEIGHT, 0.29);

  const treasureChance =
    0.26 + (castZone === "deep" ? 0.18 : castZone === "medium" ? 0.07 : 0) + Math.min(4, streak) * 0.04;
  const hasTreasure =
    typeof options?.spawnTreasure === "boolean"
      ? options.spawnTreasure
      : rng() < treasureChance;

  // Place treasure away from starting center so going for it is a real risk/reward choice
  const treasureRoll = rng();
  const treasureY = treasureRoll < 0.5
    ? clamp(0.14 + rng() * 0.22, 0.12, 0.36)
    : clamp(0.64 + rng() * 0.22, 0.64, 0.88);

  return {
    status: "playing",
    barBottom: 0.18,
    barHeight,
    barVelocity: 0,
    fishY: initialFishY,
    fishTargetY: next.targetY,
    fishVelocity: 0,
    fishDirection: next.targetY >= initialFishY ? 1 : -1,
    fishSurging: false,
    decisionTimer: next.waitSec,
    progress: 0.32,
    elapsed: 0,
    isCatching: true,
    isPerfect: true,
    hasTreasure,
    treasureY,
    treasureDelaySec: 1.05,
    treasureProgress: 0,
    isOverTreasure: false,
    treasureCaptured: false,
  };
}

/**
 * Advances one simulation step of Stardew Valley-style fishing physics.
 * Pure function suitable for 60fps requestAnimationFrame and deterministic unit tests.
 */
export function stepFishingSimulation(
  state: FishingSimulationState,
  species: FishSpecies,
  isPressing: boolean,
  dtRaw: number,
  rng: () => number = Math.random
): FishingSimulationState {
  if (state.status !== "playing") return state;

  const dt = Math.max(0.001, Math.min(0.05, dtRaw));
  const elapsed = state.elapsed + dt;

  // 1. Update Green Catch Bar (gravity + upward thrust + Stardew bottom bounce)
  let barVelocity = state.barVelocity;
  if (isPressing) {
    barVelocity += (BAR_THRUST - BAR_GRAVITY) * dt;
  } else {
    barVelocity -= BAR_GRAVITY * dt;
  }
  barVelocity = clamp(barVelocity, BAR_MAX_DOWN_SPEED, BAR_MAX_UP_SPEED);

  let barBottom = state.barBottom + barVelocity * dt;
  const maxBottom = 1 - state.barHeight;

  if (barBottom >= maxBottom) {
    barBottom = maxBottom;
    if (barVelocity > 0) barVelocity = 0;
  } else if (barBottom <= 0) {
    barBottom = 0;
    if (barVelocity < -0.14) {
      barVelocity = -barVelocity * BOTTOM_BOUNCE_FACTOR;
    } else if (barVelocity < 0) {
      barVelocity = 0;
    }
  }

  // 2. Update Fish AI Movement along vertical water column
  let decisionTimer = state.decisionTimer - dt;
  let fishTargetY = state.fishTargetY;
  if (decisionTimer <= 0) {
    const next = pickNextFishTarget(state.fishY, species.behavior, species.difficulty, rng);
    fishTargetY = next.targetY;
    decisionTimer = next.waitSec;
  }

  const diffY = fishTargetY - state.fishY;
  const accelRate =
    species.behavior === "dart"
      ? 6.2 + (species.difficulty / 100) * 5.0
      : species.behavior === "smooth"
      ? 2.2 + (species.difficulty / 100) * 2.5
      : 3.4 + (species.difficulty / 100) * 3.8;

  const maxFishSpeed =
    species.behavior === "dart"
      ? 0.95 + (species.difficulty / 100) * 0.55
      : species.behavior === "smooth"
      ? 0.38 + (species.difficulty / 100) * 0.3
      : 0.52 + (species.difficulty / 100) * 0.48;

  let fishVelocity = state.fishVelocity + clamp(diffY * 6.5, -1, 1) * accelRate * dt;
  // Subtle damping as fish nears target
  fishVelocity *= Math.pow(species.behavior === "smooth" ? 0.18 : 0.28, dt);

  if (species.behavior === "sinker" && fishVelocity < 0) {
    fishVelocity *= 1.04;
  } else if (species.behavior === "floater" && fishVelocity > 0) {
    fishVelocity *= 1.04;
  }

  fishVelocity = clamp(fishVelocity, -maxFishSpeed, maxFishSpeed);
  let fishY = state.fishY + fishVelocity * dt;
  if (fishY < 0.04) {
    fishY = 0.04;
    fishVelocity = Math.abs(fishVelocity) * 0.25;
  } else if (fishY > 0.96) {
    fishY = 0.96;
    fishVelocity = -Math.abs(fishVelocity) * 0.25;
  }

  const fishDirection: -1 | 1 =
    Math.abs(fishVelocity) > 0.04
      ? fishVelocity > 0
        ? 1
        : -1
      : state.fishDirection;
  const fishSurging = Math.abs(fishVelocity) > maxFishSpeed * 0.68;

  // 3. Check Catch Bar Overlap & Update Catch Progress
  const isCatching =
    fishY + FISH_HALF_HITBOX >= barBottom &&
    fishY - FISH_HALF_HITBOX <= barBottom + state.barHeight;

  // 4. Optional Treasure Chest Overlap & Capture
  const treasureActive =
    state.hasTreasure && !state.treasureCaptured && elapsed >= state.treasureDelaySec;
  const isOverTreasure =
    treasureActive &&
    state.treasureY + TREASURE_HALF_HITBOX >= barBottom &&
    state.treasureY - TREASURE_HALF_HITBOX <= barBottom + state.barHeight;

  let treasureProgress = state.treasureProgress;
  let treasureCaptured = state.treasureCaptured;
  if (treasureActive) {
    if (isOverTreasure) {
      treasureProgress = clamp(treasureProgress + TREASURE_FILL_RATE * dt, 0, 1);
      if (treasureProgress >= 1) {
        treasureCaptured = true;
      }
    } else if (treasureProgress > 0) {
      treasureProgress = clamp(treasureProgress - TREASURE_DECAY_RATE * dt, 0, 1);
    }
  }

  let progress = state.progress;
  let isPerfect = state.isPerfect;
  if (isCatching) {
    progress += PROGRESS_GAIN_RATE * dt;
  } else {
    // Pause decay slightly (45% slower) while player is actively capturing treasure chest
    const decayMultiplier = isOverTreasure ? 0.55 : 1.0;
    progress -= PROGRESS_DECAY_RATE * decayMultiplier * dt;
    if (elapsed > 0.35 && !isOverTreasure) {
      isPerfect = false;
    }
  }

  progress = clamp(progress, 0, 1);

  let status: FishingPlayStatus = "playing";
  if (progress >= 1) {
    status = "caught";
    progress = 1;
  } else if (progress <= 0) {
    status = "escaped";
    progress = 0;
  }

  return {
    status,
    barBottom,
    barHeight: state.barHeight,
    barVelocity,
    fishY,
    fishTargetY,
    fishVelocity,
    fishDirection,
    fishSurging,
    decisionTimer,
    progress,
    elapsed,
    isCatching,
    isPerfect,
    hasTreasure: state.hasTreasure,
    treasureY: state.treasureY,
    treasureDelaySec: state.treasureDelaySec,
    treasureProgress,
    isOverTreasure,
    treasureCaptured,
  };
}
