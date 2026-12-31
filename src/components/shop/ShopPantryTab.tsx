import React from "react";
import { ItemIllustration } from "../items/ItemIllustration";
import { InteractiveShelfSlot } from "../ui/InteractiveShelfSlot";
import { RpgCampfireIcon } from "../ui/JuroRpgIcons";
import { SHOP_PANTRY_ITEMS } from "../../data/economyCatalog";
import { getEffectiveConsumablePrice } from "../../domain/economy/warungUpgrades";

export interface ShopPantryTabProps {
  coins: number;
  pantryInventory: Record<string, number>;
  warungLevel?: number;
  onBuyPantry: (pantryId: string, name: string, qty: number, unitPrice: number) => void;
}

const PANTRY_SHORT_ROLE: Record<string, string> = {
  chicken: "Isian pangsit",
  egg: "Pengikat adonan",
  tapioca: "Kulit kenyal",
  seasoning: "Saus gurih",
};

/**
 * Interactive shelf rack for Toko Pangsit base pantry ingredients (tap = buy 1, hold = rapid-buy).
 */
export const ShopPantryTab: React.FC<ShopPantryTabProps> = ({
  coins,
  pantryInventory,
  warungLevel = 1,
  onBuyPantry,
}) => (
  <div className="grid grid-cols-2 sm:grid-cols-4 land-short:grid-cols-4 gap-2.5 land-short:gap-1.5">
    {SHOP_PANTRY_ITEMS.map((item) => {
      const stock = pantryInventory[item.id] ?? 0;
      const effectivePrice = getEffectiveConsumablePrice(item.price, warungLevel);
      const canBuy = coins >= effectivePrice;
      const shortRole = PANTRY_SHORT_ROLE[item.id] ?? "Bahan pangsit";

      return (
        <InteractiveShelfSlot
          key={item.id}
          visual={<ItemIllustration id={item.illustrationId} size={36} />}
          label={item.name}
          subtitle={
            <span className="inline-flex items-center gap-1">
              <RpgCampfireIcon size={10} />
              <span>{shortRole}</span>
            </span>
          }
          ariaLabel={`Beli ${item.name} ×1`}
          ownedCount={stock}
          showZeroOwned
          footer={{ kind: "coin", amount: effectivePrice }}
          disabled={!canBuy}
          enableHoldRepeat
          onAction={() => onBuyPantry(item.id, item.name, 1, effectivePrice)}
        />
      );
    })}
  </div>
);
