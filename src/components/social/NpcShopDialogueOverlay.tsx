import React, { useEffect, useState } from "react";
import {
  RpgCoinIcon,
  RpgDiamondIcon,
  RpgFishIcon,
  RpgGemIcon,
  RpgMealBowlIcon,
  RpgQuestScrollIcon,
  RpgShopIcon,
} from "../ui/JuroRpgIcons";
import { CropIllustration } from "../farm/CropIllustration";
import { GameItemSvg } from "../items/GameItemSvg";
import { getLocalDateKey } from "../../domain/pet/circadianSchedule";
import {
  evaluateFloraRequestStock,
  evaluateKokoRequestStock,
  getFloraQuestSpeech,
  getFloraQuestThankYou,
  getFloraShopGreeting,
  getKokoQuestSpeech,
  getKokoQuestThankYou,
  getKokoShopGreeting,
  getRotatingFloraQuest,
  getRotatingKokoQuest,
  getVisitorBarterSpeech,
  getVisitorShopGreeting,
  resolveVisitorAffinityTier,
} from "../../domain/social/npcDailyEngine";
import {
  fulfillFloraRotatingQuest,
  fulfillKokoRotatingQuest,
} from "../../application/useCases/socialRitualUseCases";
import { notifyStoryTutorialEvent } from "../../application/useCases/storyTutorialUseCases";
import { STORY_NPC_INTRO_DIALOGUES } from "../../data/storyTutorialCatalog";
import {
  getStoryTutorialStep,
  isStoryNpcTarget,
} from "../../domain/story/storyTutorialEngine";
import {
  VISITOR_CATALOG,
  getVisitorDateKey,
  type VisitorId,
} from "../../data/visitorCatalog";
import { useFarmStore } from "../../stores/farmStore";
import { useGameStore } from "../../stores/gameStore";
import { useCookingStore } from "../../stores/cookingStore";
import { useSocialRitualStore } from "../../stores/socialRitualStore";
import { useUIStore } from "../../stores/uiStore";
import { countVisitorOfferItems, useVisitorStore } from "../../stores/visitorStore";
import { soundEffects } from "../../engine/audio/soundEffects";
import type { SocialNpcId } from "../../domain/pet/dailyRitualEngine";

export type DialogueSpeakerId = SocialNpcId | VisitorId;

export interface NpcShopDialogueOverlayProps {
  npcId: DialogueSpeakerId | null;
  onOpenShop: (npcId: DialogueSpeakerId) => void;
  onClose: () => void;
}

type DialogueMode = "greeting" | "chat";

/**
 * Lightweight in-world 3D speech bubble for valley NPCs & visitors:
 * Bibi Flora, Pak Koko, Rubah Lentera, and Pengelana Musim.
 * Zero modal backdrop, zero portrait frame, zero level/progress chrome.
 */
export const NpcShopDialogueOverlay: React.FC<NpcShopDialogueOverlayProps> = ({
  npcId,
  onOpenShop,
  onClose,
}) => {
  if (!npcId) return null;
  if (npcId === "lantern-fox" || npcId === "season-traveler") {
    return (
      <VisitorSpeechBubbleBody
        key={npcId}
        visitorId={npcId}
        onOpenShop={onOpenShop}
        onClose={onClose}
      />
    );
  }
  return (
    <ShopNpcSpeechBubbleBody
      key={npcId}
      npcId={npcId}
      onOpenShop={onOpenShop}
      onClose={onClose}
    />
  );
};

