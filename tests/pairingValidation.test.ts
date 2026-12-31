import { describe, it, expect } from "vitest";
import {
  clampMinInt,
  clampPetStat,
  normalizeRoomCode,
  sanitizeCaregiverText,
  toActivityLogType,
  toValidBehaviorState,
} from "../src/domain/validators/pairingValidators";
import { sanitizeIncomingPartnerPet } from "../src/stores/caregiver/sharedStateSync";
import type { PartnerPetState } from "../src/types/caregiver";

describe("Pairing validators", () => {
  it("clamps pet stats and integer bounds safely", () => {
    expect(clampPetStat(150, 50)).toBe(100);
    expect(clampPetStat(-20, 50)).toBe(0);
    expect(clampPetStat(NaN, 50)).toBe(50);
    expect(clampPetStat("bad", 40)).toBe(40);
    expect(clampPetStat(72.5, 50)).toBe(72.5);

    expect(clampMinInt(0, 1, 1)).toBe(1);
    expect(clampMinInt(4.9, 1, 1)).toBe(4);
    expect(clampMinInt(Infinity, 1, 3)).toBe(3);
  });

  it("validates behavior states against allowlist", () => {
    expect(toValidBehaviorState("sleep")).toBe("sleep");
    expect(toValidBehaviorState("eating")).toBe("eating");
    expect(toValidBehaviorState("corrupt-state")).toBe("idle");
    expect(toValidBehaviorState(null)).toBe("idle");
  });

  it("maps CareActionType safely to ActivityLog type", () => {
    expect(toActivityLogType("feed")).toBe("feed");
    expect(toActivityLogType("play")).toBe("play");
    expect(toActivityLogType("sleep")).toBe("sleep");
    expect(toActivityLogType("bath")).toBe("clean");
    expect(toActivityLogType("shop")).toBe("interaction");
    expect(toActivityLogType("fishing")).toBe("interaction");
    expect(toActivityLogType("message")).toBe("interaction");
    expect(toActivityLogType("wake")).toBe("interaction");
  });

  it("sanitizes caregiver names and normalizes room codes", () => {
    expect(sanitizeCaregiverText("   Dhavi   Pratama   ", 10)).toBe("Dhavi Prat");
    expect(normalizeRoomCode("  jr-12 3!@#ab  ")).toBe("JR-123AB");
  });

  it("sanitizes partial or corrupted partnerPet RTDB packets without undefined name/level or NaN coords", () => {
    const partialPacket = {
      isOnline: true,
      position: { x: Number.NaN, y: 0, z: Number.POSITIVE_INFINITY },
    } as unknown as PartnerPetState;

    const sanitized = sanitizeIncomingPartnerPet(partialPacket, null);
    expect(sanitized).not.toBeNull();
    expect(sanitized!.name).toBe("Juro");
    expect(sanitized!.level).toBe(1);
    expect(sanitized!.ownerName).toBe("Perawat");
    expect(sanitized!.position).toBeUndefined();
    expect(sanitized!.isOnline).toBe(true);
  });
});
