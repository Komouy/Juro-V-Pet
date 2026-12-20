import type { ActivityLog } from "../../stores/gameStore";
import type { CareActionType } from "../../types/caregiver";
import type { PetBehaviorState } from "../../types/pet";

const VALID_BEHAVIOR_STATES: ReadonlySet<PetBehaviorState> = new Set<PetBehaviorState>([
  "idle",
  "wander",
  "curious",
  "play",
  "happy",
  "sleep",
  "dragging",
  "eating",
]);

export const MAX_CAREGIVER_NAME_LENGTH = 24;
export const MAX_CAREGIVER_ROLE_LENGTH = 24;

/**
 * Clamps a pet stat to [0, 100], returning fallback if non-finite.
 */
export function clampPetStat(value: unknown, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(100, value));
}

/**
 * Ensures an integer value is >= minValue, returning fallback if non-finite.
 */
export function clampMinInt(value: unknown, minValue: number, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.max(minValue, Math.floor(value));
}

/**
 * Validates incoming behavior state string against the allowed PetBehaviorState set.
 */
export function toValidBehaviorState(value: unknown): PetBehaviorState {
  if (typeof value === "string" && VALID_BEHAVIOR_STATES.has(value as PetBehaviorState)) {
    return value as PetBehaviorState;
  }
  return "idle";
}

/**
 * Safely maps CareActionType to ActivityLog["type"] without unsafe casts.
 */
export function toActivityLogType(actionType: CareActionType): ActivityLog["type"] {
  switch (actionType) {
    case "feed":
      return "feed";
    case "play":
      return "play";
    case "sleep":
      return "sleep";
    case "bath":
      return "clean";
    case "wake":
    case "pet":
    case "fishing":
    case "shop":
    case "skin":
    case "accessory":
    case "message":
    case "interaction":
      return "interaction";
  }
}

/**
 * Trims and bounds a caregiver display name or role title.
 */
export function sanitizeCaregiverText(input: string, maxLength: number): string {
  return input.trim().replace(/\s+/g, " ").slice(0, maxLength);
}

/**
 * Normalizes a pairing room code input.
 */
export function normalizeRoomCode(input: string): string {
  return input.trim().toUpperCase().replace(/[^A-Z0-9-]/g, "");
}
