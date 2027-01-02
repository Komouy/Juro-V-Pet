// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import type { IRoomSyncPort, RoomSyncCallbacks } from "../src/ports/roomSyncPort";
import type { JuroPairingRoomData } from "../src/types/caregiver";
import {
  setCaregiverSyncPort,
  useCaregiverStore,
} from "../src/stores/caregiverStore";
import { usePetStore } from "../src/stores/petStore";
import { useGameStore } from "../src/stores/gameStore";
import { useFarmStore } from "../src/stores/farmStore";
import { buildSharedJuroSnapshot } from "../src/stores/caregiver/sharedStateSync";
import { pairingSessionCoordinator } from "../src/services/sync/pairingSessionCoordinator";
import { juroSyncService } from "../src/services/firebase/juroSyncService";
import { isRemoteCoopSyncSuppressed } from "../src/core/sync/coopSaveGuard";
import { mergeMonotonicWorldProgress } from "../src/domain/sync/hybridSyncPolicy";

function createMockSyncPort(roomData: JuroPairingRoomData) {
  let activeCallbacks: RoomSyncCallbacks | null = null;
  const port: IRoomSyncPort = {
    isReady: () => true,
    createPairingRoom: vi.fn(async () => ({ ok: true, roomCode: roomData.roomCode })),
    joinPairingRoom: vi.fn(async () => ({ ok: true, roomData })),
    subscribeToRoom: vi.fn((_code, _id, callbacks) => {
      activeCallbacks = callbacks;
      callbacks.onConnectionStateChange?.("connected");
      return () => {
        activeCallbacks = null;
      };
    }),
    pushCareAction: vi.fn(async () => true),
    syncJuroState: vi.fn(async () => true),
    syncMyPet: vi.fn(async () => true),
    syncMyPetMovement: vi.fn(async () => true),
    markOfflineBeforeLeave: vi.fn(async () => {}),
    syncCaregiverProfile: vi.fn(async () => true),
    unsubscribe: vi.fn(() => {
      activeCallbacks = null;
    }),
  };
  return {
    port,
    getCallbacks: () => activeCallbacks,
  };
}

