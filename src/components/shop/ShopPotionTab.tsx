import React from "react";
import { POTION_CATALOG, type StatPotionItem } from "../../data/economyCatalog";
import { Card } from "../ui/Card";
import { RpgCoinIcon } from "../ui/JuroRpgIcons";
import { PotionIllustration } from "./PotionIllustration";

export interface ShopPotionTabProps {
  coins: number;
  potionInventory: Record<string, number>;
  onBuyPotion: (potion: StatPotionItem) => void;
  onUsePotion: (potion: StatPotionItem) => void;
}

/**
 * Premium stat-restoring potion counter tab (Energi, Lapar, Kasih Sayang).
 */
export const ShopPotionTab: React.FC<ShopPotionTabProps> = ({
  coins,
  potionInventory,
  onBuyPotion,
  onUsePotion,
}) => (
  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
    {POTION_CATALOG.map((potion) => {
      const owned = potionInventory[potion.id] ?? 0;
      const canBuy = coins >= potion.price;

      return (
        <Card
          key={potion.id}
          shadowOffset="sm"
          className="p-4 flex flex-col justify-between gap-3.5"
        >
          <div className="flex flex-col items-center text-center gap-2.5">
            <div className="w-16 h-16 rounded-[8px] bg-[#EFE9DC] dark:bg-[#09090B] border-2 border-charcoal dark:border-[#232328] flex items-center justify-center">
              <PotionIllustration potion={potion} size={46} />
            </div>

            <div>
              <div className="flex items-baseline justify-center gap-1.5">
                <h3 className="text-sm font-bold text-charcoal dark:text-white leading-tight">
                  {potion.name}
                </h3>
                {owned > 0 && (
                  <span className="font-mono-hud text-[11px] font-bold text-neutral-500 dark:text-neutral-400 shrink-0">
                    ×{owned}
                  </span>
                )}
              </div>
              <p className="font-mono-hud text-[11px] font-semibold text-neutral-600 dark:text-neutral-400 mt-1">
                {potion.shortEffect}
              </p>
            </div>
          </div>

          <div className="pt-3 border-t-2 border-dashed border-charcoal/15 dark:border-[#232328] flex items-center gap-2">
            <button
              type="button"
              disabled={!canBuy}
              onClick={() => onBuyPotion(potion)}
              className={`console-btn-bevel flex-1 h-[36px] inline-flex items-center justify-center gap-1.5 px-2.5 rounded-[4px] border-2 font-sans text-[11px] font-bold uppercase leading-none ${
                canBuy
                  ? "bg-juro-orange text-white border-charcoal shadow-[0_2px_0_#18181B] hover:bg-[#EA580C] cursor-pointer"
                  : "bg-[#EFE9DC] dark:bg-[#09090B] text-neutral-400 border-charcoal/30 dark:border-[#232328] cursor-not-allowed"
              }`}
            >
              <RpgCoinIcon size={13} />
              <span className="font-mono-hud">{potion.price}</span>
            </button>

            {owned > 0 && (
              <button
                type="button"
                onClick={() => onUsePotion(potion)}
                className="console-btn-bevel h-[36px] px-3 rounded-[4px] bg-emerald-600 hover:bg-emerald-700 text-white border-2 border-charcoal shadow-[0_2px_0_#18181B] font-sans text-[11px] font-bold uppercase leading-none cursor-pointer"
              >
                Pakai
              </button>
            )}
          </div>
        </Card>
      );
    })}
  </div>
);
