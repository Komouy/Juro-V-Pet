import React from "react";
import { Link } from "react-router-dom";
import {
  RpgCoinIcon,
  RpgPickaxeIcon,
  RpgShopIcon,
} from "../ui/JuroRpgIcons";
import type {
  CrystalId,
  CrystalInfo,
  JuroHat,
  JuroSkin,
  ShopPantryItem,
  StatPotionItem,
} from "../../data/economyCatalog";
import type { CookingRecipe, RecipeId } from "../../data/recipeCatalog";
import { MUTATION_CATALOG, getSeedById } from "../../data/farmCatalog";
import { calculateCropSellPrice } from "../../domain/farm/farmRules";
import { getEffectiveCrystalSellPrice } from "../../domain/economy/warungUpgrades";
import type { FishSpecies } from "../../engine/fishing/fishCatalog";
import type { FoodItem, ToyItem } from "../../types/pet";
import { DishIllustration } from "../cooking/DishIllustration";
import { CropIllustration } from "../farm/CropIllustration";
import { FishIllustration } from "../fishing/FishIllustration";
import { ItemIllustration } from "../items/ItemIllustration";
import { SkinIllustration } from "../items/SkinIllustration";
import { PotionIllustration } from "../shop/PotionIllustration";
import { RarityStars } from "../ui/RarityStars";
import type { BackpackFarmItem, BackpackTab } from "./backpackTypes";

interface BackpackSelectedFooterProps {
  activeTab: BackpackTab;
  styleSubTab: "hats" | "skins";
  selectedId: string | null;
  activeSkin: string;
  activeHat: string;
  isFull: boolean;
  warungLevel: number;
  ownedSkinList: JuroSkin[];
  ownedHatList: JuroHat[];
  ownedDishList: CookingRecipe[];
  ownedPotionList: StatPotionItem[];
  ownedPantryList: ShopPantryItem[];
  ownedFoodList: FoodItem[];
  ownedToyList: ToyItem[];
  ownedFishList: FishSpecies[];
  ownedCrystalList: CrystalInfo[];
  ownedFarmItems: BackpackFarmItem[];
  caughtFish: Record<string, { count: number; bestWeight: number }>;
  totalFishValue: number;
  totalCrystalValue: number;
  totalCropCount: number;
  onClose: () => void;
  onNavigatePangsit: () => void;
  onEquipSkin: (skinId: string, name: string) => void;
  onEquipHat: (hatId: string, name: string) => void;
  onFeedDish: (recipeId: RecipeId) => void;
  onSellDish: (recipeId: RecipeId) => void;
  onUsePotion: (potion: StatPotionItem) => void;
  onFeedFood: (food: FoodItem) => void;
  onPlayToy: (toy: ToyItem) => void;
  onFeedFish: (fish: FishSpecies) => void;
  onSellOneFish: (fish: FishSpecies) => void;
  onSellAllFish: () => void;
  onFeedCrop: (cropKey: string) => void;
  onSellCrop: (cropKey: string) => void;
  onSellAllCrops: () => void;
  onSellOneCrystal: (crystalId: CrystalId, name: string) => void;
  onSellAllCrystals: () => void;
}

