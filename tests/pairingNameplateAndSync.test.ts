// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import {
  generatePairingCode,
  juroSyncService,
  sanitizeRoomCode,
} from "../src/services/firebase/juroSyncService";
import { setCaregiverSyncPort, useCaregiverStore } from "../src/stores/caregiverStore";
import { MockRoomSyncPort } from "../src/ports/mockRoomSyncPort";

describe("Pairing sync hardening", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    useCaregiverStore.getState().disconnectRoom();
    setCaregiverSyncPort(juroSyncService);
  });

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

  it("queues failed chat/care actions while reconnecting and flushes them automatically once connected", async () => {
    const mockPort = new MockRoomSyncPort();
    let failPush = true;
    let notifyConn: ((state: "connecting" | "connected" | "reconnecting" | "disconnected") => void) | null = null;
    const origPush = mockPort.pushCareAction.bind(mockPort);
    mockPort.pushCareAction = async (...args) => {
      if (failPush) return false;
      return origPush(...args);
    };
    const origSub = mockPort.subscribeToRoom.bind(mockPort);
    mockPort.subscribeToRoom = (code, cgId, cbs) => {
      notifyConn = cbs.onConnectionStateChange ?? null;
      return origSub(code, cgId, cbs);
    };

    setCaregiverSyncPort(mockPort);
    useCaregiverStore.getState().setProfile("Dhavi", "Perawat");
    const created = await useCaregiverStore.getState().createRoom();
    expect(created.ok).toBe(true);

    // Simulate brief disconnect while sending a chat message
    notifyConn?.("reconnecting");
    await useCaregiverStore.getState().recordAction("chat", "Halo partner, sinyal sempat putus!");
    expect(mockPort.actions.filter((a) => a.type === "pushCareAction")).toHaveLength(0);

    // Network recovers -> queued message must automatically flush to Firebase
    failPush = false;
    notifyConn?.("connected");
    await new Promise((r) => setTimeout(r, 10));

    const pushed = mockPort.actions.filter((a) => a.type === "pushCareAction");
    expect(pushed).toHaveLength(1);
  });
});
