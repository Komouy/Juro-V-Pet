import React from "react";
import { RpgCoinIcon } from "../ui/JuroRpgIcons";
import { Card } from "../ui/Card";
import { ItemIllustration } from "../items/ItemIllustration";
import { SHOP_FOODS } from "../../data/economyCatalog";
import { PriceKeycapButton } from "./ShopPrimitives";

export interface ShopFoodTabProps {
  coins: number;
  foodInventory: Record<string, number>;
  onBuyFood: (foodId: string, name: string, qty: number, unitPrice: number) => void;
}

/**
 * Food shop tab listing pantry snacks and purchase actions.
 */
export const ShopFoodTab: React.FC<ShopFoodTabProps> = ({ coins, foodInventory, onBuyFood }) => (
  <Card shadowOffset="sm" className="overflow-hidden">
    <div className="divide-y-2 divide-dashed divide-charcoal/15 dark:divide-[#232328]">
      {SHOP_FOODS.map((food) => {
        const stock = foodInventory[food.id] ?? 0;
        const canBuy1 = coins >= food.price;

        return (
          <div
            key={food.id}
            className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F4EFE6]/45 dark:hover:bg-[#121216] transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-12 h-12 rounded-[4px] bg-[#EFE9DC] dark:bg-[#09090B] border-2 border-charcoal/80 dark:border-[#232328] flex items-center justify-center shrink-0">
                <ItemIllustration id={food.id} size={34} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-1.5 min-w-0">
                  <h3 className="text-sm font-bold text-charcoal dark:text-white truncate">
                    {food.name}
                  </h3>
                  {stock > 0 && (
                    <span className="font-mono-hud text-[11px] font-bold text-neutral-500 dark:text-neutral-400 shrink-0">
                      ×{stock}
                    </span>
                  )}
                </div>
                <p className="font-mono-hud text-[11px] text-neutral-600 dark:text-neutral-400 mt-1 truncate">
                  +{food.hungerRestore} Lapar · +{food.happinessGain} Senang · +{food.xpReward} XP
                </p>
              </div>
            </div>

            <div className="pt-2.5 border-t-2 border-dashed border-charcoal/15 dark:border-[#232328] sm:pt-0 sm:border-t-0 flex items-center justify-end shrink-0 w-full sm:w-auto">
              <PriceKeycapButton
                label="Beli"
                priceText={`${food.price}`}
                icon={RpgCoinIcon}
                disabled={!canBuy1}
                onClick={() => onBuyFood(food.id, food.name, 1, food.price)}
                className="w-full sm:w-auto"
              />
            </div>
          </div>
        );
      })}
    </div>
  </Card>
);
