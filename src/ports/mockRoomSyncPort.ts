import type {
  CaregiverProfile,
  CaregiverActionLog,
  SharedJuroState,
  JuroPairingRoomData,
  PartnerPetState,
} from "../types/caregiver";
import type {
  IRoomSyncPort,
  PartnerMovementPayload,
  RoomSyncCallbacks,
} from "./roomSyncPort";

export interface MockActionRecord {
  type: string;
  payload?: unknown;
  timestamp: number;
}

/**
 * Mock implementation of IRoomSyncPort for headless unit tests,
 * offline multi-tab simulations, and decoupled store tests.
 */
export class MockRoomSyncPort implements IRoomSyncPort {
  private ready = true;
  public actions: MockActionRecord[] = [];
  public rooms: Map<string, JuroPairingRoomData> = new Map();
  public activeCallbacks: Map<string, RoomSyncCallbacks> = new Map();

  isReady(): boolean {
    return this.ready;
  }

  setReady(val: boolean): void {
    this.ready = val;
  }

  clearActions(): void {
    this.actions = [];
  }

  async createPairingRoom(
    caregiver: CaregiverProfile,
    initialJuro: SharedJuroState
  ): Promise<{ ok: boolean; roomCode?: string; error?: string }> {
    if (!this.ready) {
      return { ok: false, error: "Layanan sinkronisasi sedang tidak tersedia." };
    }
    const roomCode = `JURO-${Math.floor(1000 + Math.random() * 9000)}`;
    const roomData: JuroPairingRoomData = {
      roomCode,
      createdAt: Date.now(),
      lastUpdatedAt: Date.now(),
      caregivers: {
        caregiver1: caregiver,
        caregiver2: null,
      },
      juro: initialJuro,
      pets: {},
      activityLogs: {},
    };
    this.rooms.set(roomCode, roomData);
    this.actions.push({
      type: "createPairingRoom",
      payload: { roomCode, caregiver, initialJuro },
      timestamp: Date.now(),
    });
    return { ok: true, roomCode };
  }

  async joinPairingRoom(
    roomCodeInput: string,
    caregiver: CaregiverProfile
  ): Promise<{ ok: boolean; roomData?: JuroPairingRoomData; error?: string }> {
    if (!this.ready) {
      return { ok: false, error: "Layanan sinkronisasi sedang tidak tersedia." };
    }
    const room = this.rooms.get(roomCodeInput.toUpperCase());
    if (!room) {
      return { ok: false, error: "Kamar dengan kode tersebut tidak ditemukan." };
    }
    room.caregivers.caregiver2 = caregiver;
    room.lastUpdatedAt = Date.now();
    this.actions.push({
      type: "joinPairingRoom",
      payload: { roomCode: roomCodeInput, caregiver },
      timestamp: Date.now(),
    });
    return { ok: true, roomData: room };
  }

  subscribeToRoom(
    roomCode: string,
    myCaregiverId: string,
    callbacks: RoomSyncCallbacks
  ): () => void {
    const key = `${roomCode}:${myCaregiverId}`;
    this.activeCallbacks.set(key, callbacks);
    callbacks.onConnectionStateChange?.("connected");
    return () => {
      this.activeCallbacks.delete(key);
      callbacks.onConnectionStateChange?.("disconnected");
    };
  }

  async pushCareAction(
    roomCode: string,
    caregiver: CaregiverProfile,
    action: Omit<
      CaregiverActionLog,
      "id" | "timestamp" | "caregiverId" | "caregiverName" | "caregiverRoleTitle"
    >,
    updatedJuro: Partial<SharedJuroState>
  ): Promise<boolean> {
    const log: CaregiverActionLog = {
      id: `mock_log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: Date.now(),
      caregiverId: caregiver.id,
      caregiverName: caregiver.name,
      caregiverRoleTitle: caregiver.roleTitle,
      ...action,
    };
    const room = this.rooms.get(roomCode);
    if (room) {
      if (!room.activityLogs) room.activityLogs = {};
      room.activityLogs[log.id] = log;
      room.juro = { ...(room.juro || {}), ...updatedJuro } as SharedJuroState;
      room.lastUpdatedAt = Date.now();
    }
    this.actions.push({
      type: "pushCareAction",
      payload: { roomCode, caregiver, action, updatedJuro },
      timestamp: Date.now(),
    });
    return true;
  }

  async syncJuroState(
    roomCode: string,
    caregiverId: string,
    updatedJuro: Partial<SharedJuroState>
  ): Promise<boolean> {
    const room = this.rooms.get(roomCode);
    if (room) {
      room.juro = { ...(room.juro || {}), ...updatedJuro } as SharedJuroState;
      room.lastUpdatedAt = Date.now();
    }
    this.actions.push({
      type: "syncJuroState",
      payload: { roomCode, caregiverId, updatedJuro },
      timestamp: Date.now(),
    });
    return true;
  }

  async syncMyPet(
    roomCode: string,
    caregiverId: string,
    petState: Partial<PartnerPetState>
  ): Promise<boolean> {
    this.actions.push({
      type: "syncMyPet",
      payload: { roomCode, caregiverId, petState },
      timestamp: Date.now(),
    });
    return true;
  }

  async syncMyPetMovement(
    roomCode: string,
    caregiverId: string,
    movement: PartnerMovementPayload
  ): Promise<boolean> {
    this.actions.push({
      type: "syncMyPetMovement",
      payload: { roomCode, caregiverId, movement },
      timestamp: Date.now(),
    });
    return true;
  }

  unsubscribe(): void {
    this.activeCallbacks.clear();
  }
}
