import { describe, it, expect } from "vitest";
import {
  clampMinInt,
  clampPetStat,
  normalizeRoomCode,
  sanitizeCaregiverText,
  toActivityLogType,
  toValidBehaviorState,
} from "../src/domain/validators/pairingValidators";
import {
  applyRemoteSharedJuroState,
  buildSharedJuroSnapshot,
  sanitizeIncomingPartnerPet,
} from "../src/stores/caregiver/sharedStateSync";
import { useGameStore } from "../src/stores/gameStore";
import {
  isJuroAnalogActive,
  juroAnalogInput,
  resetJuroAnalogInput,
  setJuroAnalogInput,
} from "../src/features/character/analogInput";
import type { PartnerPetState, SharedJuroState } from "../src/types/caregiver";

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

  it("synchronizes and clamps pangsitLevel monotonically across paired caregivers", () => {
    useGameStore.setState({
      pangsitLevel: 2,
      warungLevel: 1,
      pantryInventory: { chicken: 4, egg: 3, tapioca: 5, seasoning: 2 },
    });

    const snap = buildSharedJuroSnapshot();
    expect(snap.pangsitLevel).toBe(2);
    // Zone-1 personal pantry stock is intentionally excluded from shared world snapshot
    expect(snap.pantryInventory).toBeUndefined();

    applyRemoteSharedJuroState(
      {
        ...(snap as SharedJuroState),
        pangsitLevel: 99,
        warungLevel: 3,
        updatedByCaregiverId: "partner_cg",
      },
      "my_cg"
    );
    expect(useGameStore.getState().pangsitLevel).toBe(4);
    expect(useGameStore.getState().warungLevel).toBe(3);
    expect(useGameStore.getState().pantryInventory.chicken).toBe(4);

    // Lower remote pangsitLevel must never downgrade local progress
    applyRemoteSharedJuroState(
      {
        ...(snap as SharedJuroState),
        pangsitLevel: 1,
        updatedByCaregiverId: "partner_cg",
      },
      "my_cg"
    );
    expect(useGameStore.getState().pangsitLevel).toBe(4);
  });

  it("clamps non-finite and out-of-bounds analog joystick inputs safely", () => {
    setJuroAnalogInput(Number.NaN, Number.POSITIVE_INFINITY);
    expect(juroAnalogInput.x).toBe(0);
    expect(juroAnalogInput.y).toBe(0);
    expect(isJuroAnalogActive()).toBe(false);

    setJuroAnalogInput(4.5, -3.2);
    expect(juroAnalogInput.x).toBe(1);
    expect(juroAnalogInput.y).toBe(-1);
    expect(isJuroAnalogActive()).toBe(true);

    resetJuroAnalogInput();
    expect(juroAnalogInput.x).toBe(0);
    expect(juroAnalogInput.y).toBe(0);
    expect(isJuroAnalogActive()).toBe(false);
  });
});
