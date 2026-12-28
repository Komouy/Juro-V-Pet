import { create } from "zustand";
import type {
  CaregiverProfile,
  CaregiverActionLog,
  SharedJuroState,
  CareActionType,
  CaregiverRelationshipInfo,
  PartnerPetState,
  SyncConnectionState,
} from "../types/caregiver";
import type { IRoomSyncPort } from "../ports/roomSyncPort";
import { juroSyncService } from "../services/firebase/juroSyncService";
import { firebaseFarmSyncAdapter } from "../services/firebase/farmSyncAdapter";
import { useFarmStore, setFarmRealtimePublisher } from "./farmStore";
import { usePetStore } from "./petStore";
import { useGameStore } from "./gameStore";
import { usePartnerPetStore } from "./partnerPetStore";
import { useCareLogStore, computeCaregiverRelationship } from "./careLogStore";
import { useMilestoneStore } from "./milestoneStore";
import { soundEffects } from "../engine/audio/soundEffects";
import { sanitizeCaughtFishRecord } from "../engine/fishing/fishCatalog";
import {
  addPetMemory,
  getPetMemories,
  syncAndMergeMemories,
  onPetMemoriesChanged,
} from "../services/petMemoryService";
import { notificationService } from "../services/notificationService";
import {
  MAX_ACTION_ITEM_NAME_LENGTH,
  MAX_CAREGIVER_NAME_LENGTH,
  MAX_CAREGIVER_ROLE_LENGTH,
  clampMinInt,
  clampPetStat,
  normalizeRoomCode,
  sanitizeActionDescription,
  sanitizeAvatarDataUrl,
  sanitizeCaregiverText,
  toActivityLogType,
  toValidBehaviorState,
} from "../domain/validators/pairingValidators";
import { toNonNegativeFinite } from "../domain/validators/economyValidators";

const PROFILE_STORAGE_KEY = "juro_caregiver_profile";
const ROOM_STORAGE_KEY = "juro_caregiver_room";

let activeSyncPort: IRoomSyncPort = juroSyncService;

export function setCaregiverSyncPort(port: IRoomSyncPort): void {
  activeSyncPort = port;
}

export function getCaregiverSyncPort(): IRoomSyncPort {
  return activeSyncPort;
}

let isSyncingFromRemote = false;

function safeSetLocalStorage(key: string, value: string): void {
  if (typeof window === "undefined" || typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(key, value);
  } catch {
    // ignore storage quota/privacy mode errors
  }
}

function safeRemoveLocalStorage(key: string): void {
  if (typeof window === "undefined" || typeof localStorage === "undefined") return;
  try {
    localStorage.removeItem(key);
  } catch {
    // ignore storage errors
  }
}

function getStoredProfile(): CaregiverProfile | null {
  if (typeof window === "undefined" || typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object") return null;
    if (typeof parsed.id !== "string" || typeof parsed.name !== "string") return null;
    const cleanName = sanitizeCaregiverText(parsed.name, MAX_CAREGIVER_NAME_LENGTH);
    if (!cleanName) return null;
    const cleanRole =
      sanitizeCaregiverText(
        typeof parsed.roleTitle === "string" ? parsed.roleTitle : "Perawat Juro",
        MAX_CAREGIVER_ROLE_LENGTH
      ) || "Perawat Juro";
    return {
      id: parsed.id,
      name: cleanName,
      roleTitle: cleanRole,
      avatarColor: typeof parsed.avatarColor === "string" ? parsed.avatarColor : "#F97316",
      avatarDataUrl: sanitizeAvatarDataUrl(parsed.avatarDataUrl),
      joinedAt: typeof parsed.joinedAt === "number" && Number.isFinite(parsed.joinedAt) ? parsed.joinedAt : Date.now(),
    };
  } catch {
    // fallback
  }
  return null;
}

function getStoredRoomCode(): string | null {
  if (typeof window === "undefined" || typeof localStorage === "undefined") return null;
  return localStorage.getItem(ROOM_STORAGE_KEY);
}

interface CaregiverState {
  myProfile: CaregiverProfile | null;
  activeRoomCode: string | null;
  partnerProfile: CaregiverProfile | null;
  pairingStatus: "idle" | "loading" | "paired" | "error";
  connectionState: SyncConnectionState;
  errorMessage: string | null;
  activityLogs: CaregiverActionLog[];
  hasRegisteredName: boolean;
  isHubModalOpen: boolean;

