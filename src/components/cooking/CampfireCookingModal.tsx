import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  RpgCloseIcon,
  RpgCoinIcon,
  RpgFoodIcon,
  RpgResetIcon,
} from "../ui/JuroRpgIcons";
import {
  RECIPE_CATALOG,
  getRecipeById,
  type CookingRecipe,
  type RecipeId,
} from "../../data/recipeCatalog";
import {
  FLIP_GOOD_MAX,
  FLIP_GOOD_MIN,
  FLIP_PERFECT_MAX,
  FLIP_PERFECT_MIN,
  createCampfireSimulation,
  getFlipZoneQuality,
  getHeatProfileSpec,
  isFlipInGoodZone,
  isFlipInPerfectZone,
  stepCampfireSimulation,
  triggerSkilletFlip,
  type CampfireSimState,
  type CookingOutcome,
} from "../../engine/cooking/cookingEngine";
import {
  countAvailableCrop,
  countAvailableFish,
  useCookingStore,
} from "../../stores/cookingStore";
import { useFarmStore } from "../../stores/farmStore";
import { useGameStore } from "../../stores/gameStore";
import { useMilestoneStore } from "../../stores/milestoneStore";
import { usePetStore } from "../../stores/petStore";
import { soundEffects } from "../../engine/audio/soundEffects";
import { earnCoins } from "../../application/useCases/careUseCases";
import {
  CampfireFlameSvg,
  CampfireSkilletScene,
  DishIllustration,
} from "./DishIllustration";
import { DiamondGemSvg } from "../fishing/FishingStageArt";

export interface CampfireCookingModalProps {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Interactive Campfire Cooking Modal (Dapur Api Unggun) with a 3-stage skillet minigame:
 * 1) Hold to fan the fire and keep heat inside the recipe's ideal ember band
 * 2) Rhythmic 2-step skillet flip timing
 * 3) Quality grading (Matang / Lezat / Istimewa) with bonus coins, XP, extra portions, or rare Diamond
 */
export const CampfireCookingModal: React.FC<CampfireCookingModalProps> = ({
  isOpen,
  onClose,
}) => {
  if (!isOpen) return null;
  return <CampfireCookingContent onClose={onClose} />;
};

