import type { DataSnapshot } from "firebase/database";
import type { PangsitOrderTicket } from "../../data/pangsitCustomerCatalog";
import type {
  IPangsitSyncPort,
  PangsitServeEvent,
  PangsitSyncCallbacks,
  PartnerPangsitChefState,
  SharedPangsitShopState,
} from "../../ports/pangsitSyncPort";
import { getCachedFirebaseRtdb, loadFirebaseRtdb } from "./firebaseConfig";
import { sanitizeForFirebase, sanitizeRoomCode } from "./juroSyncService";

const PARTNER_STALE_MS = 90_000;

function isValidTicketArray(raw: unknown): raw is PangsitOrderTicket[] {
  return (
    Array.isArray(raw) &&
    raw.length > 0 &&
    raw.every(
      (item) =>
        item &&
        typeof item === "object" &&
        typeof (item as PangsitOrderTicket).ticketId === "string" &&
        typeof (item as PangsitOrderTicket).customerId === "string" &&
        typeof (item as PangsitOrderTicket).recipeId === "string"
    )
  );
}

/**
 * Firebase RTDB adapter for co-op Toko Pangsit pairing rooms.
 * Synchronizes shared customer order tickets, serve celebration events,
 * and live partner chef presence under `rooms/{roomCode}/pangsitShop`.
 */
export class FirebasePangsitSyncAdapter implements IPangsitSyncPort {
  private listeners: Array<{ path: string; callback: (snap: DataSnapshot) => void }> = [];
  private subscribeToken = 0;

  public subscribe(
    roomCodeInput: string,
    myCaregiverId: string,
    callbacks: PangsitSyncCallbacks
  ): () => void {
    this.unsubscribe();
    const cleanCode = sanitizeRoomCode(roomCodeInput);
    if (!cleanCode || !myCaregiverId) return () => {};

    const myToken = ++this.subscribeToken;
    const statePath = `rooms/${cleanCode}/pangsitShop/state`;
    const chefsPath = `rooms/${cleanCode}/pangsitShop/chefs`;
    const myChefPath = `${chefsPath}/${myCaregiverId}`;

    void loadFirebaseRtdb().then((loaded) => {
      if (!loaded || myToken !== this.subscribeToken) return;
      const { db, rtdb } = loaded;

      try {
        rtdb
          .onDisconnect(rtdb.ref(db, `${myChefPath}/inShop`))
          .set(false)
          .catch(() => {});
      } catch {
        // Ignore offline/mock onDisconnect failure
      }

      const stateRef = rtdb.ref(db, statePath);
      const stateCb = (snap: DataSnapshot) => {
        if (!snap.exists()) return;
        const val = snap.val() as Partial<SharedPangsitShopState> | null;
        if (!val || !isValidTicketArray(val.tickets)) return;
        callbacks.onShopState({
          tickets: val.tickets,
          waveOffset: typeof val.waveOffset === "number" ? val.waveOffset : 0,
          updatedAt: typeof val.updatedAt === "number" ? val.updatedAt : Date.now(),
          updatedBy: typeof val.updatedBy === "string" ? val.updatedBy : "",
          lastServedEvent: val.lastServedEvent ?? null,
        });
      };
      rtdb.onValue(stateRef, stateCb);
      this.listeners.push({ path: statePath, callback: stateCb });

      const chefsRef = rtdb.ref(db, chefsPath);
      const chefsCb = (snap: DataSnapshot) => {
        if (!snap.exists()) {
          callbacks.onPartnerChef(null);
          return;
        }
        const map = snap.val() as Record<string, PartnerPangsitChefState> | null;
        if (!map || typeof map !== "object") {
          callbacks.onPartnerChef(null);
          return;
        }
        const partnerEntry = Object.entries(map).find(([id]) => id !== myCaregiverId);
        if (!partnerEntry) {
          callbacks.onPartnerChef(null);
          return;
        }
        const partner = partnerEntry[1];
        const isFresh =
          Boolean(partner?.inShop) &&
          typeof partner.lastUpdated === "number" &&
          Date.now() - partner.lastUpdated <= PARTNER_STALE_MS;
        callbacks.onPartnerChef(isFresh ? partner : null);
      };
      rtdb.onValue(chefsRef, chefsCb);
      this.listeners.push({ path: chefsPath, callback: chefsCb });
    });

    return () => this.unsubscribe();
  }

