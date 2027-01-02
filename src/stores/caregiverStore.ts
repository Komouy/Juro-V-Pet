import { create, type StoreApi, type UseBoundStore } from "zustand";
import type {
  CaregiverProfile,
  CaregiverActionLog,
  CareActionType,
  CaregiverRelationshipInfo,
  PartnerPetState,
  SyncConnectionState,
} from "../types/caregiver";
import type { IRoomSyncPort } from "../ports/roomSyncPort";
import type { HybridSessionMode } from "../domain/sync/hybridSyncPolicy";
import { getEmoteById, type EmoteId } from "../data/emoteCatalog";
import {
  PAIR_EMOTE_AFFECTION_BONUS,
  canGrantPairEmoteAffectionBonus,
  evaluateEmoteTrigger,
  isPairInviteFresh,
  type ActivePetEmote,
  type EmoteTriggerCheck,
  type PairEmoteInvite,
} from "../domain/pet/emoteEngine";
import { juroSyncService } from "../services/firebase/juroSyncService";
import { pairingSessionCoordinator } from "../services/sync/pairingSessionCoordinator";
import { usePetStore } from "./petStore";
import { useGameStore } from "./gameStore";
import { usePartnerPetStore } from "./partnerPetStore";
import { useCareLogStore, computeCaregiverRelationship } from "./careLogStore";
import { useMilestoneStore } from "./milestoneStore";
import { registerCaregiverBridge } from "../core/bridges/caregiverBridge";
import { soundEffects } from "../engine/audio/soundEffects";
import { addPetMemory, getPetMemories } from "../services/petMemoryService";
import { notificationService } from "../services/notificationService";
import {
  MAX_ACTION_ITEM_NAME_LENGTH,
  MAX_CAREGIVER_NAME_LENGTH,
  MAX_CAREGIVER_ROLE_LENGTH,
  normalizeRoomCode,
  sanitizeActionDescription,
  sanitizeAvatarDataUrl,
  sanitizeCaregiverText,
  toActivityLogType,
} from "../domain/validators/pairingValidators";
import {
  PROFILE_STORAGE_KEY,
  ROOM_STORAGE_KEY,
  getStoredProfile,
  getStoredRoomCode,
  safeRemoveLocalStorage,
  safeSetLocalStorage,
} from "./caregiver/profileStorage";
import {
  applyRemoteSharedJuroState,
  buildInitialRoomSharedState,
  buildLocalPartnerPetState,
  buildSharedJuroSnapshot,
  hasPartnerPetMetaChanged,
  sanitizeIncomingPartnerPet,
  type LocalLandmarkActivityFlags,
} from "./caregiver/sharedStateSync";

let activeSyncPort: IRoomSyncPort = juroSyncService;

export function setCaregiverSyncPort(port: IRoomSyncPort): void {
  activeSyncPort = port;
}

export function getCaregiverSyncPort(): IRoomSyncPort {
  return activeSyncPort;
}

let localLandmarkActivity: LocalLandmarkActivityFlags = {
  isFishing: false,
  isSittingOnBench: false,
  isBouncingOnTrampoline: false,
};
let lastEmoteTriggerAt = 0;
let lastPairEmoteBonusAt = 0;
let handledAcceptedInviteId: string | null = null;

function playEmoteSfx(sfx: "pop" | "happy" | "boing" | "sleep" | "success"): void {
  if (sfx === "happy") soundEffects.playHappy();
  else if (sfx === "boing") soundEffects.playBoing();
  else if (sfx === "sleep") soundEffects.playSleep();
  else if (sfx === "success") soundEffects.playSuccess();
  else soundEffects.playPop();
}

interface CaregiverState {
  myProfile: CaregiverProfile | null;
  activeRoomCode: string | null;
  partnerProfile: CaregiverProfile | null;
  pairingStatus: "idle" | "loading" | "paired" | "error";
  connectionState: SyncConnectionState;
  sessionMode: HybridSessionMode;
  errorMessage: string | null;
  activityLogs: CaregiverActionLog[];
  hasRegisteredName: boolean;
  isHubModalOpen: boolean;

  // Dual-Pet 2-Player State (mirrored with usePartnerPetStore)
  partnerPet: PartnerPetState | null;
  isPartnerPetPresent: boolean;
  localEmote: ActivePetEmote | null;
  incomingPairInvite: PairEmoteInvite | null;

  // Actions
  openHubModal: () => void;
  closeHubModal: () => void;
  triggerEmote: (emoteId: EmoteId) => EmoteTriggerCheck;
  acceptPairEmoteInvite: () => boolean;
  dismissPairEmoteInvite: () => void;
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
  setLocalLandmarkActivity: (flags: {
    isFishing?: boolean;
    isSittingOnBench?: boolean;
    isBouncingOnTrampoline?: boolean;
  }) => void;
  setPartnerPet: (partnerPet: PartnerPetState | null) => void;
  initRealtimeSubscription: (options?: { isRoomCreator?: boolean }) => void;
}

