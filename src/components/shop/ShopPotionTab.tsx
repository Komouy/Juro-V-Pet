import React from "react";
import { POTION_CATALOG, type StatPotionItem } from "../../data/economyCatalog";
import { getEffectiveConsumablePrice } from "../../domain/economy/warungUpgrades";
import { Card } from "../ui/Card";
import { RpgCoinIcon, RpgLockIcon } from "../ui/JuroRpgIcons";
import { PotionIllustration } from "./PotionIllustration";
import { ShopStatusStamp } from "./ShopPrimitives";

export interface ShopPotionTabProps {
  coins: number;
  potionInventory: Record<string, number>;
  warungLevel?: number;
  onBuyPotion: (potion: StatPotionItem, effectivePrice: number) => void;
  onUsePotion: (potion: StatPotionItem) => void;
}

/**
 * Premium stat-restoring potion counter tab (Energi, Lapar, Kasih Sayang).
 */
export const ShopPotionTab: React.FC<ShopPotionTabProps> = ({
  coins,
  potionInventory,
  warungLevel = 1,
  onBuyPotion,
  onUsePotion,
}) => (
  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
    {POTION_CATALOG.map((potion) => {
      const owned = potionInventory[potion.id] ?? 0;
      const reqLevel = potion.requiredWarungLevel ?? 1;
      const isLocked = warungLevel < reqLevel;
      const effectivePrice = getEffectiveConsumablePrice(potion.price, warungLevel);
      const canBuy = !isLocked && coins >= effectivePrice;

      return (
        <Card
          key={potion.id}
          shadowOffset="sm"
          className={`ui-shelf-card p-4 flex flex-col justify-between gap-3.5 group ${
            isLocked ? "opacity-75" : ""
          }`}
        >
          <div className="flex flex-col items-center text-center gap-2.5">
            <div className="w-16 h-16 rounded-[8px] bg-[#EFE4CE] dark:bg-[#141210] border-2 border-[#3B2314] dark:border-[#3A3530] shadow-[inset_0_2px_0_rgba(255,255,255,0.65),0_2px_0_#241409] flex items-center justify-center transition-transform duration-150 group-hover:scale-105">
              <PotionIllustration potion={potion} size={46} />
            </div>

            <div>
              <div className="flex items-baseline justify-center gap-1.5">
                <h3 className="text-sm font-bold text-[#2B190E] dark:text-white leading-tight">
                  {potion.name}
                </h3>
                {owned > 0 && (
                  <span className="font-mono-hud text-[11px] font-bold text-[#76685B] dark:text-neutral-400 shrink-0">
                    ×{owned}
                  </span>
                )}
              </div>
              <p className="font-mono-hud text-[11px] font-semibold text-[#6B5A4D] dark:text-neutral-400 mt-1">
                {potion.shortEffect}
              </p>
            </div>
          </div>

          <div className="pt-3 border-t-2 border-[#3B2314]/20 dark:border-[#2F2925] flex items-center gap-2">
            {isLocked ? (
              <ShopStatusStamp
                label={`Warung Lv.${reqLevel}`}
                icon={RpgLockIcon}
                tone="neutral"
                className="flex-1"
              />
            ) : (
              <button
                type="button"
                disabled={!canBuy}
                onClick={() => onBuyPotion(potion, effectivePrice)}
                className={`console-btn-bevel flex-1 h-[36px] inline-flex items-center justify-center gap-1.5 px-2.5 rounded-[7px] font-sans text-[11px] font-bold uppercase leading-none ${
                  canBuy
                    ? "bg-[#E86A17] text-white border-2 border-[#3B2314] shadow-[inset_0_2px_0_rgba(255,255,255,0.28),0_2px_0_#241409] hover:bg-[#D45B0E] cursor-pointer"
                    : "ui-plaque-muted cursor-not-allowed"
                }`}
              >
                <RpgCoinIcon size={13} />
                <span className="font-mono-hud">{effectivePrice}</span>
              </button>
            )}

            {owned > 0 && (
              <button
                type="button"
                onClick={() => onUsePotion(potion)}
                className="console-btn-bevel h-[36px] px-3 rounded-[7px] bg-[#267347] hover:bg-[#1E5C38] text-white border-2 border-[#3B2314] shadow-[inset_0_2px_0_rgba(255,255,255,0.24),0_2px_0_#241409] font-sans text-[11px] font-bold uppercase leading-none cursor-pointer"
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
