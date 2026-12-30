import {
  db,
  type PetSaveRecord,
  type GameSaveRecord,
  type PreferencesSaveRecord,
  type FarmSaveRecord,
  type JournalSaveRecord,
  type MilestoneSaveRecord,
  type PersonalitySaveRecord,
  type CookingSaveRecord,
  type VisitorTradesSaveRecord,
  type ValleyOrdersSaveRecord,
  type SocialRitualSaveRecord,
} from "./db";
import { usePetStore } from "../stores/petStore";
import { useGameStore } from "../stores/gameStore";
import { sanitizeCaughtFishRecord } from "../engine/fishing/fishCatalog";
import { useUIStore } from "../stores/uiStore";
import { useCaregiverStore } from "../stores/caregiverStore";
import { useFarmStore } from "../stores/farmStore";
import { useJournalStore } from "../stores/journalStore";
import { useMilestoneStore } from "../stores/milestoneStore";
import { usePersonalityStore } from "../stores/personalityStore";
import { useCookingStore } from "../stores/cookingStore";
import { useVisitorStore } from "../stores/visitorStore";
import { useValleyOrderStore } from "../stores/valleyOrderStore";
import { useSocialRitualStore } from "../stores/socialRitualStore";
import {
  safeNum,
  sanitizeFarmSnapshot,
  sanitizeJournalRecord,
  sanitizeMilestoneRecord,
  sanitizePersonalityRecord,
} from "../domain/validators/saveSanitizers";
import { sanitizeWarungLevel } from "../domain/economy/warungUpgrades";
import { sanitizePangsitLevel } from "../data/pangsitUpgradeCatalog";
import {
  CRYSTAL_CATALOG,
  DEFAULT_CRYSTALS,
  DEFAULT_FOOD_INVENTORY,
  DEFAULT_OWNED_TOYS,
  DEFAULT_PANTRY_INVENTORY,
  DEFAULT_POTION_INVENTORY,
  DEFAULT_UNLOCKED_HATS,
  DEFAULT_UNLOCKED_SKINS,
  HAT_CATALOG,
  POTION_CATALOG,
  SHOP_FOODS,
  SHOP_PANTRY_ITEMS,
  SHOP_TOYS,
  SKIN_CATALOG,
  type CrystalId,
} from "../data/economyCatalog";
import {
  MAX_MINING_STAMINA,
  generateMineFloor,
  isValidMineBoard,
} from "../engine/mining/mineGenerator";
import {
  clearChatHistory,
  getPetMemories,
  setPetMemories,
  syncAndMergeMemories,
} from "./petMemoryService";
import {
  ensureCloudSession,
  extractSaveRevision,
  pullCloudSave,
  pushCloudSave,
  shouldCloudOverrideLocal,
  subscribeCloudAccount,
  type CloudSavePayload,
} from "./supabase/cloudSaveService";
import { isSupabaseConfigured } from "./supabase/supabaseClient";

const LEGACY_FARM_KEY = "juro_farm_state_v1";
const LEGACY_JOURNAL_KEY = "juro_daily_quests_v1";
const LEGACY_MILESTONE_KEY = "juro_valley_milestones_v1";
const LEGACY_PERSONALITY_KEY = "juro_personality_v1";
const LEGACY_COOKING_KEY = "juro_cooked_dishes_v1";
const LEGACY_VISITOR_KEY = "juro_visitor_trades_v1";
const LEGACY_VALLEY_ORDERS_KEY = "juro_valley_orders_v1";
const LEGACY_SOCIAL_RITUAL_KEY = "juro_social_ritual_v1";
const AUTO_BACKUP_STORAGE_KEY = "juro_auto_backup_v1";

export interface AutoBackupInfo {
  savedAt: number;
  petName: string;
  level: number;
  coins: number;
}

interface RollingBackupPayload {
  version: number;
  savedAt: number;
  saveRevision?: number;
  pet: PetSaveRecord;
  game: GameSaveRecord;
  preferences?: PreferencesSaveRecord;
  farm: FarmSaveRecord;
  journal?: JournalSaveRecord;
  milestones?: MilestoneSaveRecord;
  personality?: PersonalitySaveRecord;
  cooking?: Record<string, number>;
  visitorTrades?: string[];
  valleyOrders?: ValleyOrdersSaveRecord;
  socialRitual?: SocialRitualSaveRecord;
}

