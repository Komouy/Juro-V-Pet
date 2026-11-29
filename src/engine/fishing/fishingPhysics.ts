import type { FishBehavior, FishSpecies } from "./fishCatalog";

export type FishingPlayStatus = "playing" | "caught" | "escaped";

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
  decisionTimer: number;
  /** Catch tension progress [0 .. 1]. 1 = caught, 0 = escaped. */
  progress: number;
  elapsed: number;
  /** True when the fish is currently overlapping the green catch bar. */
  isCatching: boolean;
  /** Remains true if the player kept the fish inside the bar after initial grace window. */
  isPerfect: boolean;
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

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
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
  rng: () => number = Math.random
): FishingSimulationState {
  const initialFishY = 0.45 + (rng() - 0.5) * 0.2;
  const next = pickNextFishTarget(initialFishY, species.behavior, species.difficulty, rng);

  return {
    status: "playing",
    barBottom: 0.18,
    barHeight: BAR_HEIGHT,
    barVelocity: 0,
    fishY: initialFishY,
    fishTargetY: next.targetY,
    fishVelocity: 0,
    decisionTimer: next.waitSec,
    progress: 0.32,
    elapsed: 0,
    isCatching: true,
    isPerfect: true,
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

  // 3. Check Catch Bar Overlap & Update Catch Progress
  const isCatching =
    fishY + FISH_HALF_HITBOX >= barBottom &&
    fishY - FISH_HALF_HITBOX <= barBottom + state.barHeight;

  let progress = state.progress;
  let isPerfect = state.isPerfect;
  if (isCatching) {
    progress += PROGRESS_GAIN_RATE * dt;
  } else {
    progress -= PROGRESS_DECAY_RATE * dt;
    if (elapsed > 0.35) {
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
    decisionTimer,
    progress,
    elapsed,
    isCatching,
    isPerfect,
  };
}
