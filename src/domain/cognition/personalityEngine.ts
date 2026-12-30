import type { PetAttributes } from "../../types/pet";
import { ONE_BAR_STAT_THRESHOLD, isStatAtOneBar } from "../pet/circadianSchedule";

export type JuroPersonalityMood =
  | "calm"
  | "happy"
  | "angry"
  | "hungry"
  | "dirty"
  | "sleepy"
  | "bored"
  | "butterfly_joy";

export type JuroExpressionKey =
  | "normal"
  | "happy"
  | "angry"
  | "hungry"
  | "dirty"
  | "tired"
  | "bored";

export type JuroArmPose =
  | "relaxed"
  | "cheerful"
  | "droopy"
  | "tense"
  | "tucked"
  | "curious";

export interface JuroMotionProfile {
  mood: JuroPersonalityMood;
  /** Multiplier for horizontal hop travel speed (0.62 - 1.12). */
  hopSpeedFactor: number;
  /** Rhythmic land hop cadence in hops per second. */
  hopsPerSec: number;
  /** Multiplier for vertical hop arc height. */
  hopArcFactor: number;
  /** Fraction of hop cycle spent in anticipation crouch before launch. */
  crouchRatio: number;
  /** Organic idle breathing frequency (rad/s). */
  breathRate: number;
  /** Organic idle breathing amplitude. */
  breathAmp: number;
  /** Subtle idle weight-shift roll amplitude (radians). */
  idleSwayAmp: number;
  /** Subtle posture forward/backward pitch bias (radians). */
  idlePitchBias: number;
  /** Base spring stiffness for body jiggle physics. */
  springStiffness: number;
  /** Base spring damping for body jiggle physics. */
  springDamping: number;
  /** Natural blink cadence bounds and eyelid close duration (seconds). */
  blinkIntervalMin: number;
  blinkIntervalRange: number;
  blinkDuration: number;
  /** Default arm gesture pose matching the active mood. */
  armPose: JuroArmPose;
}

export interface PersonalityEvaluation {
  mood: JuroPersonalityMood;
  label: string;
  reason: string;
  expressionKey: JuroExpressionKey;
  showButterflies: boolean;
}

export const AFFECTION_ANGRY_THRESHOLD = ONE_BAR_STAT_THRESHOLD;
export const CLEANLINESS_SAD_THRESHOLD = ONE_BAR_STAT_THRESHOLD;
export const HUNGER_SAD_THRESHOLD = ONE_BAR_STAT_THRESHOLD;
export const ENERGY_SLEEPY_THRESHOLD = ONE_BAR_STAT_THRESHOLD;
export const HAPPY_BASELINE_THRESHOLD = 75;

/** Minimum cooldown between random butterfly joy moments (2 minutes). */
export const BUTTERFLY_COOLDOWN_MS = 120_000;
/** Default duration for the butterfly joy animation moment (10 seconds). */
export const BUTTERFLY_DURATION_MS = 10_000;
/** Recommended idle dwell pause after the user manually moves Juro (18 seconds). */
export const USER_MOVE_STAY_MS = 18_000;

/**
 * Single source of truth for Juro's mood and facial expression across
 * the 3D animator, StatBars 2D avatar, petStore.getMood(), AI context, and cognitiveCore.
 * Uses scalar comparisons to stay zero-allocation inside the 60fps loop.
 */
