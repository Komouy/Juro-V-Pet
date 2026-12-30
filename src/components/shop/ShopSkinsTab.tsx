import React from "react";
import {
  RpgBagIcon,
  RpgCoinIcon,
  RpgDiamondIcon,
  RpgLockIcon,
  RpgPaletteIcon,
} from "../ui/JuroRpgIcons";
import { Card } from "../ui/Card";
import { ItemIllustration } from "../items/ItemIllustration";
import { SkinIllustration } from "../items/SkinIllustration";
import { HAT_CATALOG, SKIN_CATALOG } from "../../data/economyCatalog";
import { soundEffects } from "../../engine/audio/soundEffects";

export interface ShopSkinsTabProps {
  coins: number;
  diamonds: number;
  unlockedSkins: string[];
  activeSkin: string;
  unlockedHats: string[];
  activeHat?: string;
  warungLevel?: number;
  onUnlockSkin: (skinId: string, name: string, diamondCost: number) => void;
  onEquipSkin: (skinId: string, name: string) => void;
  onEquipHat: (hatId: string, name: string) => void;
  onUnlockHat: (hatId: string, name: string, price: number) => void;
}

const DIAMOND_BUNDLE_SKINS = SKIN_CATALOG.filter(
  (skin) => skin.crystalCost?.crystalId === "diamond"
);

const SHOP_HATS = HAT_CATALOG.filter((hat) => hat.id !== "hat-none");

/**
 * Shop customization tab featuring bundled full-model 3D costume skins (priced in
 * Kristal Berlian) alongside the classic headwear collection.
 * Strictly SVG-first, minimal copy, zero circular dots, zero filled text-label backgrounds.
 */
