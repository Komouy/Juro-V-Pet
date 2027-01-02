import { getLocalDateKey } from "../../domain/pet/circadianSchedule";
import {
  evaluateFloraRequestStock,
  evaluateKokoRequestStock,
  getFloraDailyRequest,
  getKokoDailyRequest,
  getRotatingFloraQuest,
  getRotatingKokoQuest,
} from "../../domain/social/npcDailyEngine";
import { useSocialRitualStore } from "../../stores/socialRitualStore";
import { useFarmStore } from "../../stores/farmStore";
import { useCookingStore } from "../../stores/cookingStore";
import { useGameStore } from "../../stores/gameStore";
import { useValleyOrderStore } from "../../stores/valleyOrderStore";
import { soundEffects } from "../../engine/audio/soundEffects";
import {
  earnCoins,
  emitFeedback,
  recordUnifiedCareAction,
} from "./careUseCases";
import type { RecipeId } from "../../data/recipeCatalog";
import type { CrystalId } from "../../data/economyCatalog";

export {
  triggerJuroDailyRitual,
  type RitualExecutionResult,
} from "./dailyRitualTrigger";

export interface NpcRequestFulfillmentResult {
  ok: boolean;
  reason?: "already_done" | "insufficient_items";
  coinsEarned: number;
  valleyPointsEarned: number;
  bonusItemName: string | null;
  completedCount?: number;
}

export function fulfillFloraRotatingQuest(
  dateKey = getLocalDateKey()
): NpcRequestFulfillmentResult {
  const ritualStore = useSocialRitualStore.getState();
  const completedCount = ritualStore.getNpcQuestCount("flora");
  const farmState = useFarmStore.getState();
  const req = getRotatingFloraQuest(dateKey, farmState.floraLevel ?? 1, completedCount);
  const evalStock = evaluateFloraRequestStock(req, farmState.cropInventory);
  if (!evalStock.canFulfill) {
    return {
      ok: false,
      reason: "insufficient_items",
      coinsEarned: 0,
      valleyPointsEarned: 0,
      bonusItemName: null,
      completedCount,
    };
  }

  const consumed = farmState.consumeCropForRecipe(req.seedId, req.qty);
  if (!consumed) {
    return {
      ok: false,
      reason: "insufficient_items",
      coinsEarned: 0,
      valleyPointsEarned: 0,
      bonusItemName: null,
      completedCount,
    };
  }

  useFarmStore.setState((s) => ({
    seedInventory: {
      ...s.seedInventory,
      [req.bonusSeedId]: (s.seedInventory[req.bonusSeedId] ?? 0) + req.bonusSeedQty,
    },
  }));

  earnCoins(req.rewardCoins, `flora_quest:${req.id}:${completedCount}`);
  useValleyOrderStore.getState().addValleyPoints(req.rewardValleyPoints);
  const nextCount = ritualStore.incrementNpcQuestCount("flora");

  soundEffects.playCash();
  emitFeedback({
    text: `+${req.rewardCoins} Koin · +${req.rewardValleyPoints}P`,
    type: "coins",
    colorClass: "bg-[#FFF7ED] text-amber-800",
    iconType: "coin",
  });
  recordUnifiedCareAction({
    actionType: "shop",
    fallbackLogType: "interaction",
    description: `Memenuhi permintaan Bibi Flora: ${req.cropName} ×${req.qty}, hadiah ${req.rewardCoins} koin, ${req.rewardValleyPoints} Poin Lembah, ${req.bonusSeedQty} ${req.bonusSeedName}.`,
    statChanges: { coins: req.rewardCoins },
    itemUsedName: req.cropName,
  });

  return {
    ok: true,
    coinsEarned: req.rewardCoins,
    valleyPointsEarned: req.rewardValleyPoints,
    bonusItemName: req.bonusSeedName,
    completedCount: nextCount,
  };
}

