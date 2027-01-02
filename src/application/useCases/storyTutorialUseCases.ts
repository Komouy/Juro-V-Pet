import type { StoryTutorialEventKey } from "../../data/storyTutorialCatalog";
import {
  evaluateStoryTutorialEvent,
  formatStoryRewardToast,
} from "../../domain/story/storyTutorialEngine";
import { soundEffects } from "../../engine/audio/soundEffects";
import { useFarmStore } from "../../stores/farmStore";
import { useGameStore } from "../../stores/gameStore";
import { useUIStore } from "../../stores/uiStore";
import { triggerHaptic } from "../../utils/haptics";

/**
 * Unified use-case called by gameplay interactions (moving/petting Juro,
 * talking to Bibi Flora / Pak Koko / Visitors, planting a seed, opening Notice Board)
 * to advance the interactive Story Tutorial and grant one-time rewards cleanly.
 */
export function notifyStoryTutorialEvent(eventKey: StoryTutorialEventKey): boolean {
  const ui = useUIStore.getState();
  const transition = evaluateStoryTutorialEvent({
    isActive: ui.isValleyTourActive,
    currentStepIndex: ui.valleyTourStep,
    eventKey,
    claimedStepIds: ui.claimedStoryStepIds,
  });

  if (!transition.matched || !transition.completedStepId) {
    return false;
  }

  const reward = transition.grantReward;
  if (reward) {
    if (reward.coins && reward.coins > 0) {
      useGameStore.getState().addCoins(reward.coins);
    }
    if (reward.diamonds && reward.diamonds > 0) {
      useGameStore.getState().addCrystal("diamond", reward.diamonds);
    }
    if (reward.seed) {
      const seedId = reward.seed.seedId;
      const qty = reward.seed.qty;
      useFarmStore.setState((s) => ({
        seedInventory: {
          ...s.seedInventory,
          [seedId]: (s.seedInventory[seedId] ?? 0) + qty,
        },
      }));
    }
    if (reward.food) {
      const foodId = reward.food.foodId;
      const qty = reward.food.qty;
      useGameStore.setState((s) => ({
        foodInventory: {
          ...s.foodInventory,
          [foodId]: (s.foodInventory[foodId] ?? 0) + qty,
        },
      }));
    }
  }

  ui.advanceStoryTutorialProgress(
    transition.completedStepId,
    transition.nextStepIndex,
    transition.finishedAll
  );

  soundEffects.playSuccess();
  triggerHaptic("success");
  ui.showToast(
    transition.finishedAll
      ? reward
        ? `Perkenalan selesai · ${formatStoryRewardToast(reward).replace(/^Misi selesai · /, "")}`
        : "Perkenalan lembah selesai."
      : formatStoryRewardToast(reward),
    "success"
  );
  return true;
}
