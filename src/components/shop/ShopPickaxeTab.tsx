import React from "react";
import { RpgLockIcon, RpgPickaxeIcon } from "../ui/JuroRpgIcons";
import { Card } from "../ui/Card";
import { ItemIllustration } from "../items/ItemIllustration";
import { PICKAXE_TIERS } from "../../data/economyCatalog";
import { PriceKeycapButton, ShopStatusStamp } from "./ShopPrimitives";

export interface ShopPickaxeTabProps {
  coins: number;
  pickaxeLevel: number;
  onUpgradePickaxe: (tierName: string, price: number) => void;
}

/**
 * Pickaxe tier upgrade ledger tab.
 */
export const ShopPickaxeTab: React.FC<ShopPickaxeTabProps> = ({
  coins,
  pickaxeLevel,
  onUpgradePickaxe,
}) => (
  <Card shadowOffset="sm" className="overflow-hidden p-0">
    <div className="divide-y-2 divide-[#8B5A2B]/20 dark:divide-[#232328]">
      {PICKAXE_TIERS.map((tier) => {
        const isOwned = pickaxeLevel >= tier.level;
        const isActive = pickaxeLevel === tier.level;
        const isNext = pickaxeLevel + 1 === tier.level;
        const canBuy = isNext && coins >= tier.price;

        return (
          <div
            key={tier.level}
            className={`px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors group ${
              isActive ? "bg-[#FFF5E9] dark:bg-[#231B16]" : "hover:bg-[#FFF5E9]/50 dark:hover:bg-[#191B22]"
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`w-11 h-11 rounded-[6px] border-2 flex flex-col items-center justify-center shrink-0 select-none ${
                  isActive
                    ? "bg-juro-orange text-white border-[#3E2411] shadow-[0_2px_0_#241409]"
                    : isOwned
                    ? "bg-[#EFE9DC] text-[#2D1A0E] border-[#3E2411] shadow-[inset_0_2px_0_rgba(255,255,255,0.65)] dark:bg-[#1A1C23] dark:text-neutral-100 dark:border-[#3F424E]"
                    : "bg-[#E5DEC9]/60 text-neutral-500 border-[#3E2411]/35 dark:bg-[#09090B] dark:border-[#232328]"
                }`}
              >
                <span className="font-mono-hud text-[9px] font-bold uppercase leading-none opacity-80">
                  LV
                </span>
                <span className="font-mono-hud text-sm font-bold leading-tight">
                  {tier.level}
                </span>
              </div>

              <div className="w-11 h-11 rounded-[7px] bg-[#EFE9DC] dark:bg-[#09090B] border-2 border-[#3E2411]/75 dark:border-[#232328] flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105">
                <ItemIllustration id={tier.illustrationId} size={30} />
              </div>

              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-bold text-charcoal dark:text-white truncate">{tier.name}</h3>
                <p className="font-mono-hud text-[11px] text-neutral-600 dark:text-neutral-400 mt-0.5 truncate">
                  Daya {tier.power} · +{Math.round(tier.bonusChance * 100)}% Bonus Kristal
                </p>
              </div>
            </div>

            <div className="pt-2.5 border-t-2 border-charcoal/15 dark:border-[#232328] sm:pt-0 sm:border-t-0 flex items-center justify-end shrink-0 w-full sm:w-auto">
              {isActive ? (
                <ShopStatusStamp label="Aktif" tone="accent" className="w-full sm:w-auto" />
              ) : isOwned ? (
                <ShopStatusStamp label="Dimiliki" tone="good" className="w-full sm:w-auto" />
              ) : isNext ? (
                <PriceKeycapButton
                  label="Upgrade"
                  priceText={`${tier.price}`}
                  icon={RpgPickaxeIcon}
                  disabled={!canBuy}
                  onClick={() => onUpgradePickaxe(tier.name, tier.price)}
                  className="w-full sm:w-auto"
                />
              ) : (
                <ShopStatusStamp
                  label={`Butuh Lv.${tier.level - 1}`}
                  icon={RpgLockIcon}
                  tone="neutral"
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
