import type { DataSnapshot, Query } from "firebase/database";
import {
  getCachedFirebaseRtdb,
  isFirebaseConfigured,
  loadFirebaseRtdb,
} from "./firebaseConfig";
import type {
  CaregiverProfile,
  CaregiverActionLog,
  SharedJuroState,
  JuroPairingRoomData,
  PartnerPetState,
} from "../../types/caregiver";
import type {
  IRoomSyncPort,
  PartnerMovementPayload,
  RoomSyncCallbacks,
} from "../../ports/roomSyncPort";
import {
  sanitizePairEmoteInvite,
  type ActivePetEmote,
  type PairEmoteInvite,
} from "../../domain/pet/emoteEngine";
import { ActivityLogDeduplicator } from "../../core/sync/ActivityLogDeduplicator";

export type SyncCallbacks = RoomSyncCallbacks;

/**
 * Menghapus rekursif seluruh properti bernilai `undefined` agar aman dikirim ke Firebase Realtime Database
 */
export function sanitizeForFirebase<T>(data: T): T {
  if (data === null || data === undefined) return null as unknown as T;
  if (Array.isArray(data)) {
    return data.map((item) => sanitizeForFirebase(item)) as unknown as T;
  }
  if (typeof data === "object") {
    const clean: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(data as Record<string, unknown>)) {
      if (val !== undefined) {
        clean[key] = sanitizeForFirebase(val);
      }
    }
    return clean as unknown as T;
  }
  return data;
}

/**
 * Menghasilkan kode pairing kamar 4-digit yang mudah dibaca (misal: JURO-5821)
 */
export function generatePairingCode(): string {
  if (typeof globalThis !== "undefined" && globalThis.crypto?.getRandomValues) {
    const arr = new Uint32Array(1);
    globalThis.crypto.getRandomValues(arr);
    const digits = 1000 + (arr[0] % 9000);
    return `JURO-${digits}`;
  }
  const digits = Math.floor(1000 + Math.random() * 9000);
  return `JURO-${digits}`;
}

/**
 * Membersihkan kode pairing agar hanya berisi karakter aman untuk path Firebase RTDB.
 */
export function sanitizeRoomCode(roomCodeInput: string): string {
  return roomCodeInput.trim().toUpperCase().replace(/[^A-Z0-9-]/g, "");
}

const MAX_CREATE_RETRIES = 6;
const ROOM_ACTION_TIMEOUT_MS = 8000;

function isDeviceOffline(): boolean {
  return typeof navigator !== "undefined" && navigator.onLine === false;
}

function withNetworkTimeout<T>(promise: Promise<T>, timeoutMs = ROOM_ACTION_TIMEOUT_MS): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error("Koneksi internet tidak stabil. Periksa sinyal lalu coba lagi."));
    }, timeoutMs);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function hashMilestoneCounters(counters?: Record<string, number> | null): string {
  if (!counters) return "";
  let out = "";
  for (const key in counters) {
    if (Object.prototype.hasOwnProperty.call(counters, key)) {
      out += `${key}:${counters[key]},`;
    }
  }
  return out;
}

interface SubscribedQueryHandle {
  target: Query;
  callback: (snapshot: DataSnapshot) => void;
}

/**
 * Adapter Firebase Realtime Database untuk sinkronisasi 1-2 perawat & mode Mabar.
 * Menggunakan listener sub-path terpisah, limitToLast log, deduplikasi berbasis ID,
 * update parsial untuk posisi pet, serta pemulihan koneksi otomatis saat tab aktif kembali.
 */
export class JuroRealtimeSyncService implements IRoomSyncPort {
  private subListeners: SubscribedQueryHandle[] = [];
  private activePresenceListener: {
    path: string;
    callback: (snapshot: DataSnapshot) => void;
    myPresencePath: string;
  } | null = null;
  private lifecycleCleanup: (() => void) | null = null;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private onConnectionStateChangeCb: ((state: "disconnected") => void) | null = null;
  private logDeduplicator = new ActivityLogDeduplicator(250);
  private subscribeToken = 0;
  private isRtdbConnected = true;

