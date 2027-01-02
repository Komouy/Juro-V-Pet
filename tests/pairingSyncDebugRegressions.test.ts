import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  isPartnerPresenceFresh,
  PARTNER_PRESENCE_STALE_MS,
  sanitizeActivePetEmote,
} from "../src/domain/pet/emoteEngine";
import {
  hasPartnerPetMetaChanged,
  sanitizeIncomingPartnerPet,
} from "../src/stores/caregiver/sharedStateSync";
import { PairingSessionCoordinator } from "../src/services/sync/pairingSessionCoordinator";
import { useSocialRitualStore } from "../src/stores/socialRitualStore";
import { usePartnerPetStore } from "../src/stores/partnerPetStore";
import type { PartnerPetState, SyncConnectionState } from "../src/types/caregiver";
import type { IRoomSyncPort, RoomSyncCallbacks } from "../src/ports/roomSyncPort";

function createMockSyncPort(
  onSubscribe?: (callbacks: RoomSyncCallbacks) => void
): IRoomSyncPort {
  return {
    isAvailable: vi.fn(() => true),
    createPairingRoom: vi.fn(),
    joinPairingRoom: vi.fn(),
    subscribeToRoom: vi.fn((_code, _cid, callbacks) => {
      onSubscribe?.(callbacks);
    }),
    pushCareAction: vi.fn().mockResolvedValue(true),
    syncJuroState: vi.fn().mockResolvedValue(true),
    syncMyPet: vi.fn().mockResolvedValue(true),
    syncMyPetEmote: vi.fn().mockResolvedValue(true),
    publishPairEmoteInvite: vi.fn().mockResolvedValue(true),
    syncCaregiverProfile: vi.fn().mockResolvedValue(true),
    markOffline: vi.fn().mockResolvedValue(undefined),
    unsubscribe: vi.fn(),
  };
}

describe("Pairing Sync Debugging Regressions", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    usePartnerPetStore.setState({ partnerPet: null });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("marks partner offline when lastUpdated exceeds staleness timeout (anti ghost-online)", () => {
    const now = 1_700_000_000_000;
    const staleLastUpdated = now - PARTNER_PRESENCE_STALE_MS - 5000;
    expect(isPartnerPresenceFresh(true, staleLastUpdated, now)).toBe(false);
    expect(isPartnerPresenceFresh(true, now - 10_000, now)).toBe(true);

    vi.setSystemTime(now);
    const normalized = sanitizeIncomingPartnerPet(
      {
        name: "Juro Rekan",
        ownerName: "Budi",
        isOnline: true,
        lastUpdated: staleLastUpdated,
        currentState: "idle",
        activeSkin: "classic-orange",
        activeHat: "hat-none",
        level: 3,
        position: { x: 0, y: 0, z: 0 },
      } as PartnerPetState,
      null
    );

    expect(normalized?.isOnline).toBe(false);
  });

  it("detects partner activeEmote changes in hasPartnerPetMetaChanged", () => {
    const base: PartnerPetState = {
      name: "Juro Rekan",
      ownerName: "Budi",
      isOnline: true,
      currentState: "idle",
      activeSkin: "classic-orange",
      activeHat: "hat-none",
      level: 3,
      position: { x: 0, y: 0, z: 0 },
      lastUpdated: 1000,
      activeEmote: null,
    };

    const withCheer: PartnerPetState = {
      ...base,
      activeEmote: { id: "cheer", nonce: 1, startedAt: 1000 },
    };

    expect(hasPartnerPetMetaChanged(base, base)).toBe(false);
    expect(hasPartnerPetMetaChanged(base, withCheer)).toBe(true);
    expect(
      hasPartnerPetMetaChanged(withCheer, {
        ...withCheer,
        activeEmote: { id: "shy", nonce: 2, startedAt: 2000 },
      })
    ).toBe(true);
  });

  it("sanitizes corrupted activeEmote payloads safely", () => {
    expect(sanitizeActivePetEmote(null)).toBeNull();
    expect(sanitizeActivePetEmote({ id: "invalid-emote", nonce: 1, startedAt: 100 })).toBeNull();
    expect(sanitizeActivePetEmote({ id: "cheer", nonce: 1, startedAt: 0 })).toBeNull();
    expect(
      sanitizeActivePetEmote({ id: "cheer", nonce: 7, startedAt: 1000 })
    ).toEqual({ id: "cheer", nonce: 7, startedAt: 1000 });
  });

  it("triggers shared state sync when npcQuestCounts changes during active pairing session", async () => {
    const coordinator = new PairingSessionCoordinator();
    const syncCurrentState = vi.fn().mockResolvedValue(true);
    const syncMyPetToCloud = vi.fn().mockResolvedValue(true);
    const mockPort = createMockSyncPort();

    coordinator.bindHost({
      getSyncPort: () => mockPort,
      getActiveRoomCode: () => "JURO-1234",
      getMyProfile: () => ({ id: "u1", name: "Andi", roleTitle: "Pengasuh", joinedAt: 1000 }),
      getConnectionState: () => "connected",
      syncMyPetToCloud,
      syncCurrentState,
    });

    coordinator.startSession({
      roomCode: "JURO-1234",
      myProfile: { id: "u1", name: "Andi", roleTitle: "Pengasuh", joinedAt: 1000 },
      isRoomCreator: false,
      callbacks: {
        onJuroStateUpdate: () => {},
        onInitialLogsLoaded: () => {},
        onActivityLogAdded: () => {},
        onRoomClosed: () => {},
        onError: () => {},
      },
    });

    const prevCounts = useSocialRitualStore.getState().npcQuestCounts;
    useSocialRitualStore.setState({
      npcQuestCounts: { ...prevCounts, flora: (prevCounts.flora ?? 0) + 1 },
    });

    await vi.advanceTimersByTimeAsync(900);
    expect(syncCurrentState).toHaveBeenCalled();

    coordinator.stopSession();
  });

  it("triggers reconnect sync when transitioning from disconnected to connected", () => {
    const coordinator = new PairingSessionCoordinator();
    const syncCurrentState = vi.fn().mockResolvedValue(true);
    const syncMyPetToCloud = vi.fn().mockResolvedValue(true);
    let capturedCallbacks: RoomSyncCallbacks | null = null;
    let currentConn: SyncConnectionState = "disconnected";

    const mockPort = createMockSyncPort((cb) => {
      capturedCallbacks = cb;
    });

    coordinator.bindHost({
      getSyncPort: () => mockPort,
      getActiveRoomCode: () => "JURO-5678",
      getMyProfile: () => ({ id: "u1", name: "Andi", roleTitle: "Pengasuh", joinedAt: 1000 }),
      getConnectionState: () => currentConn,
      syncMyPetToCloud,
      syncCurrentState,
    });

    coordinator.startSession({
      roomCode: "JURO-5678",
      myProfile: { id: "u1", name: "Andi", roleTitle: "Pengasuh", joinedAt: 1000 },
      isRoomCreator: false,
      callbacks: {
        onJuroStateUpdate: () => {},
        onInitialLogsLoaded: () => {},
        onActivityLogAdded: () => {},
        onRoomClosed: () => {},
        onError: () => {},
        onConnectionStateChange: (next) => {
          currentConn = next;
        },
      },
    });

    syncMyPetToCloud.mockClear();
    syncCurrentState.mockClear();

    capturedCallbacks?.onConnectionStateChange?.("connected");
    expect(syncMyPetToCloud).toHaveBeenCalledTimes(1);
    expect(syncCurrentState).toHaveBeenCalledTimes(1);

    coordinator.stopSession();
  });
});