export function fulfillKokoRotatingQuest(
  dateKey = getLocalDateKey()
): NpcRequestFulfillmentResult {
  const ritualStore = useSocialRitualStore.getState();
  const completedCount = ritualStore.getNpcQuestCount("koko");
  const req = getRotatingKokoQuest(dateKey, completedCount);
  const cookingState = useCookingStore.getState();
  const gameState = useGameStore.getState();
  const evalStock = evaluateKokoRequestStock(req, {
    cookedInventory: cookingState.cookedInventory,
    caughtFish: gameState.caughtFish,
    crystals: gameState.crystals,
  });
  if (!evalStock.canFulfill) {
    return {
      ok: false,
      reason: "insufficient_items",
      coinsEarned: 0,
      valleyPointsEarned: 0,
      bonusItemName: null,
      completedCount,
    };
  }

  let consumed = false;
  if (req.itemKind === "dish") {
    consumed = cookingState.consumeDish(req.itemId as RecipeId, req.qty);
  } else if (req.itemKind === "fish") {
    consumed = gameState.consumeFish(req.itemId);
  } else if (req.itemKind === "crystal" && req.itemId !== "diamond") {
    const cid = req.itemId as CrystalId;
    const owned = gameState.crystals[cid] ?? 0;
    if (owned >= req.qty) {
      useGameStore.setState((s) => ({
        crystals: {
          ...s.crystals,
          [cid]: Math.max(0, (s.crystals[cid] ?? 0) - req.qty),
        },
      }));
      consumed = true;
    }
  }

  if (!consumed) {
    return {
      ok: false,
      reason: "insufficient_items",
      coinsEarned: 0,
      valleyPointsEarned: 0,
      bonusItemName: null,
      completedCount,
    };
  }

  useGameStore.setState((s) => ({
    foodInventory: {
      ...s.foodInventory,
      [req.bonusFoodId]: (s.foodInventory[req.bonusFoodId] ?? 0) + req.bonusFoodQty,
    },
  }));

  earnCoins(req.rewardCoins, `koko_quest:${req.id}:${completedCount}`);
  useValleyOrderStore.getState().addValleyPoints(req.rewardValleyPoints);
  const nextCount = ritualStore.incrementNpcQuestCount("koko");

  soundEffects.playCash();
  emitFeedback({
    text: `+${req.rewardCoins} Koin · +${req.rewardValleyPoints}P`,
    type: "coins",
    colorClass: "bg-[#FFF7ED] text-amber-800",
    iconType: "coin",
  });
  recordUnifiedCareAction({
    actionType: "shop",
    fallbackLogType: "interaction",
    description: `Memenuhi permintaan Pak Koko: ${req.itemName} ×${req.qty}, hadiah ${req.rewardCoins} koin, ${req.rewardValleyPoints} Poin Lembah, ${req.bonusFoodQty} ${req.bonusFoodName}.`,
    statChanges: { coins: req.rewardCoins },
    itemUsedName: req.itemName,
  });

  return {
    ok: true,
    coinsEarned: req.rewardCoins,
    valleyPointsEarned: req.rewardValleyPoints,
    bonusItemName: req.bonusFoodName,
    completedCount: nextCount,
  };
}

export function fulfillFloraDailyRequest(
  dateKey = getLocalDateKey()
): NpcRequestFulfillmentResult {
  const ritualStore = useSocialRitualStore.getState();
  if (ritualStore.hasCompletedNpcRequest("flora", dateKey)) {
    return {
      ok: false,
      reason: "already_done",
      coinsEarned: 0,
      valleyPointsEarned: 0,
      bonusItemName: null,
    };
  }

  const farmState = useFarmStore.getState();
  const req = getFloraDailyRequest(dateKey, farmState.floraLevel ?? 1);
  const evalStock = evaluateFloraRequestStock(req, farmState.cropInventory);
  if (!evalStock.canFulfill) {
    return {
      ok: false,
      reason: "insufficient_items",
      coinsEarned: 0,
      valleyPointsEarned: 0,
      bonusItemName: null,
    };
  }

  const consumed = farmState.consumeCropForRecipe(req.seedId, req.qty);
  if (!consumed) {
    return {
      ok: false,
      reason: "insufficient_items",
      coinsEarned: 0,
      valleyPointsEarned: 0,
      bonusItemName: null,
    };
  }

  useFarmStore.setState((s) => ({
    seedInventory: {
      ...s.seedInventory,
      [req.bonusSeedId]: (s.seedInventory[req.bonusSeedId] ?? 0) + req.bonusSeedQty,
    },
  }));

  earnCoins(req.rewardCoins, `flora_request:${req.id}`);
  useValleyOrderStore.getState().addValleyPoints(req.rewardValleyPoints);
  ritualStore.markNpcRequestCompleted("flora", dateKey);

  soundEffects.playCash();
  emitFeedback({
    text: `+${req.rewardCoins} Koin · +${req.rewardValleyPoints}P`,
    type: "coins",
    colorClass: "bg-[#FFF7ED] text-amber-800",
    iconType: "coin",
  });
  recordUnifiedCareAction({
    actionType: "shop",
    fallbackLogType: "interaction",
    description: `Memenuhi permintaan Bibi Flora: ${req.cropName} ×${req.qty}, hadiah ${req.rewardCoins} koin, ${req.rewardValleyPoints} Poin Lembah, ${req.bonusSeedQty} ${req.bonusSeedName}.`,
    statChanges: { coins: req.rewardCoins },
    itemUsedName: req.cropName,
  });

  return {
    ok: true,
    coinsEarned: req.rewardCoins,
    valleyPointsEarned: req.rewardValleyPoints,
    bonusItemName: req.bonusSeedName,
  };
}