  public isReady(): boolean {
    return isFirebaseConfigured();
  }

  public async createPairingRoom(
    caregiver: CaregiverProfile,
    initialJuro: SharedJuroState,
    attempt = 0
  ): Promise<{ ok: boolean; roomCode?: string; error?: string }> {
    if (isDeviceOffline()) {
      return { ok: false, error: "Perangkat sedang offline. Sambungkan internet untuk Mode Pairing." };
    }
    const loaded = await loadFirebaseRtdb();
    if (!loaded) {
      return { ok: false, error: "Firebase Realtime Database belum terkonfigurasi." };
    }
    const { db, rtdb } = loaded;
    if (attempt >= MAX_CREATE_RETRIES) {
      return { ok: false, error: "Gagal menghasilkan kode kamar unik. Silakan coba lagi." };
    }

    try {
      const roomCode = generatePairingCode();
      const roomRef = rtdb.ref(db, `rooms/${roomCode}`);

      const existing = await withNetworkTimeout(rtdb.get(roomRef));
      if (existing.exists()) {
        return this.createPairingRoom(caregiver, initialJuro, attempt + 1);
      }

      const initialLogId = `log_init_${Date.now()}`;
      const initialLog: CaregiverActionLog = {
        id: initialLogId,
        timestamp: Date.now(),
        caregiverId: caregiver.id,
        caregiverName: caregiver.name,
        caregiverRoleTitle: caregiver.roleTitle,
        actionType: "interaction",
        description: `${caregiver.name} (${caregiver.roleTitle}) membuat kamar Juro! Kode pairing: ${roomCode}`,
      };

      const myInitialPet: PartnerPetState = {
        ownerCaregiverId: caregiver.id,
        ownerName: caregiver.name,
        ownerRoleTitle: caregiver.roleTitle,
        name: initialJuro.name,
        level: initialJuro.level,
        hunger: initialJuro.hunger,
        energy: initialJuro.energy,
        cleanliness: initialJuro.cleanliness,
        happiness: initialJuro.happiness,
        affection: initialJuro.affection,
        currentState: initialJuro.currentState,
        activeSkin: initialJuro.activeSkin,
        activeHat: initialJuro.activeHat,
        isOnline: true,
        lastUpdated: Date.now(),
      };

      const roomData: JuroPairingRoomData = {
        roomCode,
        createdAt: Date.now(),
        lastUpdatedAt: Date.now(),
        juro: {
          ...initialJuro,
          updatedByCaregiverId: caregiver.id,
        },
        caregivers: {
          caregiver1: caregiver,
          caregiver2: null,
        },
        pets: {
          [caregiver.id]: myInitialPet,
        },
        activityLogs: {
          [initialLogId]: initialLog,
        },
      };

      await withNetworkTimeout(rtdb.set(roomRef, sanitizeForFirebase(roomData)));
      return { ok: true, roomCode };
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Gagal membuat kamar pairing Juro.";
      return { ok: false, error: msg };
    }
  }

