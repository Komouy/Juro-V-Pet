import React from "react";
import { RpgBagIcon, RpgLockIcon } from "../ui/JuroRpgIcons";
import { Card } from "../ui/Card";
import { ItemIllustration } from "../items/ItemIllustration";
import { SHOP_TOYS } from "../../data/economyCatalog";
import { PriceKeycapButton, ShopStatusStamp } from "./ShopPrimitives";

export interface ShopToyTabProps {
  coins: number;
  ownedToys: string[];
  warungLevel?: number;
  onBuyToy: (toyId: string, name: string, price: number) => void;
}

/**
 * Toy showcase tab displaying permanent toys for Juro.
 */
export const ShopToyTab: React.FC<ShopToyTabProps> = ({
  coins,
  ownedToys,
  warungLevel = 1,
  onBuyToy,
}) => (
  <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
    {SHOP_TOYS.map((toy) => {
      const isOwned = ownedToys.includes(toy.id);
      const reqLevel = toy.requiredWarungLevel ?? 1;
      const isLocked = !isOwned && warungLevel < reqLevel;
      const canBuy = !isOwned && !isLocked && coins >= toy.price;

      return (
        <Card
          key={toy.id}
          shadowOffset="sm"
          className={`ui-shelf-card p-4 flex flex-col justify-between gap-3 group ${
            isLocked ? "opacity-75" : ""
          }`}
        >
          <div className="flex items-start gap-3">
            <div className="w-12 h-12 rounded-[7px] bg-[#EFE9DC] dark:bg-[#09090B] border-2 border-[#3E2411]/75 dark:border-[#232328] shadow-[inset_0_2px_0_rgba(255,255,255,0.6)] flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105">
              <ItemIllustration id={toy.id} size={34} />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="text-sm font-bold text-[#2D1A0E] dark:text-white truncate">{toy.name}</h3>
              <p className="font-mono-hud text-[11px] text-[#5C3D23] dark:text-neutral-400 mt-1">
                +{toy.happinessGain} Senang · +{toy.affectionGain} Sayang · +{toy.xpReward} XP
              </p>
            </div>
          </div>

          <div className="pt-3 border-t-2 border-[#8B5A2B]/20 dark:border-[#232328] flex items-center justify-between gap-2">
            <span
              className={`font-mono-hud text-xs font-bold ${
                isOwned ? "text-emerald-600 dark:text-emerald-400" : "text-juro-orange"
              }`}
            >
              {isOwned ? "" : `${toy.price} Koin`}
            </span>

            {isOwned ? (
              <ShopStatusStamp label="Dimiliki" tone="good" />
            ) : isLocked ? (
              <ShopStatusStamp
                label={`Warung Lv.${reqLevel}`}
                icon={RpgLockIcon}
                tone="neutral"
              />
            ) : (
              <PriceKeycapButton
                label="Beli"
                priceText={`${toy.price}`}
                icon={RpgBagIcon}
                disabled={!canBuy}
                onClick={() => onBuyToy(toy.id, toy.name, toy.price)}
              />
            )}
          </div>
        </Card>
      );
    })}
  </div>
);
