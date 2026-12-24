import { ref, set, onValue, off, type DataSnapshot } from "firebase/database";
import { getFirebaseDatabaseInstance } from "./firebaseConfig";
import { sanitizeForFirebase, sanitizeRoomCode } from "./juroSyncService";
import { sanitizeFarmSnapshot } from "../../domain/validators/saveSanitizers";
import type { FarmPlotState } from "../../domain/farm/farmRules";
import type { FarmSnapshot } from "../../ports/farmSyncPort";

export interface SharedFarmPayload {
  plots: FarmPlotState[];
  unlockedPlotCount: number;
  updatedAt: number;
  updatedBy: string;
}

/**
 * Realtime Firebase RTDB adapter for co-op shared farm plots when in Pairing Mode.
 * Solo players continue using their own local farm snapshot undisturbed.
 */
export class FirebaseFarmSyncAdapter {
  private activeListener: {
    path: string;
    callback: (snap: DataSnapshot) => void;
  } | null = null;

  public async pushPlots(
    roomCodeInput: string,
    caregiverId: string,
    snapshot: Pick<FarmSnapshot, "plots" | "unlockedPlotCount">
  ): Promise<boolean> {
    const db = getFirebaseDatabaseInstance();
    const cleanCode = sanitizeRoomCode(roomCodeInput);
    if (!db || !cleanCode) return false;

    try {
      const payload: SharedFarmPayload = {
        plots: snapshot.plots,
        unlockedPlotCount: snapshot.unlockedPlotCount,
        updatedAt: Date.now(),
        updatedBy: caregiverId,
      };
      await set(ref(db, `rooms/${cleanCode}/farm`), sanitizeForFirebase(payload));
      return true;
    } catch {
      return false;
    }
  }

  public subscribe(
    roomCodeInput: string,
    myCaregiverId: string,
    onRemoteUpdate: (remote: { plots: FarmPlotState[]; unlockedPlotCount: number }) => void
  ): () => void {
    this.unsubscribe();
    const db = getFirebaseDatabaseInstance();
    const cleanCode = sanitizeRoomCode(roomCodeInput);
    if (!db || !cleanCode) return () => {};

    const path = `rooms/${cleanCode}/farm`;
    const targetRef = ref(db, path);
    const cb = (snap: DataSnapshot) => {
      if (!snap.exists()) return;
      const val = snap.val() as Partial<SharedFarmPayload> | null;
      if (!val || val.updatedBy === myCaregiverId) return;
      const clean = sanitizeFarmSnapshot(val);
      onRemoteUpdate({
        plots: clean.plots,
        unlockedPlotCount: clean.unlockedPlotCount,
      });
    };

    onValue(targetRef, cb);
    this.activeListener = { path, callback: cb };
    return () => this.unsubscribe();
  }

  public unsubscribe(): void {
    if (!this.activeListener) return;
    const db = getFirebaseDatabaseInstance();
    if (db) {
      try {
        off(ref(db, this.activeListener.path), "value", this.activeListener.callback);
      } catch {
        // Ignore teardown errors
      }
    }
    this.activeListener = null;
  }
}

export const firebaseFarmSyncAdapter = new FirebaseFarmSyncAdapter();