export function evaluatePersonalityState(
  attributes: Partial<PetAttributes>,
  options?: {
    butterflyActive?: boolean;
    isSleeping?: boolean;
    isDizzy?: boolean;
  }
): PersonalityEvaluation {
  const hunger = attributes.hunger ?? 80;
  const energy = attributes.energy ?? 80;
  const cleanliness = attributes.cleanliness ?? 80;
  const happiness = attributes.happiness ?? 80;
  const affection = attributes.affection ?? 80;

  if (options?.butterflyActive && !options?.isSleeping && !options?.isDizzy) {
    return {
      mood: "butterfly_joy",
      label: "Gembira",
      reason: "Seekor kupu-kupu sedang bermain di sekitar Juro.",
      expressionKey: "happy",
      showButterflies: true,
    };
  }

  // Pick the numerically lowest depleted stat (<= 25%); tie-break by emotional urgency:
  // affection (angry) > hunger (hungry) > cleanliness (dirty) > energy (sleepy) > happiness (bored).
  let lowestMood: JuroPersonalityMood | null = null;
  let lowestVal = Infinity;

  if (isStatAtOneBar(affection) && affection < lowestVal) {
    lowestVal = affection;
    lowestMood = "angry";
  }
  if (isStatAtOneBar(hunger) && hunger < lowestVal) {
    lowestVal = hunger;
    lowestMood = "hungry";
  }
  if (isStatAtOneBar(cleanliness) && cleanliness < lowestVal) {
    lowestVal = cleanliness;
    lowestMood = "dirty";
  }
  if (isStatAtOneBar(energy) && energy < lowestVal) {
    lowestVal = energy;
    lowestMood = "sleepy";
  }
  if (isStatAtOneBar(happiness) && happiness < lowestVal) {
    lowestVal = happiness;
    lowestMood = "bored";
  }

  if (lowestMood === "angry") {
    return {
      mood: "angry",
      label: "Marah",
      reason: "Kasih sayang Juro sedang rendah dan butuh perhatian.",
      expressionKey: "angry",
      showButterflies: false,
    };
  }
  if (lowestMood === "hungry") {
    return {
      mood: "hungry",
      label: "Lapar",
      reason: "Perut Juro kosong dan sedang lapar.",
      expressionKey: "hungry",
      showButterflies: false,
    };
  }
  if (lowestMood === "dirty") {
    return {
      mood: "dirty",
      label: "Kotor",
      reason: "Tubuh Juro kotor dan ingin dimandikan.",
      expressionKey: "dirty",
      showButterflies: false,
    };
  }
  if (lowestMood === "sleepy") {
    return {
      mood: "sleepy",
      label: "Mengantuk",
      reason: "Energi Juro mulai menurun dan perlu beristirahat.",
      expressionKey: "tired",
      showButterflies: false,
    };
  }
  if (lowestMood === "bored") {
    return {
      mood: "bored",
      label: "Bosan",
      reason: "Juro sedang bosan dan ingin diajak bermain.",
      expressionKey: "bored",
      showButterflies: false,
    };
  }

  if (
    hunger >= HAPPY_BASELINE_THRESHOLD &&
    energy >= HAPPY_BASELINE_THRESHOLD &&
    cleanliness >= HAPPY_BASELINE_THRESHOLD &&
    happiness >= HAPPY_BASELINE_THRESHOLD &&
    affection >= HAPPY_BASELINE_THRESHOLD
  ) {
    return {
      mood: "happy",
      label: "Ceria",
      reason: "Seluruh kebutuhan Juro terpenuhi dengan baik.",
      expressionKey: "happy",
      showButterflies: false,
    };
  }

  return {
    mood: "calm",
    label: "Tenang",
    reason: "Juro merasa nyaman menikmati suasana lembah.",
    expressionKey: "normal",
    showButterflies: false,
  };
}

export function canTriggerButterflyMoment(params: {
  nowMs: number;
  lastButterflyAt: number;
  butterflyActiveUntil: number;
  isSleeping: boolean;
  isDizzy: boolean;
  attributes: Partial<PetAttributes>;
  randomValue?: number;
  chance?: number;
}): boolean {
  const {
    nowMs,
    lastButterflyAt,
    butterflyActiveUntil,
    isSleeping,
    isDizzy,
    attributes,
    randomValue = Math.random(),
    chance = 0.08,
  } = params;

  if (isSleeping || isDizzy) return false;
  if (nowMs < butterflyActiveUntil) return false;
  if (lastButterflyAt > 0 && nowMs - lastButterflyAt < BUTTERFLY_COOLDOWN_MS) {
    return false;
  }

  // Butterfly joy only triggers when Juro is not strongly angry, hungry, or dirty
  const evalState = evaluatePersonalityState(attributes, {
    butterflyActive: false,
    isSleeping,
    isDizzy,
  });
  if (
    evalState.mood === "angry" ||
    evalState.mood === "hungry" ||
    evalState.mood === "dirty"
  ) {
    return false;
  }

  return randomValue < chance;
}

export function shouldPauseAutonomousWander(
  nowMs: number,
  userStayUntilMs: number
): boolean {
  return userStayUntilMs > 0 && nowMs < userStayUntilMs;
}