  public async joinPairingRoom(
    roomCodeInput: string,
    caregiver: CaregiverProfile,
    initialPet?: Partial<PartnerPetState>
  ): Promise<{ ok: boolean; roomData?: JuroPairingRoomData; error?: string }> {
    if (isDeviceOffline()) {
      return { ok: false, error: "Perangkat sedang offline. Sambungkan internet untuk bergabung." };
    }
    const loaded = await loadFirebaseRtdb();
    if (!loaded) {
      return { ok: false, error: "Firebase Realtime Database belum terkonfigurasi." };
    }
    const { db, rtdb } = loaded;

    const cleanCode = sanitizeRoomCode(roomCodeInput);
    if (!cleanCode) {
      return { ok: false, error: "Kode pairing tidak boleh kosong." };
    }

    try {
      const roomRef = rtdb.ref(db, `rooms/${cleanCode}`);
      const snapshot = await withNetworkTimeout(rtdb.get(roomRef));

      if (!snapshot.exists()) {
        return { ok: false, error: `Kamar pairing dengan kode "${cleanCode}" tidak ditemukan.` };
      }

      const room = snapshot.val() as JuroPairingRoomData;
      const isAlreadyCaregiver1 = room.caregivers.caregiver1?.id === caregiver.id;
      const isAlreadyCaregiver2 = room.caregivers.caregiver2?.id === caregiver.id;

      if (room.caregivers.caregiver2 && !isAlreadyCaregiver1 && !isAlreadyCaregiver2) {
        return {
          ok: false,
          error: "Kamar ini sudah memiliki 2 perawat lengkap. 1 Juro hanya dapat dirawat oleh 2 orang.",
        };
      }

      if (!isAlreadyCaregiver1 && !isAlreadyCaregiver2) {
        const joinLogRef = rtdb.push(rtdb.ref(db, `rooms/${cleanCode}/activityLogs`));
        const joinLog: CaregiverActionLog = {
          id: joinLogRef.key || `log_${Date.now()}`,
          timestamp: Date.now(),
          caregiverId: caregiver.id,
          caregiverName: caregiver.name,
          caregiverRoleTitle: caregiver.roleTitle,
          actionType: "interaction",
          description: `${caregiver.name} (${caregiver.roleTitle}) resmi bergabung menjadi perawat kedua Juro!`,
        };

        const myInitialPet: PartnerPetState = {
          ownerCaregiverId: caregiver.id,
          ownerName: caregiver.name,
          ownerRoleTitle: caregiver.roleTitle,
          name: initialPet?.name || room.juro?.name || "Juro",
          level: initialPet?.level ?? room.juro?.level ?? 1,
          hunger: initialPet?.hunger ?? room.juro?.hunger ?? 80,
          energy: initialPet?.energy ?? room.juro?.energy ?? 80,
          cleanliness: initialPet?.cleanliness ?? room.juro?.cleanliness ?? 80,
          happiness: initialPet?.happiness ?? room.juro?.happiness ?? 80,
          affection: initialPet?.affection ?? room.juro?.affection ?? 50,
          currentState: initialPet?.currentState || "idle",
          activeSkin: initialPet?.activeSkin || "classic-orange",
          activeHat: initialPet?.activeHat || "hat-none",
          isOnline: true,
          lastUpdated: Date.now(),
        };

        await withNetworkTimeout(
          rtdb.update(
            rtdb.ref(db, `rooms/${cleanCode}`),
            sanitizeForFirebase({
              "caregivers/caregiver2": caregiver,
              [`pets/${caregiver.id}`]: myInitialPet,
              lastUpdatedAt: rtdb.serverTimestamp(),
              [`activityLogs/${joinLog.id}`]: joinLog,
            })
          )
        );

        room.caregivers.caregiver2 = caregiver;
      }

      return { ok: true, roomData: room };
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Gagal bergabung ke kamar pairing.";
      return { ok: false, error: msg };
    }
  }

