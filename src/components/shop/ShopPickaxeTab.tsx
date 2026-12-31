import React from "react";
import { ItemIllustration } from "../items/ItemIllustration";
import { InteractiveShelfSlot } from "../ui/InteractiveShelfSlot";
import { RpgGemIcon, RpgPickaxeIcon } from "../ui/JuroRpgIcons";
import { PICKAXE_TIERS } from "../../data/economyCatalog";

export interface ShopPickaxeTabProps {
  coins: number;
  pickaxeLevel: number;
  onUpgradePickaxe: (tierName: string, price: number) => void;
}

/**
 * Interactive pickaxe upgrade rack (1-tap next tier slot to upgrade).
 */
export const ShopPickaxeTab: React.FC<ShopPickaxeTabProps> = ({
  coins,
  pickaxeLevel,
  onUpgradePickaxe,
}) => (
  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 land-short:grid-cols-5 gap-2.5 land-short:gap-1.5">
    {PICKAXE_TIERS.map((tier) => {
      const isOwned = pickaxeLevel >= tier.level;
      const isActive = pickaxeLevel === tier.level;
      const isNext = pickaxeLevel + 1 === tier.level;
      const canBuy = isNext && coins >= tier.price;
      const bonusPct = Math.round(tier.bonusChance * 100);

      return (
        <InteractiveShelfSlot
          key={tier.level}
          visual={<ItemIllustration id={tier.illustrationId} size={34} />}
          label={tier.name}
          subtitle={
            <>
              <span className="inline-flex items-center gap-0.5">
                <RpgPickaxeIcon size={10} />
                <span>Daya {tier.power}</span>
              </span>
              {bonusPct > 0 && (
                <span className="inline-flex items-center gap-0.5 text-sky-700 dark:text-sky-300">
                  <RpgGemIcon size={10} />
                  <span>+{bonusPct}%</span>
                </span>
              )}
            </>
          }
          ariaLabel={
            isActive
              ? `${tier.name} sedang aktif`
              : isOwned
              ? `${tier.name} sudah dimiliki`
              : isNext
              ? `Upgrade ke ${tier.name}`
              : `${tier.name} terkunci Lv.${tier.level - 1}`
          }
          highlighted={isActive}
          footer={
            isActive
              ? { kind: "active" }
              : isOwned
              ? { kind: "owned" }
              : isNext
              ? { kind: "coin", amount: tier.price }
              : { kind: "locked", text: `Lv.${tier.level - 1}` }
          }
          disabled={!canBuy}
          onAction={() => onUpgradePickaxe(tier.name, tier.price)}
        />
      );
    })}
  </div>
);
