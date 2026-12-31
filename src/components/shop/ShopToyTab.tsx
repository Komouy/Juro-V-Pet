import React from "react";
import { ItemIllustration } from "../items/ItemIllustration";
import { InteractiveShelfSlot } from "../ui/InteractiveShelfSlot";
import { RpgHeartIcon, RpgToyIcon } from "../ui/JuroRpgIcons";
import { SHOP_TOYS } from "../../data/economyCatalog";

export interface ShopToyTabProps {
  coins: number;
  ownedToys: string[];
  warungLevel?: number;
  onBuyToy: (toyId: string, name: string, price: number) => void;
}

/**
 * Interactive toy shelf rack displaying permanent toys for Juro.
 */
export const ShopToyTab: React.FC<ShopToyTabProps> = ({
  coins,
  ownedToys,
  warungLevel = 1,
  onBuyToy,
}) => (
  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 land-short:grid-cols-4 gap-2.5 land-short:gap-1.5">
    {SHOP_TOYS.map((toy) => {
      const isOwned = ownedToys.includes(toy.id);
      const reqLevel = toy.requiredWarungLevel ?? 1;
      const isLocked = !isOwned && warungLevel < reqLevel;
      const canBuy = !isOwned && !isLocked && coins >= toy.price;

      return (
        <InteractiveShelfSlot
          key={toy.id}
          visual={<ItemIllustration id={toy.id} size={36} />}
          label={toy.name}
          subtitle={
            <>
              <span className="inline-flex items-center gap-0.5 text-[#C2410C] dark:text-amber-300">
                <RpgToyIcon size={10} />
                <span>+{toy.happinessGain}</span>
              </span>
              <span className="inline-flex items-center gap-0.5 text-rose-600 dark:text-rose-300">
                <RpgHeartIcon size={10} />
                <span>+{toy.affectionGain}</span>
              </span>
            </>
          }
          ariaLabel={
            isOwned
              ? `${toy.name} sudah dimiliki`
              : isLocked
              ? `${toy.name} terkunci Warung Lv.${reqLevel}`
              : `Beli ${toy.name}`
          }
          footer={
            isOwned
              ? { kind: "owned" }
              : isLocked
              ? { kind: "locked", text: `Lv.${reqLevel}` }
              : { kind: "coin", amount: toy.price }
          }
          disabled={!canBuy}
          onAction={() => onBuyToy(toy.id, toy.name, toy.price)}
        />
      );
    })}
  </div>
);