  /**
   * Mendengarkan perubahan sub-path kamar secara ringan dan terpisah:
   * juro, caregivers, pets, dan 60 activityLogs terbaru.
   */
  public subscribeToRoom(
    roomCode: string,
    myCaregiverId: string,
    callbacks: RoomSyncCallbacks
  ): () => void {
    if (!isFirebaseConfigured()) return () => {};

    const cleanCode = sanitizeRoomCode(roomCode);
    if (!cleanCode) return () => {};
    this.unsubscribe();
    const myToken = ++this.subscribeToken;
    this.logDeduplicator.reset();
    this.onConnectionStateChangeCb = (state) => callbacks.onConnectionStateChange?.(state);
    callbacks.onConnectionStateChange?.("connecting");

    void loadFirebaseRtdb().then((loaded) => {
      if (myToken !== this.subscribeToken) return;
      if (!loaded) {
        callbacks.onConnectionStateChange?.("reconnecting");
        if (typeof window !== "undefined") {
          const retryOnOnline = () => {
            if (myToken !== this.subscribeToken) return;
            window.removeEventListener("online", retryOnOnline);
            this.subscribeToRoom(cleanCode, myCaregiverId, callbacks);
          };
          window.addEventListener("online", retryOnOnline, { once: true });
          this.lifecycleCleanup = () => {
            window.removeEventListener("online", retryOnOnline);
          };
        }
        return;
      }
      const { db, rtdb } = loaded;

      const presencePath = `rooms/${cleanCode}/pets/${myCaregiverId}/isOnline`;
      const presenceRef = rtdb.ref(db, presencePath);
      const myPetPrefix = `rooms/${cleanCode}/pets/${myCaregiverId}`;

      const markPresenceOnline = () => {
        try {
          rtdb.onDisconnect(presenceRef).set(false).catch(() => {});
          rtdb.update(rtdb.ref(db), {
            [presencePath]: true,
            [`${myPetPrefix}/lastUpdated`]: rtdb.serverTimestamp(),
          }).catch(() => {});
        } catch {
          // Ignored in offline fallback
        }
      };

      const markPresenceOffline = () => {
        try {
          rtdb.set(presenceRef, false).catch(() => {});
        } catch {
          // Ignored
        }
      };

      try {
        const connectedRef = rtdb.ref(db, ".info/connected");
        const presenceListener = (snap: DataSnapshot) => {
          if (snap.val() === true) {
            this.isRtdbConnected = true;
            markPresenceOnline();
            callbacks.onConnectionStateChange?.("connected");
          } else {
            this.isRtdbConnected = false;
            callbacks.onConnectionStateChange?.("reconnecting");
          }
        };

        rtdb.onValue(connectedRef, presenceListener);
        this.activePresenceListener = {
          path: ".info/connected",
          callback: presenceListener,
          myPresencePath: presencePath,
        };
      } catch {
        // Offline / mock fallback
      }

      if (this.heartbeatTimer) {
        clearInterval(this.heartbeatTimer);
      }
      this.heartbeatTimer = setInterval(() => {
        if (
          myToken !== this.subscribeToken ||
          !this.isRtdbConnected ||
          isDeviceOffline() ||
          (typeof document !== "undefined" && document.visibilityState !== "visible")
        ) {
          return;
        }
        markPresenceOnline();
      }, 25_000);

      if (typeof window !== "undefined" && typeof document !== "undefined") {
        const onVisibilityOrOnline = () => {
          if (document.visibilityState === "visible" && navigator.onLine !== false) {
            markPresenceOnline();
            if (this.isRtdbConnected) {
              callbacks.onConnectionStateChange?.("connected");
            }
          }
        };
        const onPageHide = () => {
          markPresenceOffline();
        };
        document.addEventListener("visibilitychange", onVisibilityOrOnline);
        window.addEventListener("online", onVisibilityOrOnline);
        window.addEventListener("pagehide", onPageHide);
        this.lifecycleCleanup = () => {
          document.removeEventListener("visibilitychange", onVisibilityOrOnline);
          window.removeEventListener("online", onVisibilityOrOnline);
          window.removeEventListener("pagehide", onPageHide);
        };
      }

      const onError = (err: Error) => {
        console.warn("Realtime sub-listener error:", err);
        callbacks.onConnectionStateChange?.("reconnecting");
        callbacks.onError?.(err);
      };

      // 1. Sub-listener: Shared Juro State
      const juroRef = rtdb.ref(db, `rooms/${cleanCode}/juro`);
      const juroCb = (snap: DataSnapshot) => {
        if (!snap.exists()) return;
        const juroVal = snap.val() as SharedJuroState;
        callbacks.onJuroStateSync(juroVal);
      };
      rtdb.onValue(juroRef, juroCb, onError);
      this.subListeners.push({ target: juroRef, callback: juroCb });

      // 2. Sub-listener: Caregivers Roster
      const caregiversRef = rtdb.ref(db, `rooms/${cleanCode}/caregivers`);
      const caregiversCb = (snap: DataSnapshot) => {
        if (!snap.exists()) {
          callbacks.onRoomClosed?.();
          callbacks.onError?.(new Error("Kamar pairing telah ditutup atau dihapus."));
          return;
        }
        const cg = snap.val() as JuroPairingRoomData["caregivers"];
        const partner =
          cg.caregiver1?.id === myCaregiverId ? cg.caregiver2 ?? null : cg.caregiver1 ?? null;
        callbacks.onPartnerStatusChange?.(partner);
      };
      rtdb.onValue(caregiversRef, caregiversCb, onError);
      this.subListeners.push({ target: caregiversRef, callback: caregiversCb });

      // 3. Sub-listener: Dual-Pet Realtime States & Coordinates (deduplicated against self-echo)
      const petsRef = rtdb.ref(db, `rooms/${cleanCode}/pets`);
      let lastPartnerSignature = "";
      const petsCb = (snap: DataSnapshot) => {
        if (!snap.exists()) {
          if (lastPartnerSignature !== "null") {
            lastPartnerSignature = "null";
            callbacks.onPartnerPetSync?.(null);
          }
          return;
        }
        const petsMap = snap.val() as Record<string, PartnerPetState>;
        const partnerEntry = Object.entries(petsMap).find(([cgId]) => cgId !== myCaregiverId);
        const partner = partnerEntry ? partnerEntry[1] : null;
        const sig = partner
          ? `${partner.lastUpdated}|${partner.isOnline}|${partner.ownerName}|${partner.name}|${partner.activeSkin}|${partner.activeHat}|${partner.currentState}|${partner.level}|${Boolean(partner.isFishing)}|${Boolean(partner.isSittingOnBench)}|${Boolean(partner.isBouncingOnTrampoline)}|${partner.activeEmote?.id ?? ""}:${partner.activeEmote?.nonce ?? ""}|${partner.position?.x?.toFixed(2) ?? ""}|${partner.position?.z?.toFixed(2) ?? ""}|${partner.yaw?.toFixed(2) ?? ""}|${hashMilestoneCounters(partner.milestoneCounters)}`
          : "null";
        if (sig === lastPartnerSignature) return;
        lastPartnerSignature = sig;
        callbacks.onPartnerPetSync?.(partner);
      };
      rtdb.onValue(petsRef, petsCb, onError);
      this.subListeners.push({ target: petsRef, callback: petsCb });

      // 3b. Sub-listener: Pair Emote Invites & Synchronized Accepts
      const pairEmoteRef = rtdb.ref(db, `rooms/${cleanCode}/pairEmote`);
      const pairEmoteCb = (snap: DataSnapshot) => {
        if (!snap.exists()) {
          callbacks.onPairEmoteInvite?.(null);
          return;
        }
        callbacks.onPairEmoteInvite?.(sanitizePairEmoteInvite(snap.val()));
      };
      rtdb.onValue(pairEmoteRef, pairEmoteCb, onError);
      this.subListeners.push({ target: pairEmoteRef, callback: pairEmoteCb });

      // 4. Sub-listener: Recent Activity Logs (capped at last 60 + ID deduplication)
      const logsQuery = rtdb.query(
        rtdb.ref(db, `rooms/${cleanCode}/activityLogs`),
        rtdb.limitToLast(60)
      );
      let initialBatchDone = false;
      const logsCb = (snap: DataSnapshot) => {
        if (!snap.exists()) {
          if (!initialBatchDone) {
            callbacks.onInitialLogsLoaded?.([]);
            initialBatchDone = true;
          }
          return;
        }

        const rawMap = snap.val() as Record<string, CaregiverActionLog>;
        const logsAsc = Object.values(rawMap).sort((a, b) => a.timestamp - b.timestamp);

        if (!initialBatchDone) {
          this.logDeduplicator.seed(logsAsc.map((l) => l.id));
          callbacks.onInitialLogsLoaded?.([...logsAsc].reverse());
          initialBatchDone = true;
          return;
        }

        for (const log of logsAsc) {
          if (log && this.logDeduplicator.isNewAndTrack(log.id) && log.caregiverId !== myCaregiverId) {
            callbacks.onActivityLogAdded?.(log);
          }
        }
      };
      rtdb.onValue(logsQuery, logsCb, onError);
      this.subListeners.push({ target: logsQuery, callback: logsCb });
    });

    return () => this.unsubscribe();
  }

