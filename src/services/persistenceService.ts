import {
  db,
  type PetSaveRecord,
  type GameSaveRecord,
  type PreferencesSaveRecord,
  type FarmSaveRecord,
  type JournalSaveRecord,
  type MilestoneSaveRecord,
  type PersonalitySaveRecord,
} from "./db";
import { usePetStore } from "../stores/petStore";
import { useGameStore, type CaughtFishRecord } from "../stores/gameStore";
import { getFishById } from "../engine/fishing/fishCatalog";
import { useUIStore } from "../stores/uiStore";
import { useCaregiverStore } from "../stores/caregiverStore";
import { useFarmStore } from "../stores/farmStore";
import { useJournalStore } from "../stores/journalStore";
import { useMilestoneStore, type MilestoneCounters } from "../stores/milestoneStore";
import { usePersonalityStore, type EpisodicMemoryEntry } from "../stores/personalityStore";
import {
  INITIAL_UNLOCKED_PLOTS,
  MUTATION_CATALOG,
  SEED_CATALOG,
  TOTAL_FARM_PLOTS,
  type CropMutation,
  type SeedId,
} from "../data/farmCatalog";
import { createEmptyPlot, type FarmPlotState } from "../domain/farm/farmRules";
import { getStockWindowId } from "../domain/farm/seedStockEngine";
import type { FarmSnapshot, HarvestedCropEntry } from "../ports/farmSyncPort";
import { generateDailyQuests, getTodayDateString, type ActiveDailyQuest } from "../data/dailyQuests";
import {
  CRYSTAL_CATALOG,
  DEFAULT_CRYSTALS,
  DEFAULT_FOOD_INVENTORY,
  DEFAULT_OWNED_TOYS,
  DEFAULT_POTION_INVENTORY,
  DEFAULT_UNLOCKED_HATS,
  DEFAULT_UNLOCKED_SKINS,
  HAT_CATALOG,
  POTION_CATALOG,
  SHOP_FOODS,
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

const LEGACY_FARM_KEY = "juro_farm_state_v1";
const LEGACY_JOURNAL_KEY = "juro_daily_quests_v1";
const LEGACY_MILESTONE_KEY = "juro_valley_milestones_v1";
const LEGACY_PERSONALITY_KEY = "juro_personality_v1";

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
  } catch {
    // ignore storage errors
  }
}

function safeNum(value: unknown, fallback: number, min = 0, max = Infinity): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, value));
}

function sanitizeSeedMap(raw: unknown): Record<SeedId, number> {
  const result = {} as Record<SeedId, number>;
  const source = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  for (const s of SEED_CATALOG) {
    result[s.id] = Math.round(safeNum(source[s.id], 0, 0, 9999));
  }
  return result;
}

