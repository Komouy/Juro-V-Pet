import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import { BookOpen, Lock } from "lucide-react";
import {
  PANGSIT_PANTRY_INGREDIENTS,
  getPangsitRecipes,
  type RecipeId,
} from "../../data/recipeCatalog";
import type { PangsitShopLevel } from "../../data/pangsitUpgradeCatalog";
import { countAvailableCrop, countAvailableFish } from "../../stores/cookingStore";
import { useFarmStore } from "../../stores/farmStore";
import { useGameStore } from "../../stores/gameStore";
import { DishIllustration } from "../cooking/DishIllustration";
import { GameItemSvg } from "../items/GameItemSvg";
import { PangsitMethodBadgeIcon } from "./PangsitIllustration";
import { HelpHintPopover } from "../ui/HelpHintPopover";
import { RpgCloseIcon, RpgCoinIcon } from "../ui/JuroRpgIcons";
import { soundEffects } from "../../engine/audio/soundEffects";

export interface PangsitRecipeBookModalProps {
  isOpen: boolean;
  pangsitLevel: PangsitShopLevel;
  unlockedSecretRecipeIds: readonly RecipeId[];
  activeOrderedRecipeIds?: readonly RecipeId[];
  onClose: () => void;
}

/**
 * Minimal, scannable retro parchment recipe ledger for Toko Pangsit.
 * Zero card-in-card nesting, zero pill spam, zero X/Y fractions.
 */