function readRollingBackup(): RollingBackupPayload | null {
  if (typeof window === "undefined" || typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(AUTO_BACKUP_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<RollingBackupPayload>;
    if (!parsed || typeof parsed !== "object" || !parsed.pet || !parsed.game) return null;
    return parsed as RollingBackupPayload;
  } catch {
    return null;
  }
}

function writeRollingBackup(payload: {
  savedAt: number;
  saveRevision: number;
  pet: PetSaveRecord;
  game: GameSaveRecord;
  preferences: PreferencesSaveRecord;
  farm: FarmSaveRecord;
  journal: JournalSaveRecord;
  milestones: MilestoneSaveRecord;
  personality: PersonalitySaveRecord;
  cooking: Record<string, number>;
  visitorTrades: string[];
  valleyOrders: ValleyOrdersSaveRecord;
  socialRitual: SocialRitualSaveRecord;
}): void {
  if (typeof window === "undefined" || typeof localStorage === "undefined") return;
  try {
    // Lightweight full-domain mirror so sudden refreshes / IDB evictions never drop progress
    const compact: RollingBackupPayload = {
      version: 3,
      savedAt: payload.savedAt,
      saveRevision: payload.saveRevision,
      pet: payload.pet,
      game: {
        ...payload.game,
        logs: Array.isArray(payload.game.logs) ? payload.game.logs.slice(-30) : [],
      },
      preferences: payload.preferences,
      farm: payload.farm,
      journal: payload.journal,
      milestones: payload.milestones,
      personality: payload.personality,
      cooking: payload.cooking,
      visitorTrades: payload.visitorTrades.slice(-60),
      valleyOrders: payload.valleyOrders,
      socialRitual: payload.socialRitual,
    };
    localStorage.setItem(AUTO_BACKUP_STORAGE_KEY, JSON.stringify(compact));
  } catch {
    // ignore storage quota errors
  }
}

function applyPreferencesToUIStore(savedPrefs: PreferencesSaveRecord): void {
  const safeTheme = "light" as const;
  const safeSound =
    typeof savedPrefs.soundEnabled === "boolean" ? savedPrefs.soundEnabled : true;
  const currentUI = useUIStore.getState();
  const nextMaster =
    typeof savedPrefs.masterVolume === "number" && Number.isFinite(savedPrefs.masterVolume)
      ? Math.max(0, Math.min(100, Math.round(savedPrefs.masterVolume)))
      : currentUI.masterVolume;
  const nextBgm =
    typeof savedPrefs.bgmVolume === "number" && Number.isFinite(savedPrefs.bgmVolume)
      ? Math.max(0, Math.min(100, Math.round(savedPrefs.bgmVolume)))
      : currentUI.bgmVolume;
  const nextSfx =
    typeof savedPrefs.sfxVolume === "number" && Number.isFinite(savedPrefs.sfxVolume)
      ? Math.max(0, Math.min(100, Math.round(savedPrefs.sfxVolume)))
      : currentUI.sfxVolume;
  const nextMenuStyle =
    savedPrefs.actionMenuStyle === "floating" || savedPrefs.actionMenuStyle === "dock"
      ? savedPrefs.actionMenuStyle
      : currentUI.actionMenuStyle;
  const nextHasSeenIntro =
    typeof savedPrefs.hasSeenIntro === "boolean"
      ? savedPrefs.hasSeenIntro || currentUI.hasSeenIntro
      : currentUI.hasSeenIntro;
  const nextHasSeenTour =
    typeof savedPrefs.hasSeenValleyTour === "boolean"
      ? savedPrefs.hasSeenValleyTour || currentUI.hasSeenValleyTour
      : currentUI.hasSeenValleyTour;

  useUIStore.setState({
    theme: safeTheme,
    soundEnabled: safeSound,
    masterVolume: nextMaster,
    bgmVolume: nextBgm,
    sfxVolume: nextSfx,
    actionMenuStyle: nextMenuStyle,
    hasSeenIntro: nextHasSeenIntro,
    hasSeenValleyTour: nextHasSeenTour,
  });

  if (typeof window !== "undefined" && window.localStorage) {
    try {
      if (nextHasSeenIntro) window.localStorage.setItem("juro_has_seen_intro", "true");
      if (nextHasSeenTour) window.localStorage.setItem("juro_valley_tour_seen_v1", "true");
      window.localStorage.setItem("juro_action_menu_style", nextMenuStyle);
      window.localStorage.setItem(
        "juro_audio_volumes_v1",
        JSON.stringify({
          masterVolume: nextMaster,
          bgmVolume: nextBgm,
          sfxVolume: nextSfx,
        })
      );
    } catch {
      // ignore storage errors
    }
  }
  if (typeof document !== "undefined") {
    document.documentElement.classList.remove("dark");
  }
}

function clearRollingBackup(): void {
  if (typeof window === "undefined" || typeof localStorage === "undefined") return;
  try {
    localStorage.removeItem(AUTO_BACKUP_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

function sanitizeLastPosition(
  rawPos: unknown
): { x: number; y: number; z: number } | undefined {
  if (!rawPos || typeof rawPos !== "object") return undefined;
  const p = rawPos as Record<string, unknown>;
  if (
    typeof p.x === "number" &&
    Number.isFinite(p.x) &&
    typeof p.y === "number" &&
    Number.isFinite(p.y) &&
    typeof p.z === "number" &&
    Number.isFinite(p.z)
  ) {
    return { x: p.x, y: p.y, z: p.z };
  }
  return undefined;
}

function readLegacyJson(key: string): unknown {
  if (typeof window === "undefined" || typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function clearLegacyKeys(): void {
  if (typeof window === "undefined" || typeof localStorage === "undefined") return;
  try {
    localStorage.removeItem(LEGACY_FARM_KEY);
    localStorage.removeItem(LEGACY_JOURNAL_KEY);
    localStorage.removeItem(LEGACY_MILESTONE_KEY);
    localStorage.removeItem(LEGACY_PERSONALITY_KEY);
    localStorage.removeItem(LEGACY_COOKING_KEY);
    localStorage.removeItem(LEGACY_VISITOR_KEY);
    localStorage.removeItem(LEGACY_VALLEY_ORDERS_KEY);
    localStorage.removeItem(LEGACY_SOCIAL_RITUAL_KEY);
  } catch {
    // ignore storage errors
  }
}

function sanitizeCrystals(raw: unknown): Record<CrystalId, number> {
  const result: Record<CrystalId, number> = { ...DEFAULT_CRYSTALS };
  if (!raw || typeof raw !== "object") return result;
  const source = raw as Record<string, unknown>;
  for (const c of CRYSTAL_CATALOG) {
    result[c.id] = Math.round(safeNum(source[c.id], 0, 0, 999_999));
  }
  return result;
}

function sanitizeFoodInventory(raw: unknown): Record<string, number> {
  const result: Record<string, number> = { ...DEFAULT_FOOD_INVENTORY };
  if (!raw || typeof raw !== "object") return result;
  const source = raw as Record<string, unknown>;
  for (const f of SHOP_FOODS) {
    const fallback = DEFAULT_FOOD_INVENTORY[f.id] ?? 0;
    result[f.id] = Math.round(safeNum(source[f.id], fallback, 0, 9999));
  }
  return result;
}

function sanitizePotionInventory(raw: unknown): Record<string, number> {
  const result: Record<string, number> = { ...DEFAULT_POTION_INVENTORY };
  if (!raw || typeof raw !== "object") return result;
  const source = raw as Record<string, unknown>;
  for (const p of POTION_CATALOG) {
    const fallback = DEFAULT_POTION_INVENTORY[p.id] ?? 0;
    result[p.id] = Math.round(safeNum(source[p.id], fallback, 0, 9999));
  }
  return result;
}

function sanitizePantryInventory(raw: unknown): Record<string, number> {
  const result: Record<string, number> = { ...DEFAULT_PANTRY_INVENTORY };
  if (!raw || typeof raw !== "object") return result;
  const source = raw as Record<string, unknown>;
  for (const item of SHOP_PANTRY_ITEMS) {
    const fallback = DEFAULT_PANTRY_INVENTORY[item.id] ?? 0;
    result[item.id] = Math.round(safeNum(source[item.id], fallback, 0, 9999));
  }
  return result;
}

function sanitizeOwnedToys(raw: unknown): string[] {
  const validIds = new Set(SHOP_TOYS.map((t) => t.id));
  if (!Array.isArray(raw)) return [...DEFAULT_OWNED_TOYS];
  const filtered = raw.filter(
    (id): id is string => typeof id === "string" && validIds.has(id)
  );
  return Array.from(new Set([...DEFAULT_OWNED_TOYS, ...filtered]));
}

function sanitizeUnlockedSkins(raw: unknown): string[] {
  const validIds = new Set(SKIN_CATALOG.map((s) => s.id));
  if (!Array.isArray(raw)) return [...DEFAULT_UNLOCKED_SKINS];
  const filtered = raw.filter(
    (id): id is string => typeof id === "string" && validIds.has(id)
  );
  return Array.from(new Set([...DEFAULT_UNLOCKED_SKINS, ...filtered]));
}

function sanitizeUnlockedHats(raw: unknown): string[] {
  const validIds = new Set(HAT_CATALOG.map((h) => h.id));
  if (!Array.isArray(raw)) return [...DEFAULT_UNLOCKED_HATS];
  const filtered = raw.filter(
    (id): id is string => typeof id === "string" && validIds.has(id)
  );
  return Array.from(new Set([...DEFAULT_UNLOCKED_HATS, ...filtered]));
}

export const sanitizeCaughtFish = sanitizeCaughtFishRecord;

class PersistenceService {
  private saveTimeout: ReturnType<typeof setTimeout> | null = null;
  private cloudSaveTimeout: ReturnType<typeof setTimeout> | null = null;
  private initPromise: Promise<void> | null = null;
  private isHydrated = false;
  private hydrationFailed = false;
  private lastHydrationError: unknown = null;
  private isExplicitReset = false;
  private isApplyingCloudSave = false;
  private cleanupListeners: Array<() => void> = [];
  private highestKnownLevel = 1;
  private saveRevision = 0;
  private requestedPersistentStorage = false;

  private async requestPersistentStorage(): Promise<void> {
    if (this.requestedPersistentStorage) return;
    this.requestedPersistentStorage = true;
    try {
      if (
        typeof navigator !== "undefined" &&
        navigator.storage &&
        typeof navigator.storage.persist === "function"
      ) {
        await navigator.storage.persist();
      }
    } catch {
      // ignore browsers without persistent storage support
    }
  }

  public getSaveRevision(): number {
    return this.saveRevision;
  }

  public rebindListenersAfterHmr(): void {
    if (this.isHydrated && !this.hydrationFailed) {
      this.attachAutoSaveListeners();
    }
  }

  public flushMirrorSync(): void {
    if (!this.isHydrated || this.hydrationFailed || this.isExplicitReset) return;
    const records = this.buildLocalRecords(false);
    const looksLikeDefault =
      records.petRecord.level === 1 &&
      records.petRecord.xp <= 35 &&
      records.gameRecord.coins === 50 &&
      (records.gameRecord.warungLevel ?? 1) === 1 &&
      (records.gameRecord.pangsitLevel ?? 1) === 1;
    const existingMirror = readRollingBackup();
    const mirrorHasProgress = Boolean(
      existingMirror &&
        ((existingMirror.pet?.level ?? 1) >= 2 ||
          (existingMirror.pet?.xp ?? 0) > 35 ||
          (existingMirror.game?.coins ?? 50) !== 50 ||
          (existingMirror.game?.warungLevel ?? 1) > 1 ||
          (existingMirror.game?.pangsitLevel ?? 1) > 1)
    );
    if (looksLikeDefault && mirrorHasProgress) return;
    writeRollingBackup({
      savedAt: records.petRecord.lastUpdated,
      saveRevision: this.saveRevision,
      pet: records.petRecord,
      game: records.gameRecord,
      preferences: records.prefRecord,
      farm: records.farmRecord,
      journal: records.journalRecord,
      milestones: records.milestoneRecord,
      personality: records.personalityRecord,
      cooking: records.cookingRecord.cookedInventory,
      visitorTrades: records.visitorTradesRecord.tradedDates,
      valleyOrders: records.valleyOrdersRecord,
      socialRitual: records.socialRitualRecord,
    });
  }

  public isReady(): boolean {
    return this.isHydrated;
  }

  public hasHydrationError(): boolean {
    return this.hydrationFailed;
  }

  public getLastHydrationError(): unknown {
    return this.lastHydrationError;
  }

  public detachListeners(): void {
    if (this.saveTimeout) {
      clearTimeout(this.saveTimeout);
      this.saveTimeout = null;
    }
    if (this.cloudSaveTimeout) {
      clearTimeout(this.cloudSaveTimeout);
      this.cloudSaveTimeout = null;
    }
    for (const cleanup of this.cleanupListeners) {
      try {
        cleanup();
      } catch {
        // ignore teardown errors
      }
    }
    this.cleanupListeners = [];
  }

  // Initialize and load saved state from IndexedDB (StrictMode-safe shared promise)
  initialize(): Promise<void> {
    if (this.initPromise) return this.initPromise;
    this.initPromise = this.performInitialize();
    return this.initPromise;
  }

  private async performInitialize(): Promise<void> {
    try {
      this.hydrationFailed = false;
      this.lastHydrationError = null;
      void this.requestPersistentStorage();

      // Compare IndexedDB against synchronous localStorage mirror to recover from sudden refreshes or IDB eviction
      const [idbPet, idbGame, idbPrefs] = await Promise.all([
        db.pets.get("current"),
        db.game.get("current"),
        db.preferences.get("current"),
      ]);
      const idbRev = extractSaveRevision(idbPrefs);
      const mirror = readRollingBackup();
      const mirrorRev = mirror
        ? Math.max(
            extractSaveRevision(mirror.preferences),
            Math.floor(safeNum(mirror.saveRevision, 0, 0))
          )
        : 0;
      const shouldPromoteMirror = Boolean(
        mirror &&
          (!idbPet ||
            mirrorRev > idbRev ||
            (idbPet.level === 1 &&
              idbPet.xp <= 35 &&
              (idbGame?.coins ?? 50) === 50 &&
              ((mirror.pet?.level ?? 1) >= 2 ||
                (mirror.pet?.xp ?? 0) > 35 ||
                (mirror.game?.coins ?? 50) !== 50)))
      );

      let hasLocalSave = Boolean(idbPet);

      if (shouldPromoteMirror && mirror) {
        const promoted = await this.importSaveFile(JSON.stringify(mirror));
        if (promoted) {
          this.saveRevision = Math.max(this.saveRevision, mirrorRev, idbRev);
          hasLocalSave = true;
          usePetStore.getState().recalculateFromTimestamp();
          useGameStore.getState().syncMiningStamina(Date.now());
        }
      } else {
        this.saveRevision = Math.max(this.saveRevision, idbRev);

        // 1. Load Pet State (strictly sanitized so partial/legacy records never inject NaN)
        if (idbPet) {
          const safeName =
            typeof idbPet.name === "string" && idbPet.name.trim()
              ? idbPet.name.trim()
              : "Juro";
          const safeLevel = Math.round(safeNum(idbPet.level, 1, 1));
          const safeXp = Math.round(safeNum(idbPet.xp, 0, 0));
          const safeXpToNext = Math.round(safeNum(idbPet.xpToNextLevel, safeLevel * 100, 10));
          const safeLastUpdated = safeNum(idbPet.lastUpdated, Date.now(), 0);
          this.highestKnownLevel = Math.max(this.highestKnownLevel, safeLevel);

          usePetStore.setState({
            name: safeName,
            level: safeLevel,
            xp: safeXp,
            xpToNextLevel: safeXpToNext,
            hunger: safeNum(idbPet.hunger, 80, 0, 100),
            energy: safeNum(idbPet.energy, 70, 0, 100),
            happiness: safeNum(idbPet.happiness, 90, 0, 100),
            cleanliness: safeNum(idbPet.cleanliness, 85, 0, 100),
            affection: safeNum(idbPet.affection, 50, 0, 100),
            lastPosition: sanitizeLastPosition(idbPet.lastPosition),
            lastDaytimeSleepDate:
              typeof idbPet.lastDaytimeSleepDate === "string"
                ? idbPet.lastDaytimeSleepDate
                : null,
            lastUpdated: safeLastUpdated,
          });

          // Recalculate needs based on timestamp delta
          usePetStore.getState().recalculateFromTimestamp();
        }

        // 2. Load Game State (with safe migration defaults for economy/inventory/skin fields)
        if (idbGame) {
          const rawSkins = idbGame.unlockedSkins ?? idbGame.unlockedCases;
          const unlockedSkins = sanitizeUnlockedSkins(rawSkins);
          const activeSkin =
            idbGame.activeSkin && unlockedSkins.includes(idbGame.activeSkin)
              ? idbGame.activeSkin
              : "classic-orange";

          const activeSkinObj = SKIN_CATALOG.find((s) => s.id === activeSkin);
          const unlockedHats = sanitizeUnlockedHats(idbGame.unlockedHats);
          const activeHat =
            !activeSkinObj?.hidesHat &&
            idbGame.activeHat &&
            unlockedHats.includes(idbGame.activeHat)
              ? idbGame.activeHat
              : "hat-none";

          const deepestFloor = Math.round(safeNum(idbGame.deepestFloor, 1, 1));
          const mineFloor = Math.round(safeNum(idbGame.mineFloor, 1, 1, deepestFloor));
          const mineTiles = isValidMineBoard(idbGame.mineTiles)
            ? idbGame.mineTiles
            : generateMineFloor(mineFloor);
          const now = Date.now();

          useGameStore.setState({
            coins: Math.round(safeNum(idbGame.coins, 50, 0)),
            logs: Array.isArray(idbGame.logs) ? idbGame.logs : [],
            crystals: sanitizeCrystals(idbGame.crystals),
            caughtFish: sanitizeCaughtFish(idbGame.caughtFish),
            foodInventory: sanitizeFoodInventory(idbGame.foodInventory),
            potionInventory: sanitizePotionInventory(idbGame.potionInventory),
            pantryInventory: sanitizePantryInventory(idbGame.pantryInventory),
            ownedToys: sanitizeOwnedToys(idbGame.ownedToys),
            warungLevel: sanitizeWarungLevel(idbGame.warungLevel),
            pangsitLevel: sanitizePangsitLevel(idbGame.pangsitLevel),
            unlockedSkins,
            activeSkin,
            unlockedHats,
            activeHat,
            pickaxeLevel: Math.round(safeNum(idbGame.pickaxeLevel, 1, 1, 5)),
            deepestFloor,
            claimedEvolutionRewards: Array.isArray(idbGame.claimedEvolutionRewards)
              ? idbGame.claimedEvolutionRewards.filter((n): n is number => typeof n === "number")
              : [],
            miningStamina: Math.round(
              safeNum(idbGame.miningStamina, MAX_MINING_STAMINA, 0, MAX_MINING_STAMINA)
            ),
            miningStaminaUpdatedAt: safeNum(idbGame.miningStaminaUpdatedAt, now, 0, now),
            mineFloor,
            mineTiles,
            mineResetCooldownUntil: safeNum(idbGame.mineResetCooldownUntil, 0, 0),
          });

          // Restore pet memories from database if available
          if (Array.isArray(idbGame.memories) && idbGame.memories.length > 0) {
            syncAndMergeMemories(idbGame.memories);
          }

          // Recalculate offline mining stamina regeneration
          useGameStore.getState().syncMiningStamina(now);
        }

        // 3. Load Preferences (app is permanently locked to Light mode)
        if (idbPrefs) {
          applyPreferencesToUIStore(idbPrefs);
        } else if (typeof document !== "undefined") {
          document.documentElement.classList.remove("dark");
        }

        // 4. Load Farm State (Dexie v2 with one-time legacy localStorage migration)
        const savedFarm = await db.farm.get("current");
        const rawFarm = savedFarm ?? readLegacyJson(LEGACY_FARM_KEY);
        if (rawFarm) {
          const cleanFarm = sanitizeFarmSnapshot(rawFarm);
          useFarmStore.setState(cleanFarm);
          if (!savedFarm) {
            await db.farm.put({ id: "current", ...cleanFarm });
          }
        }

        // 5. Load Journal State (Dexie v2 with one-time legacy localStorage migration)
        const savedJournal = await db.journal.get("current");
        const rawJournal = savedJournal ?? readLegacyJson(LEGACY_JOURNAL_KEY);
        if (rawJournal) {
          const cleanJournal = sanitizeJournalRecord(rawJournal);
          useJournalStore.setState({
            currentDate: cleanJournal.currentDate,
            dailyQuests: cleanJournal.dailyQuests,
            isAllClearClaimed: cleanJournal.isAllClearClaimed,
            careStreakCount: cleanJournal.careStreakCount ?? 0,
            lastCareDate: cleanJournal.lastCareDate ?? null,
            completedQuestIds: cleanJournal.dailyQuests.filter((q) => q.isClaimed).map((q) => q.id),
          });
          if (!savedJournal) {
            await db.journal.put(cleanJournal);
          }
        }

        // 6. Load Milestone State (Dexie v2 with one-time legacy localStorage migration)
        const savedMilestones = await db.milestones.get("current");
        const rawMilestones = savedMilestones ?? readLegacyJson(LEGACY_MILESTONE_KEY);
        if (rawMilestones) {
          const cleanMilestones = sanitizeMilestoneRecord(rawMilestones);
          useMilestoneStore.setState({
            localCounters: cleanMilestones.localCounters,
            partnerCounters: cleanMilestones.partnerCounters,
            claimedTierIds: cleanMilestones.claimedTierIds,
          });
          if (!savedMilestones) {
            await db.milestones.put(cleanMilestones);
          }
        }

        // 7. Load Personality State (Dexie v2 with one-time legacy localStorage migration)
        const savedPersonality = await db.personality.get("current");
        const rawPersonality = savedPersonality ?? readLegacyJson(LEGACY_PERSONALITY_KEY);
        if (rawPersonality) {
          const cleanPersonality = sanitizePersonalityRecord(rawPersonality);
          usePersonalityStore.setState({
            lastButterflyAt: cleanPersonality.lastButterflyAt,
            episodicMemory: cleanPersonality.episodicMemory,
          });
          if (!savedPersonality) {
            await db.personality.put(cleanPersonality);
          }
        }

        // 8. Load Cooking Inventory (Dexie v3 with one-time legacy localStorage migration)
        const savedCooking = await db.cooking.get("current");
        const rawCooking = savedCooking?.cookedInventory ?? readLegacyJson(LEGACY_COOKING_KEY);
        if (rawCooking !== null && rawCooking !== undefined) {
          useCookingStore.getState().hydrateCooking(rawCooking);
          if (!savedCooking) {
            await db.cooking.put({
              id: "current",
              cookedInventory: useCookingStore.getState().cookedInventory,
            });
          }
        }

        // 9. Load Visitor Trades (Dexie v3 with one-time legacy localStorage migration)
        const savedVisitorTrades = await db.visitorTrades.get("current");
        const rawVisitorTrades =
          savedVisitorTrades?.tradedDates ?? readLegacyJson(LEGACY_VISITOR_KEY);
        if (rawVisitorTrades !== null && rawVisitorTrades !== undefined) {
          useVisitorStore.getState().hydrateVisitorTrades(rawVisitorTrades);
          if (!savedVisitorTrades) {
            await db.visitorTrades.put({
              id: "current",
              tradedDates: useVisitorStore.getState().tradedDates,
            });
          }
        }

        // 10. Load Valley Orders (Dexie v3 with one-time legacy localStorage migration)
        const savedValleyOrders = await db.valleyOrders.get("current");
        const rawValleyOrders = savedValleyOrders ?? readLegacyJson(LEGACY_VALLEY_ORDERS_KEY);
        if (rawValleyOrders && typeof rawValleyOrders === "object") {
          useValleyOrderStore.getState().hydrateOrders(rawValleyOrders);
          if (!savedValleyOrders) {
            const cur = useValleyOrderStore.getState();
            await db.valleyOrders.put({
              id: "current",
              dateKey: cur.dateKey,
              orders: cur.orders,
              valleyPoints: cur.valleyPoints,
              completedOrdersTotal: cur.completedOrdersTotal,
            });
          }
        }

        // 11. Load Social & Daily Ritual State (Dexie v3 with one-time legacy localStorage migration)
        const savedSocialRitual = await db.socialRitual.get("current");
        const rawSocialRitual = savedSocialRitual ?? readLegacyJson(LEGACY_SOCIAL_RITUAL_KEY);
        if (rawSocialRitual && typeof rawSocialRitual === "object") {
          useSocialRitualStore.getState().hydrateSocialRitual(rawSocialRitual);
          if (!savedSocialRitual) {
            await db.socialRitual.put({
              id: "current",
              ...useSocialRitualStore.getState().getPersistedSnapshot(),
            });
          }
        }
      }

      // Mark hydration barrier as ready - only now can auto-save safely persist changes
      this.isHydrated = true;

      // Setup Auto-save watchers
      this.attachAutoSaveListeners();

      // Cloud sync: if local storage was empty, wait briefly for cloud recovery before rendering
      if (isSupabaseConfigured() && import.meta.env.MODE !== "test") {
        if (!hasLocalSave) {
          await Promise.race([
            this.syncCloudNow().catch(() => false),
            new Promise<void>((resolve) => setTimeout(resolve, 2800)),
          ]);
        } else {
          void this.syncCloudNow();
        }
      }
    } catch (err) {
      // Fail-safe: NEVER unlock auto-save when IndexedDB hydration failed,
      // otherwise default Level 1 state would overwrite the user's real save!
      this.isHydrated = false;
      this.hydrationFailed = true;
      this.lastHydrationError = err;
      this.initPromise = null;
      console.error("Gagal memuat database Juro; auto-save dikunci untuk mencegah reset data:", err);
    }
  }

  private buildLocalRecords(incrementRevision: boolean) {
    const pet = usePetStore.getState();
    const game = useGameStore.getState();
    const ui = useUIStore.getState();
    const farm = useFarmStore.getState();
    const journal = useJournalStore.getState();
    const milestones = useMilestoneStore.getState();
    const personality = usePersonalityStore.getState();
    const cooking = useCookingStore.getState();
    const visitor = useVisitorStore.getState();
    const valley = useValleyOrderStore.getState();

    if (incrementRevision && !this.isApplyingCloudSave) {
      this.saveRevision += 1;
    }

    const petRecord: PetSaveRecord = {
      id: "current",
      name: pet.name,
      level: pet.level,
      xp: pet.xp,
      xpToNextLevel: pet.xpToNextLevel,
      hunger: pet.hunger,
      energy: pet.energy,
      happiness: pet.happiness,
      cleanliness: pet.cleanliness,
      affection: pet.affection,
      lastPosition: pet.lastPosition,
      lastDaytimeSleepDate: pet.lastDaytimeSleepDate,
      lastUpdated: Date.now(),
    };

    const gameRecord: GameSaveRecord = {
      id: "current",
      coins: game.coins,
      logs: game.logs,
      unlockedCases: game.unlockedSkins,
      unlockedSkins: game.unlockedSkins,
      activeSkin: game.activeSkin,
      unlockedHats: game.unlockedHats,
      activeHat: game.activeHat,
      crystals: game.crystals,
      caughtFish: game.caughtFish,
      foodInventory: game.foodInventory,
      potionInventory: game.potionInventory,
      pantryInventory: game.pantryInventory,
      ownedToys: game.ownedToys,
      warungLevel: game.warungLevel,
      pangsitLevel: game.pangsitLevel,
      pickaxeLevel: game.pickaxeLevel,
      deepestFloor: game.deepestFloor,
      claimedEvolutionRewards: game.claimedEvolutionRewards,
      miningStamina: game.miningStamina,
      miningStaminaUpdatedAt: game.miningStaminaUpdatedAt,
      mineFloor: game.mineFloor,
      mineTiles: game.mineTiles,
      mineResetCooldownUntil: game.mineResetCooldownUntil,
      memories: getPetMemories(),
    };

    const prefRecord: PreferencesSaveRecord = {
      id: "current",
      theme: ui.theme,
      soundEnabled: ui.soundEnabled,
      masterVolume: ui.masterVolume,
      bgmVolume: ui.bgmVolume,
      sfxVolume: ui.sfxVolume,
      actionMenuStyle: ui.actionMenuStyle,
      hasSeenIntro: ui.hasSeenIntro,
      hasSeenValleyTour: ui.hasSeenValleyTour,
      saveRevision: this.saveRevision,
    };

    const farmRecord: FarmSaveRecord = {
      id: "current",
      plots: farm.plots,
      unlockedPlotCount: farm.unlockedPlotCount,
      seedInventory: farm.seedInventory,
      cropInventory: farm.cropInventory,
      stockWindowId: farm.stockWindowId,
      purchasedThisWindow: farm.purchasedThisWindow,
      floraLevel: farm.floraLevel,
    };

    const journalRecord: JournalSaveRecord = {
      id: "current",
      currentDate: journal.currentDate,
      dailyQuests: journal.dailyQuests,
      isAllClearClaimed: journal.isAllClearClaimed,
      careStreakCount: journal.careStreakCount,
      lastCareDate: journal.lastCareDate,
    };

    const milestoneRecord: MilestoneSaveRecord = {
      id: "current",
      localCounters: milestones.localCounters,
      partnerCounters: milestones.partnerCounters,
      claimedTierIds: milestones.claimedTierIds,
    };

    const personalityRecord: PersonalitySaveRecord = {
      id: "current",
      lastButterflyAt: personality.lastButterflyAt,
      episodicMemory: personality.episodicMemory,
    };

    const cookingRecord: CookingSaveRecord = {
      id: "current",
      cookedInventory: cooking.cookedInventory,
    };

    const visitorTradesRecord: VisitorTradesSaveRecord = {
      id: "current",
      tradedDates: visitor.tradedDates,
    };

    const valleyOrdersRecord: ValleyOrdersSaveRecord = {
      id: "current",
      dateKey: valley.dateKey,
      orders: valley.orders,
      valleyPoints: valley.valleyPoints,
      completedOrdersTotal: valley.completedOrdersTotal,
    };

    const socialRitualRecord: SocialRitualSaveRecord = {
      id: "current",
      ...useSocialRitualStore.getState().getPersistedSnapshot(),
    };

    return {
      petRecord,
      gameRecord,
      prefRecord,
      farmRecord,
      journalRecord,
      milestoneRecord,
      personalityRecord,
      cookingRecord,
      visitorTradesRecord,
      valleyOrdersRecord,
      socialRitualRecord,
    };
  }

  // Save current state to IndexedDB atomically and mirror synchronously
  async saveNow(options?: { immediateCloud?: boolean }): Promise<boolean> {
    // Critical barriers:
    // 1. Never overwrite persistent storage before hydration succeeds.
    // 2. Never overwrite persistent storage if hydration failed.
    if (!this.isHydrated || this.hydrationFailed) return false;

    try {
      const pet = usePetStore.getState();
      const game = useGameStore.getState();

      // Anti-reset guard: reject accidental HMR/default overwrite when DB or mirror holds higher progress
      if (!this.isExplicitReset) {
        const [existingPet, existingGame] = await Promise.all([
          db.pets.get("current"),
          db.game.get("current"),
        ]);
        const mirror = readRollingBackup();
        const looksLikeDefaultReset =
          pet.level === 1 &&
          pet.xp <= 35 &&
          game.coins === 50 &&
          (game.warungLevel ?? 1) === 1 &&
          (game.pangsitLevel ?? 1) === 1;
        const dbHasRealProgress =
          (existingPet && (existingPet.level >= 2 || existingPet.xp > 35)) ||
          (existingGame &&
            (existingGame.coins !== 50 ||
              (existingGame.warungLevel ?? 1) > 1 ||
              (existingGame.pangsitLevel ?? 1) > 1 ||
              (existingGame.deepestFloor ?? 1) > 1)) ||
          Boolean(
            mirror &&
              ((mirror.pet?.level ?? 1) >= 2 ||
                (mirror.pet?.xp ?? 0) > 35 ||
                (mirror.game?.coins ?? 50) !== 50 ||
                (mirror.game?.warungLevel ?? 1) > 1 ||
                (mirror.game?.pangsitLevel ?? 1) > 1)
          );

        if (looksLikeDefaultReset && dbHasRealProgress) {
          console.warn(
            "Menahan penyimpanan otomatis karena state menyerupai default reset sementara database menyimpan progres lebih tinggi."
          );
          return false;
        }
      }

      if (pet.level > this.highestKnownLevel) {
        this.highestKnownLevel = pet.level;
      }

      const records = this.buildLocalRecords(true);

      // Single atomic IndexedDB transaction so partial writes can never corrupt save state
      await db.transaction(
        "rw",
        [
          db.pets,
          db.game,
          db.preferences,
          db.farm,
          db.journal,
          db.milestones,
          db.personality,
          db.cooking,
          db.visitorTrades,
          db.valleyOrders,
          db.socialRitual,
        ],
        async () => {
          await db.pets.put(records.petRecord);
          await db.game.put(records.gameRecord);
          await db.preferences.put(records.prefRecord);
          await db.farm.put(records.farmRecord);
          await db.journal.put(records.journalRecord);
          await db.milestones.put(records.milestoneRecord);
          await db.personality.put(records.personalityRecord);
          await db.cooking.put(records.cookingRecord);
          await db.visitorTrades.put(records.visitorTradesRecord);
          await db.valleyOrders.put(records.valleyOrdersRecord);
          await db.socialRitual.put(records.socialRitualRecord);
        }
      );

      // Synchronously mirror full save snapshot to localStorage for instant crash/reload durability
      if (!this.isExplicitReset) {
        writeRollingBackup({
          savedAt: records.petRecord.lastUpdated,
          saveRevision: this.saveRevision,
          pet: records.petRecord,
          game: records.gameRecord,
          preferences: records.prefRecord,
          farm: records.farmRecord,
          journal: records.journalRecord,
          milestones: records.milestoneRecord,
          personality: records.personalityRecord,
          cooking: records.cookingRecord.cookedInventory,
          visitorTrades: records.visitorTradesRecord.tradedDates,
          valleyOrders: records.valleyOrdersRecord,
          socialRitual: records.socialRitualRecord,
        });
      }

      if (
        !this.isExplicitReset &&
        !this.isApplyingCloudSave &&
        isSupabaseConfigured() &&
        import.meta.env.MODE !== "test"
      ) {
        if (options?.immediateCloud) {
          if (this.cloudSaveTimeout) {
            clearTimeout(this.cloudSaveTimeout);
            this.cloudSaveTimeout = null;
          }
          void this.pushLocalToCloud(false);
        } else {
          this.scheduleCloudPush();
        }
      }
      return true;
    } catch (err) {
      console.error("Gagal menyimpan progress Juro ke IndexedDB:", err);
      return false;
    }
  }

  private async buildCloudPayload(): Promise<CloudSavePayload> {
    const [
      pet,
      game,
      preferences,
      farm,
      journal,
      milestones,
      personality,
      cookingRec,
      visitorRec,
      valleyRec,
      socialRec,
    ] = await Promise.all([
      db.pets.get("current"),
      db.game.get("current"),
      db.preferences.get("current"),
      db.farm.get("current"),
      db.journal.get("current"),
      db.milestones.get("current"),
      db.personality.get("current"),
      db.cooking.get("current"),
      db.visitorTrades.get("current"),
      db.valleyOrders.get("current"),
      db.socialRitual.get("current"),
    ]);

    const petObj = (pet ?? usePetStore.getState()) as unknown as Record<string, unknown>;
    const clientUpdatedMs =
      typeof petObj.lastUpdated === "number" && Number.isFinite(petObj.lastUpdated)
        ? petObj.lastUpdated
        : Date.now();

    return {
      schema_version: 3,
      pet: (pet ?? {}) as unknown as Record<string, unknown>,
      game: (game ?? {}) as unknown as Record<string, unknown>,
      preferences: (preferences ?? { theme: "light", soundEnabled: true }) as unknown as Record<
        string,
        unknown
      >,
      farm: (farm ?? {}) as unknown as Record<string, unknown>,
      journal: (journal ?? {}) as unknown as Record<string, unknown>,
      milestones: (milestones ?? {}) as unknown as Record<string, unknown>,
      personality: (personality ?? {}) as unknown as Record<string, unknown>,
      cooking: (cookingRec?.cookedInventory ?? useCookingStore.getState().cookedInventory) as Record<
        string,
        unknown
      >,
      visitor_trades: visitorRec?.tradedDates ?? useVisitorStore.getState().tradedDates,
      valley_orders: (valleyRec ?? {
        dateKey: useValleyOrderStore.getState().dateKey,
        orders: useValleyOrderStore.getState().orders,
        valleyPoints: useValleyOrderStore.getState().valleyPoints,
        completedOrdersTotal: useValleyOrderStore.getState().completedOrdersTotal,
      }) as unknown as Record<string, unknown>,
      social_ritual: (socialRec ??
        useSocialRitualStore.getState().getPersistedSnapshot()) as unknown as Record<string, unknown>,
      client_updated_at: new Date(clientUpdatedMs).toISOString(),
    };
  }

  private scheduleCloudPush(): void {
    if (this.cloudSaveTimeout) {
      clearTimeout(this.cloudSaveTimeout);
    }
    this.cloudSaveTimeout = setTimeout(() => {
      this.cloudSaveTimeout = null;
      void this.pushLocalToCloud(false);
    }, 1200);
  }

  private async pushLocalToCloud(forceOverwrite = false): Promise<boolean> {
    if (!this.isHydrated || this.hydrationFailed) return false;
    const userId = await ensureCloudSession();
    if (!userId) return false;
    const payload = await this.buildCloudPayload();
    return pushCloudSave(userId, payload, { forceOverwrite });
  }

  public async syncCloudNow(): Promise<boolean> {
    if (!isSupabaseConfigured()) return false;
    const userId = await ensureCloudSession();
    if (!userId) return false;

    const revAtStart = this.saveRevision;

    const [localPet, localGame, localPrefs, cloudSave] = await Promise.all([
      db.pets.get("current"),
      db.game.get("current"),
      db.preferences.get("current"),
      pullCloudSave(userId),
    ]);

    if (!cloudSave) {
      const payload = await this.buildCloudPayload();
      return pushCloudSave(userId, payload);
    }

    const localUpdatedMs = safeNum(localPet?.lastUpdated, 0, 0);
    const localRev = Math.max(this.saveRevision, extractSaveRevision(localPrefs));
    const cloudRev = extractSaveRevision(cloudSave.preferences);

    // If local state mutated while pullCloudSave was in flight, never overwrite it with cloud data
    if (this.saveRevision > revAtStart) {
      const bumpedRev = Math.max(this.saveRevision, cloudRev + 1);
      this.saveRevision = bumpedRev;
      const latestPrefs = await db.preferences.get("current");
      if (latestPrefs) {
        await db.preferences.put({ ...latestPrefs, saveRevision: bumpedRev });
      }
      this.flushMirrorSync();
      const payload = await this.buildCloudPayload();
      return pushCloudSave(userId, payload);
    }

    if (shouldCloudOverrideLocal(localPet, localGame, localUpdatedMs, cloudSave, localRev)) {
      this.isApplyingCloudSave = true;
      try {
        const importPayload = JSON.stringify({
          version: cloudSave.schema_version,
          exportedAt: Date.parse(cloudSave.client_updated_at) || Date.now(),
          pet: cloudSave.pet,
          game: cloudSave.game,
          preferences: cloudSave.preferences,
          farm: cloudSave.farm,
          journal: cloudSave.journal,
          milestones: cloudSave.milestones,
          personality: cloudSave.personality,
          cooking: cloudSave.cooking,
          visitorTrades: cloudSave.visitor_trades,
          valleyOrders: cloudSave.valley_orders,
          socialRitual: cloudSave.social_ritual,
        });
        const ok = await this.importSaveFile(importPayload);
        if (ok) {
          this.saveRevision = Math.max(this.saveRevision, cloudRev);
          this.isHydrated = true;
          this.hydrationFailed = false;
          this.flushMirrorSync();
          this.attachAutoSaveListeners();
        }
        return ok;
      } finally {
        this.isApplyingCloudSave = false;
      }
    }

    this.saveRevision = Math.max(this.saveRevision, localRev, cloudRev);
    const payload = await this.buildCloudPayload();
    return pushCloudSave(userId, payload);
  }

  // Debounced auto-save (triggers 650ms after user actions settle)
  triggerDebouncedSave() {
    if (!this.isHydrated || this.hydrationFailed) return;

    if (this.saveTimeout) {
      clearTimeout(this.saveTimeout);
    }
    this.saveTimeout = setTimeout(() => {
      this.saveTimeout = null;
      void this.saveNow();
    }, 650);
  }

  private attachAutoSaveListeners() {
    this.detachListeners();

    // Watch store changes (stored for clean HMR teardown)
    this.cleanupListeners.push(usePetStore.subscribe(() => this.triggerDebouncedSave()));
    this.cleanupListeners.push(useGameStore.subscribe(() => this.triggerDebouncedSave()));
    this.cleanupListeners.push(useFarmStore.subscribe(() => this.triggerDebouncedSave()));
    this.cleanupListeners.push(useJournalStore.subscribe(() => this.triggerDebouncedSave()));
    this.cleanupListeners.push(useMilestoneStore.subscribe(() => this.triggerDebouncedSave()));
    this.cleanupListeners.push(usePersonalityStore.subscribe(() => this.triggerDebouncedSave()));
    this.cleanupListeners.push(useCookingStore.subscribe(() => this.triggerDebouncedSave()));
    this.cleanupListeners.push(useVisitorStore.subscribe(() => this.triggerDebouncedSave()));
    this.cleanupListeners.push(useValleyOrderStore.subscribe(() => this.triggerDebouncedSave()));
    this.cleanupListeners.push(useSocialRitualStore.subscribe(() => this.triggerDebouncedSave()));
    this.cleanupListeners.push(
      useUIStore.subscribe((state, prev) => {
        if (
          state.theme !== prev.theme ||
          state.soundEnabled !== prev.soundEnabled ||
          state.masterVolume !== prev.masterVolume ||
          state.bgmVolume !== prev.bgmVolume ||
          state.sfxVolume !== prev.sfxVolume ||
          state.actionMenuStyle !== prev.actionMenuStyle ||
          state.hasSeenIntro !== prev.hasSeenIntro ||
          state.hasSeenValleyTour !== prev.hasSeenValleyTour
        ) {
          this.triggerDebouncedSave();
        }
      })
    );

    // Keep pairing caregiver name automatically aligned with Supabase unique display name
    // without overwriting a locally entered onboarding name with an unclaimed placeholder
    this.cleanupListeners.push(
      subscribeCloudAccount((cloud) => {
        const cleanCloudName = cloud.displayName.trim();
        if (!cleanCloudName) return;
        const currentLocalName = useCaregiverStore.getState().myProfile?.name?.trim() ?? "";
        if (!cloud.displayNameClaimed && currentLocalName !== "") return;
        if (currentLocalName !== cleanCloudName) {
          useCaregiverStore.getState().setProfile(cleanCloudName);
        }
      })
    );

    // Flush synchronously to mirror and immediately to IndexedDB + Cloud on tab hide / unload
    if (typeof window !== "undefined") {
      const flushAll = () => {
        this.flushMirrorSync();
        void this.saveNow({ immediateCloud: true });
      };
      const onVisibility = () => {
        if (document.visibilityState === "hidden") {
          flushAll();
        }
      };
      const onPageHide = () => {
        flushAll();
      };
      const onBeforeUnload = () => {
        this.flushMirrorSync();
        void this.saveNow({ immediateCloud: true });
      };
      const onOnline = () => {
        if (isSupabaseConfigured() && import.meta.env.MODE !== "test") {
          void this.syncCloudNow();
        }
      };
      window.addEventListener("visibilitychange", onVisibility);
      window.addEventListener("pagehide", onPageHide);
      window.addEventListener("beforeunload", onBeforeUnload);
      window.addEventListener("online", onOnline);
      this.cleanupListeners.push(() => window.removeEventListener("visibilitychange", onVisibility));
      this.cleanupListeners.push(() => window.removeEventListener("pagehide", onPageHide));
      this.cleanupListeners.push(() => window.removeEventListener("beforeunload", onBeforeUnload));
      this.cleanupListeners.push(() => window.removeEventListener("online", onOnline));
    }
  }

  // Export full save file as JSON (v2 includes farm, journal, milestones, personality)
  async exportSaveFile(): Promise<string> {
    if (!this.hydrationFailed) {
      this.isHydrated = true;
      await this.saveNow();
    }
    const [
      pet,
      game,
      preferences,
      farm,
      journal,
      milestones,
      personality,
      cookingRec,
      visitorRec,
      valleyRec,
      socialRec,
    ] = await Promise.all([
      db.pets.get("current"),
      db.game.get("current"),
      db.preferences.get("current"),
      db.farm.get("current"),
      db.journal.get("current"),
      db.milestones.get("current"),
      db.personality.get("current"),
      db.cooking.get("current"),
      db.visitorTrades.get("current"),
      db.valleyOrders.get("current"),
      db.socialRitual.get("current"),
    ]);

    const payload = {
      version: 3,
      exportedAt: Date.now(),
      pet,
      game,
      preferences,
      farm,
      journal,
      milestones,
      personality,
      cooking: cookingRec?.cookedInventory ?? useCookingStore.getState().cookedInventory,
      visitorTrades: visitorRec?.tradedDates ?? useVisitorStore.getState().tradedDates,
      valleyOrders: valleyRec
        ? {
            dateKey: valleyRec.dateKey,
            orders: valleyRec.orders,
            valleyPoints: valleyRec.valleyPoints,
            completedOrdersTotal: valleyRec.completedOrdersTotal,
          }
        : {
            dateKey: useValleyOrderStore.getState().dateKey,
            orders: useValleyOrderStore.getState().orders,
            valleyPoints: useValleyOrderStore.getState().valleyPoints,
            completedOrdersTotal: useValleyOrderStore.getState().completedOrdersTotal,
          },
      socialRitual: socialRec
        ? {
            dateKey: socialRec.dateKey,
            completedSteps: socialRec.completedSteps,
            wishCompleted: socialRec.wishCompleted,
            allStepsBonusGranted: socialRec.allStepsBonusGranted,
            ritualStreak: socialRec.ritualStreak,
            lastFullRitualDate: socialRec.lastFullRitualDate,
            completedNpcRequests: socialRec.completedNpcRequests,
            visitorAffinity: socialRec.visitorAffinity,
          }
        : useSocialRitualStore.getState().getPersistedSnapshot(),
    };

    return JSON.stringify(payload, null, 2);
  }

  // Import and restore save file from JSON
  async importSaveFile(jsonString: string): Promise<boolean> {
    try {
      this.isHydrated = true;
      const data = JSON.parse(jsonString);
      if (!data || !data.pet) return false;

      if (data.pet) {
        const rawPos = data.pet.lastPosition;
        const safeLastPos =
          rawPos &&
          typeof rawPos === "object" &&
          typeof rawPos.x === "number" &&
          Number.isFinite(rawPos.x) &&
          typeof rawPos.y === "number" &&
          Number.isFinite(rawPos.y) &&
          typeof rawPos.z === "number" &&
          Number.isFinite(rawPos.z)
            ? { x: rawPos.x, y: rawPos.y, z: rawPos.z }
            : undefined;
        const sanitizedPet: PetSaveRecord = {
          id: "current",
          name: typeof data.pet.name === "string" && data.pet.name.trim() ? data.pet.name.trim() : "Juro",
          level: Math.round(safeNum(data.pet.level, 1, 1)),
          xp: Math.round(safeNum(data.pet.xp, 0, 0)),
          xpToNextLevel: Math.round(safeNum(data.pet.xpToNextLevel, 100, 10)),
          hunger: safeNum(data.pet.hunger, 80, 0, 100),
          energy: safeNum(data.pet.energy, 70, 0, 100),
          happiness: safeNum(data.pet.happiness, 90, 0, 100),
          cleanliness: safeNum(data.pet.cleanliness, 85, 0, 100),
          affection: safeNum(data.pet.affection, 50, 0, 100),
          lastPosition: safeLastPos,
          lastDaytimeSleepDate:
            typeof data.pet.lastDaytimeSleepDate === "string"
              ? data.pet.lastDaytimeSleepDate
              : null,
          lastUpdated: safeNum(data.pet.lastUpdated, Date.now(), 0, Date.now()),
        };
        await db.pets.put(sanitizedPet);
        usePetStore.setState({
          name: sanitizedPet.name,
          level: sanitizedPet.level,
          xp: sanitizedPet.xp,
          xpToNextLevel: sanitizedPet.xpToNextLevel,
          hunger: sanitizedPet.hunger,
          energy: sanitizedPet.energy,
          happiness: sanitizedPet.happiness,
          cleanliness: sanitizedPet.cleanliness,
          affection: sanitizedPet.affection,
          lastPosition: sanitizedPet.lastPosition,
          lastDaytimeSleepDate: sanitizedPet.lastDaytimeSleepDate ?? null,
          lastUpdated: sanitizedPet.lastUpdated,
        });
      }

      if (data.game) {
        const rawSkins = data.game.unlockedSkins ?? data.game.unlockedCases;
        const unlockedSkins = sanitizeUnlockedSkins(rawSkins);
        const activeSkin =
          typeof data.game.activeSkin === "string" && unlockedSkins.includes(data.game.activeSkin)
            ? data.game.activeSkin
            : "classic-orange";

        const activeSkinObj = SKIN_CATALOG.find((s) => s.id === activeSkin);
        const unlockedHats = sanitizeUnlockedHats(data.game.unlockedHats);
        const activeHat =
          !activeSkinObj?.hidesHat &&
          typeof data.game.activeHat === "string" &&
          unlockedHats.includes(data.game.activeHat)
            ? data.game.activeHat
            : "hat-none";

        const deepestFloor = Math.round(safeNum(data.game.deepestFloor, 1, 1));
        const mineFloor = Math.round(safeNum(data.game.mineFloor, 1, 1, deepestFloor));
        const mineTiles = isValidMineBoard(data.game.mineTiles)
          ? data.game.mineTiles
          : generateMineFloor(mineFloor);
        const now = Date.now();

        const sanitizedGame: GameSaveRecord = {
          id: "current",
          coins: Math.round(safeNum(data.game.coins, 50, 0)),
          logs: Array.isArray(data.game.logs) ? data.game.logs : [],
          unlockedCases: unlockedSkins,
          unlockedSkins,
          activeSkin,
          unlockedHats,
          activeHat,
          crystals: sanitizeCrystals(data.game.crystals),
          caughtFish: sanitizeCaughtFish(data.game.caughtFish),
          foodInventory: sanitizeFoodInventory(data.game.foodInventory),
          potionInventory: sanitizePotionInventory(data.game.potionInventory),
          pantryInventory: sanitizePantryInventory(data.game.pantryInventory),
          ownedToys: sanitizeOwnedToys(data.game.ownedToys),
          warungLevel: sanitizeWarungLevel(data.game.warungLevel),
          pangsitLevel: sanitizePangsitLevel(data.game.pangsitLevel),
          pickaxeLevel: Math.round(safeNum(data.game.pickaxeLevel, 1, 1, 5)),
          deepestFloor,
          claimedEvolutionRewards: Array.isArray(data.game.claimedEvolutionRewards)
            ? Array.from(
                new Set(
                  data.game.claimedEvolutionRewards.filter(
                    (n: unknown): n is number => typeof n === "number" && Number.isFinite(n)
                  )
                )
              )
            : [],
          miningStamina: Math.round(
            safeNum(data.game.miningStamina, MAX_MINING_STAMINA, 0, MAX_MINING_STAMINA)
          ),
          miningStaminaUpdatedAt: safeNum(data.game.miningStaminaUpdatedAt, now, 0, now),
          mineFloor,
          mineTiles,
          mineResetCooldownUntil: safeNum(data.game.mineResetCooldownUntil, 0, 0),
          memories: Array.isArray(data.game.memories) ? data.game.memories : getPetMemories(),
        };

        await db.game.put(sanitizedGame);
        if (Array.isArray(data.game.memories)) {
          setPetMemories(data.game.memories);
        }
        useGameStore.setState({
          coins: sanitizedGame.coins,
          logs: sanitizedGame.logs,
          crystals: sanitizedGame.crystals!,
          caughtFish: sanitizedGame.caughtFish!,
          foodInventory: sanitizedGame.foodInventory!,
          potionInventory: sanitizedGame.potionInventory!,
          pantryInventory: sanitizedGame.pantryInventory!,
          ownedToys: sanitizedGame.ownedToys!,
          warungLevel: sanitizeWarungLevel(sanitizedGame.warungLevel),
          pangsitLevel: sanitizePangsitLevel(sanitizedGame.pangsitLevel),
          unlockedSkins,
          activeSkin,
          unlockedHats,
          activeHat,
          pickaxeLevel: sanitizedGame.pickaxeLevel!,
          deepestFloor: sanitizedGame.deepestFloor!,
          claimedEvolutionRewards: sanitizedGame.claimedEvolutionRewards!,
          miningStamina: sanitizedGame.miningStamina!,
          miningStaminaUpdatedAt: sanitizedGame.miningStaminaUpdatedAt!,
          mineFloor: sanitizedGame.mineFloor!,
          mineTiles: sanitizedGame.mineTiles!,
          mineResetCooldownUntil: sanitizedGame.mineResetCooldownUntil!,
        });
      }

      if (data.preferences && typeof data.preferences === "object") {
        const importedRev = extractSaveRevision(data.preferences);
        if (importedRev > this.saveRevision) {
          this.saveRevision = importedRev;
        }
        const sanitizedPrefs: PreferencesSaveRecord = {
          id: "current",
          theme: "light",
          soundEnabled:
            typeof data.preferences.soundEnabled === "boolean"
              ? data.preferences.soundEnabled
              : true,
          masterVolume:
            typeof data.preferences.masterVolume === "number"
              ? data.preferences.masterVolume
              : undefined,
          bgmVolume:
            typeof data.preferences.bgmVolume === "number"
              ? data.preferences.bgmVolume
              : undefined,
          sfxVolume:
            typeof data.preferences.sfxVolume === "number"
              ? data.preferences.sfxVolume
              : undefined,
          actionMenuStyle:
            data.preferences.actionMenuStyle === "floating" ||
            data.preferences.actionMenuStyle === "dock"
              ? data.preferences.actionMenuStyle
              : undefined,
          hasSeenIntro:
            typeof data.preferences.hasSeenIntro === "boolean"
              ? data.preferences.hasSeenIntro
              : undefined,
          hasSeenValleyTour:
            typeof data.preferences.hasSeenValleyTour === "boolean"
              ? data.preferences.hasSeenValleyTour
              : undefined,
          saveRevision: this.saveRevision,
        };

        await db.preferences.put(sanitizedPrefs);
        applyPreferencesToUIStore(sanitizedPrefs);
      }

      if (data.farm && typeof data.farm === "object") {
        const cleanFarm = sanitizeFarmSnapshot(data.farm);
        await db.farm.put({ id: "current", ...cleanFarm });
        useFarmStore.setState(cleanFarm);
      }

      if (data.journal && typeof data.journal === "object") {
        const cleanJournal = sanitizeJournalRecord(data.journal);
        await db.journal.put(cleanJournal);
        useJournalStore.setState({
          currentDate: cleanJournal.currentDate,
          dailyQuests: cleanJournal.dailyQuests,
          isAllClearClaimed: cleanJournal.isAllClearClaimed,
          careStreakCount: cleanJournal.careStreakCount ?? 0,
          lastCareDate: cleanJournal.lastCareDate ?? null,
          completedQuestIds: cleanJournal.dailyQuests.filter((q) => q.isClaimed).map((q) => q.id),
        });
      }

      if (data.milestones && typeof data.milestones === "object") {
        const cleanMilestones = sanitizeMilestoneRecord(data.milestones);
        await db.milestones.put(cleanMilestones);
        useMilestoneStore.setState({
          localCounters: cleanMilestones.localCounters,
          partnerCounters: cleanMilestones.partnerCounters,
          claimedTierIds: cleanMilestones.claimedTierIds,
        });
      }

      if (data.personality && typeof data.personality === "object") {
        const cleanPersonality = sanitizePersonalityRecord(data.personality);
        await db.personality.put(cleanPersonality);
        usePersonalityStore.setState({
          lastButterflyAt: cleanPersonality.lastButterflyAt,
          episodicMemory: cleanPersonality.episodicMemory,
        });
      }

      if (data.cooking !== undefined) {
        useCookingStore.getState().hydrateCooking(data.cooking);
        await db.cooking.put({
          id: "current",
          cookedInventory: useCookingStore.getState().cookedInventory,
        });
      }

      if (data.visitorTrades !== undefined) {
        useVisitorStore.getState().hydrateVisitorTrades(data.visitorTrades);
        await db.visitorTrades.put({
          id: "current",
          tradedDates: useVisitorStore.getState().tradedDates,
        });
      }

      if (data.valleyOrders && typeof data.valleyOrders === "object") {
        useValleyOrderStore.getState().hydrateOrders(data.valleyOrders);
        const cur = useValleyOrderStore.getState();
        await db.valleyOrders.put({
          id: "current",
          dateKey: cur.dateKey,
          orders: cur.orders,
          valleyPoints: cur.valleyPoints,
          completedOrdersTotal: cur.completedOrdersTotal,
        });
      }

      if (data.socialRitual && typeof data.socialRitual === "object") {
        useSocialRitualStore.getState().hydrateSocialRitual(data.socialRitual);
        await db.socialRitual.put({
          id: "current",
          ...useSocialRitualStore.getState().getPersistedSnapshot(),
        });
      }

      return true;
    } catch {
      return false;
    }
  }

  public getAutoBackupInfo(): AutoBackupInfo | null {
    const backup = readRollingBackup();
    if (!backup) return null;
    return {
      savedAt: safeNum(backup.savedAt, Date.now(), 0),
      petName:
        typeof backup.pet?.name === "string" && backup.pet.name.trim()
          ? backup.pet.name.trim()
          : "Juro",
      level: Math.round(safeNum(backup.pet?.level, 1, 1)),
      coins: Math.round(safeNum(backup.game?.coins, 50, 0)),
    };
  }

  public async restoreFromAutoBackup(): Promise<boolean> {
    const backup = readRollingBackup();
    if (!backup) return false;
    this.isExplicitReset = true;
    try {
      const ok = await this.importSaveFile(JSON.stringify(backup));
      if (ok) {
        this.hydrationFailed = false;
        this.lastHydrationError = null;
        this.isHydrated = true;
        this.attachAutoSaveListeners();
      }
      return ok;
    } finally {
      this.isExplicitReset = false;
    }
  }

  // Reset all local database records
  async resetAll(): Promise<void> {
    await Promise.all([
      db.pets.clear(),
      db.game.clear(),
      db.preferences.clear(),
      db.farm.clear(),
      db.journal.clear(),
      db.milestones.clear(),
      db.personality.clear(),
      db.cooking.clear(),
      db.visitorTrades.clear(),
      db.valleyOrders.clear(),
      db.socialRitual.clear(),
    ]);
    usePetStore.setState({
      name: "Juro",
      level: 1,
      xp: 0,
      xpToNextLevel: 100,
      hunger: 80,
      energy: 70,
      happiness: 90,
      cleanliness: 85,
      affection: 50,
      currentState: "idle",
      currentFoodBeingEaten: null,
      currentToyBeingPlayed: null,
      lastPosition: undefined,
      lastDaytimeSleepDate: null,
      lastUpdated: Date.now(),
      recentlyLeveledUp: false,
      pendingEvolutionAlert: null,
      fullBellyAnimUntil: 0,
      sugarRushUntil: 0,
      junkBloatUntil: 0,
      junkBloatIntensity: 0,
    });
    useGameStore.setState({
      coins: 50,
      logs: [],
      crystals: { ...DEFAULT_CRYSTALS },
      caughtFish: {},
      foodInventory: { ...DEFAULT_FOOD_INVENTORY },
      potionInventory: { ...DEFAULT_POTION_INVENTORY },
      pantryInventory: { ...DEFAULT_PANTRY_INVENTORY },
      ownedToys: [...DEFAULT_OWNED_TOYS],
      warungLevel: 1,
      pangsitLevel: 1,
      unlockedSkins: [...DEFAULT_UNLOCKED_SKINS],
      activeSkin: "classic-orange",
      unlockedHats: [...DEFAULT_UNLOCKED_HATS],
      activeHat: "hat-none",
      pickaxeLevel: 1,
      deepestFloor: 1,
      claimedEvolutionRewards: [],
      miningStamina: MAX_MINING_STAMINA,
      miningStaminaUpdatedAt: Date.now(),
      mineFloor: 1,
      mineTiles: generateMineFloor(1),
      mineResetCooldownUntil: 0,
    });
    useFarmStore.getState().resetFarm();
    useJournalStore.getState().resetJournalProgress();
    useMilestoneStore.getState().resetMilestones();
    usePersonalityStore.getState().resetPersonality();
    useCookingStore.getState().resetCooking();
    useVisitorStore.getState().resetVisitorTrades();
    useValleyOrderStore.getState().resetOrders();
    useSocialRitualStore.getState().resetSocialRitual();
    clearLegacyKeys();
    clearRollingBackup();
    setPetMemories([]);
    clearChatHistory();
    useUIStore.getState().resetIntro();
    useCaregiverStore.getState().resetProfile();
    this.highestKnownLevel = 1;
    this.hydrationFailed = false;
    this.isHydrated = true;
    this.isExplicitReset = true;
    try {
      await this.saveNow();
      if (isSupabaseConfigured() && import.meta.env.MODE !== "test") {
        await this.pushLocalToCloud(true);
      }
    } finally {
      this.isExplicitReset = false;
    }
  }
}

const globalScope = globalThis as unknown as {
  __JURO_PERSISTENCE_SINGLETON__?: PersistenceService;
};

export const persistenceService =
  globalScope.__JURO_PERSISTENCE_SINGLETON__ ??
  (globalScope.__JURO_PERSISTENCE_SINGLETON__ = new PersistenceService());

// Re-bind store listeners seamlessly after Vite HMR so edited modules never stop auto-saving
persistenceService.rebindListenersAfterHmr();

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    persistenceService.flushMirrorSync();
    persistenceService.detachListeners();
  });
}