function sanitizeFarmSnapshot(raw: unknown): FarmSnapshot {
  const validSeedIds = new Set<string>(SEED_CATALOG.map((s) => s.id));
  const validMutations = new Set<string>(Object.keys(MUTATION_CATALOG));
  const nowWindow = getStockWindowId(Date.now());
  const source = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};

  const plots: FarmPlotState[] = Array.from({ length: TOTAL_FARM_PLOTS }, (_, i) => {
    const candidate = Array.isArray(source.plots) ? source.plots[i] : null;
    if (!candidate || typeof candidate !== "object") return createEmptyPlot(i);
    const p = candidate as Record<string, unknown>;
    const seedId = typeof p.seedId === "string" && validSeedIds.has(p.seedId) ? (p.seedId as SeedId) : null;
    if (!seedId) return createEmptyPlot(i);
    return {
      id: i,
      seedId,
      plantedAt: safeNum(p.plantedAt, Date.now(), 0),
      watered: Boolean(p.watered),
      mutation:
        typeof p.mutation === "string" && validMutations.has(p.mutation)
          ? (p.mutation as CropMutation)
          : "normal",
      ownerId: typeof p.ownerId === "string" ? p.ownerId : null,
    };
  });

  const cropInventory: Record<string, HarvestedCropEntry> = {};
  if (source.cropInventory && typeof source.cropInventory === "object") {
    for (const entry of Object.values(source.cropInventory as Record<string, unknown>)) {
      if (!entry || typeof entry !== "object") continue;
      const obj = entry as Record<string, unknown>;
      const seedId = typeof obj.seedId === "string" && validSeedIds.has(obj.seedId) ? (obj.seedId as SeedId) : null;
      const mutation =
        typeof obj.mutation === "string" && validMutations.has(obj.mutation)
          ? (obj.mutation as CropMutation)
          : "normal";
      const count = Math.round(safeNum(obj.count, 0, 0, 9999));
      if (seedId && count > 0) {
        const cleanKey = `${seedId}::${mutation}`;
        cropInventory[cleanKey] = { key: cleanKey, seedId, mutation, count };
      }
    }
  }

  const stockWindowId = Math.round(safeNum(source.stockWindowId, nowWindow, 0));
  const sameWindow = stockWindowId === nowWindow;

  return {
    plots,
    unlockedPlotCount: Math.round(
      safeNum(source.unlockedPlotCount, INITIAL_UNLOCKED_PLOTS, INITIAL_UNLOCKED_PLOTS, TOTAL_FARM_PLOTS)
    ),
    seedInventory: sanitizeSeedMap(source.seedInventory),
    cropInventory,
    stockWindowId: nowWindow,
    purchasedThisWindow: sameWindow ? sanitizeSeedMap(source.purchasedThisWindow) : sanitizeSeedMap({}),
  };
}

function sanitizeJournalRecord(raw: unknown): JournalSaveRecord {
  const today = getTodayDateString();
  const source = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const rawDate = typeof source.currentDate === "string" ? source.currentDate : typeof source.date === "string" ? source.date : "";
  const rawQuests = Array.isArray(source.dailyQuests)
    ? source.dailyQuests
    : Array.isArray(source.quests)
    ? source.quests
    : [];

  if (rawDate === today && rawQuests.length > 0) {
    const cleanQuests = rawQuests
      .filter((q): q is ActiveDailyQuest => Boolean(q && typeof q === "object" && typeof (q as ActiveDailyQuest).id === "string"))
      .map((q) => {
        const targetCount = Math.max(1, Math.round(safeNum(q.targetCount, 1, 1, 9999)));
        const currentCount = Math.round(safeNum(q.currentCount, 0, 0, targetCount));
        return {
          ...q,
          targetCount,
          currentCount,
          isCompleted: Boolean(q.isCompleted || currentCount >= targetCount),
          isClaimed: Boolean(q.isClaimed),
        };
      });
    if (cleanQuests.length > 0) {
      return {
        id: "current",
        currentDate: today,
        dailyQuests: cleanQuests,
        isAllClearClaimed: Boolean(source.isAllClearClaimed),
      };
    }
  }

  return {
    id: "current",
    currentDate: today,
    dailyQuests: generateDailyQuests(today),
    isAllClearClaimed: false,
  };
}

function sanitizeCounters(raw: unknown): MilestoneCounters {
  const obj = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    care: Math.round(safeNum(obj.care, 0, 0, 999_999)),
    fish: Math.round(safeNum(obj.fish, 0, 0, 999_999)),
    crystal: Math.round(safeNum(obj.crystal, 0, 0, 999_999)),
    coins: Math.round(safeNum(obj.coins, 0, 0, 999_999_999)),
  };
}

function sanitizeMilestoneRecord(raw: unknown): MilestoneSaveRecord {
  const source = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    id: "current",
    localCounters: sanitizeCounters(source.localCounters),
    partnerCounters: sanitizeCounters(source.partnerCounters),
    claimedTierIds: Array.isArray(source.claimedTierIds)
      ? Array.from(new Set(source.claimedTierIds.filter((id): id is string => typeof id === "string")))
      : [],
  };
}