export const useCaregiverStore: UseBoundStore<StoreApi<CaregiverState>> = create<CaregiverState>(
  (set, get) => {
    const initialProfile = getStoredProfile();
    const initialRoom = getStoredRoomCode();

    return {
      myProfile: initialProfile,
      activeRoomCode: initialRoom,
      partnerProfile: null,
      pairingStatus: initialRoom ? "paired" : "idle",
      connectionState: "disconnected",
      sessionMode: initialRoom ? "connecting" : "solo",
      errorMessage: null,
      activityLogs: [],
      hasRegisteredName: initialProfile !== null && initialProfile.name.trim().length > 0,
      isHubModalOpen: false,
      partnerPet: null,
      isPartnerPetPresent: false,
      localEmote: null,
      incomingPairInvite: null,

      openHubModal: () => set({ isHubModalOpen: true }),
      closeHubModal: () => set({ isHubModalOpen: false }),

      triggerEmote: (emoteId: EmoteId) => {
        const nowMs = Date.now();
        const state = get();
        const isPaired = Boolean(state.activeRoomCode);
        const isPartnerOnline = Boolean(state.partnerPet?.isOnline);
        const check = evaluateEmoteTrigger({
          emoteId,
          nowMs,
          lastTriggeredAt: lastEmoteTriggerAt,
          isPaired,
          isPartnerOnline,
        });
        if (!check.ok) {
          soundEffects.playWarning();
          return check;
        }
        const spec = getEmoteById(emoteId);
        if (!spec) return { ok: false, reason: "invalid_emote" };

        lastEmoteTriggerAt = nowMs;
        const emotePayload: ActivePetEmote = {
          id: spec.id,
          startedAt: nowMs,
          nonce: nowMs,
        };
        playEmoteSfx(spec.sfx);
        set({ localEmote: emotePayload });

        if (state.activeRoomCode && state.myProfile) {
          void activeSyncPort.syncMyPetEmote?.(
            state.activeRoomCode,
            state.myProfile.id,
            emotePayload
          );
          if (spec.category === "pairing") {
            const invite: PairEmoteInvite = {
              id: `pe_${nowMs}_${Math.random().toString(36).slice(2, 6)}`,
              emoteId: spec.id as PairEmoteInvite["emoteId"],
              fromCaregiverId: state.myProfile.id,
              fromName: state.myProfile.name,
              status: "pending",
              createdAt: nowMs,
            };
            void activeSyncPort.publishPairEmoteInvite?.(state.activeRoomCode, invite);
          }
        }
        return { ok: true };
      },

      acceptPairEmoteInvite: () => {
        const state = get();
        const invite = state.incomingPairInvite;
        const nowMs = Date.now();
        if (
          !invite ||
          invite.status !== "pending" ||
          !isPairInviteFresh(invite, nowMs) ||
          !state.activeRoomCode ||
          !state.myProfile
        ) {
          set({ incomingPairInvite: null });
          return false;
        }
        const spec = getEmoteById(invite.emoteId);
        if (!spec) return false;

        lastEmoteTriggerAt = nowMs;
        handledAcceptedInviteId = invite.id;
        const emotePayload: ActivePetEmote = {
          id: spec.id,
          startedAt: nowMs,
          nonce: nowMs,
        };
        playEmoteSfx(spec.sfx);
        set({ localEmote: emotePayload, incomingPairInvite: null });

        if (canGrantPairEmoteAffectionBonus(lastPairEmoteBonusAt, nowMs)) {
          lastPairEmoteBonusAt = nowMs;
          usePetStore.setState((s) => ({
            affection: Math.min(100, s.affection + PAIR_EMOTE_AFFECTION_BONUS),
          }));
        }

        void activeSyncPort.syncMyPetEmote?.(
          state.activeRoomCode,
          state.myProfile.id,
          emotePayload
        );
        void activeSyncPort.publishPairEmoteInvite?.(state.activeRoomCode, {
          ...invite,
          status: "accepted",
          acceptedAt: nowMs,
          acceptedByCaregiverId: state.myProfile.id,
        });
        return true;
      },

      dismissPairEmoteInvite: () => set({ incomingPairInvite: null }),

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
        localLandmarkActivity = {
          isFishing: false,
          isSittingOnBench: false,
          isBouncingOnTrampoline: false,
        };
        const { activeRoomCode, myProfile } = get();
        pairingSessionCoordinator.stopSession({
          roomCode: activeRoomCode,
          caregiverId: myProfile?.id,
        });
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
          localEmote: null,
          incomingPairInvite: null,
          pairingStatus: "idle",
          connectionState: "disconnected",
          sessionMode: "solo",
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
        const initialJuro = buildInitialRoomSharedState();
        const result = await activeSyncPort.createPairingRoom(myProfile, initialJuro);

        if (result.ok && result.roomCode) {
          safeSetLocalStorage(ROOM_STORAGE_KEY, result.roomCode);
          set({
            activeRoomCode: result.roomCode,
            pairingStatus: "paired",
            sessionMode: "connecting",
            errorMessage: null,
          });
          get().initRealtimeSubscription({ isRoomCreator: true });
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
        const result = await activeSyncPort.joinPairingRoom(
          normalizedCode,
          myProfile,
          buildLocalPartnerPetState(myProfile, localLandmarkActivity)
        );

        if (result.ok && result.roomData) {
          const room = result.roomData;
          safeSetLocalStorage(ROOM_STORAGE_KEY, room.roomCode);

          const partner =
            room.caregivers.caregiver1.id === myProfile.id
              ? room.caregivers.caregiver2 ?? null
              : room.caregivers.caregiver1;

          // Merge ONLY Zone 2 (Shared World Progress) monotonically.
          // Zone 1 (personal pet vitals/name, coins, crystals, inventory, cosmetics) is strictly safeguarded.
          if (room.juro) {
            pairingSessionCoordinator.runAsRemoteUpdate(() => {
              applyRemoteSharedJuroState(room.juro!, myProfile.id, {
                allowSameCaregiver: true,
              });
            });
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
            sessionMode: "connecting",
            errorMessage: null,
          });

          get().initRealtimeSubscription({ isRoomCreator: false });
          soundEffects.playSuccess();
          return { ok: true };
        }

        set({ pairingStatus: "error", errorMessage: result.error || "Gagal bergabung." });
        return { ok: false, error: result.error };
      },

      disconnectRoom: () => {
        localLandmarkActivity = {
          isFishing: false,
          isSittingOnBench: false,
          isBouncingOnTrampoline: false,
        };
        const { activeRoomCode, myProfile } = get();
        pairingSessionCoordinator.stopSession({
          roomCode: activeRoomCode,
          caregiverId: myProfile?.id,
        });
        safeRemoveLocalStorage(ROOM_STORAGE_KEY);
        usePartnerPetStore.getState().clearPartnerPet();
        set({
          activeRoomCode: null,
          partnerProfile: null,
          partnerPet: null,
          isPartnerPetPresent: false,
          localEmote: null,
          incomingPairInvite: null,
          pairingStatus: "idle",
          connectionState: "disconnected",
          sessionMode: "solo",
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

        useGameStore.getState().addLog(toActivityLogType(actionType), cleanDescription);

        if (activeRoomCode) {
          const pet = usePetStore.getState();
          const game = useGameStore.getState();
          const actionPayload = {
            actionType,
            description: cleanDescription,
            statChanges,
            ...(safeItemUsedName ? { itemUsedName: safeItemUsedName } : {}),
          };
          const juroPayload = {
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
          };

          const ok = await activeSyncPort.pushCareAction(
            activeRoomCode,
            myProfile,
            actionPayload,
            juroPayload
          );
          if (!ok) {
            pairingSessionCoordinator.enqueuePendingCareAction({
              roomCode: activeRoomCode,
              caregiver: myProfile,
              action: actionPayload,
              juro: juroPayload,
            });
          }
        }
      },

      syncCurrentState: async () => {
        const { activeRoomCode, myProfile } = get();
        if (!activeRoomCode || !myProfile) return false;
        return await activeSyncPort.syncJuroState(
          activeRoomCode,
          myProfile.id,
          buildSharedJuroSnapshot()
        );
      },

      setLocalLandmarkActivity: (flags) => {
        const next = {
          isFishing: flags.isFishing ?? localLandmarkActivity.isFishing,
          isSittingOnBench: flags.isSittingOnBench ?? localLandmarkActivity.isSittingOnBench,
          isBouncingOnTrampoline:
            flags.isBouncingOnTrampoline ?? localLandmarkActivity.isBouncingOnTrampoline,
        };
        const changed =
          next.isFishing !== localLandmarkActivity.isFishing ||
          next.isSittingOnBench !== localLandmarkActivity.isSittingOnBench ||
          next.isBouncingOnTrampoline !== localLandmarkActivity.isBouncingOnTrampoline;
        localLandmarkActivity = next;
        if (changed && get().activeRoomCode) {
          void get().syncMyPetToCloud();
        }
      },

      syncMyPetToCloud: async () => {
        const { activeRoomCode, myProfile } = get();
        if (!activeRoomCode || !myProfile) return false;
        const myPetState = buildLocalPartnerPetState(myProfile, localLandmarkActivity);
        return await activeSyncPort.syncMyPet(activeRoomCode, myProfile.id, myPetState);
      },

      getCaregiverRelationship: (): CaregiverRelationshipInfo => {
        const { myProfile, partnerProfile, activityLogs } = get();
        return computeCaregiverRelationship(myProfile, partnerProfile, activityLogs);
      },

      initRealtimeSubscription: (options) => {
        const { activeRoomCode, myProfile } = get();
        if (!activeRoomCode || !myProfile) return;

        pairingSessionCoordinator.startSession({
          roomCode: activeRoomCode,
          myProfile,
          isRoomCreator: Boolean(options?.isRoomCreator),
          callbacks: {
            onJuroStateSync: (incoming) => {
              pairingSessionCoordinator.runAsRemoteUpdate(() => {
                applyRemoteSharedJuroState(incoming, myProfile.id);
              });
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
              set({
                connectionState,
                sessionMode: pairingSessionCoordinator.getMode(),
              });
            },

            onPartnerPetSync: (rawPartnerPet) => {
              const prev = get().partnerPet;
              const partnerPet = sanitizeIncomingPartnerPet(rawPartnerPet, prev);
              if (partnerPet?.milestoneCounters) {
                useMilestoneStore.getState().mergePartnerCounters(partnerPet.milestoneCounters);
              }
              usePartnerPetStore.getState().setPartnerPet(partnerPet);
              if (hasPartnerPetMetaChanged(prev, partnerPet)) {
                set({
                  partnerPet,
                  isPartnerPetPresent: partnerPet !== null,
                });
              }
            },

            onPairEmoteInvite: (invite) => {
              const nowMs = Date.now();
              const myId = get().myProfile?.id;
              if (!invite || !isPairInviteFresh(invite, nowMs)) {
                if (get().incomingPairInvite !== null) {
                  set({ incomingPairInvite: null });
                }
                return;
              }

              // Incoming pending invite from partner -> surface compact accept card
              if (invite.status === "pending" && invite.fromCaregiverId !== myId) {
                set({ incomingPairInvite: invite });
                soundEffects.playPop();
                return;
              }

              // Partner accepted our invite -> trigger synchronized 2-pet emote + bonus
              if (
                invite.status === "accepted" &&
                invite.fromCaregiverId === myId &&
                handledAcceptedInviteId !== invite.id
              ) {
                handledAcceptedInviteId = invite.id;
                const spec = getEmoteById(invite.emoteId);
                if (spec) {
                  playEmoteSfx(spec.sfx);
                  set({
                    localEmote: {
                      id: spec.id,
                      startedAt: nowMs,
                      nonce: nowMs,
                    },
                    incomingPairInvite: null,
                  });
                  if (canGrantPairEmoteAffectionBonus(lastPairEmoteBonusAt, nowMs)) {
                    lastPairEmoteBonusAt = nowMs;
                    usePetStore.setState((s) => ({
                      affection: Math.min(100, s.affection + PAIR_EMOTE_AFFECTION_BONUS),
                    }));
                  }
                }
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
          },
        });
      },
    };
  }
);

pairingSessionCoordinator.bindHost({
  getSyncPort: () => activeSyncPort,
  getActiveRoomCode: () => useCaregiverStore.getState().activeRoomCode,
  getMyProfile: () => useCaregiverStore.getState().myProfile,
  getConnectionState: () => useCaregiverStore.getState().connectionState,
  syncMyPetToCloud: () => useCaregiverStore.getState().syncMyPetToCloud(),
  syncCurrentState: () => useCaregiverStore.getState().syncCurrentState(),
});

export function triggerDebouncedPetSync(): void {
  pairingSessionCoordinator.triggerDebouncedPetSync();
}

export function triggerDebouncedSharedStateSync(): void {
  pairingSessionCoordinator.triggerDebouncedSharedStateSync();
}

registerCaregiverBridge({
  getActiveRoomCode: () => useCaregiverStore.getState().activeRoomCode,
  getMyProfileId: () => useCaregiverStore.getState().myProfile?.id ?? null,
  hasProfile: () => Boolean(useCaregiverStore.getState().myProfile),
  recordAction: (actionType, description, statChanges, itemUsedName) => {
    void useCaregiverStore
      .getState()
      .recordAction(actionType, description, statChanges, itemUsedName);
  },
  triggerDebouncedPetSync: () => {
    pairingSessionCoordinator.triggerDebouncedPetSync();
  },
});