  public async pushCareAction(
    roomCode: string,
    caregiver: CaregiverProfile,
    action: Omit<
      CaregiverActionLog,
      "id" | "timestamp" | "caregiverId" | "caregiverName" | "caregiverRoleTitle"
    >,
    updatedJuro: Partial<SharedJuroState>
  ): Promise<boolean> {
    const cleanCode = sanitizeRoomCode(roomCode);
    if (!cleanCode) return false;
    const loaded = await loadFirebaseRtdb();
    if (!loaded) return false;
    const { db, rtdb } = loaded;

    try {
      const logsRef = rtdb.ref(db, `rooms/${cleanCode}/activityLogs`);
      const newLogRef = rtdb.push(logsRef);
      const logId = newLogRef.key || `log_${Date.now()}`;

      const fullLog: CaregiverActionLog = {
        ...action,
        id: logId,
        timestamp: Date.now(),
        caregiverId: caregiver.id,
        caregiverName: caregiver.name,
        caregiverRoleTitle: caregiver.roleTitle,
      };
      this.logDeduplicator.isNewAndTrack(logId);

      const updates: Record<string, unknown> = {
        [`rooms/${cleanCode}/activityLogs/${logId}`]: fullLog,
        [`rooms/${cleanCode}/lastUpdatedAt`]: rtdb.serverTimestamp(),
      };

      const myPetPrefix = `rooms/${cleanCode}/pets/${caregiver.id}`;
      updates[`${myPetPrefix}/ownerCaregiverId`] = caregiver.id;
      updates[`${myPetPrefix}/ownerName`] = caregiver.name;
      updates[`${myPetPrefix}/ownerRoleTitle`] = caregiver.roleTitle;
      updates[`${myPetPrefix}/lastUpdated`] = rtdb.serverTimestamp();
      updates[`${myPetPrefix}/isOnline`] = true;

      const syncedPetFields: Array<keyof PartnerPetState> = [
        "name",
        "level",
        "hunger",
        "energy",
        "cleanliness",
        "happiness",
        "affection",
        "currentState",
        "activeSkin",
        "activeHat",
      ];
      for (const field of syncedPetFields) {
        const val = updatedJuro[field as keyof SharedJuroState];
        if (val !== undefined) {
          updates[`${myPetPrefix}/${field}`] = val;
        }
      }

      if (updatedJuro.memories) {
        updates[`rooms/${cleanCode}/juro/memories`] = updatedJuro.memories;
        updates[`rooms/${cleanCode}/juro/updatedByCaregiverId`] = caregiver.id;
        updates[`rooms/${cleanCode}/juro/lastUpdated`] = rtdb.serverTimestamp();
      }

      await rtdb.update(rtdb.ref(db), sanitizeForFirebase(updates));
      return true;
    } catch (err) {
      console.error("Gagal mengirim aksi pengasuhan ke Firebase:", err);
      return false;
    }
  }

