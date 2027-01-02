import { db } from "./db";
import { usePetStore } from "../stores/petStore";
import { useGameStore } from "../stores/gameStore";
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
import { notificationService } from "./notificationService";
import {
  safeNum,
  sanitizeFarmSnapshot,
  sanitizeJournalRecord,
  sanitizeMilestoneRecord,
  sanitizePersonalityRecord,
} from "../domain/validators/saveSanitizers";
import { sanitizeWarungLevel } from "../domain/economy/warungUpgrades";
import { sanitizePangsitLevel } from "../data/pangsitUpgradeCatalog";
import { SKIN_CATALOG } from "../data/economyCatalog";
import {
  MAX_MINING_STAMINA,
  generateMineFloor,
  isValidMineBoard,
} from "../engine/mining/mineGenerator";
import { syncAndMergeMemories } from "./petMemoryService";
import {
  didLastCloudPullFail,
  ensureCloudSession,
  extractSaveRevision,
  pullCloudSave,
  pushCloudSave,
  shouldCloudOverrideLocal,
  subscribeCloudAccount,
  wasLastCloudPushRejectedStale,
  type CloudSavePayload,
} from "./supabase/cloudSaveService";
import { isSupabaseConfigured } from "./supabase/supabaseClient";
import {
  LEGACY_COOKING_KEY,
  LEGACY_FARM_KEY,
  LEGACY_JOURNAL_KEY,
  LEGACY_MILESTONE_KEY,
  LEGACY_PERSONALITY_KEY,
  LEGACY_SOCIAL_RITUAL_KEY,
  LEGACY_VALLEY_ORDERS_KEY,
  LEGACY_VISITOR_KEY,
  getAutoBackupInfoFromStorage,
  readLegacyJson,
  readRollingBackup,
  writeRollingBackup,
  type AutoBackupInfo,
} from "./persistence/rollingBackup";
import {
  applyPreferencesToUIStore,
  sanitizeCaughtFish,
  sanitizeCrystals,
  sanitizeFoodInventory,
  sanitizeLastPosition,
  sanitizeOwnedToys,
  sanitizePantryInventory,
  sanitizePotionInventory,
  sanitizeUnlockedHats,
  sanitizeUnlockedSkins,
} from "./persistence/saveRecordSanitizers";
import { buildLocalSaveRecords, resetAllLocalStores } from "./persistence/storeSnapshot";
import { buildExportSaveJson, importSaveJson } from "./persistence/saveTransfer";
import { isRemoteCoopSyncSuppressed } from "../core/sync/coopSaveGuard";

export type { AutoBackupInfo };
export { sanitizeCaughtFish };

class PersistenceService {
  private saveTimeout: ReturnType<typeof setTimeout> | null = null;
  private cloudSaveTimeout: ReturnType<typeof setTimeout> | null = null;
  private cloudRetryTimeout: ReturnType<typeof setTimeout> | null = null;
  private cloudRetryAttempt = 0;
  private hasPendingCloudPush = false;
  private pendingForceCloudOverwrite = false;
  private initialCloudRecoveryPending = false;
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

  private countTotalCrystals(crystals?: Partial<Record<string, number>>): number {
    if (!crystals) return 0;
    let total = 0;
    for (const qty of Object.values(crystals)) {
      if (typeof qty === "number" && Number.isFinite(qty) && qty > 0) {
        total += qty;
      }
    }
    return total;
  }

