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
} from "../db";
import { usePetStore } from "../../stores/petStore";
import { useGameStore } from "../../stores/gameStore";
import { useUIStore } from "../../stores/uiStore";
import { useCaregiverStore } from "../../stores/caregiverStore";
import { useFarmStore } from "../../stores/farmStore";
import { useJournalStore } from "../../stores/journalStore";
import { useMilestoneStore } from "../../stores/milestoneStore";
import { usePersonalityStore } from "../../stores/personalityStore";
import { useCookingStore } from "../../stores/cookingStore";
import { useVisitorStore } from "../../stores/visitorStore";
import { useValleyOrderStore } from "../../stores/valleyOrderStore";
import { useSocialRitualStore } from "../../stores/socialRitualStore";
import { useForagingStore } from "../../stores/foragingStore";
import {
  DEFAULT_CRYSTALS,
  DEFAULT_FOOD_INVENTORY,
  DEFAULT_OWNED_TOYS,
  DEFAULT_PANTRY_INVENTORY,
  DEFAULT_POTION_INVENTORY,
  DEFAULT_UNLOCKED_HATS,
  DEFAULT_UNLOCKED_SKINS,
} from "../../data/economyCatalog";
import { MAX_MINING_STAMINA, generateMineFloor } from "../../engine/mining/mineGenerator";
import { clearChatHistory, getPetMemories, setPetMemories } from "../petMemoryService";
import { clearLegacyKeys, clearRollingBackup } from "./rollingBackup";

export interface LocalSaveRecords {
  petRecord: PetSaveRecord;
  gameRecord: GameSaveRecord;
  prefRecord: PreferencesSaveRecord;
  farmRecord: FarmSaveRecord;
  journalRecord: JournalSaveRecord;
  milestoneRecord: MilestoneSaveRecord;
  personalityRecord: PersonalitySaveRecord;
  cookingRecord: CookingSaveRecord;
  visitorTradesRecord: VisitorTradesSaveRecord;
  valleyOrdersRecord: ValleyOrdersSaveRecord;
  socialRitualRecord: SocialRitualSaveRecord;
}

export function buildLocalSaveRecords(saveRevision: number): LocalSaveRecords {
  const pet = usePetStore.getState();
  const game = useGameStore.getState();
  const ui = useUIStore.getState();
  const farm = useFarmStore.getState().getSoloFarmSnapshotForPersistence();
  const journal = useJournalStore.getState();
  const milestones = useMilestoneStore.getState();
  const personality = usePersonalityStore.getState();
  const cooking = useCookingStore.getState();
  const visitor = useVisitorStore.getState();
  const valley = useValleyOrderStore.getState();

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
    saveRevision,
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

export async function resetAllLocalStores(): Promise<void> {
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
  useForagingStore.getState().resetForaging();
  clearLegacyKeys();
  clearRollingBackup();
  setPetMemories([]);
  clearChatHistory();
  useUIStore.getState().resetIntro();
  useUIStore.getState().resetStoryClaimedSteps();
  useCaregiverStore.getState().resetProfile();
}