  public async syncJuroState(
    roomCode: string,
    caregiverId: string,
    updatedJuro: Partial<SharedJuroState>
  ): Promise<boolean> {
    const cleanCode = sanitizeRoomCode(roomCode);
    if (!cleanCode) return false;
    const loaded = await loadFirebaseRtdb();
    if (!loaded) return false;
    const { db, rtdb } = loaded;

    try {
      const updates: Record<string, unknown> = {
        [`rooms/${cleanCode}/lastUpdatedAt`]: rtdb.serverTimestamp(),
      };

      for (const [key, val] of Object.entries(updatedJuro)) {
        if (val !== undefined) {
          updates[`rooms/${cleanCode}/juro/${key}`] = val;
        }
      }
      updates[`rooms/${cleanCode}/juro/updatedByCaregiverId`] = caregiverId;
      updates[`rooms/${cleanCode}/juro/lastUpdated`] = rtdb.serverTimestamp();

      await rtdb.update(rtdb.ref(db), sanitizeForFirebase(updates));
      return true;
    } catch (err) {
      console.error("Gagal menyinkronkan status Juro ke Firebase:", err);
      return false;
    }
  }

  /**
   * Memperbarui field pet milik saya secara parsial agar tidak menimpa posisi atau isOnline.
   */
  public async syncMyPet(
    roomCode: string,
    caregiverId: string,
    petState: Partial<PartnerPetState>
  ): Promise<boolean> {
    const cleanCode = sanitizeRoomCode(roomCode);
    if (!cleanCode) return false;
    const loaded = await loadFirebaseRtdb();
    if (!loaded) return false;
    const { db, rtdb } = loaded;

    try {
      const updates: Record<string, unknown> = {
        [`rooms/${cleanCode}/lastUpdatedAt`]: rtdb.serverTimestamp(),
        [`rooms/${cleanCode}/pets/${caregiverId}/lastUpdated`]: rtdb.serverTimestamp(),
      };
      for (const [key, val] of Object.entries(petState)) {
        if (val !== undefined && key !== "lastUpdated") {
          updates[`rooms/${cleanCode}/pets/${caregiverId}/${key}`] = val;
        }
      }
      await rtdb.update(rtdb.ref(db), sanitizeForFirebase(updates));
      return true;
    } catch (err) {
      console.error("Gagal menyinkronkan status pet saya ke Firebase:", err);
      return false;
    }
  }

