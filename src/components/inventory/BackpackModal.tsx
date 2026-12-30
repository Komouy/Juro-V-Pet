import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate } from "react-router-dom";
import { useShallow } from "zustand/react/shallow";
import {
  RpgBackpackIcon,
  RpgCloseIcon,
  RpgCoinIcon,
  RpgCrownIcon,
  RpgDiamondIcon,
  RpgFishIcon,
  RpgFoodIcon,
  RpgGemIcon,
  RpgPickaxeIcon,
  RpgShopIcon,
  RpgSproutIcon,
  RpgToyIcon,
} from "../ui/JuroRpgIcons";
import {
  CRYSTAL_CATALOG,
  HAT_CATALOG,
  POTION_CATALOG,
  SHOP_FOODS,
  SHOP_PANTRY_ITEMS,
  SHOP_TOYS,
  SKIN_CATALOG,
  type CrystalId,
  type StatPotionItem,
} from "../../data/economyCatalog";
import { FISH_CATALOG, type FishSpecies } from "../../engine/fishing/fishCatalog";
import { soundEffects } from "../../engine/audio/soundEffects";
import { useGameStore } from "../../stores/gameStore";
import { useCaregiverStore } from "../../stores/caregiverStore";
import { useFarmStore } from "../../stores/farmStore";
import { useCookingStore } from "../../stores/cookingStore";
import { useMilestoneStore } from "../../stores/milestoneStore";
import { isPetFull, usePetStore } from "../../stores/petStore";
import { RECIPE_CATALOG, type RecipeId } from "../../data/recipeCatalog";
import { DishIllustration } from "../cooking/DishIllustration";
import { PotionIllustration } from "../shop/PotionIllustration";
import { CropIllustration } from "../farm/CropIllustration";
import { MUTATION_CATALOG, SEED_CATALOG, getSeedById } from "../../data/farmCatalog";
import { calculateCropSellPrice } from "../../domain/farm/farmRules";
import { getEffectiveCrystalSellPrice } from "../../domain/economy/warungUpgrades";
import type { FoodItem, ToyItem } from "../../types/pet";
import { ItemIllustration } from "../items/ItemIllustration";
import { SkinIllustration } from "../items/SkinIllustration";
import { FishIllustration } from "../fishing/FishIllustration";
import { RarityStars } from "../ui/RarityStars";
import { CoinGainBadge, type CoinGainEvent } from "../ui/CoinGainBadge";

export type BackpackTab = "hats" | "food" | "toys" | "fish" | "crystals" | "farm";

export interface BackpackModalProps {
  isOpen: boolean;
  onClose: () => void;
  onFeedFood: (food: FoodItem) => void;
  onPlayToy: (toy: ToyItem) => void;
  onFeedFish: (fish: FishSpecies) => void;
}

const MIN_BAG_SLOTS = 8;

/**
 * Stitched leather satchel / adventurer bag RPG inventory UI.
 * Displays 6 pocket tabs, a tactile square item grid, and a docked action footer.
 */