  public flushMirrorSync(): void {
    if (!this.isHydrated || this.hydrationFailed || this.isExplicitReset) return;
    const records = this.buildLocalRecords(false);
    const existingMirror = readRollingBackup();

    const petLooksDefault = records.petRecord.level === 1 && records.petRecord.xp <= 35;
    const mirrorPetHasProgress = Boolean(
      existingMirror &&
        ((existingMirror.pet?.level ?? 1) >= 2 || (existingMirror.pet?.xp ?? 0) > 35)
    );

    const gameLooksDefault =
      records.gameRecord.coins === 50 &&
      (records.gameRecord.warungLevel ?? 1) === 1 &&
      (records.gameRecord.pangsitLevel ?? 1) === 1 &&
      (records.gameRecord.deepestFloor ?? 1) === 1 &&
      this.countTotalCrystals(records.gameRecord.crystals) === 0;
    const mirrorGameHasProgress = Boolean(
      existingMirror &&
        ((existingMirror.game?.coins ?? 50) !== 50 ||
          (existingMirror.game?.warungLevel ?? 1) > 1 ||
          (existingMirror.game?.pangsitLevel ?? 1) > 1 ||
          (existingMirror.game?.deepestFloor ?? 1) > 1 ||
          this.countTotalCrystals(existingMirror.game?.crystals) > 0)
    );

    if ((petLooksDefault && mirrorPetHasProgress) || (gameLooksDefault && mirrorGameHasProgress)) {
      return;
    }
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
    if (this.cloudRetryTimeout) {
      clearTimeout(this.cloudRetryTimeout);
      this.cloudRetryTimeout = null;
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

      // Cloud sync: if local storage was empty, hold cloud pushes until initial recovery finishes
      if (isSupabaseConfigured() && import.meta.env.MODE !== "test") {
        if (!hasLocalSave) {
          this.initialCloudRecoveryPending = true;
          const recoveryPromise = this.syncCloudNow()
            .catch(() => false)
            .finally(() => {
              this.initialCloudRecoveryPending = false;
            });
          await Promise.race([
            recoveryPromise,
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
    if (incrementRevision && !this.isApplyingCloudSave) {
      this.saveRevision += 1;
    }
    return buildLocalSaveRecords(this.saveRevision);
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

      // Anti-reset guard: reject accidental full OR partial-store HMR/default overwrite
      if (!this.isExplicitReset) {
        const [existingPet, existingGame] = await Promise.all([
          db.pets.get("current"),
          db.game.get("current"),
        ]);
        const mirror = readRollingBackup();

        const petLooksLikeDefaultReset = pet.level === 1 && pet.xp <= 35;
        const dbPetHasProgress = Boolean(
          this.highestKnownLevel >= 2 ||
            (existingPet && (existingPet.level >= 2 || existingPet.xp > 35)) ||
            (mirror && ((mirror.pet?.level ?? 1) >= 2 || (mirror.pet?.xp ?? 0) > 35))
        );

        const gameLooksLikeDefaultReset =
          game.coins === 50 &&
          (game.warungLevel ?? 1) === 1 &&
          (game.pangsitLevel ?? 1) === 1 &&
          (game.deepestFloor ?? 1) === 1 &&
          this.countTotalCrystals(game.crystals) === 0;
        const dbGameHasProgress = Boolean(
          (existingGame &&
            (existingGame.coins !== 50 ||
              (existingGame.warungLevel ?? 1) > 1 ||
              (existingGame.pangsitLevel ?? 1) > 1 ||
              (existingGame.deepestFloor ?? 1) > 1 ||
              this.countTotalCrystals(existingGame.crystals) > 0)) ||
            (mirror &&
              ((mirror.game?.coins ?? 50) !== 50 ||
                (mirror.game?.warungLevel ?? 1) > 1 ||
                (mirror.game?.pangsitLevel ?? 1) > 1 ||
                (mirror.game?.deepestFloor ?? 1) > 1 ||
                this.countTotalCrystals(mirror.game?.crystals) > 0))
        );

        if (
          (petLooksLikeDefaultReset && dbPetHasProgress) ||
          (gameLooksLikeDefaultReset && dbGameHasProgress)
        ) {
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

  private scheduleCloudRetry(): void {
    if (import.meta.env.MODE === "test" || !isSupabaseConfigured()) return;
    if (this.cloudRetryAttempt >= 5) return;
    if (this.cloudRetryTimeout) {
      clearTimeout(this.cloudRetryTimeout);
    }
    const delayMs = 3000 * Math.pow(2, this.cloudRetryAttempt);
    this.cloudRetryAttempt += 1;
    this.cloudRetryTimeout = setTimeout(() => {
      this.cloudRetryTimeout = null;
      if (typeof navigator !== "undefined" && navigator.onLine === false) return;
      void this.pushLocalToCloud(this.pendingForceCloudOverwrite);
    }, delayMs);
  }

  private async pushLocalToCloud(forceOverwrite = false): Promise<boolean> {
    if (!this.isHydrated || this.hydrationFailed) return false;
    const effectiveForce = forceOverwrite || this.pendingForceCloudOverwrite;
    if (this.initialCloudRecoveryPending && !effectiveForce) {
      // Tahan push default Level 1 saat pemulihan cloud awal masih berjalan agar save lama tidak tertimpa
      return false;
    }
    const userId = await ensureCloudSession();
    if (!userId) {
      this.hasPendingCloudPush = true;
      if (effectiveForce) this.pendingForceCloudOverwrite = true;
      this.scheduleCloudRetry();
      return false;
    }
    const payload = await this.buildCloudPayload();
    const ok = await pushCloudSave(userId, payload, {
      forceOverwrite: effectiveForce,
    });
    if (ok) {
      this.hasPendingCloudPush = false;
      this.pendingForceCloudOverwrite = false;
      this.cloudRetryAttempt = 0;
      if (this.cloudRetryTimeout) {
        clearTimeout(this.cloudRetryTimeout);
        this.cloudRetryTimeout = null;
      }
      return true;
    }
    if (wasLastCloudPushRejectedStale()) {
      // Cloud memiliki revisi/progres lebih tinggi: jangan retry payload basi, tarik cloud terbaru
      this.hasPendingCloudPush = false;
      this.cloudRetryAttempt = 0;
      if (this.cloudRetryTimeout) {
        clearTimeout(this.cloudRetryTimeout);
        this.cloudRetryTimeout = null;
      }
      void this.syncCloudNow();
      return false;
    }
    this.hasPendingCloudPush = true;
    if (effectiveForce) this.pendingForceCloudOverwrite = true;
    this.scheduleCloudRetry();
    return false;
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

    // Jika pull gagal (jaringan/error server), JANGAN anggap akun kosong dan jangan timpa cloud
    if (!cloudSave && didLastCloudPullFail()) {
      return false;
    }

    if (!cloudSave) {
      const payload = await this.buildCloudPayload();
      return pushCloudSave(userId, payload, {
        forceOverwrite: this.pendingForceCloudOverwrite,
      });
    }

    const localUpdatedMs = safeNum(localPet?.lastUpdated, 0, 0);
    const localRev = Math.max(this.saveRevision, extractSaveRevision(localPrefs));
    const cloudRev = extractSaveRevision(cloudSave.preferences);

    // Jika pengguna sudah melakukan mutasi lokal saat pull berjalan, lindungi progres cloud
    // apabila lokal sebelumnya hanya start Level 1 (revAtStart === 0) dan cloud punya progres nyata
    if (this.saveRevision > revAtStart) {
      const cloudBeatsFreshLocal =
        revAtStart === 0 &&
        shouldCloudOverrideLocal(localPet, localGame, localUpdatedMs, cloudSave, 0);
      if (!cloudBeatsFreshLocal) {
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
    if (!this.isHydrated || this.hydrationFailed || isRemoteCoopSyncSuppressed()) return;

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
        if (notificationService.isEnabled()) {
          const pet = usePetStore.getState();
          void notificationService.scheduleBackgroundAlerts(
            {
              hunger: pet.hunger,
              energy: pet.energy,
              cleanliness: pet.cleanliness,
            },
            pet.name
          );
        }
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
          this.cloudRetryAttempt = 0;
          if (this.hasPendingCloudPush || this.pendingForceCloudOverwrite) {
            void this.pushLocalToCloud(this.pendingForceCloudOverwrite);
          } else {
            void this.syncCloudNow();
          }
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

  // Export full save file as JSON (v3 includes farm, journal, milestones, personality)
  async exportSaveFile(): Promise<string> {
    if (!this.hydrationFailed) {
      this.isHydrated = true;
      await this.saveNow();
    }
    return buildExportSaveJson();
  }

  // Import and restore save file from JSON
  async importSaveFile(jsonString: string): Promise<boolean> {
    this.isHydrated = true;
    const result = await importSaveJson(jsonString, this.saveRevision);
    this.saveRevision = result.saveRevision;
    return result.ok;
  }

  public getAutoBackupInfo(): AutoBackupInfo | null {
    return getAutoBackupInfoFromStorage();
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
    await resetAllLocalStores();
    this.highestKnownLevel = 1;
    this.hydrationFailed = false;
    this.isHydrated = true;
    this.isExplicitReset = true;
    this.pendingForceCloudOverwrite = true;
    try {
      await this.saveNow();
      if (isSupabaseConfigured() && import.meta.env.MODE !== "test") {
        await this.pushLocalToCloud(true);
      } else {
        this.pendingForceCloudOverwrite = false;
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