  /**
   * Mengirim pembaruan koordinat & target gerak mabar secara parsial dan hemat bandwidth.
   */
  public async syncMyPetMovement(
    roomCode: string,
    caregiverId: string,
    movement: PartnerMovementPayload
  ): Promise<boolean> {
    if (isDeviceOffline() || !this.isRtdbConnected) return false;
    const cleanCode = sanitizeRoomCode(roomCode);
    if (!cleanCode) return false;
    const loaded = await loadFirebaseRtdb();
    if (!loaded) return false;
    const { db, rtdb } = loaded;

    try {
      const prefix = `rooms/${cleanCode}/pets/${caregiverId}`;
      const updates: Record<string, unknown> = {
        [`${prefix}/position`]: movement.position,
        [`${prefix}/lastUpdated`]: rtdb.serverTimestamp(),
        [`${prefix}/isOnline`]: true,
      };
      if (movement.yaw !== undefined) {
        updates[`${prefix}/yaw`] = movement.yaw;
      }
      if (movement.currentState !== undefined) {
        updates[`${prefix}/currentState`] = movement.currentState;
      }
      if (movement.walkTarget !== undefined) {
        updates[`${prefix}/walkTarget`] = movement.walkTarget;
      }
      if (movement.isFishing !== undefined) {
        updates[`${prefix}/isFishing`] = movement.isFishing;
      }
      if (movement.isSittingOnBench !== undefined) {
        updates[`${prefix}/isSittingOnBench`] = movement.isSittingOnBench;
      }
      if (movement.isBouncingOnTrampoline !== undefined) {
        updates[`${prefix}/isBouncingOnTrampoline`] = movement.isBouncingOnTrampoline;
      }
      await rtdb.update(rtdb.ref(db), sanitizeForFirebase(updates));
      return true;
    } catch {
      return false;
    }
  }

  public async syncMyPetEmote(
    roomCode: string,
    caregiverId: string,
    emote: ActivePetEmote | null
  ): Promise<boolean> {
    if (isDeviceOffline() || !this.isRtdbConnected) return false;
    const cleanCode = sanitizeRoomCode(roomCode);
    if (!cleanCode || !caregiverId) return false;
    const loaded = await loadFirebaseRtdb();
    if (!loaded) return false;
    const { db, rtdb } = loaded;

    try {
      const prefix = `rooms/${cleanCode}/pets/${caregiverId}`;
      await rtdb.update(
        rtdb.ref(db),
        sanitizeForFirebase({
          [`${prefix}/activeEmote`]: emote,
          [`${prefix}/lastUpdated`]: rtdb.serverTimestamp(),
          [`${prefix}/isOnline`]: true,
        })
      );
      return true;
    } catch {
      return false;
    }
  }