export function fulfillKokoDailyRequest(
  dateKey = getLocalDateKey()
): NpcRequestFulfillmentResult {
  const ritualStore = useSocialRitualStore.getState();
  if (ritualStore.hasCompletedNpcRequest("koko", dateKey)) {
    return {
      ok: false,
      reason: "already_done",
      coinsEarned: 0,
      valleyPointsEarned: 0,
      bonusItemName: null,
    };
  }

  const req = getKokoDailyRequest(dateKey);
  const cookingState = useCookingStore.getState();
  const gameState = useGameStore.getState();
  const evalStock = evaluateKokoRequestStock(req, {
    cookedInventory: cookingState.cookedInventory,
    caughtFish: gameState.caughtFish,
    crystals: gameState.crystals,
  });
  if (!evalStock.canFulfill) {
    return {
      ok: false,
      reason: "insufficient_items",
      coinsEarned: 0,
      valleyPointsEarned: 0,
      bonusItemName: null,
    };
  }

  let consumed = false;
  if (req.itemKind === "dish") {
    consumed = cookingState.consumeDish(req.itemId as RecipeId, req.qty);
  } else if (req.itemKind === "fish") {
    consumed = gameState.consumeFish(req.itemId);
  } else if (req.itemKind === "crystal" && req.itemId !== "diamond") {
    const cid = req.itemId as CrystalId;
    const owned = gameState.crystals[cid] ?? 0;
    if (owned >= req.qty) {
      useGameStore.setState((s) => ({
        crystals: {
          ...s.crystals,
          [cid]: Math.max(0, (s.crystals[cid] ?? 0) - req.qty),
        },
      }));
      consumed = true;
    }
  }

  if (!consumed) {
    return {
      ok: false,
      reason: "insufficient_items",
      coinsEarned: 0,
      valleyPointsEarned: 0,
      bonusItemName: null,
    };
  }

  useGameStore.setState((s) => ({
    foodInventory: {
      ...s.foodInventory,
      [req.bonusFoodId]: (s.foodInventory[req.bonusFoodId] ?? 0) + req.bonusFoodQty,
    },
  }));

  earnCoins(req.rewardCoins, `koko_request:${req.id}`);
  useValleyOrderStore.getState().addValleyPoints(req.rewardValleyPoints);
  ritualStore.markNpcRequestCompleted("koko", dateKey);

  soundEffects.playCash();
  emitFeedback({
    text: `+${req.rewardCoins} Koin · +${req.rewardValleyPoints}P`,
    type: "coins",
    colorClass: "bg-[#FFF7ED] text-amber-800",
    iconType: "coin",
  });
  recordUnifiedCareAction({
    actionType: "shop",
    fallbackLogType: "interaction",
    description: `Memenuhi permintaan Pak Koko: ${req.itemName} ×${req.qty}, hadiah ${req.rewardCoins} koin, ${req.rewardValleyPoints} Poin Lembah, ${req.bonusFoodQty} ${req.bonusFoodName}.`,
    statChanges: { coins: req.rewardCoins },
    itemUsedName: req.itemName,
  });

  return {
    ok: true,
    coinsEarned: req.rewardCoins,
    valleyPointsEarned: req.rewardValleyPoints,
    bonusItemName: req.bonusFoodName,
  };
}