  // Dual-Pet 2-Player State (mirrored with usePartnerPetStore)
  partnerPet: PartnerPetState | null;
  isPartnerPetPresent: boolean;

  // Actions
  openHubModal: () => void;
  closeHubModal: () => void;
  setProfile: (name: string, roleTitle?: string) => void;
  setAvatarDataUrl: (avatarDataUrl: string | null) => void;
  resetProfile: () => void;
  createRoom: () => Promise<{ ok: boolean; roomCode?: string; error?: string }>;
  joinRoom: (roomCode: string) => Promise<{ ok: boolean; error?: string }>;
  disconnectRoom: () => void;
  recordAction: (
    actionType: CareActionType,
    description: string,
    statChanges?: CaregiverActionLog["statChanges"],
    itemUsedName?: string
  ) => Promise<void>;
  getCaregiverRelationship: () => CaregiverRelationshipInfo;
  syncCurrentState: () => Promise<boolean>;
  syncMyPetToCloud: () => Promise<boolean>;
  setPartnerPet: (partnerPet: PartnerPetState | null) => void;
  initRealtimeSubscription: () => void;
}

export const useCaregiverStore = create<CaregiverState>((set, get) => {
  const initialProfile = getStoredProfile();
  const initialRoom = getStoredRoomCode();

  return {
    myProfile: initialProfile,
    activeRoomCode: initialRoom,
    partnerProfile: null,
    pairingStatus: initialRoom ? "paired" : "idle",
    connectionState: "disconnected",
    errorMessage: null,
    activityLogs: [],
    hasRegisteredName: initialProfile !== null && initialProfile.name.trim().length > 0,
    isHubModalOpen: false,
    partnerPet: null,
    isPartnerPetPresent: false,

    openHubModal: () => set({ isHubModalOpen: true }),
    closeHubModal: () => set({ isHubModalOpen: false }),

    setPartnerPet: (partnerPet: PartnerPetState | null) => {
      usePartnerPetStore.getState().setPartnerPet(partnerPet);
      set({ partnerPet, isPartnerPetPresent: partnerPet !== null });
    },

    setProfile: (name: string, roleTitle = "Perawat Juro") => {
      const cleanName = sanitizeCaregiverText(name, MAX_CAREGIVER_NAME_LENGTH);
      if (!cleanName) return;
      const cleanRole =
        sanitizeCaregiverText(roleTitle, MAX_CAREGIVER_ROLE_LENGTH) || "Perawat Juro";

      const profile: CaregiverProfile = {
        id: get().myProfile?.id || `cg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        name: cleanName,
        roleTitle: cleanRole,
        avatarColor: "#F97316",
        avatarDataUrl: get().myProfile?.avatarDataUrl ?? null,
        joinedAt: get().myProfile?.joinedAt || Date.now(),
      };

      safeSetLocalStorage(PROFILE_STORAGE_KEY, JSON.stringify(profile));
      set({ myProfile: profile, hasRegisteredName: true });
      const roomCode = get().activeRoomCode;
      if (roomCode) {
        void activeSyncPort.syncCaregiverProfile?.(roomCode, profile);
      }
    },

    setAvatarDataUrl: (avatarDataUrl: string | null) => {
      const current = get().myProfile;
      if (!current) return;
      const safeAvatar = avatarDataUrl === null ? null : sanitizeAvatarDataUrl(avatarDataUrl);
      if (avatarDataUrl !== null && safeAvatar === null) return;
      const updated: CaregiverProfile = {
        ...current,
        avatarDataUrl: safeAvatar,
      };
      safeSetLocalStorage(PROFILE_STORAGE_KEY, JSON.stringify(updated));
      set({ myProfile: updated });
      const roomCode = get().activeRoomCode;
      if (roomCode) {
        void activeSyncPort.syncCaregiverProfile?.(roomCode, updated);
      }
    },

    resetProfile: () => {
      if (syncDebounceTimer) {
        clearTimeout(syncDebounceTimer);
        syncDebounceTimer = null;
      }
      activeSyncPort.unsubscribe();
      firebaseFarmSyncAdapter.unsubscribe();
      setFarmRealtimePublisher(null);
      if (typeof localStorage !== "undefined") {
        localStorage.removeItem(PROFILE_STORAGE_KEY);
        localStorage.removeItem(ROOM_STORAGE_KEY);
      }
      usePartnerPetStore.getState().clearPartnerPet();
      set({
        myProfile: null,
        activeRoomCode: null,
        partnerProfile: null,
        partnerPet: null,
        isPartnerPetPresent: false,
        pairingStatus: "idle",
        connectionState: "disconnected",
        errorMessage: null,
        activityLogs: [],
        hasRegisteredName: false,
      });
    },

    createRoom: async () => {
      const { myProfile } = get();
      if (!myProfile) {
        return { ok: false, error: "Isi nama perawat terlebih dahulu." };
      }

      set({ pairingStatus: "loading", errorMessage: null });

      const pet = usePetStore.getState();
      const game = useGameStore.getState();

      const initialJuro: SharedJuroState = {
        name: pet.name,
        level: pet.level,
        xp: pet.xp,
        xpToNextLevel: pet.xpToNextLevel,
        hunger: pet.hunger,
        energy: pet.energy,
        happiness: pet.happiness,
        cleanliness: pet.cleanliness,
        affection: pet.affection,
        currentState: pet.currentState,
        activeSkin: game.activeSkin,
        unlockedSkins: game.unlockedSkins,
        activeHat: game.activeHat,
        unlockedHats: game.unlockedHats,
        deepestFloor: game.deepestFloor,
        coins: game.coins,
        crystals: game.crystals,
        caughtFish: game.caughtFish,
        pickaxeLevel: game.pickaxeLevel,
        foodInventory: game.foodInventory,
        ownedToys: game.ownedToys,
        memories: getPetMemories(),
        lastUpdated: Date.now(),
      };

      const result = await activeSyncPort.createPairingRoom(myProfile, initialJuro);

      if (result.ok && result.roomCode) {
        safeSetLocalStorage(ROOM_STORAGE_KEY, result.roomCode);
        set({
          activeRoomCode: result.roomCode,
          pairingStatus: "paired",
          errorMessage: null,
        });
        get().initRealtimeSubscription();
        return { ok: true, roomCode: result.roomCode };
      }

      set({ pairingStatus: "error", errorMessage: result.error || "Gagal membuat kamar." });
      return { ok: false, error: result.error };
    },

    joinRoom: async (roomCodeInput: string) => {
      const { myProfile } = get();
      if (!myProfile) {
        return { ok: false, error: "Isi nama perawat terlebih dahulu." };
      }

      const normalizedCode = normalizeRoomCode(roomCodeInput);
      if (!normalizedCode) {
        set({ pairingStatus: "error", errorMessage: "Kode kamar tidak valid." });
        return { ok: false, error: "Kode kamar tidak valid." };
      }

      set({ pairingStatus: "loading", errorMessage: null });
      const result = await activeSyncPort.joinPairingRoom(normalizedCode, myProfile);

      if (result.ok && result.roomData) {
        const room = result.roomData;
        safeSetLocalStorage(ROOM_STORAGE_KEY, room.roomCode);

        const partner =
          room.caregivers.caregiver1.id === myProfile.id
            ? room.caregivers.caregiver2 ?? null
            : room.caregivers.caregiver1;

        if (room.juro) {
          const roomJuro = room.juro;
          const prevPet = usePetStore.getState();
          usePetStore.setState({
            name: sanitizeCaregiverText(roomJuro.name || prevPet.name, 24) || prevPet.name,
            level: clampMinInt(roomJuro.level, 1, prevPet.level),
            xp: clampMinInt(roomJuro.xp, 0, prevPet.xp),
            xpToNextLevel: clampMinInt(roomJuro.xpToNextLevel, 1, prevPet.xpToNextLevel),
            hunger: clampPetStat(roomJuro.hunger, prevPet.hunger),
            energy: clampPetStat(roomJuro.energy, prevPet.energy),
            happiness: clampPetStat(roomJuro.happiness, prevPet.happiness),
            cleanliness: clampPetStat(roomJuro.cleanliness, prevPet.cleanliness),
            affection: clampPetStat(roomJuro.affection, prevPet.affection),
            currentState: toValidBehaviorState(roomJuro.currentState),
            lastUpdated: clampMinInt(roomJuro.lastUpdated, 0, Date.now()),
          });

          useGameStore.setState((prev) => ({
            activeSkin: roomJuro.activeSkin || prev.activeSkin,
            unlockedSkins: Array.from(
              new Set([...(prev.unlockedSkins || []), ...(roomJuro.unlockedSkins || [])])
            ),
            activeHat: roomJuro.activeHat !== undefined ? roomJuro.activeHat : prev.activeHat,
            unlockedHats: Array.from(
              new Set([...(prev.unlockedHats || []), ...(roomJuro.unlockedHats || [])])
            ),
            deepestFloor: Math.max(
              prev.deepestFloor ?? 1,
              clampMinInt(roomJuro.deepestFloor, 1, 1)
            ),
            coins:
              typeof roomJuro.coins === "number"
                ? Math.floor(toNonNegativeFinite(roomJuro.coins, prev.coins))
                : prev.coins,
            crystals: roomJuro.crystals
              ? { ...prev.crystals, ...roomJuro.crystals }
              : prev.crystals,
            caughtFish: roomJuro.caughtFish
              ? sanitizeCaughtFishRecord(roomJuro.caughtFish)
              : prev.caughtFish,
            foodInventory: roomJuro.foodInventory
              ? { ...prev.foodInventory, ...roomJuro.foodInventory }
              : prev.foodInventory,
            ownedToys: Array.from(
              new Set([...(prev.ownedToys || []), ...(roomJuro.ownedToys || [])])
            ),
            pickaxeLevel: Math.max(
              prev.pickaxeLevel ?? 1,
              clampMinInt(roomJuro.pickaxeLevel, 1, 1)
            ),
          }));

          if (roomJuro.memories && Array.isArray(roomJuro.memories)) {
            isSyncingFromRemote = true;
            try {
              syncAndMergeMemories(roomJuro.memories);
            } finally {
              isSyncingFromRemote = false;
            }
          }
        }

        const logs = room.activityLogs
          ? Object.values(room.activityLogs).sort((a, b) => b.timestamp - a.timestamp)
          : [];
        useCareLogStore.getState().setLogs(logs);

        set({
          activeRoomCode: room.roomCode,
          partnerProfile: partner,
          activityLogs: logs,
          pairingStatus: "paired",
          errorMessage: null,
        });

        get().initRealtimeSubscription();
        soundEffects.playSuccess();
        return { ok: true };
      }

      set({ pairingStatus: "error", errorMessage: result.error || "Gagal bergabung." });
      return { ok: false, error: result.error };
    },

    disconnectRoom: () => {
      if (syncDebounceTimer) {
        clearTimeout(syncDebounceTimer);
        syncDebounceTimer = null;
      }
      const { activeRoomCode, myProfile } = get();
      if (activeRoomCode && myProfile) {
        void activeSyncPort.markOfflineBeforeLeave?.(activeRoomCode, myProfile.id);
      }
      activeSyncPort.unsubscribe();
      firebaseFarmSyncAdapter.unsubscribe();
      setFarmRealtimePublisher(null);
      safeRemoveLocalStorage(ROOM_STORAGE_KEY);
      usePartnerPetStore.getState().clearPartnerPet();
      set({
        activeRoomCode: null,
        partnerProfile: null,
        partnerPet: null,
        isPartnerPetPresent: false,
        pairingStatus: "idle",
        connectionState: "disconnected",
        errorMessage: null,
      });
      soundEffects.playDismiss();
    },

    recordAction: async (actionType, description, statChanges, itemUsedName) => {
      const { myProfile, activeRoomCode } = get();
      if (!myProfile) return;

      const cleanDescription = sanitizeActionDescription(description);
      if (!cleanDescription) return;

      const safeItemUsedName =
        typeof itemUsedName === "string" && itemUsedName.trim()
          ? itemUsedName.trim().slice(0, MAX_ACTION_ITEM_NAME_LENGTH)
          : null;

      const logEntry: CaregiverActionLog = {
        id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        timestamp: Date.now(),
        caregiverId: myProfile.id,
        caregiverName: myProfile.name,
        caregiverRoleTitle: myProfile.roleTitle,
        actionType,
        description: cleanDescription,
        ...(safeItemUsedName ? { itemUsedName: safeItemUsedName } : {}),
        statChanges,
      };

      useCareLogStore.getState().prependLog(logEntry);
      set((state) => ({
        activityLogs: [logEntry, ...state.activityLogs].slice(0, 80),
      }));

      useGameStore
        .getState()
        .addLog(toActivityLogType(actionType), cleanDescription);

      if (activeRoomCode) {
        const pet = usePetStore.getState();
        const game = useGameStore.getState();

        await activeSyncPort.pushCareAction(
          activeRoomCode,
          myProfile,
          {
            actionType,
            description: cleanDescription,
            statChanges,
            ...(safeItemUsedName ? { itemUsedName: safeItemUsedName } : {}),
          },
          {
            name: pet.name,
            hunger: pet.hunger,
            energy: pet.energy,
            cleanliness: pet.cleanliness,
            happiness: pet.happiness,
            affection: pet.affection,
            level: pet.level,
            xp: pet.xp,
            xpToNextLevel: pet.xpToNextLevel,
            currentState: pet.currentState,
            activeSkin: game.activeSkin,
            activeHat: game.activeHat,
            memories: getPetMemories(),
          }
        );
      }
    },

    syncCurrentState: async () => {
      const { activeRoomCode, myProfile } = get();
      if (!activeRoomCode || !myProfile) return false;
      const pet = usePetStore.getState();
      const game = useGameStore.getState();
      return await activeSyncPort.syncJuroState(activeRoomCode, myProfile.id, {
        hunger: pet.hunger,
        energy: pet.energy,
        cleanliness: pet.cleanliness,
        happiness: pet.happiness,
        affection: pet.affection,
        level: pet.level,
        xp: pet.xp,
        xpToNextLevel: pet.xpToNextLevel,
        currentState: pet.currentState,
        coins: game.coins,
        crystals: game.crystals,
        caughtFish: game.caughtFish,
        foodInventory: game.foodInventory,
        ownedToys: game.ownedToys,
        activeSkin: game.activeSkin,
        unlockedSkins: game.unlockedSkins,
        activeHat: game.activeHat,
        unlockedHats: game.unlockedHats,
        deepestFloor: game.deepestFloor,
        pickaxeLevel: game.pickaxeLevel,
        memories: getPetMemories(),
      });
    },

    syncMyPetToCloud: async () => {
      const { activeRoomCode, myProfile } = get();
      if (!activeRoomCode || !myProfile) return false;
      const pet = usePetStore.getState();
      const game = useGameStore.getState();

      const myPetState: PartnerPetState = {
        ownerCaregiverId: myProfile.id,
        ownerName: myProfile.name,
        ownerRoleTitle: myProfile.roleTitle,
        name: pet.name,
        level: pet.level,
        hunger: pet.hunger,
        energy: pet.energy,
        cleanliness: pet.cleanliness,
        happiness: pet.happiness,
        affection: pet.affection,
        currentState: pet.currentState,
        activeSkin: game.activeSkin,
        activeHat: game.activeHat,
        milestoneCounters: useMilestoneStore.getState().localCounters,
        isOnline: true,
        lastUpdated: Date.now(),
      };

      return await activeSyncPort.syncMyPet(activeRoomCode, myProfile.id, myPetState);
    },

    getCaregiverRelationship: (): CaregiverRelationshipInfo => {
      const { myProfile, partnerProfile, activityLogs } = get();
      return computeCaregiverRelationship(myProfile, partnerProfile, activityLogs);
    },

    initRealtimeSubscription: () => {
      const { activeRoomCode, myProfile } = get();
      if (!activeRoomCode || !myProfile) return;

      get().syncMyPetToCloud();

      // Enable realtime shared farm plot sync while in Pairing Mode (solo stays 100% local)
      setFarmRealtimePublisher((snap) => {
        void firebaseFarmSyncAdapter.pushPlots(activeRoomCode, myProfile.id, snap);
      });
      firebaseFarmSyncAdapter.subscribe(activeRoomCode, myProfile.id, (remote) => {
        useFarmStore.getState().applyRemotePlots(remote);
      });

      activeSyncPort.subscribeToRoom(activeRoomCode, myProfile.id, {
        onJuroStateSync: (incoming) => {
          if (incoming.memories && Array.isArray(incoming.memories)) {
            isSyncingFromRemote = true;
            try {
              syncAndMergeMemories(incoming.memories);
            } finally {
              isSyncingFromRemote = false;
            }
          }
          if (incoming.updatedByCaregiverId && incoming.updatedByCaregiverId !== myProfile.id) {
            useGameStore.setState((prev) => ({
              unlockedSkins: Array.from(
                new Set([...(prev.unlockedSkins || []), ...(incoming.unlockedSkins || [])])
              ),
              unlockedHats: Array.from(
                new Set([...(prev.unlockedHats || []), ...(incoming.unlockedHats || [])])
              ),
              ownedToys: Array.from(
                new Set([...(prev.ownedToys || []), ...(incoming.ownedToys || [])])
              ),
              deepestFloor: Math.max(prev.deepestFloor ?? 1, incoming.deepestFloor ?? 1),
              pickaxeLevel: Math.max(prev.pickaxeLevel ?? 1, incoming.pickaxeLevel ?? 1),
            }));
          }
        },

        onPartnerStatusChange: (partner) => {
          const prevPartner = get().partnerProfile;
          set({ partnerProfile: partner });
          if (partner && (!prevPartner || prevPartner.id !== partner.id)) {
            addPetMemory(
              `Juro memiliki 2 perawat yang merawatnya bersama: ${get().myProfile?.name} dan ${partner.name}.`,
              "profile"
            );
          }
        },

        onConnectionStateChange: (connectionState) => {
          set({ connectionState });
        },

        onPartnerPetSync: (partnerPet) => {
          if (partnerPet?.milestoneCounters) {
            useMilestoneStore.getState().mergePartnerCounters(partnerPet.milestoneCounters);
          }
          const prev = get().partnerPet;
          usePartnerPetStore.getState().setPartnerPet(partnerPet);
          // Avoid re-rendering caregiver UI components when only high-frequency coordinates changed
          const metaChanged =
            (prev === null) !== (partnerPet === null) ||
            prev?.isOnline !== partnerPet?.isOnline ||
            prev?.ownerName !== partnerPet?.ownerName ||
            prev?.name !== partnerPet?.name ||
            prev?.activeSkin !== partnerPet?.activeSkin ||
            prev?.activeHat !== partnerPet?.activeHat ||
            prev?.level !== partnerPet?.level;
          if (metaChanged) {
            set({
              partnerPet,
              isPartnerPetPresent: partnerPet !== null,
            });
          }
        },

        onInitialLogsLoaded: (logs) => {
          useCareLogStore.getState().setLogs(logs);
          set({ activityLogs: logs });
        },

        onActivityLogAdded: (newLog) => {
          useCareLogStore.getState().prependLog(newLog);
          set((state) => {
            if (state.activityLogs.some((l) => l.id === newLog.id)) return state;
            return {
              activityLogs: [newLog, ...state.activityLogs].slice(0, 80),
            };
          });

          soundEffects.playPop();

          const myId = get().myProfile?.id;
          if (newLog.caregiverId !== myId) {
            notificationService.notifyPartnerAction(newLog.caregiverName, newLog.description);
          }
        },

        onRoomClosed: () => {
          get().disconnectRoom();
        },

        onError: (err) => {
          console.warn("Koneksi kamar terputus:", err.message);
        },
      });
    },
  };
});

onPetMemoriesChanged(() => {
  if (isSyncingFromRemote) return;
  const store = useCaregiverStore.getState();
  if (store.activeRoomCode) {
    store.syncCurrentState();
  }
});

let syncDebounceTimer: ReturnType<typeof setTimeout> | null = null;

export function triggerDebouncedPetSync(): void {
  if (syncDebounceTimer) clearTimeout(syncDebounceTimer);
  syncDebounceTimer = setTimeout(() => {
    const store = useCaregiverStore.getState();
    if (store.activeRoomCode) {
      store.syncMyPetToCloud();
    }
  }, 350);
}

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
    triggerDebouncedPetSync();
  }
});

useGameStore.subscribe((state, prevState) => {
  if (state.activeHat !== prevState.activeHat || state.activeSkin !== prevState.activeSkin) {
    triggerDebouncedPetSync();
  }
});