  public async publishPairEmoteInvite(
    roomCode: string,
    invite: PairEmoteInvite | null
  ): Promise<boolean> {
    if (isDeviceOffline() || !this.isRtdbConnected) return false;
    const cleanCode = sanitizeRoomCode(roomCode);
    if (!cleanCode) return false;
    const loaded = await loadFirebaseRtdb();
    if (!loaded) return false;
    const { db, rtdb } = loaded;

    try {
      await rtdb.set(
        rtdb.ref(db, `rooms/${cleanCode}/pairEmote`),
        invite ? sanitizeForFirebase(invite) : null
      );
      return true;
    } catch {
      return false;
    }
  }

  public async markOfflineBeforeLeave(roomCode: string, caregiverId: string): Promise<void> {
    const cleanCode = sanitizeRoomCode(roomCode);
    if (!cleanCode || !caregiverId) return;
    const loaded = await loadFirebaseRtdb();
    if (!loaded) return;
    const { db, rtdb } = loaded;
    try {
      await rtdb.set(rtdb.ref(db, `rooms/${cleanCode}/pets/${caregiverId}/isOnline`), false);
    } catch {
      // Ignore network errors while leaving
    }
  }

  public async syncCaregiverProfile(
    roomCode: string,
    caregiver: CaregiverProfile
  ): Promise<boolean> {
    const cleanCode = sanitizeRoomCode(roomCode);
    if (!cleanCode || !caregiver.id) return false;
    const loaded = await loadFirebaseRtdb();
    if (!loaded) return false;
    const { db, rtdb } = loaded;

    try {
      const caregiversRef = rtdb.ref(db, `rooms/${cleanCode}/caregivers`);
      const snap = await rtdb.get(caregiversRef);
      if (!snap.exists()) return false;

      const cg = snap.val() as JuroPairingRoomData["caregivers"];
      const slot =
        cg.caregiver1?.id === caregiver.id
          ? "caregiver1"
          : cg.caregiver2?.id === caregiver.id
          ? "caregiver2"
          : null;
      if (!slot) return false;

      await rtdb.update(
        rtdb.ref(db, `rooms/${cleanCode}`),
        sanitizeForFirebase({
          [`caregivers/${slot}`]: caregiver,
          [`pets/${caregiver.id}/ownerName`]: caregiver.name,
          [`pets/${caregiver.id}/ownerRoleTitle`]: caregiver.roleTitle,
          lastUpdatedAt: rtdb.serverTimestamp(),
        })
      );
      return true;
    } catch {
      return false;
    }
  }

  public unsubscribe(): void {
    this.subscribeToken += 1;
    const loaded = getCachedFirebaseRtdb();

    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }

    if (this.lifecycleCleanup) {
      this.lifecycleCleanup();
      this.lifecycleCleanup = null;
    }

    if (this.activePresenceListener && loaded) {
      try {
        const connectedRef = loaded.rtdb.ref(loaded.db, this.activePresenceListener.path);
        loaded.rtdb.off(connectedRef, "value", this.activePresenceListener.callback);
        const presenceRef = loaded.rtdb.ref(loaded.db, this.activePresenceListener.myPresencePath);
        loaded.rtdb.set(presenceRef, false).catch(() => {});
      } catch {
        // Ignored
      }
      this.activePresenceListener = null;
    }

    if (loaded) {
      for (const entry of this.subListeners) {
        try {
          loaded.rtdb.off(entry.target, "value", entry.callback);
        } catch {
          // Ignored
        }
      }
    }
    this.subListeners = [];
    this.isRtdbConnected = true;
    this.logDeduplicator.reset();
    this.onConnectionStateChangeCb?.("disconnected");
    this.onConnectionStateChangeCb = null;
  }
}

export const juroSyncService = new JuroRealtimeSyncService();
