import type { PetAttributes } from "../../types/pet";
import { ONE_BAR_STAT_THRESHOLD, isStatAtOneBar } from "../pet/circadianSchedule";

export type JuroPersonalityMood =
  | "calm"
  | "happy"
  | "angry"
  | "sad"
  | "sleepy"
  | "butterfly_joy";

export interface PersonalityEvaluation {
  mood: JuroPersonalityMood;
  label: string;
  reason: string;
  expressionKey: "normal" | "happy" | "angry" | "sad" | "tired";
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

  if (isStatAtOneBar(affection)) {
    return {
      mood: "angry",
      label: "Marah",
      reason: "Kasih sayang Juro sedang rendah dan butuh perhatian.",
      expressionKey: "angry",
      showButterflies: false,
    };
  }

  const isDirty = isStatAtOneBar(cleanliness);
  const isHungry = isStatAtOneBar(hunger);
  if (isDirty || isHungry) {
    const reason =
      isDirty && isHungry
        ? "Juro belum mandi dan sedang lapar."
        : isDirty
        ? "Tubuh Juro kotor dan ingin dimandikan."
        : "Perut Juro kosong dan sedang lapar.";
    return {
      mood: "sad",
      label: "Sedih",
      reason,
      expressionKey: "sad",
      showButterflies: false,
    };
  }

  if (isStatAtOneBar(energy)) {
    return {
      mood: "sleepy",
      label: "Mengantuk",
      reason: "Energi Juro mulai menurun dan perlu beristirahat.",
      expressionKey: "tired",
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

  // Butterfly joy only triggers when Juro is not strongly angry or sad
  const evalState = evaluatePersonalityState(attributes, {
    butterflyActive: false,
    isSleeping,
    isDizzy,
  });
  if (evalState.mood === "angry" || evalState.mood === "sad") {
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
