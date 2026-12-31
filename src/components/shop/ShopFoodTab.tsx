import React from "react";
import { ItemIllustration } from "../items/ItemIllustration";
import { InteractiveShelfSlot } from "../ui/InteractiveShelfSlot";
import { RpgFoodIcon, RpgHeartIcon, RpgMoonIcon } from "../ui/JuroRpgIcons";
import { SHOP_FOODS } from "../../data/economyCatalog";
import { getEffectiveConsumablePrice } from "../../domain/economy/warungUpgrades";

export interface ShopFoodTabProps {
  coins: number;
  foodInventory: Record<string, number>;
  warungLevel?: number;
  onBuyFood: (foodId: string, name: string, qty: number, unitPrice: number) => void;
}

/**
 * Interactive visual shelf rack for Juro snacks (tap = buy 1, hold = rapid-buy).
 */
export const ShopFoodTab: React.FC<ShopFoodTabProps> = ({
  coins,
  foodInventory,
  warungLevel = 1,
  onBuyFood,
}) => (
  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 land-short:grid-cols-4 gap-2.5 land-short:gap-1.5">
    {SHOP_FOODS.map((food) => {
      const stock = foodInventory[food.id] ?? 0;
      const reqLevel = food.requiredWarungLevel ?? 1;
      const isLocked = warungLevel < reqLevel;
      const effectivePrice = getEffectiveConsumablePrice(food.price, warungLevel);
      const canBuy = !isLocked && coins >= effectivePrice;

      return (
        <InteractiveShelfSlot
          key={food.id}
          visual={<ItemIllustration id={food.id} size={36} />}
          label={food.name}
          subtitle={
            <>
              <span className="inline-flex items-center gap-0.5 text-[#C2410C] dark:text-amber-300">
                <RpgFoodIcon size={10} />
                <span>+{food.hungerRestore}</span>
              </span>
              {food.energyGain > 0 && (
                <span className="inline-flex items-center gap-0.5 text-indigo-600 dark:text-indigo-300">
                  <RpgMoonIcon size={10} />
                  <span>+{food.energyGain}</span>
                </span>
              )}
              {food.happinessGain > 0 && (
                <span className="inline-flex items-center gap-0.5 text-rose-600 dark:text-rose-300">
                  <RpgHeartIcon size={10} />
                  <span>+{food.happinessGain}</span>
                </span>
              )}
            </>
          }
          ariaLabel={
            isLocked
              ? `${food.name} terkunci Warung Lv.${reqLevel}`
              : `Beli ${food.name} ×1`
          }
          ownedCount={stock}
          footer={
            isLocked
              ? { kind: "locked", text: `Lv.${reqLevel}` }
              : { kind: "coin", amount: effectivePrice }
          }
          disabled={!canBuy}
          enableHoldRepeat={!isLocked}
          onAction={() => onBuyFood(food.id, food.name, 1, effectivePrice)}
        />
      );
    })}
  </div>
);
