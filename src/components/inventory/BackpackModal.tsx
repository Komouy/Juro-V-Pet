import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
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
import { RECIPE_CATALOG } from "../../data/recipeCatalog";
import { MUTATION_CATALOG, SEED_CATALOG, getSeedById } from "../../data/farmCatalog";
import { getEffectiveCrystalSellPrice } from "../../domain/economy/warungUpgrades";
import type { FoodItem, ToyItem } from "../../types/pet";
import { CoinGainBadge, type CoinGainEvent } from "../ui/CoinGainBadge";
import { BackpackSelectedFooter } from "./BackpackSelectedFooter";
import { BackpackSlotGrid } from "./BackpackSlotGrid";
import type {
  BackpackFarmItem,
  BackpackSlotEntry,
  BackpackTab,
} from "./backpackTypes";

export type { BackpackTab } from "./backpackTypes";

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

  const ownedFarmItems: BackpackFarmItem[] = useMemo(() => {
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
    (sum, c) =>
      sum + (crystals[c.id] ?? 0) * getEffectiveCrystalSellPrice(c.id, c.sellPrice, warungLevel),
    0
  );
  const totalCropCount = Object.values(cropInventory).reduce((s, c) => s + c.count, 0);

  const pockets: Array<{
    id: BackpackTab;
    label: string;
    icon: React.ReactNode;
  }> = [
    { id: "hats", label: "Gaya", icon: <RpgCrownIcon size={16} /> },
    { id: "food", label: "Makan", icon: <RpgFoodIcon size={17} /> },
    { id: "toys", label: "Main", icon: <RpgToyIcon size={17} /> },
    { id: "fish", label: "Ikan", icon: <RpgFishIcon size={16} /> },
    { id: "crystals", label: "Kristal", icon: <RpgGemIcon size={16} /> },
    { id: "farm", label: "Kebun", icon: <RpgSproutIcon size={16} /> },
  ];

  const slotItems: BackpackSlotEntry[] =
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
            ...ownedFoodList.map((f) => ({
              id: f.id,
              qty: foodInventory[f.id] ?? 0,
              name: f.name,
            })),
            ...ownedPantryList.map((p) => ({
              id: `pantry::${p.id}`,
              qty: pantryInventory?.[p.id] ?? 0,
              name: p.name,
            })),
          ]
        : activeTab === "toys"
          ? ownedToyList.map((t) => ({ id: t.id, name: t.name }))
          : activeTab === "fish"
            ? ownedFishList.map((f) => ({
                id: f.id,
                qty: caughtFish[f.id]?.count ?? 0,
                name: f.name,
              }))
            : activeTab === "crystals"
              ? ownedCrystalList.map((c) => ({
                  id: c.id,
                  qty: crystals[c.id] ?? 0,
                  name: c.name,
                }))
              : ownedFarmItems.map((item) => ({ id: item.id, qty: item.qty, name: item.name }));

  const emptySlotCount = Math.max(0, MIN_BAG_SLOTS - slotItems.length);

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
        className="juro-modal-shell relative w-full max-w-[540px] max-h-[calc(100dvh-1.25rem)] flex flex-col rounded-[16px] bg-[#8B5A2B] dark:bg-[#231914] border-[1.5px] border-[#3E2411]/90 dark:border-[#4A3728] shadow-[0_4px_0_rgba(36,20,9,0.45)] overflow-hidden"
      >
        {/* Top Leather Flap Header with Brass Clasps */}
        <div className="relative px-3.5 sm:px-4 pt-2.5 pb-3 bg-gradient-to-b from-[#A06935] to-[#7D4F24] dark:from-[#2F2118] dark:to-[#1F1510] border-b border-[#3E2411]/80 dark:border-[#4A3728] shrink-0">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-3 bottom-1.5 border-b border-dashed border-[#FDE68A]/35"
          />
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-[8px] bg-[#5B3618] dark:bg-[#121216] border border-[#3E2411]/80 shadow-inner flex items-center justify-center">
                <RpgBackpackIcon size={24} />
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => {
                  soundEffects.playClick();
                  onClose();
                  navigate("/topup");
                }}
                title="Top Up Berlian"
                aria-label={`Saldo: ${coins} Koin dan ${crystals.diamond ?? 0} Berlian`}
                className={`console-btn-bevel relative inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-[#3E2411] dark:bg-[#09090B] border border-[#D97706]/85 shadow-[0_1.5px_0_rgba(36,20,9,0.45)] font-mono-hud text-xs font-bold text-[#FEF3C7] hover:border-[#FDE047] hover:-translate-y-[1px] cursor-pointer transition-all whitespace-nowrap ${
                  walletPulse ? "animate-wallet-pop text-[#FDE047]" : ""
                }`}
              >
                <span className="inline-flex items-center gap-1.5" aria-label={`${coins} Koin`}>
                  <RpgCoinIcon size={15} />
                  <span>{coins}</span>
                </span>
                <span className="w-px h-3.5 bg-[#D97706]/50" aria-hidden="true" />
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
                className="rpg-slot w-8 h-8 rounded-[8px] bg-[#FDFBF7] dark:bg-[#121216] border border-[#3E2411]/80 dark:border-[#4A3728] shadow-[0_1.5px_0_rgba(62,36,17,0.45)] inline-flex items-center justify-center text-[#3E2411] dark:text-neutral-200 cursor-pointer"
                aria-label="Tutup tas"
              >
                <RpgCloseIcon size={15} />
              </button>
            </div>
          </div>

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
        <div className="flex-1 min-h-0 flex flex-col m-2 sm:m-2.5 rounded-[11px] bg-[#F5EFE2] dark:bg-[#121216] border border-dashed border-[#8B5A2B]/55 dark:border-[#3A2B20] overflow-hidden">
          {/* Equal-width Stitched Pocket Tabs */}
          <div className="grid grid-cols-6 gap-1.5 land-short:gap-1 px-2 pt-2 pb-2 land-short:py-1 border-b border-[#8B5A2B]/25 dark:border-[#232328] shrink-0">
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
                  className={`rpg-slot w-full min-w-0 inline-flex items-center justify-center gap-1 px-1 py-1.5 rounded-[7px] border text-[11px] font-bold cursor-pointer ${
                    active
                      ? "bg-[#8B5A2B] dark:bg-juro-orange text-[#FFFBEB] border-[#3E2411]/85 dark:border-charcoal shadow-[0_1.5px_0_rgba(62,36,17,0.45)]"
                      : "bg-[#FDFBF7] dark:bg-[#09090B] text-[#5C3D23] dark:text-neutral-300 border-[#8B5A2B]/35 dark:border-[#232328] hover:border-[#8B5A2B]"
                  }`}
                >
                  <span className="inline-flex items-center justify-center shrink-0">
                    {pocket.icon}
                  </span>
                  <span className="hidden sm:inline truncate">{pocket.label}</span>
                </button>
              );
            })}
          </div>

          <BackpackSlotGrid
            activeTab={activeTab}
            styleSubTab={styleSubTab}
            onChangeStyleSubTab={setStyleSubTab}
            slotItems={slotItems}
            emptySlotCount={emptySlotCount}
            selectedId={selectedId}
            onSelectId={setSelectedId}
            ownedSkinList={ownedSkinList}
            ownedHatList={ownedHatList}
            ownedPotionList={ownedPotionList}
            ownedPantryList={ownedPantryList}
            ownedFarmItems={ownedFarmItems}
            ownedCrystalList={ownedCrystalList}
          />

          {/* Docked Selected-Item Action Tray */}
          <div className="px-3 py-2 bg-[#EAE0CC] dark:bg-[#09090B] border-t border-[#8B5A2B]/30 dark:border-[#232328] shrink-0">
            <BackpackSelectedFooter
              activeTab={activeTab}
              styleSubTab={styleSubTab}
              selectedId={selectedId}
              activeSkin={activeSkin}
              activeHat={activeHat}
              isFull={isFull}
              warungLevel={warungLevel}
              ownedSkinList={ownedSkinList}
              ownedHatList={ownedHatList}
              ownedDishList={ownedDishList}
              ownedPotionList={ownedPotionList}
              ownedPantryList={ownedPantryList}
              ownedFoodList={ownedFoodList}
              ownedToyList={ownedToyList}
              ownedFishList={ownedFishList}
              ownedCrystalList={ownedCrystalList}
              ownedFarmItems={ownedFarmItems}
              caughtFish={caughtFish}
              totalFishValue={totalFishValue}
              totalCrystalValue={totalCrystalValue}
              totalCropCount={totalCropCount}
              onClose={onClose}
              onNavigatePangsit={() => {
                soundEffects.playClick();
                onClose();
                navigate("/pangsit");
              }}
              onEquipSkin={handleEquipSkin}
              onEquipHat={handleEquipHat}
              onFeedDish={feedDishToJuro}
              onSellDish={(recipeId) => {
                const earned = sellDish(recipeId, 1);
                triggerSaleFeedback(earned);
              }}
              onUsePotion={handleUsePotionFromBag}
              onFeedFood={onFeedFood}
              onPlayToy={onPlayToy}
              onFeedFish={onFeedFish}
              onSellOneFish={handleSellOneFish}
              onSellAllFish={handleSellAllFish}
              onFeedCrop={feedCropToJuro}
              onSellCrop={(cropKey) => {
                const earned = sellCrop(cropKey, 1);
                triggerSaleFeedback(earned);
              }}
              onSellAllCrops={() => {
                const earned = sellAllCrops();
                triggerSaleFeedback(earned);
              }}
              onSellOneCrystal={handleSellOneCrystal}
              onSellAllCrystals={handleSellAllCrystals}
            />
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
