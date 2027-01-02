import type {
  CaregiverActionLog,
  CaregiverProfile,
  SharedJuroState,
  SyncConnectionState,
} from "../../types/caregiver";
import type { IRoomSyncPort, RoomSyncCallbacks } from "../../ports/roomSyncPort";
import type { HybridSessionMode } from "../../domain/sync/hybridSyncPolicy";
import { isPartnerPresenceFresh } from "../../domain/pet/emoteEngine";
import { firebaseFarmSyncAdapter } from "../firebase/farmSyncAdapter";
import { firebasePangsitSyncAdapter } from "../firebase/pangsitSyncAdapter";
import { juroSyncService } from "../firebase/juroSyncService";
import { onPetMemoriesChanged } from "../petMemoryService";
import { usePetStore } from "../../stores/petStore";
import { useGameStore } from "../../stores/gameStore";
import { useFarmStore, setFarmRealtimePublisher } from "../../stores/farmStore";
import { useValleyOrderStore } from "../../stores/valleyOrderStore";
import { useMilestoneStore } from "../../stores/milestoneStore";
import { useSocialRitualStore } from "../../stores/socialRitualStore";
import { usePartnerPetStore } from "../../stores/partnerPetStore";

export interface QueuedCareAction {
  roomCode: string;
  caregiver: CaregiverProfile;
  action: Omit<
    CaregiverActionLog,
    "id" | "timestamp" | "caregiverId" | "caregiverName" | "caregiverRoleTitle"
  >;
  juro: Partial<SharedJuroState>;
}

export interface PairingSessionHost {
  getSyncPort: () => IRoomSyncPort;
  getActiveRoomCode: () => string | null;
  getMyProfile: () => CaregiverProfile | null;
  getConnectionState: () => SyncConnectionState;
  syncMyPetToCloud: () => Promise<boolean>;
  syncCurrentState: () => Promise<boolean>;
}

export interface StartSessionOptions {
  roomCode: string;
  myProfile: CaregiverProfile;
  isRoomCreator?: boolean;
  callbacks: RoomSyncCallbacks;
}

const MAX_PENDING_CARE_ACTIONS = 15;

/**
 * Coordinates the full lifecycle of a Hybrid Pairing session outside of
 * `caregiverStore`:
 * - Dynamically binds Zustand store listeners ONLY while paired and unbinds
 *   them cleanly on disconnect so Solo mode has zero pairing overhead.
 * - Isolates Solo farm plots via backup/restore on session enter/exit.
 * - Prevents reconnect races from overwriting a partner's active co-op farm
 *   before the initial room farm snapshot is received.
 * - Performs single-point teardown across Room, Farm, and Toko Pangsit RTDB adapters.
 */
export class PairingSessionCoordinator {
  private mode: HybridSessionMode = "solo";
  private host: PairingSessionHost | null = null;
  private isApplyingRemote = false;
  private hasReceivedRemoteFarm = false;
  private isRoomCreatorSession = false;
  private syncDebounceTimer: ReturnType<typeof setTimeout> | null = null;
  private sharedSyncDebounceTimer: ReturnType<typeof setTimeout> | null = null;
  private partnerStaleWatchdogTimer: ReturnType<typeof setInterval> | null = null;
  private storeUnsubscribers: Array<() => void> = [];
  private pendingCareActions: QueuedCareAction[] = [];
  private isFlushingPendingActions = false;

  public bindHost(host: PairingSessionHost): void {
    this.host = host;
  }

  public getMode(): HybridSessionMode {
    return this.mode;
  }

  public getActiveListenerCount(): number {
    return this.storeUnsubscribers.length;
  }

  public isApplyingRemoteState(): boolean {
    return this.isApplyingRemote;
  }

  public runAsRemoteUpdate<T>(fn: () => T): T {
    this.isApplyingRemote = true;
    try {
      return fn();
    } finally {
      this.isApplyingRemote = false;
    }
  }

  public enqueuePendingCareAction(item: QueuedCareAction): void {
    this.pendingCareActions.push(item);
    if (this.pendingCareActions.length > MAX_PENDING_CARE_ACTIONS) {
      this.pendingCareActions.shift();
    }
  }

  public async flushPendingCareActions(): Promise<void> {
    if (!this.host || this.isFlushingPendingActions || this.pendingCareActions.length === 0) {
      return;
    }
    this.isFlushingPendingActions = true;
    try {
      const syncPort = this.host.getSyncPort();
      while (this.pendingCareActions.length > 0) {
        const next = this.pendingCareActions[0];
        const activeRoom = this.host.getActiveRoomCode();
        if (!activeRoom || activeRoom !== next.roomCode) {
          this.pendingCareActions.shift();
          continue;
        }
        const ok = await syncPort.pushCareAction(
          next.roomCode,
          next.caregiver,
          next.action,
          next.juro
        );
        if (!ok) {
          break;
        }
        this.pendingCareActions.shift();
      }
    } finally {
      this.isFlushingPendingActions = false;
    }
  }

