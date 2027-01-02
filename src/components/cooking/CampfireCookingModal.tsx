import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  RpgCloseIcon,
  RpgCoinIcon,
  RpgFoodIcon,
} from "../ui/JuroRpgIcons";
import { VisualActionCue } from "../ui/VisualActionCue";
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
import { useCookingStore } from "../../stores/cookingStore";
import { useFarmStore } from "../../stores/farmStore";
import { useGameStore } from "../../stores/gameStore";
import { useMilestoneStore } from "../../stores/milestoneStore";
import { usePetStore } from "../../stores/petStore";
import { soundEffects } from "../../engine/audio/soundEffects";
import { earnCoins } from "../../application/useCases/careUseCases";
import { getLocalDateKey } from "../../domain/pet/circadianSchedule";
import { CampfireSkilletScene } from "./DishIllustration";
import { CampfireOutcomeCard } from "./CampfireOutcomeCard";
import { CampfireRecipeAndRackTabs } from "./CampfireRecipeAndRackTabs";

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

    const releaseFanSafety = () => {
      fanPointerIdRef.current = null;
      fanKeyboardRef.current = false;
    };
    window.addEventListener("blur", releaseFanSafety);
    document.addEventListener("visibilitychange", releaseFanSafety);

    return () => {
      window.removeEventListener("blur", releaseFanSafety);
      document.removeEventListener("visibilitychange", releaseFanSafety);
      releaseFanSafety();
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
  const isActiveCookingStage =
    Boolean(activeRecipe && simView && activeHeatSpec && simView.phase !== "done");

  const activeStageContent =
    isActiveCookingStage && activeRecipe && simView && activeHeatSpec ? (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Api Unggun"
        data-testid="campfire-modal"
        data-cooking-phase={simView.phase}
        className="fixed inset-0 z-[120] select-none pointer-events-none"
      >
        {/* Area sentuh penuh layar: tidak wajib membidik border wajan */}
        {simView.phase === "heat" ? (
          <button
            type="button"
            aria-label="Tahan Kipas Api"
            title="Tahan di mana saja untuk mengipasi api"
            onContextMenu={(e) => e.preventDefault()}
            onPointerDown={(e) => {
              if (e.pointerType === "mouse" && e.button !== 0) return;
              if (fanPointerIdRef.current !== null) return;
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
            className="pointer-events-auto fixed inset-0 w-full h-full bg-transparent cursor-pointer touch-none focus-visible:outline-none"
          />
        ) : (
          <button
            type="button"
            aria-label="Balik Wajan"
            title="Ketuk di mana saja saat jarum di zona hijau"
            onContextMenu={(e) => e.preventDefault()}
            onPointerDown={(e) => {
              if (e.pointerType === "mouse" && e.button !== 0) return;
              e.preventDefault();
              e.stopPropagation();
              handleFlipAction();
            }}
            onClick={(e) => {
              if (e.detail === 0) {
                handleFlipAction();
              }
            }}
            className="pointer-events-auto fixed inset-0 w-full h-full bg-transparent cursor-pointer touch-none focus-visible:outline-none"
          />
        )}

        {/* Bar atas transparan tipis: nama resep & tombol batal */}
        <div className="pointer-events-none absolute top-[max(0.75rem,env(safe-area-inset-top))] inset-x-[max(0.75rem,env(safe-area-inset-left))] flex items-center justify-between gap-2 z-10">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-[8px] bg-[#1E130C]/52 backdrop-blur-[3px] border border-white/20 text-white max-w-[75%]">
            <RpgFoodIcon size={15} />
            <span className="font-sans text-xs font-bold truncate drop-shadow-[0_1px_1px_rgba(0,0,0,0.5)]">
              {activeRecipe.name}
            </span>
          </div>

          <button
            type="button"
            aria-label="Batal memasak"
            title="Batal"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              soundEffects.playDismiss();
              clearActiveMinigame();
            }}
            className="pointer-events-auto w-8 h-8 rounded-[8px] bg-[#1E130C]/58 hover:bg-[#1E130C]/78 backdrop-blur-[3px] border border-white/25 text-white inline-flex items-center justify-center cursor-pointer transition-colors"
          >
            <RpgCloseIcon size={13} />
          </button>
        </div>

        {/* Ilustrasi wajan transparan di tengah layar (tanpa border/kotak) */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center pb-14 land-short:pb-12">
          <div className="drop-shadow-[0_6px_18px_rgba(0,0,0,0.35)]">
            <CampfireSkilletScene
              recipeId={activeRecipe.id}
              heat={simView.heat}
              inIdealZone={simView.inIdealZone}
              isScorching={simView.isScorching}
              tossActive={tossActive}
              phase={simView.phase}
            />
          </div>
        </div>

        {/* Bar indikator melayang transparan di bagian bawah */}
        <div className="pointer-events-none absolute bottom-[max(1rem,calc(env(safe-area-inset-bottom)+0.5rem))] left-1/2 -translate-x-1/2 w-[min(340px,calc(100vw-2rem))] z-10 flex flex-col items-center gap-2">
          {simView.phase === "heat" ? (
            <>
              <div
                role="progressbar"
                aria-label="Kematangan masakan"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(simView.doneness * 100)}
                data-testid="cooking-doneness-meter"
                className="w-full h-3 rounded-[5px] bg-[#1B120C]/65 backdrop-blur-[2px] border border-white/30 overflow-hidden"
              >
                <div
                  style={{ transform: `scaleX(${simView.doneness})` }}
                  className="h-full w-full origin-left bg-[#4ADE80]"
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
                className="relative w-full h-6 rounded-[6px] bg-[#1B120C]/70 backdrop-blur-[2px] border border-white/35 overflow-hidden"
              >
                <div
                  aria-hidden="true"
                  className="absolute top-0 bottom-0 bg-[#3EB874]/85 border-x border-[#1B5736]"
                  style={{
                    left: `${activeHeatSpec.idealMin}%`,
                    width: `${activeHeatSpec.idealMax - activeHeatSpec.idealMin}%`,
                  }}
                />
                <div
                  aria-hidden="true"
                  className="absolute top-0 bottom-0 right-0 bg-[#C83E43]/72"
                  style={{
                    left: `${activeHeatSpec.scorchThreshold}%`,
                  }}
                />
                <div
                  aria-hidden="true"
                  className="absolute top-0 bottom-0 w-2 -translate-x-1/2 bg-[#FAF3E3] border-x border-[#2D1A0E] z-10"
                  style={{ left: `clamp(4px, ${simView.heat}%, calc(100% - 4px))` }}
                />
              </div>

              <VisualActionCue
                variant="hold-ring"
                active={simView.inIdealZone}
                className="w-8 h-8"
              />
            </>
          ) : (
            <>
              <div className="flex items-center justify-center gap-1.5">
                {Array.from({ length: simView.totalFlips }).map((_, idx) => (
                  <span
                    key={idx}
                    className={`w-2.5 h-2.5 rounded-[3px] border border-white/55 ${
                      idx < simView.flipCount
                        ? "bg-[#4ADE80]"
                        : idx === simView.flipCount
                        ? "bg-[#F97316]"
                        : "bg-[#1B120C]/55"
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
                className="relative w-full h-7 rounded-[6px] bg-[#1B120C]/70 backdrop-blur-[2px] border border-white/35 overflow-hidden"
              >
                <div
                  aria-hidden="true"
                  className="absolute top-0 bottom-0 bg-[#E8B143]/65"
                  style={{
                    left: `${FLIP_GOOD_MIN}%`,
                    width: `${FLIP_GOOD_MAX - FLIP_GOOD_MIN}%`,
                  }}
                />
                <div
                  aria-hidden="true"
                  className="absolute top-0 bottom-0 bg-[#3EB874]/92 border-x border-[#1B5736]"
                  style={{
                    left: `${FLIP_PERFECT_MIN}%`,
                    width: `${FLIP_PERFECT_MAX - FLIP_PERFECT_MIN}%`,
                  }}
                />
                <div
                  aria-hidden="true"
                  className="absolute top-0 bottom-0 w-2 -translate-x-1/2 bg-[#FAF3E3] border-x border-[#2D1A0E] z-10"
                  style={{ left: `clamp(4px, ${simView.flipCursor}%, calc(100% - 4px))` }}
                />
              </div>

              <VisualActionCue
                variant="tap-burst"
                active={flipInPerfect || flipInGood}
                className="w-8 h-8"
              />
            </>
          )}
        </div>
      </div>
    ) : null;

  const content = activeStageContent ?? (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center p-2.5 sm:p-4 bg-[#1A1008]/32 backdrop-blur-[2px] select-none"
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
        className="ui-wood-shell juro-modal-shell w-full max-w-md max-h-[calc(100dvh-1.25rem)] flex flex-col rounded-[12px] overflow-hidden animate-scale-up"
      >
        {/* Wooden Hearth Header */}
        <div className="ui-wood-header juro-page-header px-3.5 py-2 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-7 h-7 rounded-[7px] bg-[#4A2A12] border border-[#3B2314] shadow-inner flex items-center justify-center shrink-0">
              <RpgFoodIcon size={17} />
            </span>
            <h2 className="font-sans text-sm font-extrabold uppercase tracking-wide text-[#FFFBEB] truncate">
              Api Unggun
            </h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[7px] bg-[#3B2314] border border-[#D98B2B] shadow-[0_1.5px_0_#241409] font-mono-hud text-xs font-bold tabular-nums text-[#FEF3C7]">
              <RpgCoinIcon size={13} />
              <span>{coins}</span>
            </span>
            <button
              type="button"
              onClick={handleClose}
              className="rpg-slot w-7.5 h-7.5 rounded-[7px] bg-[#FAF3E3] dark:bg-[#1C1917] border border-[#3B2314]/75 shadow-[inset_0_1px_0_#FFFFFF,0_1.5px_0_rgba(36,20,9,0.4)] inline-flex items-center justify-center text-[#2D1A0E] hover:text-[#E86A17] dark:text-white cursor-pointer"
              aria-label="Tutup"
            >
              <RpgCloseIcon size={14} />
            </button>
          </div>
        </div>

        <div className="ui-parchment-well flex-1 min-h-0 flex flex-col m-2 rounded-[9px] overflow-hidden">
          {activeRecipe && simView && simView.phase === "done" && simView.outcome ? (
            <div className="p-3.5 sm:p-4 flex flex-col items-center gap-3 bg-[#FAF3E3]/95 dark:bg-[#161412]/95 overflow-y-auto overflow-x-hidden">
              <CampfireOutcomeCard
                recipe={activeRecipe}
                outcome={simView.outcome}
                diamondAwarded={diamondAwarded}
                fedResultDish={fedResultDish}
                ownedQty={cookedInventory[activeRecipe.id] ?? 0}
                canCookAgain={canCook(activeRecipe.id)}
                onFeedDish={(recipeId) => {
                  if (feedDishToJuro(recipeId)) {
                    setFedResultDish(true);
                  }
                }}
                onCookAgain={startMinigame}
                onBackToRecipes={clearActiveMinigame}
              />
            </div>
          ) : (
            <CampfireRecipeAndRackTabs
              tab={tab}
              onChangeTab={setTab}
              cookedInventory={cookedInventory}
              ownedDishes={ownedDishes}
              canCook={canCook}
              onStartMinigame={startMinigame}
              onSellDish={sellDish}
              onFeedDish={feedDishToJuro}
            />
          )}
        </div>
      </div>
    </div>
  );

  return typeof document !== "undefined"
    ? createPortal(content, document.body)
    : content;
};
