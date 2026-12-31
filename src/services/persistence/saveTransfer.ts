import {
  db,
  type PetSaveRecord,
  type GameSaveRecord,
  type PreferencesSaveRecord,
} from "../db";
import { usePetStore } from "../../stores/petStore";
import { useGameStore } from "../../stores/gameStore";
import { useFarmStore } from "../../stores/farmStore";
import { useJournalStore } from "../../stores/journalStore";
import { useMilestoneStore } from "../../stores/milestoneStore";
import { usePersonalityStore } from "../../stores/personalityStore";
import { useCookingStore } from "../../stores/cookingStore";
import { useVisitorStore } from "../../stores/visitorStore";
import { useValleyOrderStore } from "../../stores/valleyOrderStore";
import { useSocialRitualStore } from "../../stores/socialRitualStore";
import {
  safeNum,
  sanitizeFarmSnapshot,
  sanitizeJournalRecord,
  sanitizeMilestoneRecord,
  sanitizePersonalityRecord,
} from "../../domain/validators/saveSanitizers";
import { sanitizeWarungLevel } from "../../domain/economy/warungUpgrades";
import { sanitizePangsitLevel } from "../../data/pangsitUpgradeCatalog";
import { SKIN_CATALOG } from "../../data/economyCatalog";
import {
  MAX_MINING_STAMINA,
  generateMineFloor,
  isValidMineBoard,
} from "../../engine/mining/mineGenerator";
import { getPetMemories, setPetMemories } from "../petMemoryService";
import { extractSaveRevision } from "../supabase/cloudSaveService";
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
} from "./saveRecordSanitizers";

export async function buildExportSaveJson(): Promise<string> {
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

export async function importSaveJson(
  jsonString: string,
  currentSaveRevision: number
): Promise<{ ok: boolean; saveRevision: number }> {
  let nextSaveRevision = currentSaveRevision;
  try {
    const data = JSON.parse(jsonString);
    if (!data || !data.pet) return { ok: false, saveRevision: nextSaveRevision };

    if (data.pet) {
      const safeLastPos = sanitizeLastPosition(data.pet.lastPosition);
      const sanitizedPet: PetSaveRecord = {
        id: "current",
        name:
          typeof data.pet.name === "string" && data.pet.name.trim()
            ? data.pet.name.trim()
            : "Juro",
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
      if (importedRev > nextSaveRevision) {
        nextSaveRevision = importedRev;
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
        saveRevision: nextSaveRevision,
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

    return { ok: true, saveRevision: nextSaveRevision };
  } catch {
    return { ok: false, saveRevision: nextSaveRevision };
  }
}
