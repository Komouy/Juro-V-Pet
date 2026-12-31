import React from "react";
import {
  RpgFoodIcon,
  RpgHeartIcon,
  RpgMealBowlIcon,
  RpgSkilletIcon,
} from "../ui/JuroRpgIcons";
import { InteractiveShelfSlot } from "../ui/InteractiveShelfSlot";
import {
  getCampfireRecipes,
  type CookingRecipe,
  type RecipeId,
} from "../../data/recipeCatalog";
import {
  countAvailableCrop,
  countAvailableFish,
} from "../../stores/cookingStore";
import { soundEffects } from "../../engine/audio/soundEffects";
import { CampfireFlameSvg, DishIllustration } from "./DishIllustration";

export interface CampfireRecipeAndRackTabsProps {
  tab: "cook" | "dishes";
  onChangeTab: (tab: "cook" | "dishes") => void;
  cookedInventory: Partial<Record<RecipeId, number>>;
  ownedDishes: CookingRecipe[];
  canCook: (recipeId: RecipeId) => boolean;
  onStartMinigame: (recipeId: RecipeId) => void;
  onSellDish: (recipeId: RecipeId, qty: number) => void;
  onFeedDish: (recipeId: RecipeId) => void;
}

export const CampfireRecipeAndRackTabs: React.FC<CampfireRecipeAndRackTabsProps> = ({
  tab,
  onChangeTab,
  cookedInventory,
  ownedDishes,
  canCook,
  onStartMinigame,
  onSellDish,
  onFeedDish,
}) => (
  <>
    {/* Icon-Only Navigation Tabs */}
    <div className="px-3 py-2 border-b border-[#3B2314]/20 dark:border-[#4A3628] grid grid-cols-2 gap-2.5 bg-[#E8DCC4] dark:bg-[#141210]">
      <button
        type="button"
        aria-label="Masak"
        title="Masak"
        onClick={() => {
          soundEffects.playTab();
          onChangeTab("cook");
        }}
        className={`rpg-slot min-h-[34px] py-1.5 rounded-[7px] border inline-flex items-center justify-center cursor-pointer transition-colors ${
          tab === "cook"
            ? "bg-[#E86A17] text-white border-[#3B2314]/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_1.5px_0_rgba(36,20,9,0.42)]"
            : "bg-[#FAF3E3] dark:bg-[#1C1917] text-[#4F3520] dark:text-neutral-200 border-[#3B2314]/40 hover:border-[#3B2314]"
        }`}
      >
        <RpgSkilletIcon size={16} />
      </button>
      <button
        type="button"
        aria-label="Hidangan"
        title="Hidangan"
        onClick={() => {
          soundEffects.playTab();
          onChangeTab("dishes");
        }}
        className={`rpg-slot relative min-h-[34px] py-1.5 rounded-[7px] border inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
          tab === "dishes"
            ? "bg-[#E86A17] text-white border-[#3B2314]/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_1.5px_0_rgba(36,20,9,0.42)]"
            : "bg-[#FAF3E3] dark:bg-[#1C1917] text-[#4F3520] dark:text-neutral-200 border-[#3B2314]/40 hover:border-[#3B2314]"
        }`}
      >
        <RpgMealBowlIcon size={16} />
        {ownedDishes.length > 0 && (
          <span className="font-mono-hud min-w-[20px] h-[18px] px-1 rounded-[5px] border border-[#3B2314]/40 bg-[#EFE4CE] text-[#2D1A0E] text-[10px] font-bold leading-none inline-flex items-center justify-center">
            {ownedDishes.length}
          </span>
        )}
      </button>
    </div>

    <div className="flex-1 min-h-0 overflow-y-auto p-3">
      {tab === "cook" ? (
        <div className="grid grid-cols-2 gap-3">
          {getCampfireRecipes().map((recipe) => {
            const ready = canCook(recipe.id);
            const ownedQty = cookedInventory[recipe.id] ?? 0;
            return (
              <button
                key={recipe.id}
                type="button"
                disabled={!ready}
                aria-label="Masak"
                title={recipe.name}
                onClick={() => onStartMinigame(recipe.id)}
                className={`console-btn-bevel relative p-2.5 rounded-[10px] bg-[#FFF9ED] dark:bg-[#1C1917] border border-[#3B2314]/65 dark:border-[#4A3628] shadow-[inset_0_1px_0_#FFFFFF,0_1.5px_0_rgba(36,20,9,0.4)] flex flex-col items-center justify-between gap-2 text-center transition-all ${
                  ready
                    ? "hover:border-[#E86A17] hover:-translate-y-[1px] cursor-pointer"
                    : "opacity-65 cursor-not-allowed"
                }`}
              >
                {ownedQty > 0 && (
                  <span className="font-mono-hud absolute top-1.5 right-1.5 min-w-[20px] h-[18px] px-1 rounded-[5px] border border-[#3B2314]/40 bg-[#EFE4CE] text-[#2D1A0E] text-[10px] font-bold leading-none inline-flex items-center justify-center">
                    {ownedQty}
                  </span>
                )}
                <div className="w-11 h-11 mt-0.5 rounded-[8px] bg-[#EFE4CE] dark:bg-[#141210] border border-[#3B2314]/35 flex items-center justify-center shrink-0">
                  <DishIllustration id={recipe.id} size={34} />
                </div>
                <span className="font-sans text-[11px] font-bold text-[#2D1A0E] dark:text-white truncate w-full">
                  {recipe.name}
                </span>
                <div className="flex flex-wrap items-center justify-center gap-1 font-mono-hud text-[10px] font-bold leading-tight">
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
                            ? "text-[#1E5C38] dark:text-emerald-400"
                            : "text-[#9E2B30] dark:text-rose-400"
                        }
                      >
                        {ing.label} ×{ing.qty}
                      </span>
                    );
                  })}
                </div>
              </button>
            );
          })}
        </div>
      ) : ownedDishes.length === 0 ? (
        <div className="py-10 flex flex-col items-center justify-center">
          <CampfireFlameSvg size={46} />
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2.5">
          {ownedDishes.map((recipe) => {
            const qty = cookedInventory[recipe.id] ?? 0;
            return (
              <InteractiveShelfSlot
                key={recipe.id}
                visual={<DishIllustration id={recipe.id} size={34} />}
                label={recipe.name}
                subtitle={
                  <>
                    <span className="inline-flex items-center gap-0.5 text-[#9A3412] dark:text-amber-300">
                      <RpgFoodIcon size={10} />+{recipe.hungerRestore}
                    </span>
                    <span className="inline-flex items-center gap-0.5 text-[#BE123C] dark:text-rose-300">
                      <RpgHeartIcon size={10} />+{recipe.happinessRestore}
                    </span>
                  </>
                }
                ariaLabel={`Jual ${recipe.name} ×1`}
                ownedCount={qty}
                footer={{ kind: "coin", amount: recipe.sellPrice }}
                enableHoldRepeat
                onAction={() => onSellDish(recipe.id, 1)}
                secondaryAction={{
                  ariaLabel: `Berikan ${recipe.name} ke Juro`,
                  title: "Suapi Juro",
                  icon: <RpgFoodIcon size={12} />,
                  tone: "orange",
                  onClick: () => onFeedDish(recipe.id),
                }}
              />
            );
          })}
        </div>
      )}
    </div>
  </>
);