function sanitizePersonalityRecord(raw: unknown): PersonalitySaveRecord {
  const source = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const inner = source.state && typeof source.state === "object" ? (source.state as Record<string, unknown>) : source;
  const validCategories = new Set(["farm", "fishing", "mining", "care", "butterfly", "social"]);
  const episodicMemory: EpisodicMemoryEntry[] = Array.isArray(inner.episodicMemory)
    ? inner.episodicMemory
        .filter((e): e is Record<string, unknown> => Boolean(e && typeof e === "object" && typeof (e as Record<string, unknown>).summary === "string"))
        .slice(0, 5)
        .map((e, i) => ({
          id: typeof e.id === "string" && e.id ? e.id : `ep-restored-${i}`,
          summary: String(e.summary).trim(),
          category: validCategories.has(String(e.category))
            ? (e.category as EpisodicMemoryEntry["category"])
            : "care",
          timestamp: safeNum(e.timestamp, Date.now(), 0),
        }))
        .filter((e) => e.summary.length > 0)
    : [];

  return {
    id: "current",
    lastButterflyAt: safeNum(inner.lastButterflyAt, 0, 0),
    episodicMemory,
  };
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

export function sanitizeCaughtFish(raw: unknown): Record<string, CaughtFishRecord> {
  const result: Record<string, CaughtFishRecord> = {};
  if (!raw || typeof raw !== "object") return result;
  const source = raw as Record<string, unknown>;
  for (const [id, entry] of Object.entries(source)) {
    if (!getFishById(id) || !entry || typeof entry !== "object") continue;
    const obj = entry as Record<string, unknown>;
    const count = Math.round(safeNum(obj.count, 0, 0, 9999));
    const bestWeight = Math.round(safeNum(obj.bestWeight, 0, 0, 99) * 10) / 10;
    if (count > 0 || bestWeight > 0) {
      result[id] = { count, bestWeight };
    }
  }
  return result;
}

class PersistenceService {
  private saveTimeout: ReturnType<typeof setTimeout> | null = null;
  private initPromise: Promise<void> | null = null;
  private isHydrated = false;

  public isReady(): boolean {
    return this.isHydrated;
  }

  // Initialize and load saved state from IndexedDB (StrictMode-safe shared promise)
  initialize(): Promise<void> {
    if (this.initPromise) return this.initPromise;
    this.initPromise = this.performInitialize();
    return this.initPromise;
  }

  private async performInitialize(): Promise<void> {

    try {
      // 1. Load Pet State
      const savedPet = await db.pets.get("current");
      if (savedPet) {
        usePetStore.setState({
          name: savedPet.name,
          level: savedPet.level,
          xp: savedPet.xp,
          xpToNextLevel: savedPet.xpToNextLevel,
          hunger: savedPet.hunger,
          energy: savedPet.energy,
          happiness: savedPet.happiness,
          cleanliness: savedPet.cleanliness,
          affection: savedPet.affection,
          lastPosition: savedPet.lastPosition,
          lastUpdated: savedPet.lastUpdated,
        });

        // Recalculate needs based on timestamp delta
        usePetStore.getState().recalculateFromTimestamp();
      }

      // 2. Load Game State (with safe migration defaults for economy/inventory/skin fields)
      const savedGame = await db.game.get("current");
      if (savedGame) {
        const rawSkins = savedGame.unlockedSkins ?? savedGame.unlockedCases;
        const unlockedSkins = sanitizeUnlockedSkins(rawSkins);
        const activeSkin =
          savedGame.activeSkin && unlockedSkins.includes(savedGame.activeSkin)
            ? savedGame.activeSkin
            : "classic-orange";

        const unlockedHats = sanitizeUnlockedHats(savedGame.unlockedHats);
        const activeHat =
          savedGame.activeHat && unlockedHats.includes(savedGame.activeHat)
            ? savedGame.activeHat
            : "hat-none";

        const deepestFloor = Math.round(safeNum(savedGame.deepestFloor, 1, 1));
        const mineFloor = Math.round(safeNum(savedGame.mineFloor, 1, 1, deepestFloor));
        const mineTiles = isValidMineBoard(savedGame.mineTiles)
          ? savedGame.mineTiles
          : generateMineFloor(mineFloor);
        const now = Date.now();

        useGameStore.setState({
          coins: Math.round(safeNum(savedGame.coins, 50, 0)),
          logs: Array.isArray(savedGame.logs) ? savedGame.logs : [],
          crystals: sanitizeCrystals(savedGame.crystals),
          caughtFish: sanitizeCaughtFish(savedGame.caughtFish),
          foodInventory: sanitizeFoodInventory(savedGame.foodInventory),
          potionInventory: sanitizePotionInventory(savedGame.potionInventory),
          ownedToys: sanitizeOwnedToys(savedGame.ownedToys),
          unlockedSkins,
          activeSkin,
          unlockedHats,
          activeHat,
          pickaxeLevel: Math.round(safeNum(savedGame.pickaxeLevel, 1, 1, 5)),
          deepestFloor,
          claimedEvolutionRewards: Array.isArray(savedGame.claimedEvolutionRewards)
            ? savedGame.claimedEvolutionRewards.filter((n): n is number => typeof n === "number")
            : [],
          miningStamina: Math.round(
            safeNum(savedGame.miningStamina, MAX_MINING_STAMINA, 0, MAX_MINING_STAMINA)
          ),
          miningStaminaUpdatedAt: safeNum(savedGame.miningStaminaUpdatedAt, now, 0, now),
          mineFloor,
          mineTiles,
          mineResetCooldownUntil: safeNum(savedGame.mineResetCooldownUntil, 0, 0),
        });

        // Restore pet memories from database if available
        if (Array.isArray(savedGame.memories) && savedGame.memories.length > 0) {
          syncAndMergeMemories(savedGame.memories);
        }

        // Recalculate offline mining stamina regeneration
        useGameStore.getState().syncMiningStamina(now);
      }

      // 3. Load Preferences
      const savedPrefs = await db.preferences.get("current");
      if (savedPrefs) {
        useUIStore.setState({
          theme: savedPrefs.theme,
          soundEnabled: savedPrefs.soundEnabled,
        });
        if (savedPrefs.theme === "dark") {
          document.documentElement.classList.add("dark");
        } else {
          document.documentElement.classList.remove("dark");
        }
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

      // Mark hydration barrier as ready - only now can auto-save safely persist changes
      this.isHydrated = true;

      // Setup Auto-save watchers
      this.attachAutoSaveListeners();
    } catch {
      // IndexedDB fallback safety - ensure barrier still unlocks
      this.isHydrated = true;
    }
  }

  // Save current state to IndexedDB immediately
  async saveNow() {
    // Critical barrier: Never overwrite persistent storage if state has not been hydrated yet
    if (!this.isHydrated) return;

    try {
      const pet = usePetStore.getState();
      const game = useGameStore.getState();
      const ui = useUIStore.getState();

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
        ownedToys: game.ownedToys,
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
      };

      const farm = useFarmStore.getState();
      const farmRecord: FarmSaveRecord = {
        id: "current",
        plots: farm.plots,
        unlockedPlotCount: farm.unlockedPlotCount,
        seedInventory: farm.seedInventory,
        cropInventory: farm.cropInventory,
        stockWindowId: farm.stockWindowId,
        purchasedThisWindow: farm.purchasedThisWindow,
      };

      const journal = useJournalStore.getState();
      const journalRecord: JournalSaveRecord = {
        id: "current",
        currentDate: journal.currentDate,
        dailyQuests: journal.dailyQuests,
        isAllClearClaimed: journal.isAllClearClaimed,
      };

      const milestones = useMilestoneStore.getState();
      const milestoneRecord: MilestoneSaveRecord = {
        id: "current",
        localCounters: milestones.localCounters,
        partnerCounters: milestones.partnerCounters,
        claimedTierIds: milestones.claimedTierIds,
      };

      const personality = usePersonalityStore.getState();
      const personalityRecord: PersonalitySaveRecord = {
        id: "current",
        lastButterflyAt: personality.lastButterflyAt,
        episodicMemory: personality.episodicMemory,
      };

      await Promise.all([
        db.pets.put(petRecord),
        db.game.put(gameRecord),
        db.preferences.put(prefRecord),
        db.farm.put(farmRecord),
        db.journal.put(journalRecord),
        db.milestones.put(milestoneRecord),
        db.personality.put(personalityRecord),
      ]);
    } catch {
      // Storage safety
    }
  }

  // Debounced auto-save (triggers 1 second after user actions settle)
  triggerDebouncedSave() {
    if (!this.isHydrated) return;

    if (this.saveTimeout) {
      clearTimeout(this.saveTimeout);
    }
    this.saveTimeout = setTimeout(() => {
      this.saveNow();
    }, 1000);
  }

  private attachAutoSaveListeners() {
    // Watch store changes
    usePetStore.subscribe(() => this.triggerDebouncedSave());
    useGameStore.subscribe(() => this.triggerDebouncedSave());
    useFarmStore.subscribe(() => this.triggerDebouncedSave());
    useJournalStore.subscribe(() => this.triggerDebouncedSave());
    useMilestoneStore.subscribe(() => this.triggerDebouncedSave());
    usePersonalityStore.subscribe(() => this.triggerDebouncedSave());
    useUIStore.subscribe((state, prev) => {
      if (state.theme !== prev.theme || state.soundEnabled !== prev.soundEnabled) {
        this.triggerDebouncedSave();
      }
    });

    // Flush immediately when browser tab hides or closes
    if (typeof window !== "undefined") {
      window.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "hidden") {
          this.saveNow();
        }
      });
      window.addEventListener("beforeunload", () => {
        this.saveNow();
      });
    }
  }

  // Export full save file as JSON (v2 includes farm, journal, milestones, personality)
  async exportSaveFile(): Promise<string> {
    this.isHydrated = true;
    await this.saveNow();
    const [pet, game, preferences, farm, journal, milestones, personality] = await Promise.all([
      db.pets.get("current"),
      db.game.get("current"),
      db.preferences.get("current"),
      db.farm.get("current"),
      db.journal.get("current"),
      db.milestones.get("current"),
      db.personality.get("current"),
    ]);

    const payload = {
      version: 2,
      exportedAt: Date.now(),
      pet,
      game,
      preferences,
      farm,
      journal,
      milestones,
      personality,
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
          lastUpdated: Date.now(),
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

        const unlockedHats = sanitizeUnlockedHats(data.game.unlockedHats);
        const activeHat =
          typeof data.game.activeHat === "string" && unlockedHats.includes(data.game.activeHat)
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
          ownedToys: sanitizeOwnedToys(data.game.ownedToys),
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
          ownedToys: sanitizedGame.ownedToys!,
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
        const safeTheme = data.preferences.theme === "dark" ? "dark" : "light";
        const safeSound =
          typeof data.preferences.soundEnabled === "boolean"
            ? data.preferences.soundEnabled
            : true;

        await db.preferences.put({
          id: "current",
          theme: safeTheme,
          soundEnabled: safeSound,
        });
        useUIStore.setState({
          theme: safeTheme,
          soundEnabled: safeSound,
        });
        if (typeof document !== "undefined") {
          if (safeTheme === "dark") {
            document.documentElement.classList.add("dark");
          } else {
            document.documentElement.classList.remove("dark");
          }
        }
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

      return true;
    } catch {
      return false;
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
      lastUpdated: Date.now(),
      recentlyLeveledUp: false,
      pendingEvolutionAlert: null,
    });
    useGameStore.setState({
      coins: 50,
      logs: [],
      crystals: { ...DEFAULT_CRYSTALS },
      caughtFish: {},
      foodInventory: { ...DEFAULT_FOOD_INVENTORY },
      ownedToys: [...DEFAULT_OWNED_TOYS],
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
    clearLegacyKeys();
    setPetMemories([]);
    clearChatHistory();
    useUIStore.getState().resetIntro();
    useCaregiverStore.getState().resetProfile();
    await this.saveNow();
  }
}

export const persistenceService = new PersistenceService();