describe("Hybrid Solo & Pairing Architecture Boundaries", () => {
  beforeEach(() => {
    localStorage.clear();
    useCaregiverStore.getState().resetProfile();
    useFarmStore.getState().resetFarm();
    usePetStore.setState({
      name: "PangsitKu",
      level: 3,
      xp: 45,
      hunger: 77,
      energy: 64,
      cleanliness: 82,
      happiness: 75,
      affection: 55,
      currentState: "idle",
    });
    useGameStore.setState({
      coins: 120,
      activeSkin: "classic-orange",
      activeHat: "hat-none",
      unlockedSkins: ["classic-orange"],
      unlockedHats: ["hat-none"],
      ownedToys: ["ball"],
      warungLevel: 1,
      pangsitLevel: 1,
      pickaxeLevel: 1,
      deepestFloor: 1,
      foodInventory: { "rice-ball": 2 },
      pantryInventory: { dough: 3, chicken: 3, oil: 3, sauce: 3 },
    });
  });

  afterEach(() => {
    useCaregiverStore.getState().disconnectRoom();
    setCaregiverSyncPort(juroSyncService);
  });

  it("never overwrites Zone-1 personal pet vitals, name, or economy on joinRoom while merging Zone-2 world progress", async () => {
    const roomData: JuroPairingRoomData = {
      roomCode: "JURO-4422",
      createdAt: Date.now() - 5000,
      lastUpdatedAt: Date.now(),
      caregivers: {
        caregiver1: {
          id: "cg-host",
          name: "TemanHost",
          roleTitle: "Perawat 1",
          joinedAt: Date.now() - 5000,
        },
        caregiver2: null,
      },
      juro: {
        name: "NamaPetTeman",
        level: 9,
        xp: 500,
        xpToNextLevel: 900,
        hunger: 15,
        energy: 10,
        happiness: 20,
        cleanliness: 12,
        affection: 99,
        currentState: "sleep",
        activeSkin: "mint-lime",
        activeHat: "hat-chef",
        coins: 99_999,
        foodInventory: { "rice-ball": 99 },
        pantryInventory: { dough: 88 },
        unlockedSkins: ["classic-orange", "mint-lime"],
        unlockedHats: ["hat-none", "hat-chef"],
        ownedToys: ["ball", "bell"],
        warungLevel: 3,
        pangsitLevel: 2,
        floraLevel: 3,
        pickaxeLevel: 4,
        deepestFloor: 7,
        lastUpdated: Date.now(),
        updatedByCaregiverId: "cg-host",
      },
    };

    const { port } = createMockSyncPort(roomData);
    setCaregiverSyncPort(port);

    useCaregiverStore.getState().setProfile("Dhavi", "Perawat 2");
    const res = await useCaregiverStore.getState().joinRoom("JURO-4422");
    expect(res.ok).toBe(true);

    // Zone 1 (Personal) must stay 100% untouched
    const pet = usePetStore.getState();
    expect(pet.name).toBe("PangsitKu");
    expect(pet.level).toBe(3);
    expect(pet.hunger).toBe(77);
    expect(pet.energy).toBe(64);
    expect(pet.currentState).toBe("idle");

    const game = useGameStore.getState();
    expect(game.coins).toBe(120);
    expect(game.activeSkin).toBe("classic-orange");
    expect(game.activeHat).toBe("hat-none");
    expect(game.foodInventory["rice-ball"]).toBe(2);
    expect(game.pantryInventory.dough).toBe(3);

    // Zone 2 (Shared World Progress) merged monotonically upwards
    expect(game.warungLevel).toBe(3);
    expect(game.pangsitLevel).toBe(2);
    expect(game.pickaxeLevel).toBe(4);
    expect(game.deepestFloor).toBe(7);
    expect(game.unlockedHats).toContain("hat-chef");
    expect(game.ownedToys).toContain("bell");
    expect(useFarmStore.getState().floraLevel).toBe(3);

    // Reconnect guard prevents joining client from overwriting host farm before receiving remote farm
    expect(pairingSessionCoordinator.canPushFarmOnReconnect()).toBe(false);
  });

  it("keeps Zone-1 personal fields out of buildSharedJuroSnapshot", () => {
    const snap = buildSharedJuroSnapshot();
    expect("coins" in snap).toBe(false);
    expect("crystals" in snap).toBe(false);
    expect("foodInventory" in snap).toBe(false);
    expect("pantryInventory" in snap).toBe(false);
    expect("hunger" in snap).toBe(false);
    expect("energy" in snap).toBe(false);
    expect("activeSkin" in snap).toBe(false);
    expect("activeHat" in snap).toBe(false);
    expect(snap.warungLevel).toBe(1);
    expect(snap.pangsitLevel).toBe(1);
  });

  it("backs up Solo farm during Co-op, shields persistence snapshot, suppresses auto-save, and restores Solo plots on exit", () => {
    useFarmStore.setState({
      seedInventory: { ...useFarmStore.getState().seedInventory, carrot: 2 },
    });
    expect(useFarmStore.getState().plantSeed(0, "carrot", { nowMs: 1_700_000_000_000 })).toBe(true);
    expect(useFarmStore.getState().plots[0].seedId).toBe("carrot");

    // Enter co-op session
    useFarmStore.getState().enterCoopFarmSession();
    expect(useFarmStore.getState().isCoopFarmSession).toBe(true);

    // Verify applyRemotePlots runs with co-op save guard active
    let suppressedDuringUpdate = false;
    const unsub = useFarmStore.subscribe(() => {
      if (isRemoteCoopSyncSuppressed()) {
        suppressedDuringUpdate = true;
      }
    });

    const partnerPlots = useFarmStore.getState().plots.map((p, i) =>
      i === 0
        ? { id: 0, seedId: "garlic" as const, plantedAt: 1_700_000_001_000, watered: true, mutation: "normal" as const, ownerId: "partner" }
        : p
    );
    useFarmStore.getState().applyRemotePlots({ plots: partnerPlots, unlockedPlotCount: 6 });
    unsub();

    expect(suppressedDuringUpdate).toBe(true);
    // Live UI shows partner's co-op farm
    expect(useFarmStore.getState().plots[0].seedId).toBe("garlic");
    // Persistence snapshot for IndexedDB / Supabase still sees original Solo carrot plot
    const soloForPersistence = useFarmStore.getState().getSoloFarmSnapshotForPersistence();
    expect(soloForPersistence.plots[0].seedId).toBe("carrot");

    // Exit co-op session -> original Solo carrot plot is fully restored
    useFarmStore.getState().exitCoopFarmSession();
    expect(useFarmStore.getState().isCoopFarmSession).toBe(false);
    expect(useFarmStore.getState().plots[0].seedId).toBe("carrot");
  });

  it("dynamically binds pairing store listeners only while paired and unbinds all on disconnect", async () => {
    expect(pairingSessionCoordinator.getMode()).toBe("solo");
    expect(pairingSessionCoordinator.getActiveListenerCount()).toBe(0);

    const { port } = createMockSyncPort({
      roomCode: "JURO-5511",
      createdAt: Date.now(),
      lastUpdatedAt: Date.now(),
      caregivers: {
        caregiver1: { id: "cg-1", name: "Dhavi", roleTitle: "Perawat 1", joinedAt: Date.now() },
        caregiver2: null,
      },
    });
    setCaregiverSyncPort(port);

    useCaregiverStore.getState().setProfile("Dhavi", "Perawat 1");
    await useCaregiverStore.getState().createRoom();

    expect(pairingSessionCoordinator.getMode()).toBe("paired");
    expect(pairingSessionCoordinator.getActiveListenerCount()).toBeGreaterThan(0);
    expect(pairingSessionCoordinator.canPushFarmOnReconnect()).toBe(true);

    useCaregiverStore.getState().disconnectRoom();

    expect(pairingSessionCoordinator.getMode()).toBe("solo");
    expect(pairingSessionCoordinator.getActiveListenerCount()).toBe(0);
    expect(useCaregiverStore.getState().sessionMode).toBe("solo");
  });

  it("merges monotonic world progress safely with malformed remote numbers", () => {
    const merged = mergeMonotonicWorldProgress(
      { warungLevel: 2, pangsitLevel: 3, floraLevel: 2, pickaxeLevel: 3, deepestFloor: 6 },
      { warungLevel: 1, pangsitLevel: Number.NaN, floraLevel: 4, pickaxeLevel: -5, deepestFloor: 10 }
    );
    expect(merged.warungLevel).toBe(2);
    expect(merged.pangsitLevel).toBe(3);
    expect(merged.floraLevel).toBe(4);
    expect(merged.pickaxeLevel).toBe(3);
    expect(merged.deepestFloor).toBe(10);
  });
});
