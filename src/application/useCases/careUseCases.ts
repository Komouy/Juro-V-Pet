import type { CareActionType, CaregiverActionLog } from "../../types/caregiver";
import { getCaregiverBridge } from "../../core/bridges/caregiverBridge";
import { useGameStore, type ActivityLog } from "../../stores/gameStore";
import { useJournalStore } from "../../stores/journalStore";
import { useMilestoneStore } from "../../stores/milestoneStore";
import { useFloatingFeedbackStore, type FloatingFeedbackItem } from "../../stores/floatingFeedbackStore";
import { isPetFull, usePetStore } from "../../stores/petStore";
import { soundEffects } from "../../engine/audio/soundEffects";
import { gameEventBus } from "../../core/events/gameEventBus";

export interface UnifiedCareActionInput {
  actionType: CareActionType;
  fallbackLogType?: ActivityLog["type"];
  description: string;
  statChanges?: CaregiverActionLog["statChanges"];
  itemUsedName?: string;
}

/**
 * Single entry point for recording caregiver/game activity logs across
 * useCaregiverStore (when registered) and useGameStore (local fallback),
 * emitting a CARE_ACTION_LOGGED domain event.
 */
export function recordUnifiedCareAction(input: UnifiedCareActionInput): void {
  const cg = getCaregiverBridge();
  if (cg.hasProfile()) {
    cg.recordAction(
      input.actionType,
      input.description,
      input.statChanges,
      input.itemUsedName
    );
  } else {
    useGameStore
      .getState()
      .addLog(input.fallbackLogType ?? "interaction", input.description);
  }

  gameEventBus.emit("CARE_ACTION_LOGGED", {
    actionType: input.actionType,
    description: input.description,
    statChanges: input.statChanges,
    itemUsedName: input.itemUsedName,
  });
}

export function getActiveCaregiverId(): string | null {
  return getCaregiverBridge().getMyProfileId();
}

export function getCurrentCoins(): number {
  return useGameStore.getState().coins;
}

export function trySpendCoins(amount: number, reason: string): boolean {
  if (!Number.isFinite(amount) || amount <= 0) return false;
  if (useGameStore.getState().coins < amount) return false;
  useGameStore.setState((s) => ({ coins: s.coins - amount }));
  gameEventBus.emit("COINS_CHANGED", { delta: -amount, reason });
  return true;
}

export function earnCoins(amount: number, reason: string): void {
  if (!Number.isFinite(amount) || amount <= 0) return;
  useGameStore.getState().addCoins(amount);
  gameEventBus.emit("COINS_CHANGED", { delta: amount, reason });
}

export function isPetCurrentlyFull(): boolean {
  return isPetFull(usePetStore.getState().hunger);
}

export function triggerPetFullBelly(): void {
  usePetStore.getState().triggerFullBellyReaction();
}

export function restorePetFromFood(
  hungerRestore: number,
  happinessRestore: number,
  xpReward: number
): boolean {
  const pet = usePetStore.getState();
  if (isPetFull(pet.hunger)) {
    pet.triggerFullBellyReaction();
    return false;
  }
  usePetStore.setState((s) => ({
    hunger: Math.min(100, s.hunger + hungerRestore),
    happiness: Math.min(100, s.happiness + happinessRestore),
    fullBellyAnimUntil: 0,
  }));
  usePetStore.getState().addXP(xpReward);
  return true;
}

type JournalProgressTarget = Parameters<
  ReturnType<typeof useJournalStore.getState>["recordProgress"]
>[0];

export function recordActivityProgress(
  targetType: string,
  amount = 1,
  subType?: string,
  journalOnly = false
): void {
  if (journalOnly) {
    useJournalStore.getState().recordProgress(targetType as JournalProgressTarget, amount, subType);
  } else {
    useMilestoneStore.getState().recordActivity(targetType, amount);
  }
  gameEventBus.emit("ACTIVITY_RECORDED", { targetType, amount, subType });
}

export function emitFeedback(item: Omit<FloatingFeedbackItem, "id" | "createdAt">): void {
  useFloatingFeedbackStore.getState().triggerFeedback(item);
  gameEventBus.emit("FEEDBACK_EMITTED", item);
}

export const farmAudio = {
  cash: () => {
    soundEffects.playCash();
    gameEventBus.emit("SOUND_REQUESTED", { sound: "coin" });
  },
  pop: () => {
    soundEffects.playPop();
    gameEventBus.emit("SOUND_REQUESTED", { sound: "pop" });
  },
  splash: () => {
    soundEffects.playSplash();
    gameEventBus.emit("SOUND_REQUESTED", { sound: "pop" });
  },
  levelUp: () => {
    soundEffects.playLevelUp();
    gameEventBus.emit("SOUND_REQUESTED", { sound: "success" });
  },
  unlock: () => {
    soundEffects.playUnlock();
    gameEventBus.emit("SOUND_REQUESTED", { sound: "unlock" });
  },
};
