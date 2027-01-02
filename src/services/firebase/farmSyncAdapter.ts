import type { DataSnapshot } from "firebase/database";
import { getCachedFirebaseRtdb, loadFirebaseRtdb } from "./firebaseConfig";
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
  private subscribeToken = 0;

  public async pushPlots(
    roomCodeInput: string,
    caregiverId: string,
    snapshot: Pick<FarmSnapshot, "plots" | "unlockedPlotCount">
  ): Promise<boolean> {
    const cleanCode = sanitizeRoomCode(roomCodeInput);
    if (!cleanCode) return false;
    const loaded = await loadFirebaseRtdb();
    if (!loaded) return false;

    try {
      const payload: SharedFarmPayload = {
        plots: snapshot.plots,
        unlockedPlotCount: snapshot.unlockedPlotCount,
        updatedAt: Date.now(),
        updatedBy: caregiverId,
      };
      await loaded.rtdb.set(
        loaded.rtdb.ref(loaded.db, `rooms/${cleanCode}/farm`),
        sanitizeForFirebase(payload)
      );
      return true;
    } catch {
      return false;
    }
  }

  public subscribe(
    roomCodeInput: string,
    myCaregiverId: string,
    onRemoteUpdate: (remote: { plots: FarmPlotState[]; unlockedPlotCount: number }) => void,
    onSnapshotObserved?: () => void
  ): () => void {
    this.unsubscribe();
    const cleanCode = sanitizeRoomCode(roomCodeInput);
    if (!cleanCode) return () => {};

    const myToken = ++this.subscribeToken;
    const path = `rooms/${cleanCode}/farm`;

    void loadFirebaseRtdb().then((loaded) => {
      if (!loaded || myToken !== this.subscribeToken) return;
      const targetRef = loaded.rtdb.ref(loaded.db, path);
      const cb = (snap: DataSnapshot) => {
        if (!snap.exists()) return;
        const val = snap.val() as Partial<SharedFarmPayload> | null;
        if (!val) return;
        onSnapshotObserved?.();
        if (val.updatedBy === myCaregiverId) return;
        const clean = sanitizeFarmSnapshot(val);
        onRemoteUpdate({
          plots: clean.plots,
          unlockedPlotCount: clean.unlockedPlotCount,
        });
      };

      loaded.rtdb.onValue(targetRef, cb);
      this.activeListener = { path, callback: cb };
    });

    return () => this.unsubscribe();
  }

  public unsubscribe(): void {
    this.subscribeToken += 1;
    if (!this.activeListener) return;
    const loaded = getCachedFirebaseRtdb();
    if (loaded) {
      try {
        loaded.rtdb.off(
          loaded.rtdb.ref(loaded.db, this.activeListener.path),
          "value",
          this.activeListener.callback
        );
      } catch {
        // Ignore teardown errors
      }
    }
    this.activeListener = null;
  }
}

export const firebaseFarmSyncAdapter = new FirebaseFarmSyncAdapter();
