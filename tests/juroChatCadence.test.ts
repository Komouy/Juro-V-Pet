import { describe, it, expect } from "vitest";
import {
  CHAT_BURST_MAX_MESSAGES,
  CHAT_MIN_SEND_INTERVAL_MS,
  JURO_MENTION_COOLDOWN_MS,
  JURO_SPONTANEOUS_MAX_COOLDOWN_MS,
  JURO_SPONTANEOUS_MIN_COOLDOWN_MS,
  evaluateJuroChatReply,
  mentionsPetName,
  rollNextSpontaneousWindow,
  validateChatMessageSend,
} from "../src/domain/chat/juroChatCadence";

describe("Juro Chat Cadence Rules", () => {
  it("detects explicit pet name mentions cleanly without partial word false positives", () => {
    expect(mentionsPetName("Halo Juro!", "Juro")).toBe(true);
    expect(mentionsPetName("juro mau makan?", "Juro")).toBe(true);
    expect(mentionsPetName("Halo teman", "Juro")).toBe(false);
    expect(mentionsPetName("Juronimo", "Juro")).toBe(false);
  });

  it("allows direct mention replies after 15s cooldown and suppresses spam within 15s", () => {
    const t0 = 200_000;
    const first = evaluateJuroChatReply({
      text: "Hai Juro",
      petName: "Juro",
      nowMs: t0,
      lastReplyAtMs: 0,
      nextSpontaneousEligibleAtMs: t0 + 100_000,
      rng: () => 0.5,
    });
    expect(first.shouldReply).toBe(true);
    expect(first.reason).toBe("mention");

    const tooSoon = evaluateJuroChatReply({
      text: "Juro lagi apa",
      petName: "Juro",
      nowMs: t0 + JURO_MENTION_COOLDOWN_MS - 1000,
      lastReplyAtMs: first.nextLastReplyAtMs,
      nextSpontaneousEligibleAtMs: first.nextSpontaneousEligibleAtMs,
      rng: () => 0.5,
    });
    expect(tooSoon.shouldReply).toBe(false);
    expect(tooSoon.reason).toBe("silent");

    const afterCooldown = evaluateJuroChatReply({
      text: "Juro lagi apa",
      petName: "Juro",
      nowMs: t0 + JURO_MENTION_COOLDOWN_MS,
      lastReplyAtMs: first.nextLastReplyAtMs,
      nextSpontaneousEligibleAtMs: first.nextSpontaneousEligibleAtMs,
      rng: () => 0.5,
    });
    expect(afterCooldown.shouldReply).toBe(true);
    expect(afterCooldown.reason).toBe("mention");
  });

  it("keeps Juro quiet on general chat until the 90-150s spontaneous window elapses", () => {
    const t0 = 100_000;
    const nextWindow = rollNextSpontaneousWindow(t0, () => 0.5);
    expect(nextWindow).toBeGreaterThanOrEqual(t0 + JURO_SPONTANEOUS_MIN_COOLDOWN_MS);
    expect(nextWindow).toBeLessThanOrEqual(t0 + JURO_SPONTANEOUS_MAX_COOLDOWN_MS);

    const early = evaluateJuroChatReply({
      text: "Sudah masak belum?",
      petName: "Juro",
      nowMs: nextWindow - 5000,
      lastReplyAtMs: t0,
      nextSpontaneousEligibleAtMs: nextWindow,
      rng: () => 0.5,
    });
    expect(early.shouldReply).toBe(false);
    expect(early.reason).toBe("silent");

    const eligible = evaluateJuroChatReply({
      text: "Sudah masak belum?",
      petName: "Juro",
      nowMs: nextWindow,
      lastReplyAtMs: t0,
      nextSpontaneousEligibleAtMs: nextWindow,
      rng: () => 0.5,
    });
    expect(eligible.shouldReply).toBe(true);
    expect(eligible.reason).toBe("spontaneous");
    expect(eligible.nextSpontaneousEligibleAtMs).toBeGreaterThanOrEqual(
      nextWindow + JURO_SPONTANEOUS_MIN_COOLDOWN_MS
    );
  });

  it("validates outgoing messages with whitespace normalization, anti-double-tap cooldown, and burst cap", () => {
    const empty = validateChatMessageSend("   ", 10_000, []);
    expect(empty.ok).toBe(false);
    if (!empty.ok) expect(empty.reason).toBe("empty");

    const ok1 = validateChatMessageSend("  Halo   teman  ", 10_000, []);
    expect(ok1.ok).toBe(true);
    if (ok1.ok) expect(ok1.text).toBe("Halo teman");

    // Too fast (< 350ms)
    const tooFast = validateChatMessageSend("Lagi", 10_000 + CHAT_MIN_SEND_INTERVAL_MS - 50, [10_000]);
    expect(tooFast.ok).toBe(false);
    if (!tooFast.ok) expect(tooFast.reason).toBe("cooldown");

    // Burst limit (>= 5 msgs inside 4s)
    const burstTimestamps = Array.from(
      { length: CHAT_BURST_MAX_MESSAGES },
      (_, idx) => 10_000 + idx * 500
    );
    const blocked = validateChatMessageSend("Spam lagi", 10_000 + 2_600, burstTimestamps);
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) expect(blocked.reason).toBe("rate_limited");
  });
});
