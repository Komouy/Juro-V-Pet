import {
  getEmoteById,
  isPairEmoteId,
  isValidEmoteId,
  type EmoteId,
  type PairEmoteId,
} from "../../data/emoteCatalog";

export const PAIR_EMOTE_INVITE_TTL_MS = 8_000;
export const PAIR_EMOTE_AFFECTION_BONUS = 3;
export const PAIR_EMOTE_BONUS_COOLDOWN_MS = 60_000;
export const PARTNER_PRESENCE_STALE_MS = 75_000;

export interface ActivePetEmote {
  id: EmoteId;
  startedAt: number;
  nonce: number;
}

export interface PairEmoteInvite {
  id: string;
  emoteId: PairEmoteId;
  fromCaregiverId: string;
  fromName: string;
  status: "pending" | "accepted";
  createdAt: number;
  acceptedAt?: number;
  acceptedByCaregiverId?: string;
}

export interface EmoteTriggerCheck {
  ok: boolean;
  reason?: "invalid_emote" | "cooldown" | "requires_pairing" | "partner_offline";
  retryAfterMs?: number;
}

/**
 * Pure domain validator for triggering a general or pairing-exclusive emote.
 */
export function evaluateEmoteTrigger(params: {
  emoteId: string;
  nowMs: number;
  lastTriggeredAt: number;
  isPaired: boolean;
  isPartnerOnline: boolean;
}): EmoteTriggerCheck {
  const spec = getEmoteById(params.emoteId);
  if (!spec) {
    return { ok: false, reason: "invalid_emote" };
  }

  if (spec.category === "pairing") {
    if (!params.isPaired) {
      return { ok: false, reason: "requires_pairing" };
    }
    if (!params.isPartnerOnline) {
      return { ok: false, reason: "partner_offline" };
    }
  }

  const elapsed = params.nowMs - params.lastTriggeredAt;
  if (params.lastTriggeredAt > 0 && elapsed < spec.cooldownMs) {
    return {
      ok: false,
      reason: "cooldown",
      retryAfterMs: Math.max(0, spec.cooldownMs - elapsed),
    };
  }

  return { ok: true };
}

/**
 * Returns true if an active emote should still be animating at `nowMs`.
 */
export function isEmoteActiveAt(
  emote: ActivePetEmote | null | undefined,
  nowMs: number
): boolean {
  if (!emote || !isValidEmoteId(emote.id)) return false;
  const spec = getEmoteById(emote.id);
  if (!spec) return false;
  const age = nowMs - emote.startedAt;
  // Allow slight clock skew (-1500ms) between paired devices
  return age >= -1500 && age <= spec.durationMs;
}

/**
 * Sanitizes incoming RTDB emote payloads safely.
 */
export function sanitizeActivePetEmote(raw: unknown): ActivePetEmote | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  if (!isValidEmoteId(obj.id)) return null;
  const startedAt =
    typeof obj.startedAt === "number" && Number.isFinite(obj.startedAt)
      ? obj.startedAt
      : 0;
  const nonce =
    typeof obj.nonce === "number" && Number.isFinite(obj.nonce)
      ? obj.nonce
      : startedAt;
  if (startedAt <= 0) return null;
  return { id: obj.id, startedAt, nonce };
}

export function sanitizePairEmoteInvite(raw: unknown): PairEmoteInvite | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.id !== "string" || !obj.id.trim()) return null;
  if (!isPairEmoteId(obj.emoteId)) return null;
  if (typeof obj.fromCaregiverId !== "string" || !obj.fromCaregiverId.trim()) return null;
  const fromName =
    typeof obj.fromName === "string" && obj.fromName.trim()
      ? obj.fromName.trim().slice(0, 32)
      : "Rekan";
  const status = obj.status === "accepted" ? "accepted" : "pending";
  const createdAt =
    typeof obj.createdAt === "number" && Number.isFinite(obj.createdAt)
      ? obj.createdAt
      : 0;
  if (createdAt <= 0) return null;
  return {
    id: obj.id,
    emoteId: obj.emoteId,
    fromCaregiverId: obj.fromCaregiverId,
    fromName,
    status,
    createdAt,
    acceptedAt:
      typeof obj.acceptedAt === "number" && Number.isFinite(obj.acceptedAt)
        ? obj.acceptedAt
        : undefined,
    acceptedByCaregiverId:
      typeof obj.acceptedByCaregiverId === "string"
        ? obj.acceptedByCaregiverId
        : undefined,
  };
}

export function isPairInviteFresh(
  invite: PairEmoteInvite | null | undefined,
  nowMs: number
): boolean {
  if (!invite) return false;
  const refTime = invite.status === "accepted" && invite.acceptedAt ? invite.acceptedAt : invite.createdAt;
  const age = nowMs - refTime;
  return age >= -2000 && age <= PAIR_EMOTE_INVITE_TTL_MS;
}

export function isPartnerPresenceFresh(
  isOnline: boolean | undefined,
  lastUpdated: number | undefined,
  nowMs: number
): boolean {
  if (!isOnline) return false;
  if (typeof lastUpdated !== "number" || !Number.isFinite(lastUpdated) || lastUpdated <= 0) {
    return true;
  }
  return nowMs - lastUpdated <= PARTNER_PRESENCE_STALE_MS;
}

export function canGrantPairEmoteAffectionBonus(
  lastBonusAt: number,
  nowMs: number
): boolean {
  return lastBonusAt <= 0 || nowMs - lastBonusAt >= PAIR_EMOTE_BONUS_COOLDOWN_MS;
}