export const PangsitRecipeBookModal: React.FC<PangsitRecipeBookModalProps> = ({
  isOpen,
  pangsitLevel,
  unlockedSecretRecipeIds,
  activeOrderedRecipeIds = [],
  onClose,
}) => {
  const pantryInventory = useGameStore((s) => s.pantryInventory);
  useFarmStore((s) => s.cropInventory);
  useGameStore((s) => s.caughtFish);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        soundEffects.playDismiss();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const recipes = getPangsitRecipes();
  const orderedSet = new Set<RecipeId>(activeOrderedRecipeIds);
  const secretUnlockedSet = new Set<RecipeId>(unlockedSecretRecipeIds);

  const content = (
    <div
      data-testid="pangsit-recipe-book-modal"
      className="fixed inset-0 z-[130] flex items-center justify-center p-3 bg-[#1A1008]/60 select-none"
      onClick={() => {
        soundEffects.playDismiss();
        onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Buku Resep"
        className="ui-wood-shell w-full max-w-lg max-h-[82vh] flex flex-col rounded-[12px] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Minimal Wood Header */}
        <div className="ui-wood-header px-3.5 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <BookOpen className="w-4 h-4 text-[#FEF3C7] shrink-0" />
            <h2 className="font-sans text-xs font-extrabold uppercase tracking-wide text-[#FFFBEB] truncate">
              Buku Resep
            </h2>
            <HelpHintPopover
              label="Info Buku Resep"
              text="Semua resep memerlukan 4 bahan dasar Warung. Tambahkan hasil Kebun atau ikan Dermaga sesuai daftar sebelum mengaduk."
            />
          </div>
          <button
            type="button"
            onClick={() => {
              soundEffects.playDismiss();
              onClose();
            }}
            aria-label="Tutup Buku Resep"
            className="w-7 h-7 rounded-[6px] bg-[#FAF3E3] hover:bg-[#FFF7ED] border-2 border-[#3B2314] shadow-[0_2px_0_#241409] inline-flex items-center justify-center text-[#2D1A0E] cursor-pointer shrink-0"
          >
            <RpgCloseIcon size={12} />
          </button>
        </div>

        {/* Single Clean Parchment Ledger */}
        <div className="ui-parchment-well m-2 rounded-[9px] flex-1 min-h-0 flex flex-col overflow-hidden">
          {/* Unboxed Inline Base Pantry Stock Strip */}
          <div className="px-3 py-2 border-b border-[#3B2314]/20 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 bg-[#EFE4CE]/60">
            <span className="font-sans text-[10px] font-extrabold uppercase text-[#6B4B32]">
              Dasar
            </span>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono-hud text-[11px] font-bold">
              {PANGSIT_PANTRY_INGREDIENTS.map((p) => {
                const stock = pantryInventory?.[p.id] ?? 0;
                return (
                  <span
                    key={p.id}
                    className={stock > 0 ? "text-[#2D1A0E]" : "text-[#B91C1C]"}
                  >
                    {p.shortLabel} ×{stock}
                  </span>
                );
              })}
            </div>
          </div>

          {/* Flat Divided Recipe Rows (Zero Card Nesting) */}
          <div className="flex-1 overflow-y-auto divide-y divide-[#3B2314]/15">
            {recipes.map((recipe) => {
              const reqLevel = recipe.requiredPangsitLevel ?? 1;
              const isSecretLocked =
                Boolean(recipe.secretUnlockCustomerId) && !secretUnlockedSet.has(recipe.id);
              const isLevelLocked = pangsitLevel < reqLevel;
              const isLocked = isSecretLocked || isLevelLocked;
              const isOrderedNow = orderedSet.has(recipe.id);

              return (
                <div
                  key={recipe.id}
                  className={`px-3 py-2.5 flex items-center justify-between gap-2.5 ${
                    isOrderedNow
                      ? "bg-[#FFF7ED] border-l-4 border-l-[#E86A17]"
                      : isLocked
                      ? "opacity-60"
                      : ""
                  }`}
                >
                  {/* Dish Icon + Name + Method + Ingredients */}
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <DishIllustration id={recipe.id} size={28} className="shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-sans text-xs font-extrabold text-[#2D1A0E] truncate">
                          {recipe.name}
                        </span>
                        {recipe.pangsitMethod ? (
                          <PangsitMethodBadgeIcon method={recipe.pangsitMethod} size={12} />
                        ) : (
                          <span className="inline-flex items-center gap-0.5 shrink-0">
                            <PangsitMethodBadgeIcon method="boil" size={11} />
                            <PangsitMethodBadgeIcon method="fry" size={11} />
                          </span>
                        )}
                        {isOrderedNow && (
                          <span className="text-[9px] font-extrabold uppercase text-[#C2410C] shrink-0">
                            · Dipesan
                          </span>
                        )}
                      </div>

                      {/* Unboxed Compact Ingredient List */}
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 mt-0.5 text-[10px] font-semibold">
                        {recipe.ingredients.length === 0 ? (
                          <span className="text-[#6B4B32]">Bahan dasar</span>
                        ) : (
                          recipe.ingredients.map((ing, idx) => {
                            const available =
                              ing.kind === "any_fish"
                                ? countAvailableFish()
                                : ing.seedId
                                ? countAvailableCrop(ing.seedId)
                                : 0;
                            const enough = available >= ing.qty;
                            return (
                              <span
                                key={`${recipe.id}-ing-${idx}`}
                                className={`inline-flex items-center gap-1 ${
                                  enough ? "text-[#3B2314]" : "text-[#B91C1C]"
                                }`}
                              >
                                {ing.kind === "any_fish" ? (
                                  <GameItemSvg kind="fish" itemId="river-carp" size={12} />
                                ) : ing.seedId ? (
                                  <GameItemSvg kind="crop" itemId={ing.seedId} size={12} />
                                ) : null}
                                <span>{ing.label}</span>
                              </span>
                            );
                          })
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right Side: Price or Lock */}
                  <div className="shrink-0 flex items-center">
                    {isLocked ? (
                      <span
                        title={
                          isSecretLocked
                            ? "Layani Pak Bima hingga Pelanggan Setia"
                            : `Kedai Lv.${reqLevel}`
                        }
                        className="inline-flex items-center gap-1 font-mono-hud text-[10px] font-bold text-[#6B4B32]"
                      >
                        <Lock className="w-3 h-3" />
                        <span>{isSecretLocked ? "Rahasia" : `Lv.${reqLevel}`}</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-mono-hud text-[11px] font-bold text-[#9A3412]">
                        <RpgCoinIcon size={12} />
                        <span>{recipe.sellPrice}</span>
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(content, document.body) : content;
};
