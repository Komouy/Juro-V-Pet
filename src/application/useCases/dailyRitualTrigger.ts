import type { DailyWishTrigger } from "../../data/dailyRitualCatalog";
import { getLocalDateKey } from "../../domain/pet/circadianSchedule";
import {
  getDailyWishForDate,
  pickRitualReactionSpeech,
} from "../../domain/pet/dailyRitualEngine";
import { domainEvents } from "../../core/events/domainEvents";
import { useSocialRitualStore } from "../../stores/socialRitualStore";
import { usePetStore } from "../../stores/petStore";
import { soundEffects } from "../../engine/audio/soundEffects";
import {
  earnCoins,
  emitFeedback,
  recordUnifiedCareAction,
} from "./careUseCases";

export interface RitualExecutionResult {
  triggered: boolean;
  coinsEarned: number;
  xpEarned: number;
  affectionEarned: number;
  justCompletedWish: boolean;
  justCompletedAllSteps: boolean;
  speechText: string | null;
}

export function triggerJuroDailyRitual(
  trigger: DailyWishTrigger,
  dateKey = getLocalDateKey()
): RitualExecutionResult {
  const outcome = useSocialRitualStore.getState().recordCareTrigger(trigger, dateKey);
  if (!outcome.changed) {
    return {
      triggered: false,
      coinsEarned: 0,
      xpEarned: 0,
      affectionEarned: 0,
      justCompletedWish: false,
      justCompletedAllSteps: false,
      speechText: null,
    };
  }

  let speechText: string | null = null;

  if (outcome.coinsEarned > 0) {
    earnCoins(outcome.coinsEarned, "daily_ritual_bonus");
  }

  if (outcome.affectionEarned > 0) {
    usePetStore.setState((s) => ({
      affection: Math.min(100, s.affection + outcome.affectionEarned),
    }));
  }

  if (outcome.xpEarned > 0) {
    usePetStore.getState().addXP(outcome.xpEarned);
  }

  if (outcome.justCompletedWish) {
    const wish = getDailyWishForDate(dateKey);
    const petLevel = usePetStore.getState().level;
    speechText = pickRitualReactionSpeech(wish, petLevel);
    domainEvents.emit("pet:ritual_speech", { text: speechText });
    recordUnifiedCareAction({
      actionType: "interaction",
      fallbackLogType: "interaction",
      description: `Keinginan harian Juro terpenuhi: ${wish.title}, hadiah ${wish.rewardCoins} koin.`,
      statChanges: {
        coins: wish.rewardCoins,
        affection: wish.rewardAffection,
      },
    });
  }

  if (outcome.justCompletedAllSteps) {
    soundEffects.playLevelUp();
    emitFeedback({
      text: `Ritual Lengkap · Hari ${outcome.newStreak}`,
      type: "xp",
      colorClass: "bg-[#FFF7ED] text-amber-800",
      iconType: "xp",
    });
    recordUnifiedCareAction({
      actionType: "interaction",
      fallbackLogType: "interaction",
      description: `Seluruh ritme harian Juro terpenuhi, hari ke-${outcome.newStreak}.`,
      statChanges: {
        coins: outcome.coinsEarned,
        affection: outcome.affectionEarned,
      },
    });
  } else if (outcome.justCompletedWish) {
    soundEffects.playPop();
    emitFeedback({
      text: `+${outcome.coinsEarned} Koin · Keinginan Juro`,
      type: "coins",
      colorClass: "bg-[#FFF7ED] text-amber-700",
      iconType: "coin",
    });
  }

  return {
    triggered: true,
    coinsEarned: outcome.coinsEarned,
    xpEarned: outcome.xpEarned,
    affectionEarned: outcome.affectionEarned,
    justCompletedWish: outcome.justCompletedWish,
    justCompletedAllSteps: outcome.justCompletedAllSteps,
    speechText,
  };
}
