import { describe, it, expect } from "vitest";
import {
  detectCrossedNeedThreshold,
  evaluateUrgentNeedSpeech,
  type NeedVoiceKind,
} from "../src/domain/cognition/needSpeechEngine";
import { getContextualFallbackReply } from "../src/services/ai/juroFallbackReplies";

const EMOJI_REGEX = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]|\u{FE0F}/u;

describe("Juro Expressive Need Personality Speech", () => {
  it("speaks up for every core need (hungry, sleepy, manja/affection, dirty, bored)", () => {
    const cases: Array<{
      stats: Record<string, number>;
      expectedKind: NeedVoiceKind;
      expectedPattern: RegExp;
    }> = [
      {
        stats: { hunger: 22, energy: 80, affection: 80, cleanliness: 80, happiness: 80 },
        expectedKind: "hungry",
        expectedPattern: /perut|camilan|lapar/i,
      },
      {
        stats: { hunger: 80, energy: 22, affection: 80, cleanliness: 80, happiness: 80 },
        expectedKind: "sleepy",
        expectedPattern: /ngantuk|mengantuk|tidur|bobo|istirahat|mata/i,
      },
      {
        stats: { hunger: 80, energy: 80, affection: 25, cleanliness: 80, happiness: 80 },
        expectedKind: "affection",
        expectedPattern: /manja|elus|kangen|rindu|perhatian|dekat/i,
      },
      {
        stats: { hunger: 80, energy: 80, affection: 80, cleanliness: 25, happiness: 80 },
        expectedKind: "dirty",
        expectedPattern: /mandi|sabun|busa|kotor|wangi|bersih/i,
      },
      {
        stats: { hunger: 80, energy: 80, affection: 80, cleanliness: 80, happiness: 25 },
        expectedKind: "bored",
        expectedPattern: /bosan|main|trampolin|sepi/i,
      },
    ];

    for (const c of cases) {
      const ev = evaluateUrgentNeedSpeech(c.stats);
      expect(ev).not.toBeNull();
      expect(ev!.kind).toBe(c.expectedKind);

      const line = getContextualFallbackReply({
        name: "Juro",
        currentState: "idle",
        ...c.stats,
      } as never);
      expect(line).toMatch(c.expectedPattern);
      expect(line.length).toBeLessThanOrEqual(65);
      expect(EMOJI_REGEX.test(line)).toBe(false);
    }
  });

  it("prioritizes the lowest urgent stat when multiple needs are at 1 bar", () => {
    const dirtyWins = evaluateUrgentNeedSpeech({
      hunger: 24,
      energy: 60,
      cleanliness: 10,
      affection: 70,
      happiness: 80,
    });
    expect(dirtyWins?.kind).toBe("dirty");
    expect(dirtyWins?.severity).toBe("critical");

    const affectionWins = evaluateUrgentNeedSpeech({
      hunger: 24,
      energy: 60,
      cleanliness: 60,
      affection: 11,
      happiness: 80,
    });
    expect(affectionWins?.kind).toBe("affection");
    expect(affectionWins?.severity).toBe("critical");
  });

  it("detects downward crossings at 25.5 (1 bar) and 12.5 and ignores upward changes", () => {
    expect(
      detectCrossedNeedThreshold(
        { hunger: 26, energy: 80, affection: 80, cleanliness: 80, happiness: 80 },
        { hunger: 25, energy: 80, affection: 80, cleanliness: 80, happiness: 80 }
      )
    ).toBe("hungry");

    expect(
      detectCrossedNeedThreshold(
        { hunger: 80, energy: 13, affection: 80, cleanliness: 80, happiness: 80 },
        { hunger: 80, energy: 12, affection: 80, cleanliness: 80, happiness: 80 }
      )
    ).toBe("sleepy");

    expect(
      detectCrossedNeedThreshold(
        { hunger: 20, energy: 80, affection: 80, cleanliness: 80, happiness: 80 },
        { hunger: 65, energy: 80, affection: 80, cleanliness: 80, happiness: 80 }
      )
    ).toBeNull();
  });

  it("varies speech across cognitive levels and avoids repeating the previous line", () => {
    const ev = evaluateUrgentNeedSpeech({
      hunger: 20,
      energy: 80,
      affection: 80,
      cleanliness: 80,
      happiness: 80,
    })!;

    for (const lvl of [2, 7, 12]) {
      const first = ev.pickFallbackLine(lvl, undefined, () => 0);
      const second = ev.pickFallbackLine(lvl, first, () => 0);
      expect(second).not.toBe(first);
      expect(first.length).toBeLessThanOrEqual(65);
      expect(second.length).toBeLessThanOrEqual(65);
      expect(EMOJI_REGEX.test(first)).toBe(false);
      expect(EMOJI_REGEX.test(second)).toBe(false);
    }
  });
});
