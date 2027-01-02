import type { CrystalId } from "../data/economyCatalog";
import type { MilestoneCategoryId } from "../data/valleyMilestonesCatalog";
import type { ValleyOrderPersistedState } from "../domain/economy/valleyOrders";
import type { DailyRitualPersistedState } from "../domain/pet/dailyRitualEngine";
import type { ActivePetEmote, PairEmoteInvite } from "../domain/pet/emoteEngine";
import type { PetMemoryItem } from "../services/petMemoryService";

/**
 * Peran perawat dalam sistem 1 Juro 2 Perawat
 */
export type CaregiverRole = "primary" | "partner" | "custom";

/**
 * Identitas profil perawat aktif
 */
export interface CaregiverProfile {
  id: string; // ID unik perawat (misal: "cg_dhavi_179516")
  name: string; // Nama panggilan (misal: "Dhavi", "Partner", "Papi", "Mami")
  roleTitle: string; // Judul peran (misal: "Perawat 1", "Perawat 2", "Papi Juro", "Mami Juro")
  avatarColor?: string; // Warna aksen badge profil perawat
  avatarDataUrl?: string | null; // Foto profil kustom terkompresi (data URL JPEG 160x160)
  joinedAt: number;
}

/**
 * Jenis aksi pengasuhan yang dicatat dalam riwayat bersama
 */
export type CareActionType =
  | "feed"
  | "bath"
  | "play"
  | "sleep"
  | "wake"
  | "pet"
  | "fishing"
  | "shop"
  | "skin"
  | "accessory"
  | "message"
  | "interaction";

/**
 * Catatan log aktivitas pengasuhan bersama
 */
export interface CaregiverActionLog {
  id: string;
  timestamp: number;
  caregiverId: string;
  caregiverName: string;
  caregiverRoleTitle: string;
  actionType: CareActionType;
  description: string;
  itemUsedName?: string;
  statChanges?: {
    hunger?: number;
    energy?: number;
    cleanliness?: number;
    happiness?: number;
    affection?: number;
    coins?: number;
  };
}

/**
 * Snapshot status Juro yang disinkronisasikan antara 2 perawat di Firebase
 */
export interface SharedJuroState {
  name: string;
  level: number;
  xp: number;
  xpToNextLevel: number;
  hunger: number;
  energy: number;
  happiness: number;
  cleanliness: number;
  affection: number;
  currentState: string;
  activeSkin: string;
  unlockedSkins?: string[];
  activeHat?: string;
  unlockedHats?: string[];
  coins: number;
  crystals?: Record<CrystalId, number>;
  caughtFish?: Record<string, { count: number; bestWeight: number }>;
  pickaxeLevel?: number;
  warungLevel?: number;
  pangsitLevel?: number;
  floraLevel?: number;
  deepestFloor?: number;
  foodInventory?: Record<string, number>;
  potionInventory?: Record<string, number>;
  pantryInventory?: Record<string, number>;
  ownedToys?: string[];
  valleyOrders?: ValleyOrderPersistedState;
  claimedMilestoneTiers?: string[];
  socialRitual?: DailyRitualPersistedState;
  foraging?: {
    windowId: number;
    collectedSpotIds: string[];
  };
  memories?: PetMemoryItem[];
  lastUpdated: number;
  updatedByCaregiverId?: string;
}

export type SyncConnectionState =
  | "disconnected"
  | "connecting"
  | "connected"
  | "reconnecting";

/**
 * Snapshot status Pet milik Pengasuh Pasangan yang berkunjung ke lembah bersama (Mode Dual-Pet)
 */
export interface PartnerPetState {
  ownerCaregiverId: string;
  ownerName: string;
  ownerRoleTitle?: string;
  name: string;
  level: number;
  hunger: number;
  energy: number;
  cleanliness: number;
  happiness: number;
  affection: number;
  currentState: string;
  activeSkin: string;
  activeHat?: string;
  isOnline: boolean;
  position?: { x: number; y: number; z: number };
  walkTarget?: { x: number; z: number };
  yaw?: number;
  isFishing?: boolean;
  isSittingOnBench?: boolean;
  isBouncingOnTrampoline?: boolean;
  activeEmote?: ActivePetEmote | null;
  milestoneCounters?: Partial<Record<MilestoneCategoryId, number>>;
  lastUpdated: number;
}

/**
 * Struktur Kamar Pairing di Firebase Realtime Database: /rooms/{roomCode}
 */
export interface JuroPairingRoomData {
  roomCode: string;
  createdAt: number;
  lastUpdatedAt: number;
  juro?: SharedJuroState;
  pets?: Record<string, PartnerPetState>;
  pairEmote?: PairEmoteInvite | null;
  caregivers: {
    caregiver1: CaregiverProfile;
    caregiver2?: CaregiverProfile | null;
  };
  activityLogs?: Record<string, CaregiverActionLog>;
}

/**
 * Ringkasan dinamika pengasuhan & perkembangan adaptif Juro (1 atau 2 perawat)
 */
export interface CaregiverRelationshipInfo {
  caregiverCount: 1 | 2;
  myCaregiverName: string;
  partnerCaregiverName?: string;
  totalMyActions: number;
  totalPartnerActions: number;
  developmentTrait: string;
  traitDescription: string;
  recentSummary: string;
}

