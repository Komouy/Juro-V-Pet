import React from "react";
import { RpgBagIcon, RpgDiamondIcon, RpgPaletteIcon } from "../ui/JuroRpgIcons";
import { ItemIllustration } from "../items/ItemIllustration";
import { SkinIllustration } from "../items/SkinIllustration";
import { InteractiveShelfSlot } from "../ui/InteractiveShelfSlot";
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
 * Interactive visual shelf rack for bundled 3D skins and headwear (1-tap buy or equip).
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
    <div className="space-y-4">
      <div className="space-y-2.5">
        <div className="flex items-center justify-between border-b-2 border-[#3B2314]/20 dark:border-[#2F2925] pb-1.5">
          <RpgDiamondIcon size={16} />
          <span className="inline-flex items-center gap-1 font-mono-hud text-xs font-bold text-[#2473A8] dark:text-cyan-300">
            <RpgDiamondIcon size={14} />
            <span>{diamonds}</span>
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 land-short:grid-cols-4 gap-2.5 land-short:gap-1.5">
          {DIAMOND_BUNDLE_SKINS.map((skin) => {
            const cost = skin.crystalCost?.amount ?? 0;
            const isUnlocked = unlockedSkins.includes(skin.id);
            const isActive = activeSkin === skin.id;
            const canAfford = diamonds >= cost;

            return (
              <InteractiveShelfSlot
                key={skin.id}
                visual={<SkinIllustration skin={skin} size={42} />}
                label={skin.name}
                subtitle={
                  <span className="inline-flex items-center gap-1">
                    <RpgPaletteIcon size={10} />
                    <span>Kostum 3D</span>
                  </span>
                }
                ariaLabel={
                  isActive
                    ? `${skin.name} sedang dipakai`
                    : isUnlocked
                    ? `Pakai ${skin.name}`
                    : `Beli ${skin.name}`
                }
                highlighted={isActive}
                footer={
                  isActive
                    ? { kind: "active" }
                    : isUnlocked
                    ? { kind: "equip" }
                    : { kind: "diamond", amount: cost }
                }
                disabled={isActive || (!isUnlocked && !canAfford)}
                onAction={() => {
                  soundEffects.playClick();
                  if (isUnlocked) {
                    onEquipSkin(skin.id, skin.name);
                  } else if (canAfford) {
                    onUnlockSkin(skin.id, skin.name, cost);
                  }
                }}
              />
            );
          })}
        </div>
      </div>

      <div className="space-y-2.5">
        <div className="flex items-center justify-between border-b-2 border-[#3B2314]/20 dark:border-[#2F2925] pb-1.5">
          <RpgBagIcon size={16} />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 land-short:grid-cols-4 gap-2.5 land-short:gap-1.5">
          {SHOP_HATS.map((hat) => {
            const isUnlocked = unlockedHats.includes(hat.id);
            const isSelected = (activeHat ?? "hat-none") === hat.id;
            const reqLevel = hat.requiredWarungLevel ?? 1;
            const isShopLocked = !isUnlocked && !hat.isEvolutionReward && warungLevel < reqLevel;
            const canBuy = !isShopLocked && !hat.isEvolutionReward && coins >= hat.price;

            return (
              <InteractiveShelfSlot
                key={hat.id}
                visual={<ItemIllustration id={hat.illustrationId} size={36} />}
                label={hat.name}
                subtitle={
                  <span className="inline-flex items-center gap-1">
                    <RpgBagIcon size={10} />
                    <span>Aksesori</span>
                  </span>
                }
                ariaLabel={
                  isSelected
                    ? `${hat.name} sedang dipakai`
                    : isUnlocked
                    ? `Pakai ${hat.name}`
                    : hat.isEvolutionReward
                    ? `${hat.name} terbuka di Evolusi Lv.${hat.requiredLevel ?? 10}`
                    : isShopLocked
                    ? `${hat.name} terkunci Warung Lv.${reqLevel}`
                    : `Beli ${hat.name}`
                }
                highlighted={isSelected}
                footer={
                  isSelected
                    ? { kind: "active" }
                    : isUnlocked
                    ? { kind: "equip" }
                    : hat.isEvolutionReward
                    ? { kind: "locked", text: `Juro Lv.${hat.requiredLevel ?? 10}` }
                    : isShopLocked
                    ? { kind: "locked", text: `Lv.${reqLevel}` }
                    : { kind: "coin", amount: hat.price }
                }
                disabled={isSelected || (!isUnlocked && !canBuy)}
                onAction={() => {
                  soundEffects.playClick();
                  if (isUnlocked) {
                    onEquipHat(hat.id, hat.name);
                  } else if (canBuy) {
                    onUnlockHat(hat.id, hat.name, hat.price);
                  }
                }}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
};
