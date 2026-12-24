import React from "react";
import { RpgBagIcon } from "../ui/JuroRpgIcons";
import { Card } from "../ui/Card";
import { ItemIllustration } from "../items/ItemIllustration";
import { HAT_CATALOG } from "../../data/economyCatalog";
import { EquipTogglePill, PriceKeycapButton, ShopStatusStamp } from "./ShopPrimitives";

export interface ShopSkinsTabProps {
  coins: number;
  unlockedHats: string[];
  activeHat?: string;
  onEquipHat: (hatId: string, name: string) => void;
  onUnlockHat: (hatId: string, name: string, price: number) => void;
}

/**
 * Accessories customization tab (hat collection).
 * Full-model character skins with custom shapes & accessories will be added here later.
 */
export const ShopSkinsTab: React.FC<ShopSkinsTabProps> = ({
  coins,
  unlockedHats,
  activeHat,
  onEquipHat,
  onUnlockHat,
}) => (
  <div className="space-y-6">
    <div className="space-y-3">
      <div className="flex items-center justify-between border-b-2 border-dashed border-charcoal/20 dark:border-[#232328] pb-2">
        <div className="flex items-center gap-2">
          <RpgBagIcon size={16} className="text-juro-orange" />
          <h2 className="font-sans text-xs sm:text-sm font-bold uppercase text-charcoal dark:text-white">
            Koleksi Topi
          </h2>
        </div>
        <span className="font-mono-hud text-xs font-bold text-neutral-600 dark:text-neutral-400">
          {unlockedHats.filter((id) => id !== "hat-none").length}/
          {HAT_CATALOG.filter((h) => h.id !== "hat-none").length}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {HAT_CATALOG.filter((hat) => hat.id !== "hat-none").map((hat) => {
          const isUnlocked = unlockedHats.includes(hat.id);
          const isSelected = (activeHat ?? "hat-none") === hat.id;
          const canBuy = coins >= hat.price;

          return (
            <Card
              key={hat.id}
              shadowOffset="sm"
              variant={isSelected ? "warm" : "default"}
              className={`p-3.5 flex flex-col justify-between gap-3 transition-colors ${
                isSelected ? "border-juro-orange" : ""
              }`}
            >
              <div className="flex items-center gap-3">
                <div className="relative w-12 h-12 rounded-[4px] bg-[#EFE9DC] dark:bg-[#09090B] border-2 border-charcoal/80 dark:border-[#232328] flex items-center justify-center shrink-0">
                  <ItemIllustration id={hat.illustrationId} size={34} />
                </div>

                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-bold text-charcoal dark:text-white truncate">{hat.name}</h3>
                  <p className="font-mono-hud text-[11px] font-bold text-neutral-500 dark:text-neutral-400 mt-0.5">
                    {isSelected
                      ? "Sedang dipakai"
                      : isUnlocked
                      ? "Sudah dimiliki"
                      : hat.isEvolutionReward
                      ? `Hadiah Evolusi Lv. ${hat.requiredLevel ?? 10}+`
                      : hat.price > 0
                      ? `${hat.price} Koin`
                      : "Gratis"}
                  </p>
                </div>
              </div>

              <div className="pt-2.5 border-t-2 border-dashed border-charcoal/15 dark:border-[#232328] flex items-center justify-end">
                {isSelected ? (
                  <ShopStatusStamp label="Dipakai" tone="accent" className="w-full" />
                ) : isUnlocked ? (
                  <EquipTogglePill
                    label="Pakai Topi"
                    icon={RpgBagIcon}
                    onClick={() => onEquipHat(hat.id, hat.name)}
                    className="w-full"
                  />
                ) : hat.isEvolutionReward ? (
                  <span className="w-full text-center font-sans text-[10px] font-bold uppercase py-1.5 px-2 rounded-[4px] bg-[#EFE9DC] dark:bg-[#09090B] border-2 border-charcoal/30 text-neutral-500 select-none">
                    Lv {hat.requiredLevel}+ · Klaim di Evolusi
                  </span>
                ) : (
                  <PriceKeycapButton
                    label="Beli"
                    priceText={`${hat.price}`}
                    icon={RpgBagIcon}
                    disabled={!canBuy}
                    onClick={() => onUnlockHat(hat.id, hat.name, hat.price)}
                    className="w-full"
                  />
                )}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  </div>
);