export const ShopSkinsTab: React.FC<ShopSkinsTabProps> = ({
  coins,
  diamonds,
  unlockedSkins,
  activeSkin,
  unlockedHats,
  activeHat,
  warungLevel = 1,
  onUnlockSkin,
  onEquipSkin,
  onEquipHat,
  onUnlockHat,
}) => {
  return (
    <div className="space-y-6">
      {/* === BUNDLED 3D SKIN & ACCESSORY SETS (KRISTAL BERLIAN) === */}
      <div className="space-y-3">
        <div className="flex items-center justify-between border-b-2 border-[#3B2314]/20 dark:border-[#2F2925] pb-2">
          <div className="flex items-center gap-2">
            <RpgDiamondIcon size={17} />
            <h2 className="font-sans text-xs sm:text-sm font-bold uppercase text-[#2B190E] dark:text-white">
              Paket Skin
            </h2>
          </div>
          <div className="flex items-center gap-2 font-mono-hud text-xs font-bold">
            <span className="inline-flex items-center gap-1 text-[#2473A8] dark:text-cyan-300">
              <RpgDiamondIcon size={14} />
              <span>{diamonds}</span>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {DIAMOND_BUNDLE_SKINS.map((skin) => {
            const cost = skin.crystalCost?.amount ?? 0;
            const isUnlocked = unlockedSkins.includes(skin.id);
            const isActive = activeSkin === skin.id;
            const canAfford = diamonds >= cost;

            return (
              <Card
                key={skin.id}
                shadowOffset="sm"
                variant={isActive ? "warm" : "default"}
                className={`ui-shelf-card p-3.5 flex flex-col justify-between gap-3 transition-colors group ${
                  isActive ? "border-[#E86A17]" : ""
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="w-14 h-14 rounded-[8px] bg-[#EFE4CE] dark:bg-[#141210] border-2 border-[#3B2314] dark:border-[#3A3530] shadow-[inset_0_2px_0_rgba(255,255,255,0.65),0_2px_0_#241409] flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105">
                    <SkinIllustration skin={skin} size={46} />
                  </div>

                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-bold text-[#2B190E] dark:text-white truncate">
                      {skin.name}
                    </h3>
                    {!isUnlocked && (
                      <div className="inline-flex items-center gap-1 mt-1 font-mono-hud text-xs font-bold text-[#2473A8] dark:text-cyan-300">
                        <RpgDiamondIcon size={14} />
                        <span>{cost}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-2.5 border-t-2 border-[#3B2314]/20 dark:border-[#2F2925]">
                  {isActive ? (
                    <div className="animate-ui-stamp w-full min-h-[38px] inline-flex items-center justify-center border-2 border-[#E86A17] bg-[#FFF0DC] dark:bg-[#231B16] rounded-[7px] shadow-[0_2px_0_#9A3D08] font-sans text-[11px] font-bold uppercase text-[#B94D0C] select-none">
                      Aktif
                    </div>
                  ) : isUnlocked ? (
                    <button
                      type="button"
                      onClick={() => {
                        soundEffects.playClick();
                        onEquipSkin(skin.id, skin.name);
                      }}
                      className="console-btn-bevel w-full min-h-[38px] px-3 py-1.5 rounded-[7px] border-2 border-[#3B2314] dark:border-[#3A3530] bg-[#EFE4CE] hover:bg-[#E7D8BD] dark:bg-[#141210] text-[#2B190E] dark:text-white shadow-[inset_0_2px_0_rgba(255,255,255,0.65),0_2px_0_#241409] inline-flex items-center justify-center gap-1.5 font-sans text-[11px] font-bold uppercase cursor-pointer select-none transition-colors"
                    >
                      <RpgPaletteIcon size={14} />
                      <span>Pakai</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => {
                        if (!canAfford) return;
                        soundEffects.playClick();
                        onUnlockSkin(skin.id, skin.name, cost);
                      }}
                      className={`console-btn-bevel w-full min-h-[38px] px-3 py-1.5 rounded-[7px] inline-flex items-center justify-center gap-2 font-sans text-[11px] font-bold uppercase select-none ${
                        canAfford
                          ? "bg-[#E86A17] text-white border-2 border-[#3B2314] shadow-[inset_0_2px_0_rgba(255,255,255,0.28),0_2px_0_#241409] hover:bg-[#D45B0E] cursor-pointer"
                          : "ui-plaque-muted cursor-not-allowed"
                      }`}
                    >
                      <span>Beli</span>
                      <span className="inline-flex items-center gap-1 font-mono-hud">
                        <RpgDiamondIcon size={13} />
                        <span>{cost}</span>
                      </span>
                    </button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      </div>

      {/* === CLASSIC HAT COLLECTION === */}
      <div className="space-y-3">
        <div className="flex items-center justify-between border-b-2 border-[#3B2314]/20 dark:border-[#2F2925] pb-2">
          <div className="flex items-center gap-2">
            <RpgBagIcon size={16} />
            <h2 className="font-sans text-xs sm:text-sm font-bold uppercase text-[#2B190E] dark:text-white">
              Koleksi Topi
            </h2>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {SHOP_HATS.map((hat) => {
            const isUnlocked = unlockedHats.includes(hat.id);
            const isSelected = (activeHat ?? "hat-none") === hat.id;
            const reqLevel = hat.requiredWarungLevel ?? 1;
            const isShopLocked = !isUnlocked && !hat.isEvolutionReward && warungLevel < reqLevel;
            const canBuy = !isShopLocked && coins >= hat.price;

            return (
              <Card
                key={hat.id}
                shadowOffset="sm"
                variant={isSelected ? "warm" : "default"}
                className={`ui-shelf-card p-3.5 flex flex-col justify-between gap-3 transition-colors group ${
                  isSelected ? "border-[#E86A17]" : isShopLocked ? "opacity-75" : ""
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-[8px] bg-[#EFE4CE] dark:bg-[#141210] border-2 border-[#3B2314] dark:border-[#3A3530] shadow-[inset_0_2px_0_rgba(255,255,255,0.65),0_2px_0_#241409] flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105">
                    <ItemIllustration id={hat.illustrationId} size={34} />
                  </div>

                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-bold text-[#2B190E] dark:text-white truncate">
                      {hat.name}
                    </h3>
                    {!isUnlocked && !hat.isEvolutionReward && hat.price > 0 && (
                      <div className="inline-flex items-center gap-1 mt-1 font-mono-hud text-xs font-bold text-[#A6651A] dark:text-amber-300">
                        <RpgCoinIcon size={13} />
                        <span>{hat.price}</span>
                      </div>
                    )}
                    {!isUnlocked && hat.isEvolutionReward && (
                      <div className="mt-1 font-mono-hud text-[11px] font-bold text-[#76685B] dark:text-neutral-400">
                        Lv.{hat.requiredLevel ?? 10}+
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-2.5 border-t-2 border-[#3B2314]/20 dark:border-[#2F2925]">
                  {isSelected ? (
                    <div className="animate-ui-stamp w-full min-h-[38px] inline-flex items-center justify-center border-2 border-[#E86A17] bg-[#FFF0DC] dark:bg-[#231B16] rounded-[7px] shadow-[0_2px_0_#9A3D08] font-sans text-[11px] font-bold uppercase text-[#B94D0C] select-none">
                      Aktif
                    </div>
                  ) : isUnlocked ? (
                    <button
                      type="button"
                      onClick={() => {
                        soundEffects.playClick();
                        onEquipHat(hat.id, hat.name);
                      }}
                      className="console-btn-bevel w-full min-h-[38px] px-3 py-1.5 rounded-[7px] border-2 border-[#3B2314] dark:border-[#3A3530] bg-[#EFE4CE] hover:bg-[#E7D8BD] dark:bg-[#141210] text-[#2B190E] dark:text-white shadow-[inset_0_2px_0_rgba(255,255,255,0.65),0_2px_0_#241409] inline-flex items-center justify-center gap-1.5 font-sans text-[11px] font-bold uppercase cursor-pointer select-none transition-colors"
                    >
                      <RpgBagIcon size={13} />
                      <span>Pakai</span>
                    </button>
                  ) : hat.isEvolutionReward ? (
                    <div className="ui-plaque-locked w-full min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-[7px] font-sans text-[10px] font-bold uppercase select-none">
                      <RpgLockIcon size={12} />
                      <span>Evolusi Lv.{hat.requiredLevel ?? 10}</span>
                    </div>
                  ) : isShopLocked ? (
                    <div className="ui-plaque-locked w-full min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-[7px] font-sans text-[10px] font-bold uppercase select-none">
                      <RpgLockIcon size={12} />
                      <span>Warung Lv.{reqLevel}</span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={!canBuy}
                      onClick={() => {
                        if (!canBuy) return;
                        soundEffects.playClick();
                        onUnlockHat(hat.id, hat.name, hat.price);
                      }}
                      className={`console-btn-bevel w-full min-h-[38px] px-3 py-1.5 rounded-[7px] inline-flex items-center justify-center gap-2 font-sans text-[11px] font-bold uppercase select-none ${
                        canBuy
                          ? "bg-[#E86A17] text-white border-2 border-[#3B2314] shadow-[inset_0_2px_0_rgba(255,255,255,0.28),0_2px_0_#241409] hover:bg-[#D45B0E] cursor-pointer"
                          : "ui-plaque-muted cursor-not-allowed"
                      }`}
                    >
                      <span>Beli</span>
                      <span className="inline-flex items-center gap-1 font-mono-hud">
                        <RpgCoinIcon size={13} />
                        <span>{hat.price}</span>
                      </span>
                    </button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
};
