import type { CrystalId } from "../../data/economyCatalog";
import type { RecipeId } from "../../data/recipeCatalog";
import {
  evaluateOrderRequirements,
  type ValleyInventorySnapshot,
} from "../../domain/economy/valleyOrders";
import { soundEffects } from "../../engine/audio/soundEffects";
import { useCookingStore } from "../../stores/cookingStore";
import { useFarmStore } from "../../stores/farmStore";
import { useGameStore } from "../../stores/gameStore";
import { usePetStore } from "../../stores/petStore";
import { useValleyOrderStore } from "../../stores/valleyOrderStore";
import {
  earnCoins,
  emitFeedback,
  recordActivityProgress,
  recordUnifiedCareAction,
} from "./careUseCases";

/**
 * Collects live inventory snapshot across Kebun, Memancing, Tambang, and Memasak.
 */
export function getOrderInventorySnapshot(): ValleyInventorySnapshot {
  const farm = useFarmStore.getState();
  const game = useGameStore.getState();
  const cooking = useCookingStore.getState();
  return {
    cropInventory: farm.cropInventory,
    caughtFish: game.caughtFish,
    crystals: game.crystals,
    cookedInventory: cooking.cookedInventory,
  };
}

/**
 * Counts how many active uncompleted Valley Orders can currently be fulfilled.
 */
export function countFulfillableValleyOrders(): number {
  const orders = useValleyOrderStore.getState().orders;
  const inv = getOrderInventorySnapshot();
  return orders.filter(
    (order) => !order.completed && evaluateOrderRequirements(order, inv).canComplete
  ).length;
}

/**
 * Atomically verifies and consumes cross-activity supplies to fulfill a Valley Order,
 * granting Coins, Diamonds, Pet XP, and Valley Prosperity Points.
 */
export function fulfillValleyOrder(orderId: string): boolean {
  const orderStore = useValleyOrderStore.getState();
  const order = orderStore.orders.find((o) => o.id === orderId);
  if (!order || order.completed) {
    soundEffects.playError();
    return false;
  }

  const inv = getOrderInventorySnapshot();
  const evalResult = evaluateOrderRequirements(order, inv);
  if (!evalResult.canComplete) {
    soundEffects.playError();
    return false;
  }

  // Consume required items across all participating stores
  const farmStore = useFarmStore.getState();
  const gameStore = useGameStore.getState();
  const cookingStore = useCookingStore.getState();

  for (const req of order.requirements) {
    if (req.kind === "crop") {
      if (!farmStore.consumeCropForRecipe(req.itemId, req.qty)) return false;
    } else if (req.kind === "fish") {
      for (let i = 0; i < req.qty; i++) {
        if (!gameStore.consumeFish(req.itemId)) return false;
      }
    } else if (req.kind === "crystal") {
      if (!gameStore.consumeCrystal(req.itemId as CrystalId, req.qty)) return false;
    } else if (req.kind === "dish") {
      if (!cookingStore.consumeDish(req.itemId as RecipeId, req.qty)) return false;
    }
  }

  const completed = orderStore.markOrderCompleted(order.id, order.rewardValleyPoints);
  if (!completed) return false;

  earnCoins(order.rewardCoins, `valley_order:${order.id}`);
  if (order.rewardDiamonds > 0) {
    useGameStore.getState().addCrystal("diamond", order.rewardDiamonds);
    recordActivityProgress("crystal", order.rewardDiamonds);
  }
  if (order.rewardXp > 0) {
    usePetStore.getState().addXP(order.rewardXp);
  }

  soundEffects.playLevelUp();
  emitFeedback({
    text: `+${order.rewardCoins} Koin · +${order.rewardDiamonds} Berlian`,
    type: "coins",
    colorClass: "bg-[#FEFCE8] text-amber-700",
    iconType: "coin",
  });

  recordUnifiedCareAction({
    actionType: "shop",
    fallbackLogType: "interaction",
    description: `Menyelesaikan Pesanan Lembah "${order.title}" dari ${order.requesterName} dan menerima ${order.rewardCoins} Koin, ${order.rewardDiamonds} Berlian, ${order.rewardValleyPoints} Poin Lembah.`,
    statChanges: { coins: order.rewardCoins },
    itemUsedName: order.title,
  });

  return true;
}