const MOTION_PROFILES: Record<JuroPersonalityMood, Omit<JuroMotionProfile, "mood">> = {
  butterfly_joy: {
    hopSpeedFactor: 1.12,
    hopsPerSec: 3.45,
    hopArcFactor: 1.16,
    crouchRatio: 0.13,
    breathRate: 3.0,
    breathAmp: 0.024,
    idleSwayAmp: 0.045,
    idlePitchBias: -0.025,
    springStiffness: 220,
    springDamping: 10.8,
    blinkIntervalMin: 2.0,
    blinkIntervalRange: 2.6,
    blinkDuration: 0.13,
    armPose: "cheerful",
  },
  happy: {
    hopSpeedFactor: 1.08,
    hopsPerSec: 3.3,
    hopArcFactor: 1.12,
    crouchRatio: 0.14,
    breathRate: 2.75,
    breathAmp: 0.021,
    idleSwayAmp: 0.036,
    idlePitchBias: -0.015,
    springStiffness: 210,
    springDamping: 11.4,
    blinkIntervalMin: 2.2,
    blinkIntervalRange: 2.8,
    blinkDuration: 0.14,
    armPose: "cheerful",
  },
  calm: {
    hopSpeedFactor: 1.0,
    hopsPerSec: 2.95,
    hopArcFactor: 1.0,
    crouchRatio: 0.15,
    breathRate: 2.35,
    breathAmp: 0.018,
    idleSwayAmp: 0.026,
    idlePitchBias: 0,
    springStiffness: 190,
    springDamping: 12.5,
    blinkIntervalMin: 2.5,
    blinkIntervalRange: 3.3,
    blinkDuration: 0.15,
    armPose: "relaxed",
  },
  angry: {
    hopSpeedFactor: 1.04,
    hopsPerSec: 3.2,
    hopArcFactor: 0.78,
    crouchRatio: 0.16,
    breathRate: 3.4,
    breathAmp: 0.025,
    idleSwayAmp: 0.018,
    idlePitchBias: 0.05,
    springStiffness: 235,
    springDamping: 14.5,
    blinkIntervalMin: 2.8,
    blinkIntervalRange: 3.0,
    blinkDuration: 0.12,
    armPose: "tense",
  },
  hungry: {
    hopSpeedFactor: 0.84,
    hopsPerSec: 2.55,
    hopArcFactor: 0.76,
    crouchRatio: 0.16,
    breathRate: 2.1,
    breathAmp: 0.019,
    idleSwayAmp: 0.022,
    idlePitchBias: 0.065,
    springStiffness: 165,
    springDamping: 14.5,
    blinkIntervalMin: 2.2,
    blinkIntervalRange: 2.6,
    blinkDuration: 0.16,
    armPose: "tucked",
  },
  dirty: {
    hopSpeedFactor: 0.86,
    hopsPerSec: 2.65,
    hopArcFactor: 0.8,
    crouchRatio: 0.15,
    breathRate: 2.25,
    breathAmp: 0.017,
    idleSwayAmp: 0.024,
    idlePitchBias: 0.035,
    springStiffness: 170,
    springDamping: 14.0,
    blinkIntervalMin: 2.4,
    blinkIntervalRange: 3.0,
    blinkDuration: 0.16,
    armPose: "droopy",
  },
  bored: {
    hopSpeedFactor: 0.78,
    hopsPerSec: 2.3,
    hopArcFactor: 0.68,
    crouchRatio: 0.17,
    breathRate: 1.75,
    breathAmp: 0.016,
    idleSwayAmp: 0.03,
    idlePitchBias: 0.055,
    springStiffness: 145,
    springDamping: 16.5,
    blinkIntervalMin: 2.9,
    blinkIntervalRange: 3.6,
    blinkDuration: 0.18,
    armPose: "droopy",
  },
  sleepy: {
    hopSpeedFactor: 0.64,
    hopsPerSec: 1.95,
    hopArcFactor: 0.52,
    crouchRatio: 0.18,
    breathRate: 1.38,
    breathAmp: 0.014,
    idleSwayAmp: 0.016,
    idlePitchBias: 0.085,
    springStiffness: 118,
    springDamping: 20.5,
    blinkIntervalMin: 1.8,
    blinkIntervalRange: 2.2,
    blinkDuration: 0.24,
    armPose: "droopy",
  },
};

/**
 * Computes Juro's continuous locomotion, breathing, spring physics, blinking,
 * and arm posture parameters directly from stats and active personality mood.
 * Keeps user-directed landmark navigation responsive even when Juro is sleepy.
 */
export function computeJuroMotionProfile(
  attributes: Partial<PetAttributes>,
  options?: {
    butterflyActive?: boolean;
    isSleeping?: boolean;
    isDizzy?: boolean;
    isHeadingToLandmark?: boolean;
    isCuriousState?: boolean;
  }
): JuroMotionProfile {
  const evalState = evaluatePersonalityState(attributes, {
    butterflyActive: options?.butterflyActive,
    isSleeping: options?.isSleeping,
    isDizzy: options?.isDizzy,
  });

  const base = MOTION_PROFILES[evalState.mood];
  const energy = Math.max(0, Math.min(100, attributes.energy ?? 80));
  const happiness = Math.max(0, Math.min(100, attributes.happiness ?? 80));

  // Subtle continuous vitality modulation inside the same mood band so movement
  // scales smoothly as stats drift rather than jumping abruptly at a single cutoff
  const vitality = (energy * 0.55 + happiness * 0.45) / 100; // 0..1
  const vitalityMod = 0.92 + vitality * 0.14; // 0.92..1.06

  const rawSpeed = base.hopSpeedFactor * vitalityMod;
  const hopSpeedFactor = options?.isHeadingToLandmark
    ? Math.max(0.8, Math.min(1.16, rawSpeed))
    : Math.max(0.58, Math.min(1.16, rawSpeed));

  const hopArcFactor = Math.max(0.46, Math.min(1.22, base.hopArcFactor * vitalityMod));
  const armPose: JuroArmPose =
    options?.isCuriousState && (evalState.mood === "calm" || evalState.mood === "happy")
      ? "curious"
      : base.armPose;

  return {
    mood: evalState.mood,
    hopSpeedFactor,
    hopsPerSec: base.hopsPerSec,
    hopArcFactor,
    crouchRatio: base.crouchRatio,
    breathRate: base.breathRate,
    breathAmp: base.breathAmp,
    idleSwayAmp: base.idleSwayAmp,
    idlePitchBias: base.idlePitchBias,
    springStiffness: base.springStiffness,
    springDamping: base.springDamping,
    blinkIntervalMin: base.blinkIntervalMin,
    blinkIntervalRange: base.blinkIntervalRange,
    blinkDuration: base.blinkDuration,
    armPose,
  };
}