  public triggerDebouncedPetSync(): void {
    if (!this.host || this.mode === "solo") return;
    if (typeof navigator !== "undefined" && navigator.onLine === false) return;
    if (this.syncDebounceTimer) clearTimeout(this.syncDebounceTimer);
    this.syncDebounceTimer = setTimeout(() => {
      this.syncDebounceTimer = null;
      if (!this.host) return;
      if (this.host.getActiveRoomCode() && this.host.getConnectionState() !== "disconnected") {
        void this.host.syncMyPetToCloud();
      }
    }, 350);
  }

  public triggerDebouncedSharedStateSync(): void {
    if (!this.host || this.isApplyingRemote || this.mode === "solo") return;
    if (typeof navigator !== "undefined" && navigator.onLine === false) return;
    if (this.sharedSyncDebounceTimer) clearTimeout(this.sharedSyncDebounceTimer);
    this.sharedSyncDebounceTimer = setTimeout(() => {
      this.sharedSyncDebounceTimer = null;
      if (!this.host || this.isApplyingRemote) return;
      if (this.host.getActiveRoomCode() && this.host.getConnectionState() !== "disconnected") {
        void this.host.syncCurrentState();
      }
    }, 350);
  }

  public canPushFarmOnReconnect(): boolean {
    return this.isRoomCreatorSession || this.hasReceivedRemoteFarm;
  }

  public startSession(options: StartSessionOptions): void {
    if (!this.host) return;
    const { roomCode, myProfile, isRoomCreator = false, callbacks } = options;

    this.clearTimers();
    this.unbindStoreListeners();

    this.mode = "connecting";
    this.isRoomCreatorSession = isRoomCreator;
    this.hasReceivedRemoteFarm = isRoomCreator;

    const syncPort = this.host.getSyncPort();
    this.bindStoreListeners();
    void this.host.syncMyPetToCloud();

    // Backup Solo farm plots before activating live co-op farm sync
    if (syncPort === juroSyncService) {
      const farmStore = useFarmStore.getState();
      farmStore.enterCoopFarmSession();

      if (isRoomCreator) {
        const currentFarm = useFarmStore.getState();
        void firebaseFarmSyncAdapter.pushPlots(roomCode, myProfile.id, {
          plots: currentFarm.plots,
          unlockedPlotCount: currentFarm.unlockedPlotCount,
        });
      }

      setFarmRealtimePublisher((snap) => {
        void firebaseFarmSyncAdapter.pushPlots(roomCode, myProfile.id, snap);
      });
      firebaseFarmSyncAdapter.subscribe(
        roomCode,
        myProfile.id,
        (remote) => {
          this.hasReceivedRemoteFarm = true;
          useFarmStore.getState().applyRemotePlots(remote);
        },
        () => {
          this.hasReceivedRemoteFarm = true;
        }
      );
    }

    // Periodic staleness watchdog so abrupt partner disconnects never linger as ghost online pets
    this.partnerStaleWatchdogTimer = setInterval(() => {
      const currentPartner = usePartnerPetStore.getState().partnerPet;
      if (!currentPartner || !currentPartner.isOnline) return;
      if (!isPartnerPresenceFresh(currentPartner.isOnline, currentPartner.lastUpdated, Date.now())) {
        callbacks.onPartnerPetSync?.({ ...currentPartner, isOnline: false });
      }
    }, 15_000);

    syncPort.subscribeToRoom(roomCode, myProfile.id, {
      ...callbacks,
      onConnectionStateChange: (connectionState) => {
        const prevConn = this.host?.getConnectionState() ?? "disconnected";
        this.mode =
          connectionState === "connected"
            ? "paired"
            : connectionState === "reconnecting"
            ? "reconnecting"
            : connectionState === "connecting"
            ? "connecting"
            : "solo";
        callbacks.onConnectionStateChange?.(connectionState);

        if (
          connectionState === "connected" &&
          (prevConn === "disconnected" ||
            prevConn === "reconnecting" ||
            prevConn === "connecting" ||
            this.pendingCareActions.length > 0)
        ) {
          void this.flushPendingCareActions();
          void this.host?.syncMyPetToCloud();
          void this.host?.syncCurrentState();
          // Guard: only push local farm plots if we created the room or already received room farm state
          if (syncPort === juroSyncService && this.canPushFarmOnReconnect()) {
            const farmState = useFarmStore.getState();
            void firebaseFarmSyncAdapter.pushPlots(roomCode, myProfile.id, {
              plots: farmState.plots,
              unlockedPlotCount: farmState.unlockedPlotCount,
            });
          }
        }
      },
    });
  }