const ShopNpcSpeechBubbleBody: React.FC<{
  npcId: SocialNpcId;
  onOpenShop: (npcId: DialogueSpeakerId) => void;
  onClose: () => void;
}> = ({ npcId, onOpenShop, onClose }) => {
  const [mode, setMode] = useState<DialogueMode>("greeting");
  const [thankYouMessage, setThankYouMessage] = useState<string | null>(null);
  const [lastFulfilledReward, setLastFulfilledReward] = useState<{
    coins: number;
    points: number;
  } | null>(null);

  const caughtFish = useGameStore((s) => s.caughtFish);
  const crystals = useGameStore((s) => s.crystals);
  const floraLevel = useFarmStore((s) => s.floraLevel);
  const cropInventory = useFarmStore((s) => s.cropInventory);
  const cookedInventory = useCookingStore((s) => s.cookedInventory);
  const floraQuestCount = useSocialRitualStore((s) => s.npcQuestCounts?.flora ?? 0);
  const kokoQuestCount = useSocialRitualStore((s) => s.npcQuestCounts?.koko ?? 0);
  const isStoryActive = useUIStore((s) => s.isValleyTourActive);
  const storyStepIdx = useUIStore((s) => s.valleyTourStep);
  const activeStoryStep = isStoryActive ? getStoryTutorialStep(storyStepIdx) : null;
  const isStoryIntroTarget = isStoryNpcTarget(activeStoryStep, npcId);
  const [storyIntroDone, setStoryIntroDone] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        soundEffects.playDismiss();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const todayKey = getLocalDateKey();
  const isFlora = npcId === "flora";
  const npcName = isFlora ? "Bibi Flora" : "Pak Koko";
  const completedCount = isFlora ? floraQuestCount : kokoQuestCount;

  const floraQuest = isFlora
    ? getRotatingFloraQuest(todayKey, floraLevel, floraQuestCount)
    : null;
  const kokoQuest = !isFlora
    ? getRotatingKokoQuest(todayKey, kokoQuestCount)
    : null;

  const floraStock = floraQuest
    ? evaluateFloraRequestStock(floraQuest, cropInventory)
    : null;
  const kokoStock = kokoQuest
    ? evaluateKokoRequestStock(kokoQuest, {
        cookedInventory,
        caughtFish,
        crystals,
      })
    : null;

  const canFulfill = isFlora
    ? Boolean(floraStock?.canFulfill)
    : Boolean(kokoStock?.canFulfill);

  const greetingText = isFlora
    ? getFloraShopGreeting(todayKey, completedCount)
    : getKokoShopGreeting(todayKey, completedCount);

  const requestLine =
    isFlora && floraQuest
      ? getFloraQuestSpeech(floraQuest)
      : kokoQuest
      ? getKokoQuestSpeech(kokoQuest)
      : "";

  const handleFulfillQuest = () => {
    const res = isFlora
      ? fulfillFloraRotatingQuest(todayKey)
      : fulfillKokoRotatingQuest(todayKey);
    if (!res.ok) {
      soundEffects.playWarning();
      return;
    }
    const nextIdx = res.completedCount ?? completedCount + 1;
    setThankYouMessage(
      isFlora ? getFloraQuestThankYou(nextIdx) : getKokoQuestThankYou(nextIdx)
    );
    setLastFulfilledReward({
      coins: res.coinsEarned,
      points: res.valleyPointsEarned,
    });
  };

  const accentKeycapClass = isFlora ? "ui-keycap-sage" : "ui-keycap-primary";
  const accentTextClass = isFlora
    ? "text-[#1E5C38] hover:text-[#144328] dark:text-emerald-300 dark:hover:text-emerald-200"
    : "text-[#C2530E] hover:text-[#9A3F08] dark:text-amber-300 dark:hover:text-amber-200";

  return (
    <div
      role="dialog"
      aria-label={`Obrolan ${npcName}`}
      data-testid="npc-shop-dialogue"
      data-npc-id={npcId}
      data-dialogue-mode={mode}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      className="pointer-events-auto relative select-none animate-keycap-settle w-[min(284px,calc(100vw-1.5rem))] land-short:w-[min(272px,calc(100vw-1.5rem))] px-3.5 py-2.5 land-short:px-3 land-short:py-2 rounded-[12px] bg-[#FAF3E3]/97 dark:bg-[#1C1917]/97 border border-[#3B2314]/70 dark:border-[#4A3628] shadow-[inset_0_1px_0_rgba(255,255,255,0.88),0_2.5px_0_rgba(36,20,9,0.34)]"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-[6px] left-1/2 -translate-x-1/2 w-2.5 h-2.5 rotate-45 bg-[#FAF3E3] dark:bg-[#1C1917] border-r border-b border-[#3B2314]/70 dark:border-[#4A3628]"
      />

      <div className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-[#6B4F37] dark:text-amber-200/85 leading-none mb-1.5">
        {npcName}
      </div>

      {isStoryIntroTarget && !storyIntroDone ? (
        <div className="space-y-2.5" data-testid="npc-story-intro">
          <p className="font-sans text-[12px] land-short:text-[11px] font-medium text-[#2D1A0E] dark:text-neutral-100 leading-snug">
            {STORY_NPC_INTRO_DIALOGUES[npcId].greeting}
          </p>
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              data-testid="npc-story-intro-accept"
              onClick={() => {
                notifyStoryTutorialEvent(isFlora ? "npc_talk:flora" : "npc_talk:koko");
                setStoryIntroDone(true);
              }}
              className={`${accentKeycapClass} h-8 land-short:h-7 px-3 rounded-[7px] font-sans text-[11px] land-short:text-[10px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap`}
            >
              <span>{STORY_NPC_INTRO_DIALOGUES[npcId].actionLabel}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundEffects.playDismiss();
                onClose();
              }}
              className="px-2 py-1 rounded-[5px] font-sans text-[11px] font-semibold text-[#7A614A] hover:text-[#2D1A0E] cursor-pointer"
            >
              Nanti
            </button>
          </div>
        </div>
      ) : mode === "greeting" ? (
        <div className="space-y-2.5">
          <p className="font-sans text-[12px] land-short:text-[11px] font-medium text-[#2D1A0E] dark:text-neutral-100 leading-snug">
            {storyIntroDone ? STORY_NPC_INTRO_DIALOGUES[npcId].afterNote : greetingText}
          </p>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-testid="npc-dialogue-open-shop"
              onClick={() => {
                soundEffects.playClick();
                onOpenShop(npcId);
              }}
              className={`${accentKeycapClass} shrink-0 h-8 land-short:h-7 px-2.5 rounded-[7px] font-sans text-[11px] land-short:text-[10px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap`}
            >
              <RpgShopIcon size={12} />
              <span>Buka Toko</span>
            </button>

            <button
              type="button"
              data-testid="npc-dialogue-chat"
              onClick={() => {
                soundEffects.playPop();
                setThankYouMessage(null);
                setLastFulfilledReward(null);
                setMode("chat");
              }}
              className="ui-keycap flex-1 h-8 land-short:h-7 px-2.5 rounded-[7px] font-sans text-[11px] land-short:text-[10px] font-bold inline-flex items-center justify-center cursor-pointer whitespace-nowrap"
            >
              Mengobrol
            </button>

            <button
              type="button"
              data-testid="npc-dialogue-leave"
              onClick={() => {
                soundEffects.playDismiss();
                onClose();
              }}
              className="shrink-0 h-8 land-short:h-7 px-2.5 rounded-[7px] font-sans text-[11px] land-short:text-[10px] font-semibold text-[#6B4F37] hover:text-[#2D1A0E] hover:bg-[#EFE4CE]/80 dark:text-neutral-400 dark:hover:text-neutral-100 dark:hover:bg-[#2A2420] cursor-pointer whitespace-nowrap transition-colors"
            >
              Pergi
            </button>
          </div>
        </div>
      ) : (
        <div key={`chat-${completedCount}`} className="animate-icon-swap space-y-2">
          {thankYouMessage && (
            <p className="font-sans text-[11px] land-short:text-[10px] font-medium text-[#1E5C38] dark:text-emerald-300 leading-snug">
              {thankYouMessage}
            </p>
          )}
          <p className="font-sans text-[12px] land-short:text-[11px] font-medium text-[#2D1A0E] dark:text-neutral-100 leading-snug">
            {requestLine}
          </p>

          <div
            data-testid="npc-rotating-quest-card"
            className="flex items-center justify-between gap-2 pt-0.5"
          >
            <div className="flex items-center gap-2 min-w-0 text-[10px] font-mono-hud font-bold text-[#5C3D23] dark:text-neutral-300">
              {isFlora && floraQuest ? (
                <CropIllustration seedId={floraQuest.seedId} variant="crop" size={20} />
              ) : kokoQuest ? (
                <GameItemSvg kind={kokoQuest.itemKind} itemId={kokoQuest.itemId} size={20} />
              ) : null}
              <span className="inline-flex items-center gap-0.5 text-[#2D1A0E] dark:text-amber-100">
                <RpgCoinIcon size={11} />
                <span>+{isFlora ? floraQuest?.rewardCoins : kokoQuest?.rewardCoins}</span>
              </span>
              <span className="inline-flex items-center gap-0.5 text-[#C2530E] dark:text-amber-300">
                <RpgQuestScrollIcon size={11} />
                <span>
                  +{isFlora ? floraQuest?.rewardValleyPoints : kokoQuest?.rewardValleyPoints}P
                </span>
              </span>
              {lastFulfilledReward && (
                <span role="status" className="text-[#1E5C38] dark:text-emerald-300">
                  +{lastFulfilledReward.coins}
                </span>
              )}
            </div>

            <button
              type="button"
              data-testid="npc-quest-fulfill-btn"
              disabled={!canFulfill}
              onClick={handleFulfillQuest}
              className={`shrink-0 min-w-[68px] h-7 land-short:h-6.5 px-2.5 rounded-[7px] font-sans text-[10px] font-bold uppercase whitespace-nowrap ${
                canFulfill
                  ? `${accentKeycapClass} cursor-pointer`
                  : "border border-[#3B2314]/25 bg-[#EFE4CE]/70 dark:bg-[#241F1C] text-[#8A725B] dark:text-neutral-500 cursor-not-allowed"
              }`}
            >
              {canFulfill ? "Serahkan" : "-"}
            </button>
          </div>

          <div className="pt-1.5 border-t border-[#3B2314]/15 dark:border-[#4A3628]/70 flex items-center justify-between gap-2 font-sans text-[10px] font-bold leading-none">
            <button
              type="button"
              onClick={() => {
                soundEffects.playClick();
                setMode("greeting");
              }}
              className="px-1.5 py-1 -ml-1.5 rounded-[5px] cursor-pointer text-[#5C3D23] hover:text-[#2D1A0E] hover:bg-[#EFE4CE]/70 dark:text-neutral-300 dark:hover:text-white dark:hover:bg-[#2A2420] transition-colors"
            >
              Kembali
            </button>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  soundEffects.playClick();
                  onOpenShop(npcId);
                }}
                className={`px-2 py-1 rounded-[5px] cursor-pointer hover:bg-[#EFE4CE]/70 dark:hover:bg-[#2A2420] transition-colors ${accentTextClass}`}
              >
                Buka Toko
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEffects.playDismiss();
                  onClose();
                }}
                className="px-1.5 py-1 -mr-1.5 rounded-[5px] cursor-pointer text-[#7A614A] hover:text-[#2D1A0E] hover:bg-[#EFE4CE]/70 dark:text-neutral-400 dark:hover:text-neutral-200 dark:hover:bg-[#2A2420] transition-colors"
              >
                Pergi
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const VisitorSpeechBubbleBody: React.FC<{
  visitorId: VisitorId;
  onOpenShop: (npcId: DialogueSpeakerId) => void;
  onClose: () => void;
}> = ({ visitorId, onOpenShop, onClose }) => {
  const [mode, setMode] = useState<DialogueMode>("greeting");
  const [tradedJustNow, setTradedJustNow] = useState(false);

  // Subscribe so stock changes immediately re-evaluate barter readiness
  useGameStore((s) => s.caughtFish);
  useCookingStore((s) => s.cookedInventory);
  const tradedDates = useVisitorStore((s) => s.tradedDates);
  const tradeWithVisitor = useVisitorStore((s) => s.tradeWithVisitor);
  const visitorAffinity = useSocialRitualStore((s) => s.visitorAffinity);
  const isStoryActive = useUIStore((s) => s.isValleyTourActive);
  const storyStepIdx = useUIStore((s) => s.valleyTourStep);
  const activeStoryStep = isStoryActive ? getStoryTutorialStep(storyStepIdx) : null;
  const isStoryIntroTarget = isStoryNpcTarget(activeStoryStep, visitorId);
  const [storyIntroDone, setStoryIntroDone] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        soundEffects.playDismiss();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const visitor = VISITOR_CATALOG.find((v) => v.id === visitorId);
  if (!visitor) return null;

  const isLanternFox = visitorId === "lantern-fox";
  const dateKey = getVisitorDateKey();
  const alreadyTraded = tradedDates.includes(`${dateKey}:${visitorId}`);
  const available = countVisitorOfferItems(visitor);
  const canTrade = !alreadyTraded && available >= 1;
  const affinityTier = resolveVisitorAffinityTier(visitorAffinity[visitorId] ?? 0);

  const greetingText = getVisitorShopGreeting(visitorId, dateKey);
  const barterLine = getVisitorBarterSpeech(visitorId, alreadyTraded || tradedJustNow);

  const handleTrade = () => {
    if (!canTrade) {
      soundEffects.playWarning();
      return;
    }
    const ok = tradeWithVisitor(visitor, dateKey);
    if (!ok) {
      soundEffects.playError();
      return;
    }
    setTradedJustNow(true);
  };

  const accentKeycapClass = isLanternFox ? "ui-keycap-primary" : "ui-keycap-sage";
  const accentTextClass = isLanternFox
    ? "text-[#C2530E] hover:text-[#9A3F08] dark:text-amber-300 dark:hover:text-amber-200"
    : "text-[#1E5C38] hover:text-[#144328] dark:text-emerald-300 dark:hover:text-emerald-200";

  return (
    <div
      role="dialog"
      aria-label={`Obrolan ${visitor.name}`}
      data-testid="npc-shop-dialogue"
      data-npc-id={visitorId}
      data-dialogue-mode={mode}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      className="pointer-events-auto relative select-none animate-keycap-settle w-[min(284px,calc(100vw-1.5rem))] land-short:w-[min(272px,calc(100vw-1.5rem))] px-3.5 py-2.5 land-short:px-3 land-short:py-2 rounded-[12px] bg-[#FAF3E3]/97 dark:bg-[#1C1917]/97 border border-[#3B2314]/70 dark:border-[#4A3628] shadow-[inset_0_1px_0_rgba(255,255,255,0.88),0_2.5px_0_rgba(36,20,9,0.34)]"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-[6px] left-1/2 -translate-x-1/2 w-2.5 h-2.5 rotate-45 bg-[#FAF3E3] dark:bg-[#1C1917] border-r border-b border-[#3B2314]/70 dark:border-[#4A3628]"
      />

      <div className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-[#6B4F37] dark:text-amber-200/85 leading-none mb-1.5">
        {visitor.name}
      </div>

      {isStoryIntroTarget && !storyIntroDone ? (
        <div className="space-y-2.5" data-testid="npc-story-intro">
          <p className="font-sans text-[12px] land-short:text-[11px] font-medium text-[#2D1A0E] dark:text-neutral-100 leading-snug">
            {STORY_NPC_INTRO_DIALOGUES[visitorId].greeting}
          </p>
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              data-testid="npc-story-intro-accept"
              onClick={() => {
                notifyStoryTutorialEvent("npc_talk:visitor");
                setStoryIntroDone(true);
              }}
              className={`${accentKeycapClass} h-8 land-short:h-7 px-3 rounded-[7px] font-sans text-[11px] land-short:text-[10px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap`}
            >
              <span>{STORY_NPC_INTRO_DIALOGUES[visitorId].actionLabel}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundEffects.playDismiss();
                onClose();
              }}
              className="px-2 py-1 rounded-[5px] font-sans text-[11px] font-semibold text-[#7A614A] hover:text-[#2D1A0E] cursor-pointer"
            >
              Nanti
            </button>
          </div>
        </div>
      ) : mode === "greeting" ? (
        <div className="space-y-2.5">
          <p className="font-sans text-[12px] land-short:text-[11px] font-medium text-[#2D1A0E] dark:text-neutral-100 leading-snug">
            {storyIntroDone ? STORY_NPC_INTRO_DIALOGUES[visitorId].afterNote : greetingText}
          </p>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-testid="npc-dialogue-open-shop"
              onClick={() => {
                soundEffects.playClick();
                onOpenShop(visitorId);
              }}
              className={`${accentKeycapClass} shrink-0 h-8 land-short:h-7 px-2.5 rounded-[7px] font-sans text-[11px] land-short:text-[10px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap`}
            >
              <RpgShopIcon size={12} />
              <span>Buka Toko</span>
            </button>

            <button
              type="button"
              data-testid="npc-dialogue-chat"
              onClick={() => {
                soundEffects.playPop();
                setMode("chat");
              }}
              className="ui-keycap flex-1 h-8 land-short:h-7 px-2.5 rounded-[7px] font-sans text-[11px] land-short:text-[10px] font-bold inline-flex items-center justify-center cursor-pointer whitespace-nowrap"
            >
              Mengobrol
            </button>

            <button
              type="button"
              data-testid="npc-dialogue-leave"
              onClick={() => {
                soundEffects.playDismiss();
                onClose();
              }}
              className="shrink-0 h-8 land-short:h-7 px-2.5 rounded-[7px] font-sans text-[11px] land-short:text-[10px] font-semibold text-[#6B4F37] hover:text-[#2D1A0E] hover:bg-[#EFE4CE]/80 dark:text-neutral-400 dark:hover:text-neutral-100 dark:hover:bg-[#2A2420] cursor-pointer whitespace-nowrap transition-colors"
            >
              Pergi
            </button>
          </div>
        </div>
      ) : (
        <div key={`visitor-chat-${alreadyTraded ? "done" : "open"}`} className="animate-icon-swap space-y-2">
          <p className="font-sans text-[12px] land-short:text-[11px] font-medium text-[#2D1A0E] dark:text-neutral-100 leading-snug">
            {barterLine}
          </p>

          <div
            data-testid="npc-rotating-quest-card"
            className="flex items-center justify-between gap-2 pt-0.5"
          >
            <div className="flex items-center gap-2 min-w-0 text-[10px] font-mono-hud font-bold text-[#5C3D23] dark:text-neutral-300">
              {isLanternFox ? (
                <RpgFishIcon size={16} />
              ) : (
                <RpgMealBowlIcon size={16} />
              )}

              {visitor.rewardDiamonds > 0 ? (
                <span className="inline-flex items-center gap-0.5 text-[#0369A1] dark:text-sky-300">
                  <RpgDiamondIcon size={11} />
                  <span>+{visitor.rewardDiamonds}</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-0.5 text-[#1E5C38] dark:text-emerald-300">
                  <RpgGemIcon size={11} />
                  <span>+{visitor.rewardCrystalQty ?? 2}</span>
                </span>
              )}

              {affinityTier.bonusCoins > 0 && (
                <span className="inline-flex items-center gap-0.5 text-[#2D1A0E] dark:text-amber-100">
                  <RpgCoinIcon size={11} />
                  <span>+{affinityTier.bonusCoins}</span>
                </span>
              )}
              <span className="inline-flex items-center gap-0.5 text-[#C2530E] dark:text-amber-300">
                <RpgQuestScrollIcon size={11} />
                <span>+{affinityTier.bonusValleyPoints}P</span>
              </span>
            </div>

            {alreadyTraded ? (
              <span className="shrink-0 font-sans text-[10px] font-bold uppercase text-[#1E5C38] dark:text-emerald-300 px-2">
                Selesai
              </span>
            ) : (
              <button
                type="button"
                data-testid="npc-quest-fulfill-btn"
                disabled={!canTrade}
                onClick={handleTrade}
                className={`shrink-0 min-w-[68px] h-7 land-short:h-6.5 px-2.5 rounded-[7px] font-sans text-[10px] font-bold uppercase whitespace-nowrap ${
                  canTrade
                    ? `${accentKeycapClass} cursor-pointer`
                    : "border border-[#3B2314]/25 bg-[#EFE4CE]/70 dark:bg-[#241F1C] text-[#8A725B] dark:text-neutral-500 cursor-not-allowed"
                }`}
              >
                {canTrade ? "Tukar" : "-"}
              </button>
            )}
          </div>

          <div className="pt-1.5 border-t border-[#3B2314]/15 dark:border-[#4A3628]/70 flex items-center justify-between gap-2 font-sans text-[10px] font-bold leading-none">
            <button
              type="button"
              onClick={() => {
                soundEffects.playClick();
                setMode("greeting");
              }}
              className="px-1.5 py-1 -ml-1.5 rounded-[5px] cursor-pointer text-[#5C3D23] hover:text-[#2D1A0E] hover:bg-[#EFE4CE]/70 dark:text-neutral-300 dark:hover:text-white dark:hover:bg-[#2A2420] transition-colors"
            >
              Kembali
            </button>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  soundEffects.playClick();
                  onOpenShop(visitorId);
                }}
                className={`px-2 py-1 rounded-[5px] cursor-pointer hover:bg-[#EFE4CE]/70 dark:hover:bg-[#2A2420] transition-colors ${accentTextClass}`}
              >
                Buka Toko
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEffects.playDismiss();
                  onClose();
                }}
                className="px-1.5 py-1 -mr-1.5 rounded-[5px] cursor-pointer text-[#7A614A] hover:text-[#2D1A0E] hover:bg-[#EFE4CE]/70 dark:text-neutral-400 dark:hover:text-neutral-200 dark:hover:bg-[#2A2420] transition-colors"
              >
                Pergi
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