const CampfireCookingContent: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [tab, setTab] = useState<"cook" | "dishes">("cook");
  const [activeRecipeId, setActiveRecipeId] = useState<RecipeId | null>(null);
  const [simView, setSimView] = useState<CampfireSimState | null>(null);
  const [tossActive, setTossActive] = useState(false);
  const [cookStreak, setCookStreak] = useState(0);
  const [fedResultDish, setFedResultDish] = useState(false);

  const fanPointerIdRef = useRef<number | null>(null);
  const fanKeyboardRef = useRef(false);
  const flipUnlockAtRef = useRef(0);
  const simRef = useRef<CampfireSimState | null>(null);
  const recipeRef = useRef<CookingRecipe | null>(null);
  const streakRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const lastSizzleRef = useRef(0);
  const tossTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const committedRef = useRef(false);
  const onCloseRef = useRef(onClose);
  const handleFlipActionRef = useRef<() => void>(() => {});

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const isCurrentlyFanning = () => fanPointerIdRef.current !== null || fanKeyboardRef.current;

  const cookedInventory = useCookingStore((s) => s.cookedInventory);
  const canCook = useCookingStore((s) => s.canCook);
  const cookRecipe = useCookingStore((s) => s.cookRecipe);
  const feedDishToJuro = useCookingStore((s) => s.feedDishToJuro);
  const sellDish = useCookingStore((s) => s.sellDish);
  useFarmStore((s) => s.cropInventory);
  useGameStore((s) => s.caughtFish);
  const coins = useGameStore((s) => s.coins);

  useEffect(() => {
    streakRef.current = cookStreak;
  }, [cookStreak]);

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (tossTimerRef.current) {
      clearTimeout(tossTimerRef.current);
      tossTimerRef.current = null;
    }
  }, []);

  const clearActiveMinigame = useCallback(() => {
    stopLoop();
    fanPointerIdRef.current = null;
    fanKeyboardRef.current = false;
    flipUnlockAtRef.current = 0;
    simRef.current = null;
    recipeRef.current = null;
    committedRef.current = false;
    setActiveRecipeId(null);
    setSimView(null);
    setTossActive(false);
    setFedResultDish(false);
  }, [stopLoop]);

  const handleClose = useCallback(() => {
    clearActiveMinigame();
    soundEffects.playDismiss();
    onCloseRef.current();
  }, [clearActiveMinigame]);

  useEffect(() => {
    return () => {
      stopLoop();
      fanPointerIdRef.current = null;
      fanKeyboardRef.current = false;
    };
  }, [stopLoop]);

  const commitCookingOutcome = useCallback(
    (recipe: CookingRecipe, outcome: CookingOutcome): boolean => {
      if (committedRef.current) return true;
      committedRef.current = true;

      const ok = cookRecipe(recipe.id, {
        extraPortions: outcome.extraPortions,
        qualityLabel: outcome.gradeLabel,
      });
      if (!ok) {
        committedRef.current = false;
        return false;
      }

      if (outcome.bonusCoins > 0) {
        earnCoins(outcome.bonusCoins, `cook_grade:${recipe.id}`);
      }
      if (outcome.bonusXp > 0) {
        usePetStore.getState().addXP(outcome.bonusXp);
      }
      if (outcome.diamondBonus) {
        useGameStore.getState().addCrystal("diamond", 1);
        useMilestoneStore.getState().recordActivity("crystal", 1);
        useGameStore
          .getState()
          .addLog("interaction", `Masakan istimewa ${recipe.name} menghasilkan 1 Kristal Berlian!`);
      }

      if (outcome.grade === "istimewa" || outcome.grade === "lezat") {
        setCookStreak((prev) => prev + 1);
      } else {
        setCookStreak(0);
      }

      soundEffects.playCookComplete(outcome.grade);
      return true;
    },
    [cookRecipe]
  );

  // Active 60fps simulation loop while in heat or flip phase
  useEffect(() => {
    if (!activeRecipeId || !simRef.current || simRef.current.phase === "done") {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      return;
    }

    let lastTs = performance.now();
    const tick = (now: number) => {
      const current = simRef.current;
      const recipe = recipeRef.current;
      if (!current || !recipe || current.phase === "done") return;

      const dt = Math.min((now - lastTs) / 1000, 0.05);
      lastTs = now;

      const prevPhase = current.phase;
      const next = stepCampfireSimulation(
        current,
        recipe,
        isCurrentlyFanning(),
        dt,
        streakRef.current
      );
      simRef.current = next;
      setSimView(next);

      if (next.phase === "heat") {
        const sizzleInterval = next.inIdealZone ? 210 : next.isScorching ? 140 : 380;
        if (now - lastSizzleRef.current >= sizzleInterval && next.heat >= 24) {
          lastSizzleRef.current = now;
          soundEffects.playCookSizzle(next.heat / 100);
        }
      } else if (prevPhase === "heat" && next.phase === "flip") {
        fanPointerIdRef.current = null;
        fanKeyboardRef.current = false;
        // Brief grace delay so lingering fan taps don't cause an instant Flip 1 miss
        flipUnlockAtRef.current = performance.now() + 280;
        soundEffects.playPop();
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [activeRecipeId, simView?.phase]);

  const handleFlipAction = useCallback(() => {
    const current = simRef.current;
    const recipe = recipeRef.current;
    if (!current || !recipe || current.phase !== "flip") return;
    if (performance.now() < flipUnlockAtRef.current) return;

    const next = triggerSkilletFlip(current, recipe, streakRef.current);
    simRef.current = next;
    setSimView(next);

    if (next.lastFlipQuality) {
      soundEffects.playCookFlip(next.lastFlipQuality);
    }

    setTossActive(true);
    if (tossTimerRef.current) clearTimeout(tossTimerRef.current);
    tossTimerRef.current = setTimeout(() => setTossActive(false), 260);

    if (next.phase === "flip") {
      // Short debounce between Flip 1 and Flip 2 to prevent accidental double-tap
      flipUnlockAtRef.current = performance.now() + 180;
      return;
    }

    if (next.phase === "done" && next.outcome) {
      stopLoop();
      const committed = commitCookingOutcome(recipe, next.outcome);
      if (!committed) {
        soundEffects.playWarning();
        clearActiveMinigame();
      }
    }
  }, [clearActiveMinigame, commitCookingOutcome, stopLoop]);

  useEffect(() => {
    handleFlipActionRef.current = handleFlipAction;
  }, [handleFlipAction]);

  const startMinigame = useCallback(
    (id: RecipeId) => {
      const recipe = getRecipeById(id);
      if (!recipe || !canCook(id)) return;
      stopLoop();
      fanPointerIdRef.current = null;
      fanKeyboardRef.current = false;
      flipUnlockAtRef.current = 0;
      committedRef.current = false;
      setFedResultDish(false);
      setTossActive(false);

      const initial = createCampfireSimulation(recipe);
      recipeRef.current = recipe;
      simRef.current = initial;
      lastSizzleRef.current = 0;
      setSimView(initial);
      setActiveRecipeId(id);
      soundEffects.playPop();
    },
    [canCook, stopLoop]
  );

  // Keyboard controls & focus-loss release
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        handleClose();
        return;
      }
      if (e.code === "Space" || e.code === "Enter") {
        const current = simRef.current;
        if (!current) return;
        e.preventDefault();
        if (current.phase === "heat") {
          fanKeyboardRef.current = true;
        } else if (current.phase === "flip" && !e.repeat) {
          handleFlipActionRef.current();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space" || e.code === "Enter") {
        fanKeyboardRef.current = false;
      }
    };

    const onPointerUpGlobal = (e: PointerEvent) => {
      if (fanPointerIdRef.current === null || fanPointerIdRef.current === e.pointerId) {
        fanPointerIdRef.current = null;
      }
    };

    const onReleaseAll = () => {
      fanPointerIdRef.current = null;
      fanKeyboardRef.current = false;
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("pointerup", onPointerUpGlobal);
    window.addEventListener("pointercancel", onPointerUpGlobal);
    window.addEventListener("blur", onReleaseAll);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("pointerup", onPointerUpGlobal);
      window.removeEventListener("pointercancel", onPointerUpGlobal);
      window.removeEventListener("blur", onReleaseAll);
      fanPointerIdRef.current = null;
      fanKeyboardRef.current = false;
    };
  }, [handleClose]);

  const ownedDishes = RECIPE_CATALOG.filter((r) => (cookedInventory[r.id] ?? 0) > 0);
  const activeRecipe = activeRecipeId ? getRecipeById(activeRecipeId) : null;
  const activeHeatSpec = activeRecipe ? getHeatProfileSpec(activeRecipe.heatProfile) : null;

  const flipInPerfect = simView !== null && isFlipInPerfectZone(simView.flipCursor);
  const flipInGood = simView !== null && isFlipInGoodZone(simView.flipCursor);
  const flipZoneQuality = simView !== null ? getFlipZoneQuality(simView.flipCursor) : "miss";

  const heatStatusLabel =
    simView && activeHeatSpec
      ? simView.isScorching
        ? "Terlalu Panas"
        : simView.inIdealZone
        ? "Bara Pas"
        : simView.heat < activeHeatSpec.idealMin
        ? "Kipas Bara"
        : "Redakan Api"
      : "";

  const content = (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center p-2.5 sm:p-4 bg-black/60 select-none"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          handleClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Api Unggun"
        data-testid="campfire-modal"
        data-cooking-phase={simView?.phase ?? "menu"}
        className="w-full max-w-md max-h-[88vh] flex flex-col rounded-[10px] bg-[#FDFBF7] dark:bg-[#121216] border-2 border-charcoal dark:border-[#232328] shadow-[0_6px_0_#18181B] overflow-hidden"
      >
        {/* Header */}
        <div className="px-4 py-3 bg-[#EFE9DC] dark:bg-[#1A1A20] border-b-2 border-charcoal flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <RpgFoodIcon size={20} />
            <h2 className="font-sans text-sm font-bold uppercase text-charcoal dark:text-white truncate">
              Api Unggun
            </h2>
            {cookStreak > 0 && (
              <span className="font-mono-hud text-[11px] font-bold text-juro-orange whitespace-nowrap">
                · Rentetan {cookStreak}
              </span>
            )}
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span className="inline-flex items-center gap-1 font-mono-hud text-xs font-bold tabular-nums text-charcoal dark:text-neutral-100">
              <RpgCoinIcon size={14} />
              <span>{coins}</span>
            </span>
            <button
              type="button"
              onClick={handleClose}
              className="rpg-slot w-8 h-8 rounded-[6px] bg-[#FDFBF7] dark:bg-[#09090B] border-2 border-charcoal shadow-[0_2px_0_#18181B] inline-flex items-center justify-center text-charcoal dark:text-white cursor-pointer"
              aria-label="Tutup"
            >
              <RpgCloseIcon size={14} />
            </button>
          </div>
        </div>

        {/* Interactive Multi-Stage Campfire Cooking View */}
        {activeRecipe && simView && activeHeatSpec ? (
          <div className="p-4 sm:p-5 flex flex-col items-center gap-3.5 bg-[#F5EFE2] dark:bg-[#16161B] overflow-y-auto">
            {/* Step header — clean unboxed metadata */}
            <div className="w-full flex items-center justify-between gap-2 text-xs font-bold">
              <span className="text-charcoal dark:text-white truncate">{activeRecipe.name}</span>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono-hud text-[11px] text-neutral-600 dark:text-neutral-400 whitespace-nowrap">
                  {simView.phase === "heat"
                    ? `Tahap 1/2 · ${activeHeatSpec.label}`
                    : simView.phase === "flip"
                    ? `Tahap 2/2 · Balik ${Math.min(simView.flipCount + 1, simView.totalFlips)}/${simView.totalFlips}`
                    : "Selesai"}
                </span>
                {simView.phase !== "done" && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEffects.playDismiss();
                      clearActiveMinigame();
                    }}
                    className="px-1.5 py-0.5 rounded-[4px] bg-[#EFE9DC] dark:bg-[#09090B] border border-charcoal/40 text-[10px] font-bold uppercase text-charcoal dark:text-neutral-200 hover:border-charcoal cursor-pointer"
                  >
                    Batal
                  </button>
                )}
              </div>
            </div>

            {simView.phase !== "done" ? (
              <>
                <CampfireSkilletScene
                  recipeId={activeRecipe.id}
                  heat={simView.heat}
                  inIdealZone={simView.inIdealZone}
                  isScorching={simView.isScorching}
                  tossActive={tossActive}
                  phase={simView.phase}
                />

                {/* PHASE 1: HEAT MANAGEMENT */}
                {simView.phase === "heat" && (
                  <div className="w-full space-y-3">
                    {/* Doneness progress */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] font-bold">
                        <span className="text-neutral-600 dark:text-neutral-400">Kematangan</span>
                        <span className="font-mono-hud tabular-nums text-charcoal dark:text-neutral-100">
                          {Math.round(simView.doneness * 100)}%
                        </span>
                      </div>
                      <div
                        role="progressbar"
                        aria-label="Kematangan masakan"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={Math.round(simView.doneness * 100)}
                        data-testid="cooking-doneness-meter"
                        className="w-full h-3 rounded-[4px] bg-[#E5DEC9] dark:bg-[#09090B] border-2 border-charcoal overflow-hidden"
                      >
                        <div
                          style={{ transform: `scaleX(${simView.doneness})` }}
                          className="h-full w-full origin-left bg-emerald-500"
                        />
                      </div>
                    </div>

                    {/* Ember Heat Gauge */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] font-bold">
                        <span
                          className={
                            simView.isScorching
                              ? "text-rose-700 dark:text-rose-400"
                              : simView.inIdealZone
                              ? "text-emerald-700 dark:text-emerald-400"
                              : "text-amber-700 dark:text-amber-400"
                          }
                        >
                          {heatStatusLabel}
                        </span>
                        <span className="font-mono-hud tabular-nums text-neutral-600 dark:text-neutral-400">
                          Suhu {Math.round(simView.heat)}
                        </span>
                      </div>

                      <div
                        role="progressbar"
                        aria-label="Suhu bara api unggun"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={Math.round(simView.heat)}
                        data-testid="cooking-heat-meter"
                        data-in-ideal={simView.inIdealZone ? "true" : "false"}
                        data-scorching={simView.isScorching ? "true" : "false"}
                        className="relative w-full h-7 rounded-[6px] bg-[#2D1A0E] border-2 border-charcoal overflow-hidden"
                      >
                        {/* Ideal Ember Band */}
                        <div
                          aria-hidden="true"
                          className="absolute top-0 bottom-0 bg-emerald-400/80 border-x-2 border-emerald-700"
                          style={{
                            left: `${activeHeatSpec.idealMin}%`,
                            width: `${activeHeatSpec.idealMax - activeHeatSpec.idealMin}%`,
                          }}
                        />
                        {/* Scorch Danger Tail */}
                        <div
                          aria-hidden="true"
                          className="absolute top-0 bottom-0 right-0 bg-rose-600/65"
                          style={{
                            left: `${activeHeatSpec.scorchThreshold}%`,
                          }}
                        />
                        {/* Live Heat Indicator (clamped inside track so needle never clips) */}
                        <div
                          aria-hidden="true"
                          className="absolute top-0 bottom-0 w-2 -translate-x-1/2 bg-[#FDFBF7] border border-charcoal z-10"
                          style={{ left: `clamp(4px, ${simView.heat}%, calc(100% - 4px))` }}
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      onContextMenu={(e) => e.preventDefault()}
                      onPointerDown={(e) => {
                        if (e.pointerType === "mouse" && e.button !== 0) return;
                        e.preventDefault();
                        e.stopPropagation();
                        try {
                          e.currentTarget.setPointerCapture(e.pointerId);
                        } catch {
                          // synthetic pointer events without active pointerId
                        }
                        fanPointerIdRef.current = e.pointerId;
                      }}
                      onPointerUp={(e) => {
                        e.stopPropagation();
                        try {
                          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                            e.currentTarget.releasePointerCapture(e.pointerId);
                          }
                        } catch {
                          // ignore if not captured
                        }
                        if (fanPointerIdRef.current === e.pointerId) {
                          fanPointerIdRef.current = null;
                        }
                      }}
                      onPointerCancel={(e) => {
                        e.stopPropagation();
                        if (fanPointerIdRef.current === e.pointerId) {
                          fanPointerIdRef.current = null;
                        }
                      }}
                      className={`rpg-slot select-none w-full py-2.5 rounded-[6px] text-white border-2 border-charcoal shadow-[0_3px_0_#18181B] font-sans text-sm font-bold uppercase cursor-pointer touch-none transition-colors ${
                        simView.inIdealZone
                          ? "bg-emerald-600"
                          : simView.isScorching
                          ? "bg-rose-600"
                          : "bg-juro-orange"
                      }`}
                    >
                      Tahan Kipas Api
                    </button>
                  </div>
                )}

                {/* PHASE 2: RHYTHMIC SKILLET FLIP */}
                {simView.phase === "flip" && (
                  <div className="w-full space-y-3">
                    <div className="h-5 flex items-center justify-between text-xs font-bold">
                      <span
                        className={
                          flipInPerfect
                            ? "text-emerald-700 dark:text-emerald-400"
                            : flipInGood
                            ? "text-amber-700 dark:text-amber-400"
                            : "text-neutral-600 dark:text-neutral-400"
                        }
                      >
                        {flipInPerfect
                          ? "Tepat Sempurna!"
                          : flipInGood
                          ? "Pas!"
                          : "Arahkan ke tengah"}
                      </span>
                      {simView.lastFlipQuality && (
                        <span
                          className={`font-mono-hud text-[11px] font-bold ${
                            simView.lastFlipQuality === "perfect"
                              ? "text-emerald-700 dark:text-emerald-400"
                              : simView.lastFlipQuality === "good"
                              ? "text-amber-700 dark:text-amber-400"
                              : "text-rose-600 dark:text-rose-400"
                          }`}
                        >
                          Balik 1:{" "}
                          {simView.lastFlipQuality === "perfect"
                            ? "Sempurna"
                            : simView.lastFlipQuality === "good"
                            ? "Pas"
                            : "Meleset"}
                        </span>
                      )}
                    </div>

                    <div
                      role="progressbar"
                      aria-label="Ketepatan membalik wajan"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Math.round(simView.flipCursor)}
                      data-testid="cooking-flip-meter"
                      data-flip-zone={flipZoneQuality}
                      className="relative w-full h-8 rounded-[6px] bg-[#2D1A0E] border-2 border-charcoal overflow-hidden"
                    >
                      {/* Good Band */}
                      <div
                        aria-hidden="true"
                        className="absolute top-0 bottom-0 bg-amber-400/55"
                        style={{
                          left: `${FLIP_GOOD_MIN}%`,
                          width: `${FLIP_GOOD_MAX - FLIP_GOOD_MIN}%`,
                        }}
                      />
                      {/* Perfect Center Band */}
                      <div
                        aria-hidden="true"
                        className="absolute top-0 bottom-0 bg-emerald-400/90 border-x-2 border-emerald-700"
                        style={{
                          left: `${FLIP_PERFECT_MIN}%`,
                          width: `${FLIP_PERFECT_MAX - FLIP_PERFECT_MIN}%`,
                        }}
                      />
                      {/* Moving Skillet Timing Needle (clamped inside track) */}
                      <div
                        aria-hidden="true"
                        className="absolute top-0 bottom-0 w-2 -translate-x-1/2 bg-[#FDFBF7] border border-charcoal z-10"
                        style={{ left: `clamp(4px, ${simView.flipCursor}%, calc(100% - 4px))` }}
                      />
                    </div>

                    <button
                      type="button"
                      onContextMenu={(e) => e.preventDefault()}
                      onPointerDown={(e) => {
                        if (e.pointerType === "mouse" && e.button !== 0) return;
                        e.preventDefault();
                        e.stopPropagation();
                        handleFlipAction();
                      }}
                      onClick={(e) => {
                        // Keyboard/assistive click fallback only when pointerdown did not run
                        if (e.detail === 0) {
                          handleFlipAction();
                        }
                      }}
                      className={`rpg-slot select-none touch-none w-full py-2.5 rounded-[6px] text-white border-2 border-charcoal shadow-[0_3px_0_#18181B] font-sans text-sm font-bold uppercase cursor-pointer transition-colors ${
                        flipInPerfect
                          ? "bg-emerald-600"
                          : flipInGood
                          ? "bg-amber-600"
                          : "bg-juro-orange"
                      }`}
                    >
                      {flipInPerfect ? "Balik Sekarang!" : "Balik Wajan"}
                    </button>
                  </div>
                )}
              </>
            ) : (
              /* PHASE 3: COOKING OUTCOME CARD */
              simView.outcome && (
                <div className="w-full flex flex-col items-center text-center gap-3 py-1">
                  <DishIllustration id={activeRecipe.id} size={60} />

                  <div className="space-y-1">
                    <div className="flex items-center justify-center gap-2">
                      <span
                        className={`font-sans text-base font-extrabold uppercase ${
                          simView.outcome.grade === "istimewa"
                            ? "text-emerald-700 dark:text-emerald-400"
                            : simView.outcome.grade === "lezat"
                            ? "text-juro-orange"
                            : "text-charcoal dark:text-white"
                        }`}
                      >
                        {simView.outcome.gradeLabel}
                      </span>
                      <span className="text-neutral-400" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-mono-hud text-sm font-bold tabular-nums text-charcoal dark:text-neutral-200">
                        {simView.outcome.score}/100
                      </span>
                    </div>

                    {/* Clean unboxed rewards summary */}
                    <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 font-mono-hud text-xs font-bold tabular-nums text-neutral-700 dark:text-neutral-300">
                      <span>+{1 + simView.outcome.extraPortions} Porsi</span>
                      {simView.outcome.bonusCoins > 0 && (
                        <>
                          <span className="text-neutral-400" aria-hidden="true">
                            ·
                          </span>
                          <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400">
                            <RpgCoinIcon size={13} />+{simView.outcome.bonusCoins}
                          </span>
                        </>
                      )}
                      {simView.outcome.bonusXp > 0 && (
                        <>
                          <span className="text-neutral-400" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-emerald-700 dark:text-emerald-400">
                            +{simView.outcome.bonusXp} XP
                          </span>
                        </>
                      )}
                      {simView.outcome.diamondBonus && (
                        <>
                          <span className="text-neutral-400" aria-hidden="true">
                            ·
                          </span>
                          <span className="inline-flex items-center gap-1 text-sky-600 dark:text-sky-400">
                            <DiamondGemSvg size={14} /> +1 Berlian
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="w-full grid grid-cols-3 gap-2 pt-2">
                    <button
                      type="button"
                      disabled={fedResultDish || (cookedInventory[activeRecipe.id] ?? 0) < 1}
                      onClick={() => {
                        if (feedDishToJuro(activeRecipe.id)) {
                          setFedResultDish(true);
                        }
                      }}
                      className={`rpg-slot py-2 px-2 rounded-[6px] border-2 border-charcoal shadow-[0_2px_0_#18181B] font-sans text-[11px] font-bold uppercase whitespace-nowrap ${
                        fedResultDish || (cookedInventory[activeRecipe.id] ?? 0) < 1
                          ? "bg-neutral-200 dark:bg-neutral-800 text-neutral-500 cursor-not-allowed"
                          : "bg-juro-orange text-white cursor-pointer"
                      }`}
                    >
                      {fedResultDish ? "Diberikan" : "Sajikan"}
                    </button>
                    <button
                      type="button"
                      disabled={!canCook(activeRecipe.id)}
                      onClick={() => startMinigame(activeRecipe.id)}
                      className={`rpg-slot inline-flex items-center justify-center gap-1 py-2 px-2 rounded-[6px] border-2 border-charcoal shadow-[0_2px_0_#18181B] font-sans text-[11px] font-bold uppercase whitespace-nowrap ${
                        canCook(activeRecipe.id)
                          ? "bg-emerald-600 text-white cursor-pointer"
                          : "bg-neutral-200 dark:bg-neutral-800 text-neutral-500 cursor-not-allowed"
                      }`}
                    >
                      <RpgResetIcon size={12} />
                      <span>Lagi</span>
                    </button>
                    <button
                      type="button"
                      onClick={clearActiveMinigame}
                      className="rpg-slot py-2 px-2 rounded-[6px] bg-[#EFE9DC] dark:bg-[#09090B] text-charcoal dark:text-white border-2 border-charcoal shadow-[0_2px_0_#18181B] font-sans text-[11px] font-bold uppercase whitespace-nowrap cursor-pointer"
                    >
                      Resep
                    </button>
                  </div>
                </div>
              )
            )}
          </div>
        ) : (
          <>
            {/* Navigation Tabs */}
            <div className="px-4 py-2 border-b-2 border-dashed border-charcoal/15 dark:border-neutral-800 grid grid-cols-2 gap-2 bg-[#FDFBF7] dark:bg-[#121216]">
              <button
                type="button"
                onClick={() => {
                  soundEffects.playTab();
                  setTab("cook");
                }}
                className={`py-1.5 rounded-[6px] border-2 border-charcoal font-sans text-xs font-bold uppercase cursor-pointer ${
                  tab === "cook"
                    ? "bg-juro-orange text-white shadow-[0_2px_0_#18181B]"
                    : "bg-[#EFE9DC] dark:bg-[#1C1C22] text-charcoal dark:text-neutral-200"
                }`}
              >
                Masak
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEffects.playTab();
                  setTab("dishes");
                }}
                className={`py-1.5 rounded-[6px] border-2 border-charcoal font-sans text-xs font-bold uppercase cursor-pointer ${
                  tab === "dishes"
                    ? "bg-juro-orange text-white shadow-[0_2px_0_#18181B]"
                    : "bg-[#EFE9DC] dark:bg-[#1C1C22] text-charcoal dark:text-neutral-200"
                }`}
              >
                Hidangan{ownedDishes.length > 0 ? ` (${ownedDishes.length})` : ""}
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-2.5">
              {tab === "cook" ? (
                RECIPE_CATALOG.map((recipe) => {
                  const ready = canCook(recipe.id);
                  const heatSpec = getHeatProfileSpec(recipe.heatProfile);
                  const ownedQty = cookedInventory[recipe.id] ?? 0;
                  return (
                    <div
                      key={recipe.id}
                      className="p-2.5 rounded-[8px] bg-[#F5EFE2] dark:bg-[#1A1A20] border-2 border-charcoal/80 dark:border-[#2C2C34] flex items-center gap-3"
                    >
                      <div className="w-11 h-11 rounded-[6px] bg-[#FDFBF7] dark:bg-[#09090B] border-2 border-charcoal/60 flex items-center justify-center shrink-0">
                        <DishIllustration id={recipe.id} size={32} />
                      </div>
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-baseline gap-1.5 min-w-0">
                          <h3 className="text-sm font-bold text-charcoal dark:text-white truncate">
                            {recipe.name}
                          </h3>
                          {ownedQty > 0 && (
                            <span className="font-mono-hud text-[11px] font-bold text-neutral-500 dark:text-neutral-400 shrink-0">
                              ×{ownedQty}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-semibold">
                          <span className="text-amber-700 dark:text-amber-400">
                            {heatSpec.label}
                          </span>
                          <span className="text-neutral-400" aria-hidden="true">
                            ·
                          </span>
                          {recipe.ingredients.map((ing) => {
                            const have =
                              ing.kind === "any_fish"
                                ? countAvailableFish()
                                : ing.seedId
                                ? countAvailableCrop(ing.seedId)
                                : 0;
                            const ok = have >= ing.qty;
                            return (
                              <span
                                key={`${recipe.id}-${ing.label}`}
                                className={
                                  ok
                                    ? "text-charcoal dark:text-neutral-200"
                                    : "text-neutral-400 dark:text-neutral-500"
                                }
                              >
                                {ing.label}{" "}
                                <span className="font-mono-hud tabular-nums">
                                  {have}/{ing.qty}
                                </span>
                              </span>
                            );
                          })}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={!ready}
                        onClick={() => startMinigame(recipe.id)}
                        className={`rpg-slot shrink-0 px-3 py-2 rounded-[6px] border-2 border-charcoal font-sans text-xs font-bold uppercase whitespace-nowrap ${
                          ready
                            ? "bg-juro-orange text-white shadow-[0_2px_0_#18181B] cursor-pointer"
                            : "bg-neutral-200 dark:bg-neutral-800 text-neutral-500 cursor-not-allowed opacity-70"
                        }`}
                      >
                        Masak
                      </button>
                    </div>
                  );
                })
              ) : ownedDishes.length === 0 ? (
                <div className="py-10 flex flex-col items-center gap-2 text-xs font-semibold text-neutral-500">
                  <CampfireFlameSvg size={44} />
                  <span>Belum ada hidangan matang</span>
                </div>
              ) : (
                ownedDishes.map((recipe) => {
                  const qty = cookedInventory[recipe.id] ?? 0;
                  return (
                    <div
                      key={recipe.id}
                      className="p-2.5 rounded-[8px] bg-[#F5EFE2] dark:bg-[#1A1A20] border-2 border-charcoal/80 dark:border-[#2C2C34] flex items-center gap-2.5"
                    >
                      <div className="w-11 h-11 rounded-[6px] bg-[#FDFBF7] dark:bg-[#09090B] border-2 border-charcoal/60 flex items-center justify-center shrink-0">
                        <DishIllustration id={recipe.id} size={32} />
                      </div>
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-baseline gap-1.5">
                          <h3 className="text-sm font-bold text-charcoal dark:text-white truncate">
                            {recipe.name}
                          </h3>
                          {qty > 1 && (
                            <span className="font-mono-hud text-[11px] font-bold text-neutral-500 dark:text-neutral-400 shrink-0">
                              ×{qty}
                            </span>
                          )}
                        </div>
                        <p className="font-mono-hud text-[11px] font-semibold text-neutral-600 dark:text-neutral-400">
                          +{recipe.hungerRestore} Kenyang · +{recipe.happinessRestore} Bahagia
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => feedDishToJuro(recipe.id)}
                          className="rpg-slot h-8 px-2.5 rounded-[6px] bg-juro-orange text-white border-2 border-charcoal shadow-[0_2px_0_#18181B] font-sans text-[11px] font-bold uppercase inline-flex items-center justify-center whitespace-nowrap cursor-pointer"
                        >
                          Makan
                        </button>
                        <button
                          type="button"
                          onClick={() => sellDish(recipe.id, 1)}
                          className="rpg-slot h-8 px-2.5 rounded-[6px] bg-emerald-600 text-white border-2 border-charcoal shadow-[0_2px_0_#18181B] font-sans text-[11px] font-bold uppercase inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer"
                        >
                          <RpgCoinIcon size={14} />
                          <span>{recipe.sellPrice}</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );

  return typeof document !== "undefined"
    ? createPortal(content, document.body)
    : content;
};
