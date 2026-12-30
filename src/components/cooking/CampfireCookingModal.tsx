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
  getCampfireRecipes,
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
import { getLocalDateKey } from "../../domain/pet/circadianSchedule";
import {
  CampfireFlameSvg,
  CampfireSkilletScene,
  DishIllustration,
} from "./DishIllustration";
import { DiamondGemSvg } from "../fishing/FishingStageArt";

const CAMPFIRE_DAILY_DIAMOND_KEY = "juro_campfire_diamond_date_v1";

function tryClaimDailyCampfireDiamond(): boolean {
  const today = getLocalDateKey();
  try {
    if (localStorage.getItem(CAMPFIRE_DAILY_DIAMOND_KEY) === today) {
      return false;
    }
    localStorage.setItem(CAMPFIRE_DAILY_DIAMOND_KEY, today);
    return true;
  } catch {
    return false;
  }
}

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
  const [fedResultDish, setFedResultDish] = useState(false);
  const [diamondAwarded, setDiamondAwarded] = useState(false);

  const fanPointerIdRef = useRef<number | null>(null);
  const fanKeyboardRef = useRef(false);
  const flipUnlockAtRef = useRef(0);
  const simRef = useRef<CampfireSimState | null>(null);
  const recipeRef = useRef<CookingRecipe | null>(null);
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
    setDiamondAwarded(false);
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
      if (outcome.diamondBonus && tryClaimDailyCampfireDiamond()) {
        setDiamondAwarded(true);
        useGameStore.getState().addCrystal("diamond", 1);
        useMilestoneStore.getState().recordActivity("crystal", 1);
        useGameStore
          .getState()
          .addLog("interaction", `Masakan istimewa ${recipe.name} menghasilkan 1 Kristal Berlian harian!`);
      } else {
        setDiamondAwarded(false);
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
        0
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

    const next = triggerSkilletFlip(current, recipe, 0);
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

  const content = (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center p-2.5 sm:p-4 bg-[#1A1008]/60 select-none"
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
        className="ui-wood-shell w-full max-w-md max-h-[88vh] flex flex-col rounded-[12px] overflow-hidden animate-scale-up"
      >
        {/* Wooden Hearth Header */}
        <div className="ui-wood-header px-3.5 py-2.5 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 rounded-[7px] bg-[#4A2A12] border-2 border-[#3B2314] shadow-inner flex items-center justify-center shrink-0">
              <RpgFoodIcon size={18} />
            </span>
            <h2 className="font-sans text-sm font-extrabold uppercase tracking-wide text-[#FFFBEB] truncate">
              Api Unggun
            </h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[7px] bg-[#3B2314] border-2 border-[#D98B2B] shadow-[0_2px_0_#241409] font-mono-hud text-xs font-bold tabular-nums text-[#FEF3C7]">
              <RpgCoinIcon size={13} />
              <span>{coins}</span>
            </span>
            <button
              type="button"
              onClick={handleClose}
              className="rpg-slot w-8 h-8 rounded-[7px] bg-[#FAF3E3] dark:bg-[#1C1917] border-2 border-[#3B2314] shadow-[inset_0_2px_0_#FFFFFF,0_2px_0_#241409] inline-flex items-center justify-center text-[#2D1A0E] hover:text-[#E86A17] dark:text-white cursor-pointer"
              aria-label="Tutup"
            >
              <RpgCloseIcon size={14} />
            </button>
          </div>
        </div>

        <div className="ui-parchment-well flex-1 min-h-0 flex flex-col m-2 rounded-[9px] overflow-hidden">

        {/* Interactive Multi-Stage Campfire Cooking View — minimal, animation-first */}
        {activeRecipe && simView && activeHeatSpec ? (
          <div className="p-3.5 sm:p-4 flex flex-col items-center gap-3 bg-[#FAF3E3] dark:bg-[#161412] overflow-y-auto">
            {/* Compact header: recipe name + cancel */}
            <div className="w-full flex items-center justify-between gap-2 text-xs font-bold">
              <span className="text-[#2D1A0E] dark:text-white truncate">{activeRecipe.name}</span>
              <div className="flex items-center gap-2 shrink-0">
                {simView.phase !== "done" && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEffects.playDismiss();
                      clearActiveMinigame();
                    }}
                    className="px-2.5 py-1 rounded-[6px] bg-[#EFE4CE] dark:bg-[#1C1917] border-2 border-[#3B2314] shadow-[0_2px_0_#241409] text-[10px] font-bold uppercase text-[#2D1A0E] dark:text-neutral-200 hover:border-[#E86A17] hover:text-[#B84D0D] cursor-pointer transition-colors"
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

                {/* PHASE 1: HEAT MANAGEMENT — pure visual gauges */}
                {simView.phase === "heat" && (
                  <div className="w-full space-y-2.5">
                    <div
                      role="progressbar"
                      aria-label="Kematangan masakan"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Math.round(simView.doneness * 100)}
                      data-testid="cooking-doneness-meter"
                      className="w-full h-3 rounded-[4px] bg-[#E2D4B8] dark:bg-[#141210] border-2 border-[#3B2314] overflow-hidden"
                    >
                      <div
                        style={{ transform: `scaleX(${simView.doneness})` }}
                        className="h-full w-full origin-left bg-[#267347]"
                      />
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
                      className="relative w-full h-6 rounded-[6px] bg-[#2D1A0E] border-2 border-[#3B2314] overflow-hidden"
                    >
                        {/* Ideal Ember Band */}
                        <div
                          aria-hidden="true"
                          className="absolute top-0 bottom-0 bg-[#3EB874]/85 border-x-2 border-[#1B5736]"
                          style={{
                            left: `${activeHeatSpec.idealMin}%`,
                            width: `${activeHeatSpec.idealMax - activeHeatSpec.idealMin}%`,
                          }}
                        />
                        {/* Scorch Danger Tail */}
                        <div
                          aria-hidden="true"
                          className="absolute top-0 bottom-0 right-0 bg-[#C83E43]/70"
                          style={{
                            left: `${activeHeatSpec.scorchThreshold}%`,
                          }}
                        />
                        {/* Live Heat Indicator (clamped inside track so needle never clips) */}
                        <div
                          aria-hidden="true"
                          className="absolute top-0 bottom-0 w-2 -translate-x-1/2 bg-[#FAF3E3] border-x border-[#2D1A0E] z-10"
                          style={{ left: `clamp(4px, ${simView.heat}%, calc(100% - 4px))` }}
                        />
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
                      className={`rpg-slot select-none w-full py-2.5 rounded-[7px] text-white border-2 border-[#3B2314] shadow-[inset_0_2px_0_rgba(255,255,255,0.28),0_3px_0_#241409] font-sans text-sm font-bold uppercase cursor-pointer touch-none transition-colors ${
                        simView.inIdealZone
                          ? "bg-[#267347]"
                          : simView.isScorching
                          ? "bg-[#C83E43]"
                          : "bg-[#E86A17]"
                      }`}
                    >
                      Tahan Kipas Api
                    </button>
                  </div>
                )}

                {/* PHASE 2: RHYTHMIC SKILLET FLIP — minimal pips + bar */}
                {simView.phase === "flip" && (
                  <div className="w-full space-y-2.5">
                    <div className="flex items-center justify-center gap-1.5">
                      {Array.from({ length: simView.totalFlips }).map((_, idx) => (
                        <span
                          key={idx}
                          className={`w-2.5 h-2.5 rounded-[2px] border-2 border-[#3B2314] ${
                            idx < simView.flipCount
                              ? "bg-[#267347]"
                              : idx === simView.flipCount
                              ? "bg-[#E86A17]"
                              : "bg-[#E2D4B8] dark:bg-[#141210]"
                          }`}
                        />
                      ))}
                    </div>

                    <div
                      role="progressbar"
                      aria-label="Ketepatan membalik wajan"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Math.round(simView.flipCursor)}
                      data-testid="cooking-flip-meter"
                      data-flip-zone={flipZoneQuality}
                      className="relative w-full h-8 rounded-[6px] bg-[#2D1A0E] border-2 border-[#3B2314] overflow-hidden"
                    >
                      {/* Good Band */}
                      <div
                        aria-hidden="true"
                        className="absolute top-0 bottom-0 bg-[#E8B143]/60"
                        style={{
                          left: `${FLIP_GOOD_MIN}%`,
                          width: `${FLIP_GOOD_MAX - FLIP_GOOD_MIN}%`,
                        }}
                      />
                      {/* Perfect Center Band */}
                      <div
                        aria-hidden="true"
                        className="absolute top-0 bottom-0 bg-[#3EB874]/90 border-x-2 border-[#1B5736]"
                        style={{
                          left: `${FLIP_PERFECT_MIN}%`,
                          width: `${FLIP_PERFECT_MAX - FLIP_PERFECT_MIN}%`,
                        }}
                      />
                      {/* Moving Skillet Timing Needle (clamped inside track) */}
                      <div
                        aria-hidden="true"
                        className="absolute top-0 bottom-0 w-2 -translate-x-1/2 bg-[#FAF3E3] border-x border-[#2D1A0E] z-10"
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
                      className={`rpg-slot select-none touch-none w-full py-2.5 rounded-[7px] text-white border-2 border-[#3B2314] shadow-[inset_0_2px_0_rgba(255,255,255,0.28),0_3px_0_#241409] font-sans text-sm font-bold uppercase cursor-pointer transition-colors ${
                        flipInPerfect
                          ? "bg-[#267347]"
                          : flipInGood
                          ? "bg-[#C78328]"
                          : "bg-[#E86A17]"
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
                            ? "text-[#1E5C38] dark:text-emerald-400"
                            : simView.outcome.grade === "lezat"
                            ? "text-[#D85E10]"
                            : "text-[#2D1A0E] dark:text-white"
                        }`}
                      >
                        {simView.outcome.gradeLabel}
                      </span>
                      <span className="text-[#8C7055]" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-mono-hud text-sm font-bold tabular-nums text-[#2D1A0E] dark:text-neutral-200">
                        Skor {simView.outcome.score}
                      </span>
                    </div>

                    {/* Clean unboxed rewards summary */}
                    <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 font-mono-hud text-xs font-bold tabular-nums text-[#4F3520] dark:text-neutral-300">
                      <span>+{1 + simView.outcome.extraPortions} Porsi</span>
                      {simView.outcome.bonusCoins > 0 && (
                        <>
                          <span className="text-[#8C7055]" aria-hidden="true">
                            ·
                          </span>
                          <span className="inline-flex items-center gap-1 text-[#A6651A] dark:text-amber-400">
                            <RpgCoinIcon size={13} />+{simView.outcome.bonusCoins}
                          </span>
                        </>
                      )}
                      {simView.outcome.bonusXp > 0 && (
                        <>
                          <span className="text-[#8C7055]" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-[#1E5C38] dark:text-emerald-400">
                            +{simView.outcome.bonusXp} XP
                          </span>
                        </>
                      )}
                      {diamondAwarded && (
                        <>
                          <span className="text-[#8C7055]" aria-hidden="true">
                            ·
                          </span>
                          <span className="inline-flex items-center gap-1 text-[#2473A8] dark:text-sky-400">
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
                      className={`rpg-slot py-2 px-2 rounded-[7px] font-sans text-[11px] font-bold uppercase whitespace-nowrap ${
                        fedResultDish || (cookedInventory[activeRecipe.id] ?? 0) < 1
                          ? "ui-plaque-muted cursor-not-allowed"
                          : "bg-[#E86A17] hover:bg-[#D85E10] text-white border-2 border-[#3B2314] shadow-[inset_0_2px_0_rgba(255,255,255,0.28),0_2px_0_#241409] cursor-pointer"
                      }`}
                    >
                      {fedResultDish ? "Diberikan" : "Sajikan"}
                    </button>
                    <button
                      type="button"
                      disabled={!canCook(activeRecipe.id)}
                      onClick={() => startMinigame(activeRecipe.id)}
                      className={`rpg-slot inline-flex items-center justify-center gap-1 py-2 px-2 rounded-[7px] font-sans text-[11px] font-bold uppercase whitespace-nowrap ${
                        canCook(activeRecipe.id)
                          ? "bg-[#267347] hover:bg-[#1E5C38] text-white border-2 border-[#3B2314] shadow-[inset_0_2px_0_rgba(255,255,255,0.24),0_2px_0_#241409] cursor-pointer"
                          : "ui-plaque-muted cursor-not-allowed"
                      }`}
                    >
                      <RpgResetIcon size={12} />
                      <span>Lagi</span>
                    </button>
                    <button
                      type="button"
                      onClick={clearActiveMinigame}
                      className="rpg-slot py-2 px-2 rounded-[7px] bg-[#EFE4CE] hover:bg-[#E5D6B8] dark:bg-[#1C1917] text-[#2D1A0E] dark:text-white border-2 border-[#3B2314] shadow-[inset_0_1px_0_#FFFFFF,0_2px_0_#241409] font-sans text-[11px] font-bold uppercase whitespace-nowrap cursor-pointer"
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
            <div className="px-3 py-2 border-b-2 border-[#3B2314]/25 dark:border-[#4A3628] grid grid-cols-2 gap-2 bg-[#E8DCC4] dark:bg-[#141210]">
              <button
                type="button"
                onClick={() => {
                  soundEffects.playTab();
                  setTab("cook");
                }}
                className={`rpg-slot py-1.5 rounded-[7px] border-2 font-sans text-xs font-bold uppercase cursor-pointer transition-colors ${
                  tab === "cook"
                    ? "bg-[#E86A17] text-white border-[#3B2314] shadow-[inset_0_2px_0_rgba(255,255,255,0.28),0_2px_0_#241409]"
                    : "bg-[#FAF3E3] dark:bg-[#1C1917] text-[#4F3520] dark:text-neutral-200 border-[#3B2314]/45 hover:border-[#3B2314]"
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
                className={`rpg-slot py-1.5 rounded-[7px] border-2 font-sans text-xs font-bold uppercase cursor-pointer transition-colors ${
                  tab === "dishes"
                    ? "bg-[#E86A17] text-white border-[#3B2314] shadow-[inset_0_2px_0_rgba(255,255,255,0.28),0_2px_0_#241409]"
                    : "bg-[#FAF3E3] dark:bg-[#1C1917] text-[#4F3520] dark:text-neutral-200 border-[#3B2314]/45 hover:border-[#3B2314]"
                }`}
              >
                Hidangan{ownedDishes.length > 0 ? ` (${ownedDishes.length})` : ""}
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2">
              {tab === "cook" ? (
                getCampfireRecipes().map((recipe) => {
                  const ready = canCook(recipe.id);
                  const heatSpec = getHeatProfileSpec(recipe.heatProfile);
                  const ownedQty = cookedInventory[recipe.id] ?? 0;
                  return (
                    <div
                      key={recipe.id}
                      className="ui-shelf-card p-2.5 rounded-[8px] bg-[#FFF9ED] dark:bg-[#1C1917] border-2 border-[#3B2314] dark:border-[#4A3628] shadow-[inset_0_2px_0_#FFFFFF,0_3px_0_#241409] flex items-center gap-2.5 group"
                    >
                      <div className="w-11 h-11 rounded-[7px] bg-[#EFE4CE] dark:bg-[#141210] border-2 border-[#3B2314]/80 flex items-center justify-center shrink-0">
                        <DishIllustration id={recipe.id} size={32} />
                      </div>
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-baseline gap-1.5 min-w-0">
                          <h3 className="text-sm font-bold text-[#2D1A0E] dark:text-white truncate">
                            {recipe.name}
                          </h3>
                          {ownedQty > 0 && (
                            <span className="font-mono-hud text-[11px] font-bold text-[#6B4F37] dark:text-neutral-400 shrink-0">
                              ×{ownedQty}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-semibold">
                          <span className="text-[#A6651A] dark:text-amber-400">
                            {heatSpec.label}
                          </span>
                          <span className="text-[#9C846B]" aria-hidden="true">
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
                                title={`Tersedia: ${have}`}
                                className={
                                  ok
                                    ? "text-[#2D1A0E] dark:text-neutral-200"
                                    : "text-[#9C846B] dark:text-neutral-500"
                                }
                              >
                                {ing.label} ×{ing.qty}
                              </span>
                            );
                          })}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={!ready}
                        onClick={() => startMinigame(recipe.id)}
                        className={`rpg-slot shrink-0 px-3 py-2 rounded-[7px] font-sans text-xs font-bold uppercase whitespace-nowrap ${
                          ready
                            ? "bg-[#E86A17] hover:bg-[#D85E10] text-white border-2 border-[#3B2314] shadow-[inset_0_2px_0_rgba(255,255,255,0.28),0_2px_0_#241409] cursor-pointer"
                            : "ui-plaque-muted cursor-not-allowed"
                        }`}
                      >
                        Masak
                      </button>
                    </div>
                  );
                })
              ) : ownedDishes.length === 0 ? (
                <div className="py-10 flex flex-col items-center gap-2 text-xs font-semibold text-[#6B4F37]">
                  <CampfireFlameSvg size={44} />
                  <span>Belum ada hidangan matang</span>
                </div>
              ) : (
                ownedDishes.map((recipe) => {
                  const qty = cookedInventory[recipe.id] ?? 0;
                  return (
                    <div
                      key={recipe.id}
                      className="ui-shelf-card p-2.5 rounded-[8px] bg-[#FFF9ED] dark:bg-[#1C1917] border-2 border-[#3B2314] dark:border-[#4A3628] shadow-[inset_0_2px_0_#FFFFFF,0_3px_0_#241409] flex items-center gap-2.5"
                    >
                      <div className="w-11 h-11 rounded-[7px] bg-[#EFE4CE] dark:bg-[#141210] border-2 border-[#3B2314]/80 flex items-center justify-center shrink-0">
                        <DishIllustration id={recipe.id} size={32} />
                      </div>
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-baseline gap-1.5">
                          <h3 className="text-sm font-bold text-[#2D1A0E] dark:text-white truncate">
                            {recipe.name}
                          </h3>
                          {qty > 1 && (
                            <span className="font-mono-hud text-[11px] font-bold text-[#6B4F37] dark:text-neutral-400 shrink-0">
                              ×{qty}
                            </span>
                          )}
                        </div>
                        <p className="font-mono-hud text-[11px] font-semibold text-[#6B4F37] dark:text-neutral-400">
                          +{recipe.hungerRestore} Kenyang · +{recipe.happinessRestore} Bahagia
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => feedDishToJuro(recipe.id)}
                          className="rpg-slot h-8 px-2.5 rounded-[7px] bg-[#E86A17] hover:bg-[#D85E10] text-white border-2 border-[#3B2314] shadow-[inset_0_2px_0_rgba(255,255,255,0.28),0_2px_0_#241409] font-sans text-[11px] font-bold uppercase inline-flex items-center justify-center whitespace-nowrap cursor-pointer"
                        >
                          Makan
                        </button>
                        <button
                          type="button"
                          onClick={() => sellDish(recipe.id, 1)}
                          className="rpg-slot h-8 px-2.5 rounded-[7px] bg-[#267347] hover:bg-[#1E5C38] text-white border-2 border-[#3B2314] shadow-[inset_0_2px_0_rgba(255,255,255,0.24),0_2px_0_#241409] font-sans text-[11px] font-bold uppercase inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer"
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
    </div>
  );

  return typeof document !== "undefined"
    ? createPortal(content, document.body)
    : content;
};
