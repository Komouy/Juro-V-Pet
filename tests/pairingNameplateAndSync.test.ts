import { describe, it, expect } from "vitest";
import {
  generatePairingCode,
  sanitizeRoomCode,
} from "../src/services/firebase/juroSyncService";

describe("Pairing sync hardening", () => {
  it("generates well-formed JURO-XXXX room codes", () => {
    for (let i = 0; i < 20; i++) {
      expect(generatePairingCode()).toMatch(/^JURO-\d{4}$/);
    }
  });

  it("sanitizes unsafe characters and whitespace from room codes", () => {
    expect(sanitizeRoomCode("  juro-1234  ")).toBe("JURO-1234");
    expect(sanitizeRoomCode("juro/12$3#4!.")).toBe("JURO1234");
    expect(sanitizeRoomCode("")).toBe("");
  });
});
