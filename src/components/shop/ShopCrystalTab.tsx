import React from "react";
import { RpgCoinIcon, RpgGemIcon, RpgPickaxeIcon } from "../ui/JuroRpgIcons";
import { ItemIllustration } from "../items/ItemIllustration";
import { InteractiveShelfSlot } from "../ui/InteractiveShelfSlot";
import { CRYSTAL_CATALOG, type CrystalId } from "../../data/economyCatalog";
import { getEffectiveCrystalSellPrice } from "../../domain/economy/warungUpgrades";
import { soundEffects } from "../../engine/audio/soundEffects";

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
 * Interactive crystal exchange shelf rack (tap = sell 1, hold = rapid-sell).
 */
export const ShopCrystalTab: React.FC<ShopCrystalTabProps> = ({
  crystals,
  totalCrystals,
  totalCrystalValue,
  warungLevel = 1,
  onSellCrystal,
  onSellAll,
  onGoToMine,
}) => (
  <div className="space-y-3">
    <div className="px-3 py-2 rounded-[10px] bg-[#FFF3DE] dark:bg-[#1C1917] border-2 border-[#3B2314] dark:border-[#4A3628] shadow-[inset_0_2px_0_#FFFFFF,0_2px_0_#241409] flex items-center justify-between gap-2">
      <div className="inline-flex items-center gap-2 font-mono-hud text-xs font-extrabold text-[#2B190E] dark:text-white">
        <RpgGemIcon size={16} />
        <span className="min-w-[24px] h-[20px] px-1.5 rounded-[5px] border border-[#3B2314]/40 bg-[#EFE4CE] text-[#2D1A0E] text-[11px] font-bold leading-none inline-flex items-center justify-center">
          {totalCrystals}
        </span>
      </div>

      {totalCrystals > 0 ? (
        <button
          type="button"
          aria-label="Jual Semua"
          title="Jual Semua"
          onClick={() => {
            soundEffects.playClick();
            onSellAll();
          }}
          className="console-btn-bevel h-9 px-3 rounded-[7px] bg-[#E86A17] hover:bg-[#D85E10] text-white border-2 border-[#3B2314] shadow-[inset_0_2px_0_rgba(255,255,255,0.28),0_2px_0_#241409] inline-flex items-center gap-1.5 font-mono-hud text-xs font-extrabold cursor-pointer"
        >
          <RpgCoinIcon size={13} />
          <span>+{totalCrystalValue}</span>
        </button>
      ) : (
        <button
          type="button"
          aria-label="Ke Tambang"
          title="Ke Tambang"
          onClick={() => {
            soundEffects.playClick();
            onGoToMine();
          }}
          className="console-btn-bevel w-10 h-9 rounded-[7px] bg-[#3B2314] hover:bg-[#4F311D] text-[#FAF3E3] border-2 border-[#241409] shadow-[0_2px_0_#1A0E06] inline-flex items-center justify-center cursor-pointer"
        >
          <RpgPickaxeIcon size={15} />
        </button>
      )}
    </div>

    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 land-short:grid-cols-4 gap-2.5 land-short:gap-1.5">
      {CRYSTAL_CATALOG.filter((c) => c.id !== "diamond").map((c) => {
        const count = crystals[c.id] ?? 0;
        const unitSellPrice = getEffectiveCrystalSellPrice(c.id, c.sellPrice, warungLevel);

        return (
          <InteractiveShelfSlot
            key={c.id}
            visual={<ItemIllustration id={c.illustrationId} size={36} />}
            label={c.name}
            ariaLabel={count > 0 ? `Jual ${c.name} ×1` : `${c.name} kosong`}
            ownedCount={count}
            showZeroOwned
            footer={
              count > 0
                ? { kind: "coin", amount: unitSellPrice }
                : { kind: "empty" }
            }
            disabled={count <= 0}
            enableHoldRepeat={count > 0}
            onAction={() => onSellCrystal(c.id, c.name, 1)}
          />
        );
      })}
    </div>
  </div>
);