  public stopSession(opts?: { roomCode?: string | null; caregiverId?: string | null }): void {
    this.clearTimers();
    this.unbindStoreListeners();
    this.pendingCareActions.length = 0;
    this.hasReceivedRemoteFarm = false;
    this.isRoomCreatorSession = false;
    this.mode = "solo";

    const syncPort = this.host?.getSyncPort() ?? juroSyncService;
    if (opts?.roomCode && opts?.caregiverId) {
      void syncPort.markOfflineBeforeLeave?.(opts.roomCode, opts.caregiverId);
      void firebasePangsitSyncAdapter.leaveShop(opts.roomCode, opts.caregiverId);
    }

    syncPort.unsubscribe();
    firebaseFarmSyncAdapter.unsubscribe();
    firebasePangsitSyncAdapter.unsubscribe();
    setFarmRealtimePublisher(null);

    // Restore original Solo farm plots cleanly
    useFarmStore.getState().exitCoopFarmSession();
  }

  private clearTimers(): void {
    if (this.syncDebounceTimer) {
      clearTimeout(this.syncDebounceTimer);
      this.syncDebounceTimer = null;
    }
    if (this.sharedSyncDebounceTimer) {
      clearTimeout(this.sharedSyncDebounceTimer);
      this.sharedSyncDebounceTimer = null;
    }
    if (this.partnerStaleWatchdogTimer) {
      clearInterval(this.partnerStaleWatchdogTimer);
      this.partnerStaleWatchdogTimer = null;
    }
  }

  private bindStoreListeners(): void {
    this.unbindStoreListeners();

    this.storeUnsubscribers.push(
      usePetStore.subscribe((state, prevState) => {
        if (
          state.currentState !== prevState.currentState ||
          state.level !== prevState.level ||
          Math.abs(state.hunger - prevState.hunger) >= 2 ||
          Math.abs(state.energy - prevState.energy) >= 3 ||
          Math.abs(state.happiness - prevState.happiness) >= 3 ||
          Math.abs(state.cleanliness - prevState.cleanliness) >= 3 ||
          state.name !== prevState.name
        ) {
          this.triggerDebouncedPetSync();
        }
      })
    );

    this.storeUnsubscribers.push(
      useGameStore.subscribe((state, prevState) => {
        if (state.activeHat !== prevState.activeHat || state.activeSkin !== prevState.activeSkin) {
          this.triggerDebouncedPetSync();
        }
        if (
          !this.isApplyingRemote &&
          this.host?.getActiveRoomCode() &&
          (state.unlockedSkins !== prevState.unlockedSkins ||
            state.unlockedHats !== prevState.unlockedHats ||
            state.ownedToys !== prevState.ownedToys ||
            state.deepestFloor !== prevState.deepestFloor ||
            state.pickaxeLevel !== prevState.pickaxeLevel ||
            state.warungLevel !== prevState.warungLevel ||
            state.pangsitLevel !== prevState.pangsitLevel)
        ) {
          this.triggerDebouncedSharedStateSync();
        }
      })
    );

    this.storeUnsubscribers.push(
      useFarmStore.subscribe((state, prevState) => {
        if (
          !this.isApplyingRemote &&
          this.host?.getActiveRoomCode() &&
          state.floraLevel !== prevState.floraLevel
        ) {
          this.triggerDebouncedSharedStateSync();
        }
      })
    );

    this.storeUnsubscribers.push(
      useValleyOrderStore.subscribe((state, prevState) => {
        if (
          !this.isApplyingRemote &&
          this.host?.getActiveRoomCode() &&
          (state.valleyPoints !== prevState.valleyPoints ||
            state.completedOrdersTotal !== prevState.completedOrdersTotal ||
            state.orders !== prevState.orders ||
            state.dateKey !== prevState.dateKey)
        ) {
          this.triggerDebouncedSharedStateSync();
        }
      })
    );

    this.storeUnsubscribers.push(
      useMilestoneStore.subscribe((state, prevState) => {
        if (
          !this.isApplyingRemote &&
          this.host?.getActiveRoomCode() &&
          state.claimedTierIds !== prevState.claimedTierIds
        ) {
          this.triggerDebouncedSharedStateSync();
        }
      })
    );

    this.storeUnsubscribers.push(
      useSocialRitualStore.subscribe((state, prevState) => {
        if (
          !this.isApplyingRemote &&
          this.host?.getActiveRoomCode() &&
          (state.dateKey !== prevState.dateKey ||
            state.completedSteps !== prevState.completedSteps ||
            state.wishCompleted !== prevState.wishCompleted ||
            state.ritualStreak !== prevState.ritualStreak ||
            state.completedNpcRequests !== prevState.completedNpcRequests ||
            state.npcQuestCounts !== prevState.npcQuestCounts ||
            state.visitorAffinity !== prevState.visitorAffinity ||
            state.pangsitCustomerStats !== prevState.pangsitCustomerStats)
        ) {
          this.triggerDebouncedSharedStateSync();
        }
      })
    );

    this.storeUnsubscribers.push(
      onPetMemoriesChanged(() => {
        if (this.isApplyingRemote) return;
        this.triggerDebouncedSharedStateSync();
      })
    );
  }

  private unbindStoreListeners(): void {
    for (const unsub of this.storeUnsubscribers) {
      try {
        unsub();
      } catch {
        // Ignore teardown errors
      }
    }
    this.storeUnsubscribers = [];
  }
}

export const pairingSessionCoordinator = new PairingSessionCoordinator();
