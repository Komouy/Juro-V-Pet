import type { PangsitOrderTicket } from "../data/pangsitCustomerCatalog";
import type { RecipeId } from "../data/recipeCatalog";
import type {
  PangsitChefActivity,
  PangsitCoopQuality,
} from "../domain/pangsit/pangsitCoopRules";

export interface PartnerPangsitChefState {
  caregiverId: string;
  name: string;
  inShop: boolean;
  activity: PangsitChefActivity;
  lastUpdated: number;
}

export interface PangsitServeEvent {
  eventId: string;
  ticketId: string;
  recipeId: RecipeId;
  servedByCaregiverId: string;
  servedByName: string;
  coinsEarned: number;
  quality: PangsitCoopQuality;
  timestamp: number;
}

export interface SharedPangsitShopState {
  tickets: PangsitOrderTicket[];
  waveOffset: number;
  updatedAt: number;
  updatedBy: string;
  lastServedEvent?: PangsitServeEvent | null;
}

export interface PangsitSyncCallbacks {
  onShopState: (state: SharedPangsitShopState) => void;
  onPartnerChef: (chef: PartnerPangsitChefState | null) => void;
}

/**
 * Hexagonal port decoupling Toko Pangsit co-op synchronization from Firebase RTDB.
 */
export interface IPangsitSyncPort {
  subscribe(
    roomCode: string,
    myCaregiverId: string,
    callbacks: PangsitSyncCallbacks
  ): () => void;
  publishTickets(
    roomCode: string,
    caregiverId: string,
    tickets: PangsitOrderTicket[],
    waveOffset: number
  ): Promise<boolean>;
  publishServeEvent(
    roomCode: string,
    event: PangsitServeEvent,
    nextTickets: PangsitOrderTicket[],
    nextWaveOffset: number
  ): Promise<boolean>;
  syncChefPresence(
    roomCode: string,
    chef: PartnerPangsitChefState
  ): Promise<boolean>;
  leaveShop(roomCode: string, caregiverId: string): Promise<void>;
  unsubscribe(): void;
}
