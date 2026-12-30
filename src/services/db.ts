import Dexie, { type EntityTable } from "dexie";
import type { ActivityLog, CaughtFishRecord } from "../stores/gameStore";
import type { CrystalId } from "../data/economyCatalog";
import type { MineTile } from "../engine/mining/mineGenerator";
import type { PetMemoryItem } from "./petMemoryService";
import type { FarmSnapshot } from "../ports/farmSyncPort";
import type { ActiveDailyQuest } from "../data/dailyQuests";
import type { MilestoneCategoryId } from "../data/valleyMilestonesCatalog";
import type { EpisodicMemoryEntry } from "../stores/personalityStore";
import type { ValleyOrderPersistedState } from "../domain/economy/valleyOrders";
import type { DailyRitualPersistedState } from "../domain/pet/dailyRitualEngine";

export interface PetSaveRecord {
  id: string; // "current"
  name: string;
  level: number;
  xp: number;
  xpToNextLevel: number;
  hunger: number;
  energy: number;
  happiness: number;
  cleanliness: number;
  affection: number;
  lastPosition?: { x: number; y: number; z: number };
  lastDaytimeSleepDate?: string | null;
  lastUpdated: number;
}

export interface GameSaveRecord {
  id: string; // "current"
  coins: number;
  logs: ActivityLog[];
  unlockedCases?: string[];
  unlockedSkins?: string[];
  activeSkin?: string;
  unlockedHats?: string[];
  activeHat?: string;
  crystals?: Record<CrystalId, number>;
  caughtFish?: Record<string, CaughtFishRecord>;
  foodInventory?: Record<string, number>;
  potionInventory?: Record<string, number>;
  pantryInventory?: Record<string, number>;
  ownedToys?: string[];
  warungLevel?: number;
  pangsitLevel?: number;
  pickaxeLevel?: number;
  deepestFloor?: number;
  claimedEvolutionRewards?: number[];
  miningStamina?: number;
  miningStaminaUpdatedAt?: number;
  mineFloor?: number;
  mineTiles?: MineTile[];
  mineResetCooldownUntil?: number;
  memories?: PetMemoryItem[];
}

export interface PreferencesSaveRecord {
  id: string; // "current"
  theme: "light" | "dark";
  soundEnabled: boolean;
  masterVolume?: number;
  bgmVolume?: number;
  sfxVolume?: number;
  actionMenuStyle?: "floating" | "dock";
  hasSeenIntro?: boolean;
  hasSeenValleyTour?: boolean;
  saveRevision?: number;
}

export interface FarmSaveRecord extends FarmSnapshot {
  id: string; // "current"
}

export interface JournalSaveRecord {
  id: string; // "current"
  currentDate: string;
  dailyQuests: ActiveDailyQuest[];
  isAllClearClaimed: boolean;
  careStreakCount?: number;
  lastCareDate?: string | null;
}

export interface MilestoneSaveRecord {
  id: string; // "current"
  localCounters: Record<MilestoneCategoryId, number>;
  partnerCounters: Record<MilestoneCategoryId, number>;
  claimedTierIds: string[];
}

export interface PersonalitySaveRecord {
  id: string; // "current"
  lastButterflyAt: number;
  episodicMemory: EpisodicMemoryEntry[];
}

export interface CookingSaveRecord {
  id: string; // "current"
  cookedInventory: Record<string, number>;
}

export interface VisitorTradesSaveRecord {
  id: string; // "current"
  tradedDates: string[];
}

export interface ValleyOrdersSaveRecord extends ValleyOrderPersistedState {
  id: string; // "current"
}

export interface SocialRitualSaveRecord extends DailyRitualPersistedState {
  id: string; // "current"
}

// Dexie IndexedDB Database Instance
class JuroDatabase extends Dexie {
  pets!: EntityTable<PetSaveRecord, "id">;
  game!: EntityTable<GameSaveRecord, "id">;
  preferences!: EntityTable<PreferencesSaveRecord, "id">;
  farm!: EntityTable<FarmSaveRecord, "id">;
  journal!: EntityTable<JournalSaveRecord, "id">;
  milestones!: EntityTable<MilestoneSaveRecord, "id">;
  personality!: EntityTable<PersonalitySaveRecord, "id">;
  cooking!: EntityTable<CookingSaveRecord, "id">;
  visitorTrades!: EntityTable<VisitorTradesSaveRecord, "id">;
  valleyOrders!: EntityTable<ValleyOrdersSaveRecord, "id">;
  socialRitual!: EntityTable<SocialRitualSaveRecord, "id">;

  constructor() {
    super("JuroVirtualPetDB");
    this.version(1).stores({
      pets: "id, lastUpdated",
      game: "id",
      preferences: "id",
    });
    this.version(2).stores({
      pets: "id, lastUpdated",
      game: "id",
      preferences: "id",
      farm: "id",
      journal: "id",
      milestones: "id",
      personality: "id",
    });
    this.version(3).stores({
      pets: "id, lastUpdated",
      game: "id",
      preferences: "id",
      farm: "id",
      journal: "id",
      milestones: "id",
      personality: "id",
      cooking: "id",
      visitorTrades: "id",
      valleyOrders: "id",
      socialRitual: "id",
    });
  }
}

export const db = new JuroDatabase();
