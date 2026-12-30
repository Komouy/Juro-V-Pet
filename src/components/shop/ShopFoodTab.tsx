import React from "react";
import { RpgCoinIcon, RpgLockIcon } from "../ui/JuroRpgIcons";
import { Card } from "../ui/Card";
import { ItemIllustration } from "../items/ItemIllustration";
import { SHOP_FOODS } from "../../data/economyCatalog";
import { getEffectiveConsumablePrice } from "../../domain/economy/warungUpgrades";
import { PriceKeycapButton, ShopStatusStamp } from "./ShopPrimitives";

export interface ShopFoodTabProps {
  coins: number;
  foodInventory: Record<string, number>;
  warungLevel?: number;
  onBuyFood: (foodId: string, name: string, qty: number, unitPrice: number) => void;
}

/**
 * Food shop tab listing pantry snacks and purchase actions.
 */
export const ShopFoodTab: React.FC<ShopFoodTabProps> = ({
  coins,
  foodInventory,
  warungLevel = 1,
  onBuyFood,
}) => (
  <Card shadowOffset="sm" className="overflow-hidden p-0">
    <div className="divide-y-2 divide-[#8B5A2B]/20 dark:divide-[#232328]">
      {SHOP_FOODS.map((food) => {
        const stock = foodInventory[food.id] ?? 0;
        const reqLevel = food.requiredWarungLevel ?? 1;
        const isLocked = warungLevel < reqLevel;
        const effectivePrice = getEffectiveConsumablePrice(food.price, warungLevel);
        const canBuy1 = !isLocked && coins >= effectivePrice;

        return (
          <div
            key={food.id}
            className={`px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors group ${
              isLocked ? "opacity-75" : "hover:bg-[#FFF5E9]/70 dark:hover:bg-[#191B22]"
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-12 h-12 rounded-[7px] bg-[#EFE9DC] dark:bg-[#09090B] border-2 border-[#3E2411]/75 dark:border-[#232328] shadow-[inset_0_2px_0_rgba(255,255,255,0.6)] flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105">
                <ItemIllustration id={food.id} size={34} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                  <h3 className="text-sm font-bold text-[#2D1A0E] dark:text-white truncate">
                    {food.name}
                  </h3>
                  {stock > 0 && (
                    <span className="font-mono-hud text-[11px] font-bold text-[#6B4B32] dark:text-neutral-400 shrink-0">
                      ×{stock}
                    </span>
                  )}
                </div>
                <p className="font-mono-hud text-[11px] text-[#5C3D23] dark:text-neutral-400 mt-1 truncate">
                  +{food.hungerRestore} Lapar · +{food.happinessGain} Senang
                  {food.energyGain !== 0
                    ? ` · ${food.energyGain > 0 ? `+${food.energyGain}` : food.energyGain} Energi`
                    : ""}
                  {food.cleanlinessDelta && food.cleanlinessDelta < 0
                    ? ` · ${food.cleanlinessDelta} Bersih`
                    : ""}
                  {" "}· +{food.xpReward} XP
                </p>
              </div>
            </div>

            <div className="pt-2.5 border-t-2 border-[#8B5A2B]/15 dark:border-[#232328] sm:pt-0 sm:border-t-0 flex items-center justify-end shrink-0 w-full sm:w-auto">
              {isLocked ? (
                <ShopStatusStamp
                  label={`Warung Lv.${reqLevel}`}
                  icon={RpgLockIcon}
                  tone="neutral"
                  className="w-full sm:w-auto"
                />
              ) : (
                <PriceKeycapButton
                  label="Beli"
                  priceText={`${effectivePrice}`}
                  icon={RpgCoinIcon}
                  disabled={!canBuy1}
                  onClick={() => onBuyFood(food.id, food.name, 1, effectivePrice)}
                  className="w-full sm:w-auto"
                />
              )}
            </div>
          </div>
        );
      })}
    </div>
  </Card>
);
