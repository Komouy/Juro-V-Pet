import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  RpgCloseIcon,
  RpgCoinIcon,
  RpgFoodIcon,
} from "../ui/JuroRpgIcons";
import {
  RECIPE_CATALOG,
  getRecipeById,
  type RecipeId,
} from "../../data/recipeCatalog";
import {
  countAvailableCrop,
  countAvailableFish,
  useCookingStore,
} from "../../stores/cookingStore";
import { useFarmStore } from "../../stores/farmStore";
import { useGameStore } from "../../stores/gameStore";
import { soundEffects } from "../../engine/audio/soundEffects";
import { earnCoins } from "../../application/useCases/careUseCases";
import { CampfireFlameSvg, DishIllustration } from "./DishIllustration";

export interface CampfireCookingModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SWEET_MIN = 38;
const SWEET_MAX = 62;
const PERFECT_BONUS_COINS = 10;

/**
 * Interactive Campfire Cooking Modal (Dapur Api Unggun) with pixel SVG dish art
 * and a quick timing heat-gauge minigame.
 */
export const CampfireCookingModal: React.FC<CampfireCookingModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [tab, setTab] = useState<"cook" | "dishes">("cook");
  const [activeRecipeId, setActiveRecipeId] = useState<RecipeId | null>(null);
  const [needlePos, setNeedlePos] = useState(0);
  const [resultBadge, setResultBadge] = useState<"perfect" | "good" | null>(null);

  const dirRef = useRef<1 | -1>(1);
  const posRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const resultTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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
  }, []);

  useEffect(() => {
    return () => {
      stopLoop();
      if (resultTimerRef.current) clearTimeout(resultTimerRef.current);
    };
  }, [stopLoop]);

  useEffect(() => {
    if (!activeRecipeId) {
      stopLoop();
      return;
    }
    let lastTs = performance.now();
    const tick = (now: number) => {
      const dt = Math.min((now - lastTs) / 1000, 0.05);
      lastTs = now;
      let next = posRef.current + dirRef.current * dt * 115;
      if (next >= 100) {
        next = 100;
        dirRef.current = -1;
      } else if (next <= 0) {
        next = 0;
        dirRef.current = 1;
      }
      posRef.current = next;
      setNeedlePos(next);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return stopLoop;
  }, [activeRecipeId, stopLoop]);

  const finishCooking = useCallback(() => {
    if (!activeRecipeId) return;
    stopLoop();
    const isPerfect = posRef.current >= SWEET_MIN && posRef.current <= SWEET_MAX;
    const recipeId = activeRecipeId;
    setActiveRecipeId(null);

    const ok = cookRecipe(recipeId);
    if (!ok) return;

    if (isPerfect) {
      earnCoins(PERFECT_BONUS_COINS, `perfect_cook:${recipeId}`);
      soundEffects.playLevelUp();
      setResultBadge("perfect");
    } else {
      setResultBadge("good");
    }
    if (resultTimerRef.current) clearTimeout(resultTimerRef.current);
    resultTimerRef.current = setTimeout(() => setResultBadge(null), 1600);
  }, [activeRecipeId, cookRecipe, stopLoop]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        soundEffects.playDismiss();
        setActiveRecipeId(null);
        onClose();
      } else if (e.key === " " && activeRecipeId) {
        e.preventDefault();
        finishCooking();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose, activeRecipeId, finishCooking]);

  if (!isOpen) return null;

  const ownedDishes = RECIPE_CATALOG.filter(
    (r) => (cookedInventory[r.id] ?? 0) > 0
  );
  const activeRecipe = activeRecipeId ? getRecipeById(activeRecipeId) : null;

  const startMinigame = (id: RecipeId) => {
    if (!canCook(id)) return;
    posRef.current = 0;
    dirRef.current = 1;
    setNeedlePos(0);
    setResultBadge(null);
    setActiveRecipeId(id);
    soundEffects.playPop();
  };

  const content = (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center p-2.5 sm:p-4 bg-black/55 backdrop-blur-[2px] select-none"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          soundEffects.playDismiss();
          setActiveRecipeId(null);
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Api Unggun"
        className="w-full max-w-md max-h-[86vh] flex flex-col rounded-[10px] bg-[#FDFBF7] border-2 border-charcoal shadow-[0_6px_0_#18181B] overflow-hidden"
      >
        <div className="px-4 py-3 bg-[#EFE9DC] border-b-2 border-charcoal flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <RpgFoodIcon size={20} />
            <h2 className="font-sans text-sm font-bold uppercase text-charcoal truncate">
              Api Unggun
            </h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[4px] bg-[#FDFBF7] border-2 border-charcoal font-mono-hud text-xs font-bold text-charcoal">
              <RpgCoinIcon size={13} />
              <span>{coins}</span>
            </span>
            <button
              type="button"
              onClick={() => {
                soundEffects.playDismiss();
                setActiveRecipeId(null);
                onClose();
              }}
              className="rpg-slot w-8 h-8 rounded-[6px] bg-[#FDFBF7] border-2 border-charcoal shadow-[0_2px_0_#18181B] inline-flex items-center justify-center text-charcoal cursor-pointer"
              aria-label="Tutup"
            >
              <RpgCloseIcon size={14} />
            </button>
          </div>
        </div>

        {/* Interactive Campfire Cooking Stage */}
        {activeRecipe ? (
          <div className="p-5 flex flex-col items-center gap-4 bg-[#F5EFE2]">
            <div className="flex items-center gap-3">
              <CampfireFlameSvg size={58} active />
              <DishIllustration id={activeRecipe.id} size={46} />
            </div>

            <div className="font-sans text-sm font-bold uppercase text-charcoal">
              {activeRecipe.name}
            </div>

            {/* Heat Timing Gauge */}
            <div className="w-full space-y-1.5">
              <div className="h-5 flex items-center justify-center">
                {needlePos >= SWEET_MIN && needlePos <= SWEET_MAX && (
                  <span className="px-2 py-0.5 rounded-[4px] bg-emerald-600 text-white border border-charcoal font-sans text-[10px] font-bold uppercase tracking-wide">
                    PAS!
                  </span>
                )}
              </div>
              <div className="w-full relative h-7 rounded-[6px] bg-[#2D1A0E] border-2 border-charcoal overflow-hidden">
                <div
                  className="absolute top-0 bottom-0 bg-emerald-400/90 border-x-2 border-emerald-700"
                  style={{ left: `${SWEET_MIN}%`, width: `${SWEET_MAX - SWEET_MIN}%` }}
                />
                <div
                  className="absolute top-0 bottom-0 w-1.5 -translate-x-1/2 bg-[#FDFBF7] border border-charcoal"
                  style={{ left: `${needlePos}%` }}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={finishCooking}
              className={`rpg-slot w-full py-2.5 rounded-[6px] text-white border-2 border-charcoal shadow-[0_3px_0_#18181B] font-sans text-sm font-bold uppercase cursor-pointer transition-colors ${
                needlePos >= SWEET_MIN && needlePos <= SWEET_MAX
                  ? "bg-emerald-600"
                  : "bg-juro-orange"
              }`}
            >
              {needlePos >= SWEET_MIN && needlePos <= SWEET_MAX ? "Angkat Sekarang" : "Angkat"}
            </button>
          </div>
        ) : (
          <>
            {resultBadge && (
              <div
                className={`px-4 py-1.5 border-b-2 border-charcoal text-center font-sans text-xs font-bold uppercase ${
                  resultBadge === "perfect"
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-amber-100 text-amber-800"
                }`}
              >
                {resultBadge === "perfect"
                  ? `Sempurna +${PERFECT_BONUS_COINS} Koin`
                  : "Matang"}
              </div>
            )}

            <div className="px-4 py-2 border-b-2 border-dashed border-charcoal/15 grid grid-cols-2 gap-2 bg-[#FDFBF7]">
              <button
                type="button"
                onClick={() => {
                  soundEffects.playTab();
                  setTab("cook");
                }}
                className={`py-1.5 rounded-[6px] border-2 border-charcoal font-sans text-xs font-bold uppercase cursor-pointer ${
                  tab === "cook"
                    ? "bg-juro-orange text-white shadow-[0_2px_0_#18181B]"
                    : "bg-[#EFE9DC] text-charcoal"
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
                    : "bg-[#EFE9DC] text-charcoal"
                }`}
              >
                Hidangan
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-2.5">
              {tab === "cook" ? (
                RECIPE_CATALOG.map((recipe) => {
                  const ready = canCook(recipe.id);
                  return (
                    <div
                      key={recipe.id}
                      className="p-2.5 rounded-[8px] bg-[#F5EFE2] border-2 border-charcoal/80 flex items-center gap-3"
                    >
                      <div className="w-11 h-11 rounded-[6px] bg-[#FDFBF7] border-2 border-charcoal/60 flex items-center justify-center shrink-0">
                        <DishIllustration id={recipe.id} size={32} />
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <h3 className="text-sm font-bold text-charcoal truncate">
                          {recipe.name}
                        </h3>
                        <div className="flex flex-wrap gap-x-2.5 gap-y-0.5">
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
                                className={`text-[11px] font-semibold ${
                                  ok ? "text-charcoal" : "text-neutral-400 line-through decoration-neutral-400/70"
                                }`}
                              >
                                {ing.label}
                              </span>
                            );
                          })}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={!ready}
                        onClick={() => startMinigame(recipe.id)}
                        className={`rpg-slot shrink-0 px-3 py-2 rounded-[6px] border-2 border-charcoal font-sans text-xs font-bold uppercase ${
                          ready
                            ? "bg-juro-orange text-white shadow-[0_2px_0_#18181B] cursor-pointer"
                            : "bg-neutral-200 text-neutral-500 cursor-not-allowed opacity-70"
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
                  <span>Kosong</span>
                </div>
              ) : (
                ownedDishes.map((recipe) => {
                  const qty = cookedInventory[recipe.id] ?? 0;
                  return (
                    <div
                      key={recipe.id}
                      className="p-2.5 rounded-[8px] bg-[#F5EFE2] border-2 border-charcoal/80 flex items-center gap-2.5"
                    >
                      <div className="relative w-11 h-11 rounded-[6px] bg-[#FDFBF7] border-2 border-charcoal/60 flex items-center justify-center shrink-0">
                        <DishIllustration id={recipe.id} size={32} />
                        {qty > 1 && (
                          <span className="font-mono-hud absolute -bottom-1 -right-1 px-1 rounded-[3px] bg-charcoal text-white text-[9px] font-bold leading-tight">
                            ×{qty}
                          </span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="text-sm font-bold text-charcoal truncate">
                          {recipe.name}
                        </h3>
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
