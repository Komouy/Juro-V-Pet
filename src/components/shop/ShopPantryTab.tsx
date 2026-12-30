import React from "react";
import { RpgCoinIcon } from "../ui/JuroRpgIcons";
import { Card } from "../ui/Card";
import { ItemIllustration } from "../items/ItemIllustration";
import { SHOP_PANTRY_ITEMS } from "../../data/economyCatalog";
import { getEffectiveConsumablePrice } from "../../domain/economy/warungUpgrades";
import { PriceKeycapButton } from "./ShopPrimitives";

export interface ShopPantryTabProps {
  coins: number;
  pantryInventory: Record<string, number>;
  warungLevel?: number;
  onBuyPantry: (pantryId: string, name: string, qty: number, unitPrice: number) => void;
}

/**
 * Dedicated Warung tab for Toko Pangsit base kitchen ingredients
 * (Daging Ayam, Telur Segar, Tepung Tapioka, Bumbu Kecap).
 */
export const ShopPantryTab: React.FC<ShopPantryTabProps> = ({
  coins,
  pantryInventory,
  warungLevel = 1,
  onBuyPantry,
}) => (
  <Card shadowOffset="sm" className="overflow-hidden p-0">
    <div className="divide-y-2 divide-[#8B5A2B]/20 dark:divide-[#232328]">
      {SHOP_PANTRY_ITEMS.map((item) => {
        const stock = pantryInventory[item.id] ?? 0;
        const effectivePrice = getEffectiveConsumablePrice(item.price, warungLevel);
        const canBuy1 = coins >= effectivePrice;
        const canBuy5 = coins >= effectivePrice * 5;

        return (
          <div
            key={item.id}
            className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors group hover:bg-[#FFF5E9]/70 dark:hover:bg-[#191B22]"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-12 h-12 rounded-[7px] bg-[#EFE9DC] dark:bg-[#09090B] border-2 border-[#3E2411]/75 dark:border-[#232328] shadow-[inset_0_2px_0_rgba(255,255,255,0.6)] flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105">
                <ItemIllustration id={item.illustrationId} size={34} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                  <h3 className="text-sm font-bold text-[#2D1A0E] dark:text-white truncate">
                    {item.name}
                  </h3>
                  <span
                    className={`font-mono-hud text-[11px] font-bold shrink-0 ${
                      stock > 0 ? "text-[#15803D]" : "text-[#B91C1C]"
                    }`}
                  >
                    ×{stock}
                  </span>
                </div>
                <p className="font-sans text-[11px] text-[#5C3D23] dark:text-neutral-400 mt-1 truncate">
                  {item.desc}
                </p>
              </div>
            </div>

            <div className="pt-2.5 border-t-2 border-[#8B5A2B]/15 dark:border-[#232328] sm:pt-0 sm:border-t-0 flex items-center justify-end gap-2 shrink-0 w-full sm:w-auto">
              <PriceKeycapButton
                label="Beli ×1"
                priceText={`${effectivePrice}`}
                icon={RpgCoinIcon}
                disabled={!canBuy1}
                onClick={() => onBuyPantry(item.id, item.name, 1, effectivePrice)}
                className="flex-1 sm:flex-none"
              />
              <PriceKeycapButton
                label="×5"
                priceText={`${effectivePrice * 5}`}
                icon={RpgCoinIcon}
                disabled={!canBuy5}
                onClick={() => onBuyPantry(item.id, item.name, 5, effectivePrice)}
                className="flex-1 sm:flex-none"
              />
            </div>
          </div>
        );
      })}
    </div>
  </Card>
);