export const BackpackSelectedFooter: React.FC<BackpackSelectedFooterProps> = ({
  activeTab,
  styleSubTab,
  selectedId,
  activeSkin,
  activeHat,
  isFull,
  warungLevel,
  ownedSkinList,
  ownedHatList,
  ownedDishList,
  ownedPotionList,
  ownedPantryList,
  ownedFoodList,
  ownedToyList,
  ownedFishList,
  ownedCrystalList,
  ownedFarmItems,
  caughtFish,
  totalFishValue,
  totalCrystalValue,
  totalCropCount,
  onClose,
  onNavigatePangsit,
  onEquipSkin,
  onEquipHat,
  onFeedDish,
  onSellDish,
  onUsePotion,
  onFeedFood,
  onPlayToy,
  onFeedFish,
  onSellOneFish,
  onSellAllFish,
  onFeedCrop,
  onSellCrop,
  onSellAllCrops,
  onSellOneCrystal,
  onSellAllCrystals,
}) => {
  if (!selectedId) {
    if (activeTab === "food") {
      return (
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[#5C3D23] dark:text-neutral-300">
            Stok kosong
          </span>
          <Link
            to="/shop?tab=food"
            onClick={onClose}
            className="rpg-slot inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] bg-juro-orange text-white border border-[#3B2314]/75 shadow-[0_1.5px_0_rgba(36,20,9,0.4)] text-xs font-bold"
          >
            <RpgShopIcon size={15} />
            <span>Warung</span>
          </Link>
        </div>
      );
    }
    if (activeTab === "crystals") {
      return (
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[#5C3D23] dark:text-neutral-300">
            Belum ada kristal
          </span>
          <Link
            to="/mine"
            onClick={onClose}
            className="rpg-slot inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] bg-juro-orange text-white border border-[#3B2314]/75 shadow-[0_1.5px_0_rgba(36,20,9,0.4)] text-xs font-bold"
          >
            <RpgPickaxeIcon size={15} />
            <span>Tambang</span>
          </Link>
        </div>
      );
    }
    return (
      <div className="text-xs font-semibold text-[#5C3D23] dark:text-neutral-400">
        {activeTab === "fish" ? "Pancing ikan di Dermaga Sungai." : "Kantong kosong."}
      </div>
    );
  }

  if (activeTab === "hats") {
    if (styleSubTab === "skins") {
      const skin = ownedSkinList.find((s) => `skin::${s.id}` === selectedId);
      if (!skin) return null;
      const isEquipped = activeSkin === skin.id;
      return (
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-11 h-11 shrink-0 rounded-[6px] bg-[#FDFBF7] border border-[#7A5230]/45 flex items-center justify-center">
              <SkinIllustration skin={skin} size={36} />
            </div>
            <div className="min-w-0">
              <div
                className="text-sm font-bold text-[#2D1A0E] truncate"
                title={skin.hidesHat ? "Melepas topi saat dipakai" : undefined}
              >
                {skin.name}
              </div>
            </div>
          </div>
          <button
            type="button"
            disabled={isEquipped}
            onClick={() => onEquipSkin(skin.id, skin.name)}
            className={`rpg-slot shrink-0 px-3.5 py-2 rounded-[6px] border border-[#3B2314]/75 shadow-[0_1.5px_0_rgba(36,20,9,0.4)] text-xs font-bold ${
              isEquipped
                ? "bg-amber-400 text-charcoal cursor-default"
                : "bg-juro-orange text-white cursor-pointer"
            }`}
          >
            {isEquipped ? "Aktif" : "Pakai"}
          </button>
        </div>
      );
    }

    const hat = ownedHatList.find((h) => h.id === selectedId);
    if (!hat) return null;
    const isEquipped = activeHat === hat.id;
    return (
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-11 h-11 shrink-0 rounded-[6px] bg-[#FDFBF7] dark:bg-[#121216] border border-[#7A5230]/45 dark:border-[#232328] flex items-center justify-center">
            <ItemIllustration id={hat.illustrationId} size={34} />
          </div>
          <span className="text-sm font-bold text-[#2D1A0E] dark:text-white truncate">
            {hat.name}
          </span>
        </div>
        <button
          type="button"
          onClick={() => onEquipHat(hat.id, hat.name)}
          className={`rpg-slot shrink-0 px-3.5 py-2 rounded-[6px] border border-[#3B2314]/75 shadow-[0_1.5px_0_rgba(36,20,9,0.4)] text-xs font-bold cursor-pointer ${
            isEquipped ? "bg-amber-400 text-charcoal" : "bg-juro-orange text-white"
          }`}
        >
          {isEquipped && hat.id !== "hat-none" ? "Lepas" : isEquipped ? "Aktif" : "Pakai"}
        </button>
      </div>
    );
  }

  if (activeTab === "food") {
    if (selectedId.startsWith("dish::")) {
      const dishId = selectedId.slice(6) as RecipeId;
      const dish = ownedDishList.find((d) => d.id === dishId);
      if (!dish) return null;
      return (
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-11 h-11 shrink-0 rounded-[6px] bg-[#FDFBF7] border border-[#7A5230]/45 flex items-center justify-center">
              <DishIllustration id={dish.id} size={34} />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-[#2D1A0E] truncate">{dish.name}</div>
              <div className="font-mono-hud text-[11px] font-bold text-juro-orange">
                +{dish.hungerRestore} · +{dish.xpReward} XP
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onFeedDish(dish.id)}
              title={isFull ? "Perut Juro sudah penuh" : `Berikan ${dish.name}`}
              className={`rpg-slot px-3 py-2 rounded-[6px] text-xs font-bold cursor-pointer ${
                isFull
                  ? "bg-[#EFE9DC] text-[#6E492B] border border-[#8B5A2B]/50"
                  : "bg-juro-orange text-white border border-[#3B2314]/75 shadow-[0_1.5px_0_rgba(36,20,9,0.4)]"
              }`}
            >
              {isFull ? "Kenyang" : "Beri"}
            </button>
            <button
              type="button"
              onClick={() => onSellDish(dish.id)}
              className="rpg-slot inline-flex items-center gap-1 px-2.5 py-2 rounded-[6px] bg-emerald-600 text-white border border-[#3B2314]/75 shadow-[0_1.5px_0_rgba(36,20,9,0.4)] text-xs font-bold cursor-pointer"
            >
              <RpgCoinIcon size={14} />
              <span>{dish.sellPrice}</span>
            </button>
          </div>
        </div>
      );
    }

    if (selectedId.startsWith("potion::")) {
      const potion = ownedPotionList.find((p) => `potion::${p.id}` === selectedId);
      if (!potion) return null;
      return (
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-11 h-11 shrink-0 rounded-[6px] bg-[#FDFBF7] dark:bg-[#121216] border border-[#7A5230]/45 dark:border-[#232328] flex items-center justify-center">
              <PotionIllustration potion={potion} size={32} />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-[#2D1A0E] dark:text-white truncate">
                {potion.name}
              </div>
              <div className="font-mono-hud text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                {potion.shortEffect}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onUsePotion(potion)}
            className="rpg-slot shrink-0 px-3.5 py-2 rounded-[6px] bg-emerald-600 text-white border border-[#3B2314]/75 shadow-[0_1.5px_0_rgba(36,20,9,0.4)] text-xs font-bold cursor-pointer"
          >
            Pakai
          </button>
        </div>
      );
    }

    if (selectedId.startsWith("pantry::")) {
      const pantry = ownedPantryList.find((p) => `pantry::${p.id}` === selectedId);
      if (!pantry) return null;
      return (
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-11 h-11 shrink-0 rounded-[6px] bg-[#FDFBF7] dark:bg-[#121216] border border-[#7A5230]/45 dark:border-[#232328] flex items-center justify-center">
              <ItemIllustration id={pantry.illustrationId} size={34} />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-[#2D1A0E] dark:text-white truncate">
                {pantry.name}
              </div>
              <div className="font-sans text-[11px] font-semibold text-[#6B4423] dark:text-neutral-400 truncate">
                Bahan dasar Toko Pangsit
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onNavigatePangsit}
            className="rpg-slot shrink-0 px-3 py-2 rounded-[6px] bg-juro-orange text-white border border-[#3B2314]/75 shadow-[0_1.5px_0_rgba(36,20,9,0.4)] text-xs font-bold cursor-pointer"
          >
            Toko Pangsit
          </button>
        </div>
      );
    }

    const food = ownedFoodList.find((f) => f.id === selectedId);
    if (!food) return null;
    return (
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-11 h-11 shrink-0 rounded-[6px] bg-[#FDFBF7] dark:bg-[#121216] border border-[#7A5230]/45 dark:border-[#232328] flex items-center justify-center">
            <ItemIllustration id={food.id} size={34} />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold text-[#2D1A0E] dark:text-white truncate">
              {food.name}
            </div>
            <div className="font-mono-hud text-[11px] font-bold text-juro-orange">
              +{food.hungerRestore} · +{food.xpReward} XP
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onFeedFood(food)}
          title={isFull ? "Perut Juro sudah penuh" : `Berikan ${food.name}`}
          className={`rpg-slot shrink-0 px-3.5 py-2 rounded-[6px] text-xs font-bold cursor-pointer ${
            isFull
              ? "bg-[#EFE9DC] text-[#6E492B] border border-[#8B5A2B]/50"
              : "bg-juro-orange text-white border border-[#3B2314]/75 shadow-[0_1.5px_0_rgba(36,20,9,0.4)]"
          }`}
        >
          {isFull ? "Kenyang" : "Beri"}
        </button>
      </div>
    );
  }

  if (activeTab === "toys") {
    const toy = ownedToyList.find((t) => t.id === selectedId);
    if (!toy) return null;
    return (
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-11 h-11 shrink-0 rounded-[6px] bg-[#FDFBF7] dark:bg-[#121216] border border-[#7A5230]/45 dark:border-[#232328] flex items-center justify-center">
            <ItemIllustration id={toy.id} size={34} />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold text-[#2D1A0E] dark:text-white truncate">
              {toy.name}
            </div>
            <div className="font-mono-hud text-[11px] font-bold text-rose-600 dark:text-rose-400">
              +{toy.happinessGain} · -{toy.energyCost} E
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            onPlayToy(toy);
            onClose();
          }}
          className="rpg-slot shrink-0 px-3.5 py-2 rounded-[6px] bg-rose-600 text-white border border-[#3B2314]/75 shadow-[0_1.5px_0_rgba(36,20,9,0.4)] text-xs font-bold cursor-pointer"
        >
          Main
        </button>
      </div>
    );
  }

  if (activeTab === "fish") {
    const fish = ownedFishList.find((f) => f.id === selectedId);
    if (!fish) return null;
    const rec = caughtFish[fish.id];
    return (
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-11 h-11 shrink-0 rounded-[6px] bg-[#FDFBF7] dark:bg-[#121216] border border-[#7A5230]/45 dark:border-[#232328] flex items-center justify-center">
            <FishIllustration fishId={fish.id} size={34} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-bold text-[#2D1A0E] dark:text-white truncate">
                {fish.name}
              </span>
              <RarityStars rarity={fish.rarity} size="sm" />
            </div>
            <div className="font-mono-hud text-[11px] text-[#6B4B32] dark:text-neutral-400">
              {(rec?.bestWeight ?? 0).toFixed(1)} kg · +{fish.hungerRestore}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onFeedFish(fish)}
            title={isFull ? "Perut Juro sudah penuh" : `Suapi ${fish.name}`}
            className={`rpg-slot px-3 py-2 rounded-[6px] text-xs font-bold cursor-pointer ${
              isFull
                ? "bg-[#EFE9DC] text-[#6E492B] border border-[#8B5A2B]/50"
                : "bg-juro-orange text-white border border-[#3B2314]/75 shadow-[0_1.5px_0_rgba(36,20,9,0.4)]"
            }`}
          >
            {isFull ? "Kenyang" : "Suapi"}
          </button>
          <button
            type="button"
            onClick={() => onSellOneFish(fish)}
            className="rpg-slot inline-flex items-center gap-1 px-2.5 py-2 rounded-[6px] bg-emerald-600 text-white border border-[#3B2314]/75 shadow-[0_1.5px_0_rgba(36,20,9,0.4)] text-xs font-bold cursor-pointer"
          >
            <RpgCoinIcon size={14} />
            <span>Jual</span>
          </button>
          {totalFishValue > fish.sellPrice && (
            <button
              type="button"
              onClick={onSellAllFish}
              className="rpg-slot inline-flex items-center gap-1 px-2.5 py-2 rounded-[6px] bg-amber-400 text-charcoal border border-[#3B2314]/75 shadow-[0_1.5px_0_rgba(36,20,9,0.4)] text-xs font-bold cursor-pointer"
              title="Jual semua ikan"
            >
              <span>Semua</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  if (activeTab === "farm") {
    const farmItem = ownedFarmItems.find((item) => item.id === selectedId);
    if (!farmItem) return null;
    const spec = getSeedById(farmItem.seedId);
    if (!spec) return null;

    if (farmItem.kind === "seed") {
      return (
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-11 h-11 shrink-0 rounded-[6px] bg-[#FDFBF7] dark:bg-[#121216] border border-[#7A5230]/45 dark:border-[#232328] flex items-center justify-center">
              <CropIllustration seedId={spec.id} variant="seed" size={32} />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-[#2D1A0E] dark:text-white truncate">
                {spec.name}
              </div>
              <div className="font-mono-hud text-[11px] font-bold text-[#6B4423] dark:text-neutral-400">
                Ketuk petak di Kebun Lembah untuk menanam
              </div>
            </div>
          </div>
        </div>
      );
    }

    const mut = MUTATION_CATALOG[farmItem.mutation];
    const unitPrice = calculateCropSellPrice(spec, farmItem.mutation);

    return (
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-11 h-11 shrink-0 rounded-[6px] bg-[#FDFBF7] dark:bg-[#121216] border border-[#7A5230]/45 dark:border-[#232328] flex items-center justify-center">
            <CropIllustration
              seedId={spec.id}
              variant="crop"
              mutation={farmItem.mutation}
              size={32}
            />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold text-[#2D1A0E] dark:text-white truncate">
              {spec.cropName}
              {farmItem.mutation !== "normal" ? ` · ${mut.label}` : ""}
            </div>
            <div className="font-mono-hud text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
              {unitPrice} koin / unit
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onFeedCrop(farmItem.cropKey)}
            title={isFull ? "Perut Juro sudah penuh" : `Berikan ${spec.cropName}`}
            className={`rpg-slot px-2.5 py-2 rounded-[6px] text-xs font-bold cursor-pointer ${
              isFull
                ? "bg-[#EFE9DC] text-[#6E492B] border border-[#8B5A2B]/50"
                : "bg-juro-orange text-white border border-[#3B2314]/75 shadow-[0_1.5px_0_rgba(36,20,9,0.4)]"
            }`}
          >
            {isFull ? "Kenyang" : "Makan"}
          </button>
          <button
            type="button"
            onClick={() => onSellCrop(farmItem.cropKey)}
            className="rpg-slot inline-flex items-center gap-1 px-2.5 py-2 rounded-[6px] bg-emerald-600 text-white border border-[#3B2314]/75 shadow-[0_1.5px_0_rgba(36,20,9,0.4)] text-xs font-bold cursor-pointer"
          >
            <RpgCoinIcon size={14} />
            <span>Jual</span>
          </button>
          {totalCropCount > 1 && (
            <button
              type="button"
              onClick={onSellAllCrops}
              className="rpg-slot px-2.5 py-2 rounded-[6px] bg-amber-400 text-charcoal border border-[#3B2314]/75 shadow-[0_1.5px_0_rgba(36,20,9,0.4)] text-xs font-bold cursor-pointer"
              title="Jual semua panen"
            >
              Semua
            </button>
          )}
        </div>
      </div>
    );
  }

  const crystal = ownedCrystalList.find((c) => c.id === selectedId);
  if (!crystal) return null;
  const effectiveSellPrice = getEffectiveCrystalSellPrice(
    crystal.id,
    crystal.sellPrice,
    warungLevel
  );
  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5">
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-11 h-11 shrink-0 rounded-[6px] bg-[#FDFBF7] dark:bg-[#121216] border border-[#7A5230]/45 dark:border-[#232328] flex items-center justify-center">
          <ItemIllustration id={crystal.illustrationId} size={34} />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="text-sm font-bold text-[#2D1A0E] dark:text-white truncate">
              {crystal.name}
            </span>
            <RarityStars rarity={crystal.rarity} size="sm" />
          </div>
          <div className="font-mono-hud text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
            {effectiveSellPrice} koin / unit
          </div>
        </div>
      </div>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onSellOneCrystal(crystal.id, crystal.name)}
          className="rpg-slot inline-flex items-center gap-1 px-3 py-2 rounded-[6px] bg-emerald-600 text-white border border-[#3B2314]/75 shadow-[0_1.5px_0_rgba(36,20,9,0.4)] text-xs font-bold cursor-pointer"
        >
          <RpgCoinIcon size={14} />
          <span>Jual</span>
        </button>
        {totalCrystalValue > effectiveSellPrice && (
          <button
            type="button"
            onClick={onSellAllCrystals}
            className="rpg-slot inline-flex items-center gap-1 px-2.5 py-2 rounded-[6px] bg-amber-400 text-charcoal border border-[#3B2314]/75 shadow-[0_1.5px_0_rgba(36,20,9,0.4)] text-xs font-bold cursor-pointer"
            title="Jual semua kristal"
          >
            <span>Semua</span>
          </button>
        )}
      </div>
    </div>
  );
};
