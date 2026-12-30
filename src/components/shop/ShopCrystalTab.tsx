import React from "react";
import { RpgCoinIcon, RpgPickaxeIcon, RpgSwapIcon } from "../ui/JuroRpgIcons";
import { Card } from "../ui/Card";
import { ItemIllustration } from "../items/ItemIllustration";
import { CRYSTAL_CATALOG, type CrystalId } from "../../data/economyCatalog";
import { getEffectiveCrystalSellPrice } from "../../domain/economy/warungUpgrades";
import { NotchedActionKeycap, PriceKeycapButton, ShopStatusStamp } from "./ShopPrimitives";

export interface ShopCrystalTabProps {
  crystals: Record<CrystalId, number>;
  totalCrystals: number;
  totalCrystalValue: number;
  warungLevel?: number;
  onSellCrystal: (id: CrystalId, name: string, qty: number) => void;
  onSellAll: () => void;
  onGoToMine: () => void;
}

/**
 * Crystal exchange counter tab for converting mined crystals into coins.
 */
export const ShopCrystalTab: React.FC<ShopCrystalTabProps> = ({
  crystals,
  totalCrystals,
  totalCrystalValue: _totalCrystalValue,
  warungLevel = 1,
  onSellCrystal,
  onSellAll,
  onGoToMine,
}) => (
  <div className="space-y-3.5">
    <Card
      variant="warm"
      shadowOffset="sm"
      className="p-4 flex flex-wrap items-center justify-between gap-3"
    >
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-[8px] bg-[#FFF9ED] dark:bg-[#141210] border-2 border-[#3B2314] dark:border-[#3A3530] shadow-[inset_0_1px_0_#FFFFFF,0_2px_0_#241409] flex items-center justify-center shrink-0">
          <RpgSwapIcon size={16} className="text-[#E86A17]" />
        </div>
        <p className="font-mono-hud text-sm font-bold text-[#2B190E] dark:text-white">
          {totalCrystals > 0
            ? `${totalCrystals} Kristal`
            : ""}
        </p>
      </div>

      {totalCrystals > 0 ? (
        <PriceKeycapButton
          label="Jual Semua"
          icon={RpgCoinIcon}
          onClick={onSellAll}
        />
      ) : (
        <PriceKeycapButton label="Ke Tambang" icon={RpgPickaxeIcon} tone="charcoal" onClick={onGoToMine} />
      )}
    </Card>

    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
      {CRYSTAL_CATALOG.filter((c) => c.id !== "diamond").map((c) => {
        const count = crystals[c.id] ?? 0;
        const unitSellPrice = getEffectiveCrystalSellPrice(c.id, c.sellPrice, warungLevel);

        return (
          <Card key={c.id} shadowOffset="sm" className="ui-shelf-card p-4 flex flex-col justify-between gap-3 group">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-[8px] bg-[#EFE4CE] dark:bg-[#141210] border-2 border-[#3B2314] dark:border-[#3A3530] shadow-[inset_0_2px_0_rgba(255,255,255,0.65),0_2px_0_#241409] flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105">
                <ItemIllustration id={c.illustrationId} size={34} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#2B190E] dark:text-white truncate">{c.name}</h3>
                  <span className="font-mono-hud text-xs font-bold text-[#A6651A] dark:text-amber-400 shrink-0">
                    {unitSellPrice} Koin
                  </span>
                </div>
                <p className="font-mono-hud text-xs text-[#6B5A4D] dark:text-neutral-300 mt-1">
                  Stok: <strong className={count > 0 ? "text-[#D45B0E]" : ""}>{count}</strong>
                </p>
              </div>
            </div>

            <div className="pt-3 border-t-2 border-[#3B2314]/20 dark:border-[#2F2925] flex items-center justify-between gap-2">
              {count === 0 ? (
                <>
                  <span className="font-mono-hud text-[11px] text-neutral-500 dark:text-neutral-400">
                    Belum ada stok
                  </span>
                  <ShopStatusStamp label="Kosong" tone="neutral" />
                </>
              ) : (
                <>
                  <NotchedActionKeycap
                    label="Jual 1"
                    icon={RpgCoinIcon}
                    onClick={() => onSellCrystal(c.id, c.name, 1)}
                    className="flex-1"
                  />
                  <PriceKeycapButton
                    label="Jual Semua"
                    icon={RpgCoinIcon}
                    onClick={() => onSellCrystal(c.id, c.name, count)}
                    className="flex-1"
                  />
                </>
              )}
            </div>
          </Card>
        );
      })}
    </div>
  </div>
);