export const BackpackModal: React.FC<BackpackModalProps> = ({
  isOpen,
  onClose,
  onFeedFood,
  onPlayToy,
  onFeedFish,
}) => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<BackpackTab>("hats");
  const [styleSubTab, setStyleSubTab] = useState<"hats" | "skins">("skins");
  const [rawSelectedId, setSelectedId] = useState<string | null>(null);
  const [walletPulse, setWalletPulse] = useState(false);
  const [coinGain, setCoinGain] = useState<CoinGainEvent | null>(null);
  const coinGainTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const walletPulseTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (coinGainTimerRef.current) clearTimeout(coinGainTimerRef.current);
      if (walletPulseTimerRef.current) clearTimeout(walletPulseTimerRef.current);
    };
  }, []);

  const {
    coins,
    unlockedSkins,
    activeSkin,
    unlockedHats,
    activeHat,
    foodInventory,
    potionInventory,
    pantryInventory,
    ownedToys,
    caughtFish,
    crystals,
    warungLevel,
    equipSkin,
    equipHat,
    consumePotion,
    sellFish,
    sellAllFish,
    sellCrystal,
    sellAllCrystals,
    addLog,
  } = useGameStore(
    useShallow((s) => ({
      coins: s.coins,
      unlockedSkins: s.unlockedSkins,
      activeSkin: s.activeSkin,
      unlockedHats: s.unlockedHats,
      activeHat: s.activeHat,
      foodInventory: s.foodInventory,
      potionInventory: s.potionInventory,
      pantryInventory: s.pantryInventory,
      ownedToys: s.ownedToys,
      caughtFish: s.caughtFish,
      crystals: s.crystals,
      warungLevel: s.warungLevel,
      equipSkin: s.equipSkin,
      equipHat: s.equipHat,
      consumePotion: s.consumePotion,
      sellFish: s.sellFish,
      sellAllFish: s.sellAllFish,
      sellCrystal: s.sellCrystal,
      sellAllCrystals: s.sellAllCrystals,
      addLog: s.addLog,
    }))
  );

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        soundEffects.playDismiss();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  const ownedSkinList = useMemo(
    () => SKIN_CATALOG.filter((s) => unlockedSkins.includes(s.id)),
    [unlockedSkins]
  );
  const ownedHatList = useMemo(
    () => HAT_CATALOG.filter((h) => unlockedHats.includes(h.id)),
    [unlockedHats]
  );
  const ownedFoodList = useMemo(
    () => SHOP_FOODS.filter((f) => (foodInventory[f.id] ?? 0) > 0),
    [foodInventory]
  );
  const ownedPotionList = useMemo(
    () => POTION_CATALOG.filter((p) => (potionInventory?.[p.id] ?? 0) > 0),
    [potionInventory]
  );
  const ownedPantryList = useMemo(
    () => SHOP_PANTRY_ITEMS.filter((p) => (pantryInventory?.[p.id] ?? 0) > 0),
    [pantryInventory]
  );
  const ownedToyList = useMemo(
    () => SHOP_TOYS.filter((t) => ownedToys.includes(t.id)),
    [ownedToys]
  );
  const ownedFishList = useMemo(
    () => FISH_CATALOG.filter((f) => (caughtFish[f.id]?.count ?? 0) > 0),
    [caughtFish]
  );
  const ownedCrystalList = useMemo(
    () => CRYSTAL_CATALOG.filter((c) => c.id !== "diamond" && (crystals[c.id] ?? 0) > 0),
    [crystals]
  );

  const seedInventory = useFarmStore((s) => s.seedInventory);
  const cropInventory = useFarmStore((s) => s.cropInventory);
  const sellCrop = useFarmStore((s) => s.sellCrop);
  const sellAllCrops = useFarmStore((s) => s.sellAllCrops);
  const feedCropToJuro = useFarmStore((s) => s.feedCropToJuro);
  const cookedInventory = useCookingStore((s) => s.cookedInventory);
  const feedDishToJuro = useCookingStore((s) => s.feedDishToJuro);
  const sellDish = useCookingStore((s) => s.sellDish);
  const petHunger = usePetStore((s) => s.hunger);
  const isFull = isPetFull(petHunger);

  const ownedDishList = useMemo(
    () => RECIPE_CATALOG.filter((r) => (cookedInventory[r.id] ?? 0) > 0),
    [cookedInventory]
  );

  const ownedFarmItems = useMemo(() => {
    const seeds = SEED_CATALOG.filter((s) => (seedInventory[s.id] ?? 0) > 0).map((s) => ({
      id: `seed::${s.id}`,
      kind: "seed" as const,
      seedId: s.id,
      name: s.name,
      qty: seedInventory[s.id] ?? 0,
      color: s.cropColor,
    }));
    const crops = Object.values(cropInventory)
      .filter((c) => c.count > 0)
      .map((c) => {
        const spec = getSeedById(c.seedId);
        const mut = MUTATION_CATALOG[c.mutation];
        return {
          id: `crop::${c.key}`,
          kind: "crop" as const,
          cropKey: c.key,
          seedId: c.seedId,
          mutation: c.mutation,
          name: spec ? spec.cropName : c.seedId,
          qty: c.count,
          color: c.mutation === "normal" ? (spec?.cropColor ?? "#22c55e") : mut.tintColor,
        };
      });
    return [...seeds, ...crops];
  }, [seedInventory, cropInventory]);

  const activePocketIds = useMemo(() => {
    if (activeTab === "hats") {
      return styleSubTab === "skins"
        ? ownedSkinList.map((x) => `skin::${x.id}`)
        : ownedHatList.map((x) => x.id);
    }
    if (activeTab === "food") {
      return [
        ...ownedDishList.map((d) => `dish::${d.id}`),
        ...ownedPotionList.map((p) => `potion::${p.id}`),
        ...ownedFoodList.map((f) => f.id),
        ...ownedPantryList.map((p) => `pantry::${p.id}`),
      ];
    }
    if (activeTab === "toys") return ownedToyList.map((x) => x.id);
    if (activeTab === "fish") return ownedFishList.map((x) => x.id);
    if (activeTab === "crystals") return ownedCrystalList.map((x) => x.id);
    return ownedFarmItems.map((x) => x.id);
  }, [
    activeTab,
    styleSubTab,
    ownedSkinList,
    ownedHatList,
    ownedDishList,
    ownedPotionList,
    ownedFoodList,
    ownedPantryList,
    ownedToyList,
    ownedFishList,
    ownedCrystalList,
    ownedFarmItems,
  ]);

  // Derived selection avoids cascading setState-in-effect renders
  const selectedId =
    rawSelectedId && activePocketIds.includes(rawSelectedId)
      ? rawSelectedId
      : activePocketIds[0] ?? null;

  if (!isOpen) return null;

  const syncIfPaired = (
    actionType: "accessory" | "skin" | "shop" | "interaction",
    logText: string,
    coinDelta?: number
  ) => {
    const cg = useCaregiverStore.getState();
    if (cg.myProfile) {
      cg.recordAction(actionType, logText, coinDelta ? { coins: coinDelta } : {});
    } else {
      addLog("interaction", logText);
    }
    if (cg.activeRoomCode) {
      cg.syncCurrentState();
    }
  };

  const handleUsePotionFromBag = (potion: StatPotionItem) => {
    if (!consumePotion(potion.id)) {
      soundEffects.playError();
      return;
    }
    const { energy = 0, hunger = 0, affection = 0, happiness = 0 } = potion.effects;
    usePetStore.setState((s) => ({
      energy: energy > 0 ? Math.min(100, s.energy + energy) : s.energy,
      hunger: hunger > 0 ? Math.min(100, s.hunger + hunger) : s.hunger,
      affection: affection > 0 ? Math.min(100, s.affection + affection) : s.affection,
      happiness: happiness > 0 ? Math.min(100, s.happiness + happiness) : s.happiness,
    }));
    useMilestoneStore.getState().recordActivity("care", 1);
    syncIfPaired("interaction", `Memberikan ${potion.name} kepada Juro.`);
    soundEffects.playLevelUp();
  };

  const handleEquipSkin = (skinId: string, name: string) => {
    if (!equipSkin(skinId)) {
      soundEffects.playError();
      return;
    }
    soundEffects.playEquip();
    syncIfPaired("skin", `Mengganti skin Juro menjadi ${name}.`);
  };

  const handleEquipHat = (hatId: string, name: string) => {
    const nextId = activeHat === hatId && hatId !== "hat-none" ? "hat-none" : hatId;
    if (!equipHat(nextId)) {
      soundEffects.playError();
      return;
    }
    soundEffects.playEquip();
    syncIfPaired(
      "accessory",
      nextId === "hat-none" ? "Melepas topi Juro." : `Memakaikan ${name} kepada Juro.`
    );
  };

  const triggerSaleFeedback = (amount: number) => {
    if (amount <= 0) return;
    setWalletPulse(true);
    setCoinGain({ id: Date.now() + Math.random(), amount });
    if (walletPulseTimerRef.current) clearTimeout(walletPulseTimerRef.current);
    if (coinGainTimerRef.current) clearTimeout(coinGainTimerRef.current);
    walletPulseTimerRef.current = setTimeout(() => {
      setWalletPulse(false);
      walletPulseTimerRef.current = null;
    }, 280);
    coinGainTimerRef.current = setTimeout(() => {
      setCoinGain(null);
      coinGainTimerRef.current = null;
    }, 1150);
  };

  const handleSellOneFish = (fish: FishSpecies) => {
    const earned = sellFish(fish.id, 1);
    if (earned <= 0) {
      soundEffects.playError();
      return;
    }
    soundEffects.playCash();
    triggerSaleFeedback(earned);
    syncIfPaired("shop", `Menjual 1x ${fish.name} (${earned} koin).`, earned);
  };

  const handleSellAllFish = () => {
    const earned = sellAllFish();
    if (earned <= 0) {
      soundEffects.playError();
      return;
    }
    soundEffects.playCash();
    triggerSaleFeedback(earned);
    syncIfPaired("shop", `Menjual seluruh ikan hasil pancingan (${earned} koin).`, earned);
  };

  const handleSellOneCrystal = (crystalId: CrystalId, name: string) => {
    const earned = sellCrystal(crystalId, 1);
    if (earned <= 0) {
      soundEffects.playError();
      return;
    }
    soundEffects.playCash();
    triggerSaleFeedback(earned);
    syncIfPaired("shop", `Menjual 1x ${name} (${earned} koin).`, earned);
  };

  const handleSellAllCrystals = () => {
    const earned = sellAllCrystals();
    if (earned <= 0) {
      soundEffects.playError();
      return;
    }
    soundEffects.playCash();
    triggerSaleFeedback(earned);
    syncIfPaired("shop", `Menjual seluruh kristal tambang (${earned} koin).`, earned);
  };

  const totalFishValue = ownedFishList.reduce(
    (sum, f) => sum + (caughtFish[f.id]?.count ?? 0) * f.sellPrice,
    0
  );
  const totalCrystalValue = ownedCrystalList.reduce(
    (sum, c) => sum + (crystals[c.id] ?? 0) * getEffectiveCrystalSellPrice(c.id, c.sellPrice, warungLevel),
    0
  );

  const pockets: Array<{
    id: BackpackTab;
    label: string;
    count: number;
    icon: React.ReactNode;
  }> = [
      { id: "hats", label: "Gaya", count: ownedHatList.length + ownedSkinList.length, icon: <RpgCrownIcon size={16} /> },
      {
        id: "food",
        label: "Makan",
        count:
          ownedFoodList.reduce((s, f) => s + (foodInventory[f.id] ?? 0), 0) +
          ownedDishList.reduce((s, d) => s + (cookedInventory[d.id] ?? 0), 0) +
          ownedPotionList.reduce((s, p) => s + (potionInventory?.[p.id] ?? 0), 0) +
          ownedPantryList.reduce((s, p) => s + (pantryInventory?.[p.id] ?? 0), 0),
        icon: <RpgFoodIcon size={17} />,
      },
      { id: "toys", label: "Main", count: ownedToyList.length, icon: <RpgToyIcon size={17} /> },
      {
        id: "fish",
        label: "Ikan",
        count: ownedFishList.reduce((s, f) => s + (caughtFish[f.id]?.count ?? 0), 0),
        icon: <RpgFishIcon size={16} />,
      },
      {
        id: "crystals",
        label: "Kristal",
        count: ownedCrystalList.reduce((s, c) => s + (crystals[c.id] ?? 0), 0),
        icon: <RpgGemIcon size={16} />,
      },
      {
        id: "farm",
        label: "Kebun",
        count: ownedFarmItems.reduce((s, item) => s + item.qty, 0),
        icon: <RpgSproutIcon size={16} />,
      },
    ];

  // Build normalized slot cards for active pocket
  const activeCount =
    activeTab === "hats"
      ? styleSubTab === "skins"
        ? ownedSkinList.length
        : ownedHatList.length
      : activeTab === "food"
        ? ownedDishList.length + ownedPotionList.length + ownedFoodList.length + ownedPantryList.length
        : activeTab === "toys"
          ? ownedToyList.length
          : activeTab === "fish"
            ? ownedFishList.length
            : activeTab === "crystals"
              ? ownedCrystalList.length
              : ownedFarmItems.length;

  const emptySlotCount = Math.max(0, MIN_BAG_SLOTS - activeCount);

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

  const renderSelectedFooter = () => {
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
              className="rpg-slot inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] bg-juro-orange text-white border-2 border-charcoal shadow-[0_2px_0_#18181B] text-xs font-bold"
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
              className="rpg-slot inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] bg-juro-orange text-white border-2 border-charcoal shadow-[0_2px_0_#18181B] text-xs font-bold"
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
              <div className="w-11 h-11 shrink-0 rounded-[6px] bg-[#FDFBF7] border-2 border-[#7A5230]/50 flex items-center justify-center">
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
              onClick={() => handleEquipSkin(skin.id, skin.name)}
              className={`rpg-slot shrink-0 px-3.5 py-2 rounded-[6px] border-2 border-charcoal shadow-[0_2px_0_#18181B] text-xs font-bold ${isEquipped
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
            <div className="w-11 h-11 shrink-0 rounded-[6px] bg-[#FDFBF7] dark:bg-[#121216] border-2 border-[#7A5230]/50 dark:border-[#232328] flex items-center justify-center">
              <ItemIllustration id={hat.illustrationId} size={34} />
            </div>
            <span className="text-sm font-bold text-[#2D1A0E] dark:text-white truncate">
              {hat.name}
            </span>
          </div>
          <button
            type="button"
            onClick={() => handleEquipHat(hat.id, hat.name)}
            className={`rpg-slot shrink-0 px-3.5 py-2 rounded-[6px] border-2 border-charcoal shadow-[0_2px_0_#18181B] text-xs font-bold cursor-pointer ${isEquipped ? "bg-amber-400 text-charcoal" : "bg-juro-orange text-white"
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
              <div className="w-11 h-11 shrink-0 rounded-[6px] bg-[#FDFBF7] border-2 border-[#7A5230]/50 flex items-center justify-center">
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
                onClick={() => {
                  feedDishToJuro(dish.id);
                }}
                title={isFull ? "Perut Juro sudah penuh" : `Berikan ${dish.name}`}
                className={`rpg-slot px-3 py-2 rounded-[6px] text-xs font-bold cursor-pointer ${
                  isFull
                    ? "bg-[#EFE9DC] text-[#6E492B] border-2 border-[#8B5A2B]/60"
                    : "bg-juro-orange text-white border-2 border-charcoal shadow-[0_2px_0_#18181B]"
                }`}
              >
                {isFull ? "Kenyang" : "Beri"}
              </button>
              <button
                type="button"
                onClick={() => {
                  const earned = sellDish(dish.id, 1);
                  triggerSaleFeedback(earned);
                }}
                className="rpg-slot inline-flex items-center gap-1 px-2.5 py-2 rounded-[6px] bg-emerald-600 text-white border-2 border-charcoal shadow-[0_2px_0_#18181B] text-xs font-bold cursor-pointer"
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
              <div className="w-11 h-11 shrink-0 rounded-[6px] bg-[#FDFBF7] dark:bg-[#121216] border-2 border-[#7A5230]/50 dark:border-[#232328] flex items-center justify-center">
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
              onClick={() => handleUsePotionFromBag(potion)}
              className="rpg-slot shrink-0 px-3.5 py-2 rounded-[6px] bg-emerald-600 text-white border-2 border-charcoal shadow-[0_2px_0_#18181B] text-xs font-bold cursor-pointer"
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
              <div className="w-11 h-11 shrink-0 rounded-[6px] bg-[#FDFBF7] dark:bg-[#121216] border-2 border-[#7A5230]/50 dark:border-[#232328] flex items-center justify-center">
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
              onClick={() => {
                soundEffects.playClick();
                onClose();
                navigate("/pangsit");
              }}
              className="rpg-slot shrink-0 px-3 py-2 rounded-[6px] bg-juro-orange text-white border-2 border-charcoal shadow-[0_2px_0_#18181B] text-xs font-bold cursor-pointer"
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
            <div className="w-11 h-11 shrink-0 rounded-[6px] bg-[#FDFBF7] dark:bg-[#121216] border-2 border-[#7A5230]/50 dark:border-[#232328] flex items-center justify-center">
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
            onClick={() => {
              onFeedFood(food);
            }}
            title={isFull ? "Perut Juro sudah penuh" : `Berikan ${food.name}`}
            className={`rpg-slot shrink-0 px-3.5 py-2 rounded-[6px] text-xs font-bold cursor-pointer ${
              isFull
                ? "bg-[#EFE9DC] text-[#6E492B] border-2 border-[#8B5A2B]/60"
                : "bg-juro-orange text-white border-2 border-charcoal shadow-[0_2px_0_#18181B]"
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
            <div className="w-11 h-11 shrink-0 rounded-[6px] bg-[#FDFBF7] dark:bg-[#121216] border-2 border-[#7A5230]/50 dark:border-[#232328] flex items-center justify-center">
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
            className="rpg-slot shrink-0 px-3.5 py-2 rounded-[6px] bg-rose-600 text-white border-2 border-charcoal shadow-[0_2px_0_#18181B] text-xs font-bold cursor-pointer"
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
            <div className="w-11 h-11 shrink-0 rounded-[6px] bg-[#FDFBF7] dark:bg-[#121216] border-2 border-[#7A5230]/50 dark:border-[#232328] flex items-center justify-center">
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
              onClick={() => {
                onFeedFish(fish);
              }}
              title={isFull ? "Perut Juro sudah penuh" : `Suapi ${fish.name}`}
              className={`rpg-slot px-3 py-2 rounded-[6px] text-xs font-bold cursor-pointer ${
                isFull
                  ? "bg-[#EFE9DC] text-[#6E492B] border-2 border-[#8B5A2B]/60"
                  : "bg-juro-orange text-white border-2 border-charcoal shadow-[0_2px_0_#18181B]"
              }`}
            >
              {isFull ? "Kenyang" : "Suapi"}
            </button>
            <button
              type="button"
              onClick={() => handleSellOneFish(fish)}
              className="rpg-slot inline-flex items-center gap-1 px-2.5 py-2 rounded-[6px] bg-emerald-600 text-white border-2 border-charcoal shadow-[0_2px_0_#18181B] text-xs font-bold cursor-pointer"
            >
              <RpgCoinIcon size={14} />
              <span>Jual</span>
            </button>
            {totalFishValue > fish.sellPrice && (
              <button
                type="button"
                onClick={handleSellAllFish}
                className="rpg-slot inline-flex items-center gap-1 px-2.5 py-2 rounded-[6px] bg-amber-400 text-charcoal border-2 border-charcoal shadow-[0_2px_0_#18181B] text-xs font-bold cursor-pointer"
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
              <div className="w-11 h-11 shrink-0 rounded-[6px] bg-[#FDFBF7] dark:bg-[#121216] border-2 border-[#7A5230]/50 dark:border-[#232328] flex items-center justify-center">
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
      const totalCropCount = Object.values(cropInventory).reduce((s, c) => s + c.count, 0);

      return (
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-11 h-11 shrink-0 rounded-[6px] bg-[#FDFBF7] dark:bg-[#121216] border-2 border-[#7A5230]/50 dark:border-[#232328] flex items-center justify-center">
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
              onClick={() => feedCropToJuro(farmItem.cropKey)}
              title={isFull ? "Perut Juro sudah penuh" : `Berikan ${spec.cropName}`}
              className={`rpg-slot px-2.5 py-2 rounded-[6px] text-xs font-bold cursor-pointer ${
                isFull
                  ? "bg-[#EFE9DC] text-[#6E492B] border-2 border-[#8B5A2B]/60"
                  : "bg-juro-orange text-white border-2 border-charcoal shadow-[0_2px_0_#18181B]"
              }`}
            >
              {isFull ? "Kenyang" : "Makan"}
            </button>
            <button
              type="button"
              onClick={() => {
                const earned = sellCrop(farmItem.cropKey, 1);
                triggerSaleFeedback(earned);
              }}
              className="rpg-slot inline-flex items-center gap-1 px-2.5 py-2 rounded-[6px] bg-emerald-600 text-white border-2 border-charcoal shadow-[0_2px_0_#18181B] text-xs font-bold cursor-pointer"
            >
              <RpgCoinIcon size={14} />
              <span>Jual</span>
            </button>
            {totalCropCount > 1 && (
              <button
                type="button"
                onClick={() => {
                  const earned = sellAllCrops();
                  triggerSaleFeedback(earned);
                }}
                className="rpg-slot px-2.5 py-2 rounded-[6px] bg-amber-400 text-charcoal border-2 border-charcoal shadow-[0_2px_0_#18181B] text-xs font-bold cursor-pointer"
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
          <div className="w-11 h-11 shrink-0 rounded-[6px] bg-[#FDFBF7] dark:bg-[#121216] border-2 border-[#7A5230]/50 dark:border-[#232328] flex items-center justify-center">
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
            onClick={() => handleSellOneCrystal(crystal.id, crystal.name)}
            className="rpg-slot inline-flex items-center gap-1 px-3 py-2 rounded-[6px] bg-emerald-600 text-white border-2 border-charcoal shadow-[0_2px_0_#18181B] text-xs font-bold cursor-pointer"
          >
            <RpgCoinIcon size={14} />
            <span>Jual</span>
          </button>
          {totalCrystalValue > effectiveSellPrice && (
            <button
              type="button"
              onClick={handleSellAllCrystals}
              className="rpg-slot inline-flex items-center gap-1 px-2.5 py-2 rounded-[6px] bg-amber-400 text-charcoal border-2 border-charcoal shadow-[0_2px_0_#18181B] text-xs font-bold cursor-pointer"
              title="Jual semua kristal"
            >
              <span>Semua</span>
            </button>
          )}
        </div>
      </div>
    );
  };

  const slotItems: Array<{ id: string; qty?: number; equipped?: boolean; name: string }> =
    activeTab === "hats"
      ? styleSubTab === "skins"
        ? ownedSkinList.map((s) => ({
          id: `skin::${s.id}`,
          equipped: activeSkin === s.id,
          name: s.name,
        }))
        : ownedHatList.map((h) => ({ id: h.id, equipped: activeHat === h.id, name: h.name }))
      : activeTab === "food"
        ? [
          ...ownedDishList.map((d) => ({
            id: `dish::${d.id}`,
            qty: cookedInventory[d.id] ?? 0,
            name: d.name,
          })),
          ...ownedPotionList.map((p) => ({
            id: `potion::${p.id}`,
            qty: potionInventory?.[p.id] ?? 0,
            name: p.name,
          })),
          ...ownedFoodList.map((f) => ({ id: f.id, qty: foodInventory[f.id] ?? 0, name: f.name })),
          ...ownedPantryList.map((p) => ({
            id: `pantry::${p.id}`,
            qty: pantryInventory?.[p.id] ?? 0,
            name: p.name,
          })),
        ]
        : activeTab === "toys"
          ? ownedToyList.map((t) => ({ id: t.id, name: t.name }))
          : activeTab === "fish"
            ? ownedFishList.map((f) => ({ id: f.id, qty: caughtFish[f.id]?.count ?? 0, name: f.name }))
            : activeTab === "crystals"
              ? ownedCrystalList.map((c) => ({ id: c.id, qty: crystals[c.id] ?? 0, name: c.name }))
              : ownedFarmItems.map((item) => ({ id: item.id, qty: item.qty, name: item.name }));

  const modalContent = (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center p-2.5 sm:p-4 bg-black/55 backdrop-blur-[2px] select-none"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          soundEffects.playDismiss();
          onClose();
        }
      }}
    >
      {/* Outer Leather Satchel Frame */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Tas Inventori Juro"
        className="relative w-full max-w-[540px] max-h-[88vh] flex flex-col rounded-[18px] bg-[#8B5A2B] dark:bg-[#231914] border-[3px] border-[#3E2411] dark:border-[#4A3728] shadow-[0_10px_0_#241409] overflow-hidden"
      >
        {/* Top Leather Flap Header with Brass Clasps */}
        <div className="relative px-4 pt-3 pb-3.5 bg-gradient-to-b from-[#A06935] to-[#7D4F24] dark:from-[#2F2118] dark:to-[#1F1510] border-b-[3px] border-[#3E2411] dark:border-[#4A3728] shrink-0">
          {/* Decorative stitched seam */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-3 bottom-1.5 border-b-2 border-dashed border-[#FDE68A]/35"
          />
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-[8px] bg-[#5B3618] dark:bg-[#121216] border-2 border-[#3E2411] shadow-inner flex items-center justify-center">
                <RpgBackpackIcon size={26} />
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2">
              {/* Combined Coin & Diamond Wallet Button -> Top Up Page */}
              <button
                type="button"
                onClick={() => {
                  soundEffects.playClick();
                  onClose();
                  navigate("/topup");
                }}
                title="Top Up Berlian (Segera Hadir)"
                aria-label={`Saldo: ${coins} Koin dan ${crystals.diamond ?? 0} Berlian`}
                className={`console-btn-bevel relative inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-[#3E2411] dark:bg-[#09090B] border-2 border-[#D97706] shadow-[0_2px_0_#241409] font-mono-hud text-xs font-bold text-[#FEF3C7] hover:border-[#FDE047] hover:-translate-y-[1px] cursor-pointer transition-all whitespace-nowrap ${
                  walletPulse ? "animate-wallet-pop text-[#FDE047]" : ""
                }`}
              >
                <span className="inline-flex items-center gap-1.5" aria-label={`${coins} Koin`}>
                  <RpgCoinIcon size={15} />
                  <span>{coins}</span>
                </span>
                <span className="w-0.5 h-3.5 bg-[#D97706]/50" aria-hidden="true" />
                <span
                  className="inline-flex items-center gap-1.5 text-sky-300"
                  aria-label={`${crystals.diamond ?? 0} Berlian`}
                >
                  <RpgDiamondIcon size={14} />
                  <span>{crystals.diamond ?? 0}</span>
                </span>
                <CoinGainBadge event={coinGain} />
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEffects.playDismiss();
                  onClose();
                }}
                className="rpg-slot w-8 h-8 rounded-[8px] bg-[#FDFBF7] dark:bg-[#121216] border-2 border-[#3E2411] dark:border-[#4A3728] shadow-[0_2px_0_#3E2411] inline-flex items-center justify-center text-[#3E2411] dark:text-neutral-200 cursor-pointer"
                aria-label="Tutup tas"
              >
                <RpgCloseIcon size={15} />
              </button>
            </div>
          </div>

          {/* Brass Buckle Tabs */}
          <div
            aria-hidden="true"
            className="pointer-events-none hidden sm:flex absolute -bottom-2 left-16 w-5 h-3.5 rounded-[3px] bg-gradient-to-b from-[#FDE047] to-[#B45309] border border-[#3E2411]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none hidden sm:flex absolute -bottom-2 right-16 w-5 h-3.5 rounded-[3px] bg-gradient-to-b from-[#FDE047] to-[#B45309] border border-[#3E2411]"
          />
        </div>

        {/* Inner Stitched Cloth Compartment */}
        <div className="flex-1 min-h-0 flex flex-col m-2.5 rounded-[12px] bg-[#F5EFE2] dark:bg-[#121216] border-2 border-dashed border-[#8B5A2B]/55 dark:border-[#3A2B20] overflow-hidden">
          {/* Equal-width Stitched Pocket Tabs (no scroll, no clipping, no count badges) */}
          <div className="grid grid-cols-6 gap-1 px-2 pt-2.5 pb-2 border-b-2 border-[#8B5A2B]/25 dark:border-[#232328] shrink-0">
            {pockets.map((pocket) => {
              const active = activeTab === pocket.id;
              return (
                <button
                  key={pocket.id}
                  type="button"
                  onClick={() => {
                    soundEffects.playClick();
                    setActiveTab(pocket.id);
                  }}
                  title={pocket.label}
                  aria-label={pocket.label}
                  className={`rpg-slot w-full min-w-0 inline-flex items-center justify-center gap-1 px-1 py-1.5 rounded-[8px] border-2 text-[11px] font-bold cursor-pointer ${active
                      ? "bg-[#8B5A2B] dark:bg-juro-orange text-[#FFFBEB] border-[#3E2411] dark:border-charcoal shadow-[0_2px_0_#3E2411]"
                      : "bg-[#FDFBF7] dark:bg-[#09090B] text-[#5C3D23] dark:text-neutral-300 border-[#8B5A2B]/40 dark:border-[#232328] hover:border-[#8B5A2B]"
                    }`}
                >
                  <span className="inline-flex items-center justify-center shrink-0">{pocket.icon}</span>
                  <span className="hidden sm:inline truncate">{pocket.label}</span>
                </button>
              );
            })}
          </div>

          {/* Square RPG Bag Slot Grid */}
          <div className="flex-1 min-h-0 overflow-y-auto p-3">
            {activeTab === "hats" && (
              <div className="grid grid-cols-2 gap-1.5 mb-2.5">
                <button
                  type="button"
                  onClick={() => {
                    soundEffects.playClick();
                    setStyleSubTab("skins");
                  }}
                  className={`py-1.5 rounded-[6px] border-2 text-xs font-bold cursor-pointer ${styleSubTab === "skins"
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
                    setStyleSubTab("hats");
                  }}
                  className={`py-1.5 rounded-[6px] border-2 text-xs font-bold cursor-pointer ${styleSubTab === "hats"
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
                      setSelectedId(item.id);
                    }}
                    title={item.name}
                    aria-label={item.name}
                    className={`rpg-slot relative aspect-square rounded-[10px] border-2 flex items-center justify-center p-1.5 cursor-pointer ${isSelected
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
                      <span className="font-mono-hud absolute bottom-1 right-1.5 text-[10px] font-bold text-[#3E2411] dark:text-[#FDFBF7] leading-none">
                        ×{item.qty}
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

          {/* Docked Selected-Item Action Tray */}
          <div className="px-3 py-2.5 bg-[#EAE0CC] dark:bg-[#09090B] border-t-2 border-[#8B5A2B]/30 dark:border-[#232328] shrink-0">
            {renderSelectedFooter()}
          </div>
        </div>
      </div>
    </div>
  );

  if (typeof document !== "undefined") {
    return createPortal(modalContent, document.body);
  }
  return modalContent;
};
