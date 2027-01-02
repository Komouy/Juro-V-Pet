export const JURO_MENTION_COOLDOWN_MS = 15_000;
export const JURO_SPONTANEOUS_MIN_COOLDOWN_MS = 90_000;
export const JURO_SPONTANEOUS_MAX_COOLDOWN_MS = 150_000;

export const CHAT_MAX_LENGTH = 140;
export const CHAT_MIN_SEND_INTERVAL_MS = 350;
export const CHAT_BURST_WINDOW_MS = 4_000;
export const CHAT_BURST_MAX_MESSAGES = 5;

export type ChatValidationResult =
  | {
      ok: true;
      text: string;
      nextTimestamps: number[];
    }
  | {
      ok: false;
      reason: "empty" | "cooldown" | "rate_limited";
      errorMessage: string | null;
      nextTimestamps: number[];
    };

/**
 * Normalizes and validates outgoing chat text with lightweight anti-spam
 * rate limiting (minimum 350ms gap and max 5 messages per 4s window) without
 * locking user input while Juro is thinking.
 */
export function validateChatMessageSend(
  rawText: string,
  nowMs: number,
  recentSentTimestamps: readonly number[]
): ChatValidationResult {
  const windowStart = nowMs - CHAT_BURST_WINDOW_MS;
  const activeTimestamps = recentSentTimestamps.filter((ts) => ts >= windowStart);

  const normalized = rawText.replace(/\s+/g, " ").trim().slice(0, CHAT_MAX_LENGTH);
  if (!normalized) {
    return {
      ok: false,
      reason: "empty",
      errorMessage: null,
      nextTimestamps: activeTimestamps,
    };
  }

  const lastSentAt =
    activeTimestamps.length > 0 ? activeTimestamps[activeTimestamps.length - 1] : 0;
  if (lastSentAt > 0 && nowMs - lastSentAt < CHAT_MIN_SEND_INTERVAL_MS) {
    return {
      ok: false,
      reason: "cooldown",
      errorMessage: "Tunggu sebentar sebelum mengirim lagi.",
      nextTimestamps: activeTimestamps,
    };
  }

  if (activeTimestamps.length >= CHAT_BURST_MAX_MESSAGES) {
    return {
      ok: false,
      reason: "rate_limited",
      errorMessage: "Pesan terlalu cepat. Beri jeda sebentar.",
      nextTimestamps: activeTimestamps,
    };
  }

  return {
    ok: true,
    text: normalized,
    nextTimestamps: [...activeTimestamps, nowMs],
  };
}

export type JuroChatReplyReason = "mention" | "spontaneous" | "silent";

export interface EvaluateJuroChatReplyInput {
  text: string;
  petName: string;
  nowMs: number;
  lastReplyAtMs: number;
  nextSpontaneousEligibleAtMs: number;
  rng?: () => number;
}

export interface EvaluateJuroChatReplyResult {
  reason: JuroChatReplyReason;
  shouldReply: boolean;
  nextLastReplyAtMs: number;
  nextSpontaneousEligibleAtMs: number;
}

/**
 * Checks whether a chat message explicitly calls the pet by name.
 */
export function mentionsPetName(text: string, petName: string): boolean {
  const cleanName = petName.trim();
  if (!cleanName) return false;
  const escaped = cleanName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^|[\\s@,!?.])${escaped}(?:$|[\\s,!?.])`, "i").test(text);
}

/**
 * Rolls the next timestamp (90-150 seconds ahead) when Juro may spontaneously
 * chime into general chat without being called directly.
 */
export function rollNextSpontaneousWindow(
  nowMs: number,
  rng: () => number = Math.random
): number {
  const clamped = Math.max(0, Math.min(1, rng()));
  const span = JURO_SPONTANEOUS_MAX_COOLDOWN_MS - JURO_SPONTANEOUS_MIN_COOLDOWN_MS;
  return nowMs + JURO_SPONTANEOUS_MIN_COOLDOWN_MS + Math.round(clamped * span);
}

/**
 * Pure cadence scheduler controlling when Juro joins the Roblox-style chat:
 * - Direct mention of Juro's name: allowed after a short 15s cooldown.
 * - General chat (unmentioned): allowed only after 90-150s cooldown so Juro
 *   feels alive without interrupting frequently.
 */
export function evaluateJuroChatReply({
  text,
  petName,
  nowMs,
  lastReplyAtMs,
  nextSpontaneousEligibleAtMs,
  rng = Math.random,
}: EvaluateJuroChatReplyInput): EvaluateJuroChatReplyResult {
  const isMentioned = mentionsPetName(text, petName);
  const elapsedSinceLast = nowMs - lastReplyAtMs;

  if (isMentioned) {
    if (elapsedSinceLast >= JURO_MENTION_COOLDOWN_MS) {
      return {
        reason: "mention",
        shouldReply: true,
        nextLastReplyAtMs: nowMs,
        nextSpontaneousEligibleAtMs: rollNextSpontaneousWindow(nowMs, rng),
      };
    }
    return {
      reason: "silent",
      shouldReply: false,
      nextLastReplyAtMs: lastReplyAtMs,
      nextSpontaneousEligibleAtMs,
    };
  }

  if (
    nowMs >= nextSpontaneousEligibleAtMs &&
    elapsedSinceLast >= JURO_SPONTANEOUS_MIN_COOLDOWN_MS
  ) {
    return {
      reason: "spontaneous",
      shouldReply: true,
      nextLastReplyAtMs: nowMs,
      nextSpontaneousEligibleAtMs: rollNextSpontaneousWindow(nowMs, rng),
    };
  }

  return {
    reason: "silent",
    shouldReply: false,
    nextLastReplyAtMs: lastReplyAtMs,
    nextSpontaneousEligibleAtMs,
  };
}
