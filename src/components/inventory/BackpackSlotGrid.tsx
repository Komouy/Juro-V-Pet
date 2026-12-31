import React from "react";
import type {
  CrystalInfo,
  JuroHat,
  JuroSkin,
  ShopPantryItem,
  StatPotionItem,
} from "../../data/economyCatalog";
import type { RecipeId } from "../../data/recipeCatalog";
import { soundEffects } from "../../engine/audio/soundEffects";
import { DishIllustration } from "../cooking/DishIllustration";
import { CropIllustration } from "../farm/CropIllustration";
import { FishIllustration } from "../fishing/FishIllustration";
import { ItemIllustration } from "../items/ItemIllustration";
import { SkinIllustration } from "../items/SkinIllustration";
import { PotionIllustration } from "../shop/PotionIllustration";
import type {
  BackpackFarmItem,
  BackpackSlotEntry,
  BackpackTab,
} from "./backpackTypes";

interface BackpackSlotGridProps {
  activeTab: BackpackTab;
  styleSubTab: "hats" | "skins";
  onChangeStyleSubTab: (tab: "hats" | "skins") => void;
  slotItems: BackpackSlotEntry[];
  emptySlotCount: number;
  selectedId: string | null;
  onSelectId: (id: string) => void;
  ownedSkinList: JuroSkin[];
  ownedHatList: JuroHat[];
  ownedPotionList: StatPotionItem[];
  ownedPantryList: ShopPantryItem[];
  ownedFarmItems: BackpackFarmItem[];
  ownedCrystalList: CrystalInfo[];
}

export const BackpackSlotGrid: React.FC<BackpackSlotGridProps> = ({
  activeTab,
  styleSubTab,
  onChangeStyleSubTab,
  slotItems,
  emptySlotCount,
  selectedId,
  onSelectId,
  ownedSkinList,
  ownedHatList,
  ownedPotionList,
  ownedPantryList,
  ownedFarmItems,
  ownedCrystalList,
}) => {
  const renderSlotVisual = (id: string) => {
    if (activeTab === "hats") {
      if (styleSubTab === "skins") {
        const skin = ownedSkinList.find((s) => `skin::${s.id}` === id);
        return skin ? <SkinIllustration skin={skin} size={42} /> : null;
      }
      const hat = ownedHatList.find((h) => h.id === id);
      return hat ? <ItemIllustration id={hat.illustrationId} size={40} /> : null;
    }
    if (activeTab === "food") {
      if (id.startsWith("dish::")) {
        return <DishIllustration id={id.slice(6) as RecipeId} size={38} />;
      }
      if (id.startsWith("potion::")) {
        const potion = ownedPotionList.find((p) => `potion::${p.id}` === id);
        return potion ? <PotionIllustration potion={potion} size={36} /> : null;
      }
      if (id.startsWith("pantry::")) {
        const pantry = ownedPantryList.find((p) => `pantry::${p.id}` === id);
        return pantry ? <ItemIllustration id={pantry.illustrationId} size={38} /> : null;
      }
      return <ItemIllustration id={id} size={40} />;
    }
    if (activeTab === "toys") {
      return <ItemIllustration id={id} size={40} />;
    }
    if (activeTab === "fish") {
      return <FishIllustration fishId={id} size={40} />;
    }
    if (activeTab === "farm") {
      const farmItem = ownedFarmItems.find((f) => f.id === id);
      if (!farmItem) return null;
      return (
        <CropIllustration
          seedId={farmItem.seedId}
          variant={farmItem.kind}
          mutation={farmItem.kind === "crop" ? farmItem.mutation : "normal"}
          size={36}
        />
      );
    }
    const crystal = ownedCrystalList.find((c) => c.id === id);
    return crystal ? <ItemIllustration id={crystal.illustrationId} size={38} /> : null;
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-3">
      {activeTab === "hats" && (
        <div className="grid grid-cols-2 gap-1.5 mb-2.5">
          <button
            type="button"
            onClick={() => {
              soundEffects.playClick();
              onChangeStyleSubTab("skins");
            }}
            className={`py-1.5 rounded-[6px] border-2 text-xs font-bold cursor-pointer ${
              styleSubTab === "skins"
                ? "bg-[#8B5A2B] text-[#FFFBEB] border-[#3E2411]"
                : "bg-[#FDFBF7] text-[#5C3D23] border-[#8B5A2B]/35"
            }`}
          >
            Skin
          </button>
          <button
            type="button"
            onClick={() => {
              soundEffects.playClick();
              onChangeStyleSubTab("hats");
            }}
            className={`py-1.5 rounded-[6px] border-2 text-xs font-bold cursor-pointer ${
              styleSubTab === "hats"
                ? "bg-[#8B5A2B] text-[#FFFBEB] border-[#3E2411]"
                : "bg-[#FDFBF7] text-[#5C3D23] border-[#8B5A2B]/35"
            }`}
          >
            Topi
          </button>
        </div>
      )}
      <div className="grid grid-cols-4 sm:grid-cols-4 gap-2.5">
        {slotItems.map((item) => {
          const isSelected = selectedId === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                soundEffects.playPop();
                onSelectId(item.id);
              }}
              title={item.name}
              aria-label={item.name}
              className={`rpg-slot relative aspect-square rounded-[10px] border-2 flex items-center justify-center p-1.5 cursor-pointer ${
                isSelected
                  ? "bg-[#FFF6EB] dark:bg-[#261C15] border-juro-orange shadow-[0_3px_0_#C2410C]"
                  : "bg-[#FDFBF7] dark:bg-[#09090B] border-[#C7B293] dark:border-[#232328] shadow-[inset_0_2px_0_rgba(139,90,43,0.12)] hover:border-[#8B5A2B]"
              }`}
            >
              <span className="rpg-slot-icon inline-flex items-center justify-center">
                {renderSlotVisual(item.id)}
              </span>
              {item.equipped && (
                <span
                  className="absolute top-1 left-1.5 font-sans text-[9px] font-bold uppercase text-juro-orange leading-none"
                  title="Aktif"
                >
                  On
                </span>
              )}
              {item.qty !== undefined && item.qty > 0 && (
                <span className="font-mono-hud absolute bottom-1 right-1 min-w-[18px] h-[16px] px-1 rounded-[4px] border border-[#3B2314]/40 bg-[#EFE4CE] text-[#2D1A0E] text-[9px] font-bold leading-none inline-flex items-center justify-center">
                  {item.qty}
                </span>
              )}
            </button>
          );
        })}

        {/* Empty stitched pouch slots to keep the authentic RPG bag silhouette */}
        {Array.from({ length: emptySlotCount }).map((_, idx) => (
          <div
            key={`empty-${idx}`}
            aria-hidden="true"
            className="aspect-square rounded-[10px] border-2 border-dashed border-[#C7B293]/70 dark:border-[#232328] bg-[#ECE3D1]/60 dark:bg-[#09090B]/40"
          />
        ))}
      </div>
    </div>
  );
};
