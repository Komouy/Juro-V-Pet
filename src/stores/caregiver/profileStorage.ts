import type { CaregiverProfile } from "../../types/caregiver";
import {
  MAX_CAREGIVER_NAME_LENGTH,
  MAX_CAREGIVER_ROLE_LENGTH,
  sanitizeAvatarDataUrl,
  sanitizeCaregiverText,
} from "../../domain/validators/pairingValidators";

export const PROFILE_STORAGE_KEY = "juro_caregiver_profile";
export const ROOM_STORAGE_KEY = "juro_caregiver_room";

export function safeSetLocalStorage(key: string, value: string): void {
  if (typeof window === "undefined" || typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(key, value);
  } catch {
    // ignore storage quota/privacy mode errors
  }
}

export function safeRemoveLocalStorage(key: string): void {
  if (typeof window === "undefined" || typeof localStorage === "undefined") return;
  try {
    localStorage.removeItem(key);
  } catch {
    // ignore storage errors
  }
}

export function getStoredProfile(): CaregiverProfile | null {
  if (typeof window === "undefined" || typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object") return null;
    if (typeof parsed.id !== "string" || typeof parsed.name !== "string") return null;
    const cleanName = sanitizeCaregiverText(parsed.name, MAX_CAREGIVER_NAME_LENGTH);
    if (!cleanName) return null;
    const cleanRole =
      sanitizeCaregiverText(
        typeof parsed.roleTitle === "string" ? parsed.roleTitle : "Perawat Juro",
        MAX_CAREGIVER_ROLE_LENGTH
      ) || "Perawat Juro";
    return {
      id: parsed.id,
      name: cleanName,
      roleTitle: cleanRole,
      avatarColor: typeof parsed.avatarColor === "string" ? parsed.avatarColor : "#F97316",
      avatarDataUrl: sanitizeAvatarDataUrl(parsed.avatarDataUrl),
      joinedAt:
        typeof parsed.joinedAt === "number" && Number.isFinite(parsed.joinedAt)
          ? parsed.joinedAt
          : Date.now(),
    };
  } catch {
    return null;
  }
}

export function getStoredRoomCode(): string | null {
  if (typeof window === "undefined" || typeof localStorage === "undefined") return null;
  return localStorage.getItem(ROOM_STORAGE_KEY);
}
