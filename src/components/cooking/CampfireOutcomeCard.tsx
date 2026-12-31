import React from "react";
import {
  RpgCheckIcon,
  RpgCoinIcon,
  RpgFoodIcon,
  RpgResetIcon,
  RpgSkilletIcon,
} from "../ui/JuroRpgIcons";
import type { CookingRecipe, RecipeId } from "../../data/recipeCatalog";
import type { CookingOutcome } from "../../engine/cooking/cookingEngine";
import { DishIllustration } from "./DishIllustration";
import { DiamondGemSvg } from "../fishing/FishingStageArt";

export interface CampfireOutcomeCardProps {
  recipe: CookingRecipe;
  outcome: CookingOutcome;
  diamondAwarded: boolean;
  fedResultDish: boolean;
  ownedQty: number;
  canCookAgain: boolean;
  onFeedDish: (recipeId: RecipeId) => void;
  onCookAgain: (recipeId: RecipeId) => void;
  onBackToRecipes: () => void;
}

export const CampfireOutcomeCard: React.FC<CampfireOutcomeCardProps> = ({
  recipe,
  outcome,
  diamondAwarded,
  fedResultDish,
  ownedQty,
  canCookAgain,
  onFeedDish,
  onCookAgain,
  onBackToRecipes,
}) => (
  <div className="w-full flex flex-col items-center text-center gap-3 py-1">
    <DishIllustration id={recipe.id} size={60} />

    <div className="space-y-1">
      <div className="flex items-center justify-center gap-2">
        <span
          className={`font-sans text-base font-extrabold uppercase ${
            outcome.grade === "istimewa"
              ? "text-[#1E5C38] dark:text-emerald-400"
              : outcome.grade === "lezat"
              ? "text-[#D85E10]"
              : "text-[#2D1A0E] dark:text-white"
          }`}
        >
          {outcome.gradeLabel}
        </span>
        <span className="text-[#8C7055]" aria-hidden="true">
          ·
        </span>
        <span className="font-mono-hud text-sm font-bold tabular-nums text-[#2D1A0E] dark:text-neutral-200">
          {outcome.score}
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 font-mono-hud text-xs font-bold tabular-nums text-[#4F3520] dark:text-neutral-300">
        <span className="min-w-[24px] h-[20px] px-1.5 rounded-[5px] border border-[#3B2314]/40 bg-[#EFE4CE] text-[#2D1A0E] text-[11px] font-bold leading-none inline-flex items-center justify-center">
          {1 + outcome.extraPortions}
        </span>
        {outcome.bonusCoins > 0 && (
          <>
            <span className="text-[#8C7055]" aria-hidden="true">
              ·
            </span>
            <span className="inline-flex items-center gap-1 text-[#A6651A] dark:text-amber-400">
              <RpgCoinIcon size={13} />+{outcome.bonusCoins}
            </span>
          </>
        )}
        {outcome.bonusXp > 0 && (
          <>
            <span className="text-[#8C7055]" aria-hidden="true">
              ·
            </span>
            <span className="text-[#1E5C38] dark:text-emerald-400">
              +{outcome.bonusXp} XP
            </span>
          </>
        )}
        {diamondAwarded && (
          <>
            <span className="text-[#8C7055]" aria-hidden="true">
              ·
            </span>
            <span className="inline-flex items-center gap-1 text-[#2473A8] dark:text-sky-400">
              <DiamondGemSvg size={14} /> +1
            </span>
          </>
        )}
      </div>
    </div>

    <div className="w-full grid grid-cols-3 gap-2.5 pt-2">
      <button
        type="button"
        aria-label="Sajikan ke Juro"
        title="Sajikan ke Juro"
        disabled={fedResultDish || ownedQty < 1}
        onClick={() => onFeedDish(recipe.id)}
        className={`rpg-slot min-h-[34px] py-1.5 px-2 rounded-[7px] inline-flex items-center justify-center ${
          fedResultDish || ownedQty < 1
            ? "ui-plaque-muted cursor-not-allowed"
            : "bg-[#E86A17] hover:bg-[#D85E10] text-white border border-[#3B2314]/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_1.5px_0_rgba(36,20,9,0.42)] cursor-pointer"
        }`}
      >
        {fedResultDish ? <RpgCheckIcon size={16} /> : <RpgFoodIcon size={17} />}
      </button>
      <button
        type="button"
        aria-label="Masak lagi"
        title="Masak lagi"
        disabled={!canCookAgain}
        onClick={() => onCookAgain(recipe.id)}
        className={`rpg-slot min-h-[34px] inline-flex items-center justify-center py-1.5 px-2 rounded-[7px] ${
          canCookAgain
            ? "bg-[#267347] hover:bg-[#1E5C38] text-white border border-[#3B2314]/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.24),0_1.5px_0_rgba(36,20,9,0.42)] cursor-pointer"
            : "ui-plaque-muted cursor-not-allowed"
        }`}
      >
        <RpgResetIcon size={15} />
      </button>
      <button
        type="button"
        aria-label="Daftar resep"
        title="Daftar resep"
        onClick={onBackToRecipes}
        className="rpg-slot min-h-[34px] inline-flex items-center justify-center py-1.5 px-2 rounded-[7px] bg-[#EFE4CE] hover:bg-[#E5D6B8] dark:bg-[#1C1917] text-[#2D1A0E] dark:text-white border border-[#3B2314]/65 shadow-[inset_0_1px_0_#FFFFFF,0_1.5px_0_rgba(36,20,9,0.4)] cursor-pointer"
      >
        <RpgSkilletIcon size={16} />
      </button>
    </div>
  </div>
);
