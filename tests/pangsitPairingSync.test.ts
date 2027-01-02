import { describe, it, expect } from "vitest";
import {
  COOP_SERVE_MIN_BONUS_COINS,
  CoopServeEventDeduplicator,
  computeCoopPartnerBonus,
  formatChefActivityLabel,
} from "../src/domain/pangsit/pangsitCoopRules";

describe("Toko Pangsit Pairing Co-op Rules", () => {
  it("computes 40% co-op partner bonus rounded up with minimum floor", () => {
    expect(computeCoopPartnerBonus(0)).toBe(0);
    expect(computeCoopPartnerBonus(-50)).toBe(0);
    expect(computeCoopPartnerBonus(15)).toBe(COOP_SERVE_MIN_BONUS_COINS);
    expect(computeCoopPartnerBonus(100)).toBe(40);
    expect(computeCoopPartnerBonus(135)).toBe(54);
    expect(computeCoopPartnerBonus(640)).toBe(256);
  });

  it("formats chef activity labels in concise formal Indonesian", () => {
    expect(formatChefActivityLabel("idle")).toBe("Siap");
    expect(formatChefActivityLabel("mixing")).toBe("Mengaduk");
    expect(formatChefActivityLabel("wrapping")).toBe("Melipat");
    expect(formatChefActivityLabel("cooking")).toBe("Memasak");
    expect(formatChefActivityLabel("serving")).toBe("Menyajikan");
  });

  it("deduplicates co-op serve events so bonus coins are never granted twice", () => {
    const dedup = new CoopServeEventDeduplicator(3);
    expect(dedup.markAndCheckIsNew("evt-1")).toBe(true);
    expect(dedup.markAndCheckIsNew("evt-1")).toBe(false);
    expect(dedup.markAndCheckIsNew("evt-2")).toBe(true);
    expect(dedup.markAndCheckIsNew("evt-3")).toBe(true);
    expect(dedup.markAndCheckIsNew("evt-4")).toBe(true);
    // Evicted evt-1 after maxEntries=3
    expect(dedup.markAndCheckIsNew("evt-1")).toBe(true);
    expect(dedup.markAndCheckIsNew(null)).toBe(false);
  });
});
