import {
  STORY_TUTORIAL_STEPS,
  type StoryTutorialEventKey,
  type StoryTutorialReward,
  type StoryTutorialStepId,
  type StoryTutorialStepSpec,
} from "../../data/storyTutorialCatalog";
import type { VisitorId } from "../../data/visitorCatalog";

export function getStoryTutorialStep(stepIndex: number): StoryTutorialStepSpec {
  const safe = Math.max(0, Math.min(STORY_TUTORIAL_STEPS.length - 1, Math.trunc(stepIndex)));
  return STORY_TUTORIAL_STEPS[safe];
}

export function isStoryNpcTarget(
  step: StoryTutorialStepSpec | null | undefined,
  speakerId: "flora" | "koko" | VisitorId
): boolean {
  if (!step || !step.targetNpc) return false;
  if (step.targetNpc === "active_visitor") {
    return speakerId === "lantern-fox" || speakerId === "season-traveler";
  }
  return step.targetNpc === speakerId;
}

export interface StoryStepTransition {
  matched: boolean;
  completedStepId?: StoryTutorialStepId;
  nextStepIndex: number;
  finishedAll: boolean;
  grantReward: StoryTutorialReward | null;
}

/**
 * Pure domain evaluator: checks if a gameplay event satisfies the active story step,
 * advances to the next step (or completes the tutorial), and ensures rewards are
 * granted at most once per step ID (anti-exploit on replay).
 */
export function evaluateStoryTutorialEvent(params: {
  isActive: boolean;
  currentStepIndex: number;
  eventKey: StoryTutorialEventKey;
  claimedStepIds: readonly string[];
}): StoryStepTransition {
  if (!params.isActive) {
    return {
      matched: false,
      nextStepIndex: params.currentStepIndex,
      finishedAll: false,
      grantReward: null,
    };
  }

  const current = STORY_TUTORIAL_STEPS[params.currentStepIndex];
  if (!current || current.eventKey !== params.eventKey) {
    return {
      matched: false,
      nextStepIndex: params.currentStepIndex,
      finishedAll: false,
      grantReward: null,
    };
  }

  const alreadyClaimed = params.claimedStepIds.includes(current.id);
  const nextStepIndex = params.currentStepIndex + 1;
  const finishedAll = nextStepIndex >= STORY_TUTORIAL_STEPS.length;

  return {
    matched: true,
    completedStepId: current.id,
    nextStepIndex: finishedAll ? 0 : nextStepIndex,
    finishedAll,
    grantReward: alreadyClaimed ? null : current.reward,
  };
}

export function formatStoryRewardToast(reward: StoryTutorialReward | null): string {
  if (!reward) return "Misi perkenalan dilanjutkan.";
  const parts: string[] = [];
  if (reward.coins && reward.coins > 0) parts.push(`+${reward.coins} Koin`);
  if (reward.diamonds && reward.diamonds > 0) parts.push(`+${reward.diamonds} Berlian`);
  if (reward.seed) parts.push(`+${reward.seed.qty} ${reward.seed.label}`);
  if (reward.food) parts.push(`+${reward.food.qty} ${reward.food.label}`);
  if (parts.length === 0) return "Misi perkenalan selesai.";
  return `Misi selesai · ${parts.join(", ")}`;
}