  public async publishTickets(
    roomCodeInput: string,
    caregiverId: string,
    tickets: PangsitOrderTicket[],
    waveOffset: number
  ): Promise<boolean> {
    const cleanCode = sanitizeRoomCode(roomCodeInput);
    if (!cleanCode || !caregiverId) return false;
    const loaded = await loadFirebaseRtdb();
    if (!loaded) return false;

    try {
      const payload: SharedPangsitShopState = {
        tickets,
        waveOffset,
        updatedAt: Date.now(),
        updatedBy: caregiverId,
        lastServedEvent: null,
      };
      await loaded.rtdb.update(
        loaded.rtdb.ref(loaded.db, `rooms/${cleanCode}/pangsitShop/state`),
        sanitizeForFirebase({
          tickets: payload.tickets,
          waveOffset: payload.waveOffset,
          updatedAt: payload.updatedAt,
          updatedBy: payload.updatedBy,
        })
      );
      return true;
    } catch {
      return false;
    }
  }

  public async publishServeEvent(
    roomCodeInput: string,
    event: PangsitServeEvent,
    nextTickets: PangsitOrderTicket[],
    nextWaveOffset: number
  ): Promise<boolean> {
    const cleanCode = sanitizeRoomCode(roomCodeInput);
    if (!cleanCode) return false;
    const loaded = await loadFirebaseRtdb();
    if (!loaded) return false;

    try {
      const payload: SharedPangsitShopState = {
        tickets: nextTickets,
        waveOffset: nextWaveOffset,
        updatedAt: Date.now(),
        updatedBy: event.servedByCaregiverId,
        lastServedEvent: event,
      };
      await loaded.rtdb.set(
        loaded.rtdb.ref(loaded.db, `rooms/${cleanCode}/pangsitShop/state`),
        sanitizeForFirebase(payload)
      );
      return true;
    } catch {
      return false;
    }
  }

  public async syncChefPresence(
    roomCodeInput: string,
    chef: PartnerPangsitChefState
  ): Promise<boolean> {
    const cleanCode = sanitizeRoomCode(roomCodeInput);
    if (!cleanCode || !chef.caregiverId) return false;
    const loaded = await loadFirebaseRtdb();
    if (!loaded) return false;

    try {
      await loaded.rtdb.set(
        loaded.rtdb.ref(
          loaded.db,
          `rooms/${cleanCode}/pangsitShop/chefs/${chef.caregiverId}`
        ),
        sanitizeForFirebase(chef)
      );
      return true;
    } catch {
      return false;
    }
  }

  public async leaveShop(roomCodeInput: string, caregiverId: string): Promise<void> {
    const cleanCode = sanitizeRoomCode(roomCodeInput);
    if (!cleanCode || !caregiverId) return;
    const loaded = await loadFirebaseRtdb();
    if (!loaded) return;

    try {
      await loaded.rtdb.update(
        loaded.rtdb.ref(
          loaded.db,
          `rooms/${cleanCode}/pangsitShop/chefs/${caregiverId}`
        ),
        { inShop: false, activity: "idle", lastUpdated: Date.now() }
      );
    } catch {
      // Ignore network errors while leaving shop
    }
  }

  public unsubscribe(): void {
    this.subscribeToken += 1;
    if (this.listeners.length === 0) return;
    const loaded = getCachedFirebaseRtdb();
    if (loaded) {
      for (const listener of this.listeners) {
        try {
          loaded.rtdb.off(
            loaded.rtdb.ref(loaded.db, listener.path),
            "value",
            listener.callback
          );
        } catch {
          // Ignore teardown errors
        }
      }
    }
    this.listeners = [];
  }
}

export const firebasePangsitSyncAdapter = new FirebasePangsitSyncAdapter();
