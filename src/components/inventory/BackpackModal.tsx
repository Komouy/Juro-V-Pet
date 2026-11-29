import React, { useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import {
  Briefcase,
  Check,
  Coins,
  Crown,
  Fish,
  Gamepad2,
  Gem,
  Palette,
  Pickaxe,
  Store,
  Utensils,
  X,
} from "lucide-react";
import {
  CRYSTAL_CATALOG,
  HAT_CATALOG,
  SHOP_FOODS,
  SHOP_TOYS,
  SKIN_CATALOG,
  type CrystalId,
} from "../../data/economyCatalog";
import { FISH_CATALOG, type FishSpecies } from "../../engine/fishing/fishCatalog";
import { soundEffects } from "../../engine/audio/soundEffects";
import { useGameStore } from "../../stores/gameStore";
import { useCaregiverStore } from "../../stores/caregiverStore";
import { useUIStore } from "../../stores/uiStore";
import type { FoodItem, ToyItem } from "../../types/pet";
import { ItemIllustration } from "../items/ItemIllustration";
import { FishIllustration } from "../fishing/FishIllustration";
import { Badge } from "../ui/Badge";
import { RarityStars } from "../ui/RarityStars";
import { PixelSegmented, type SegmentOption } from "../ui/PixelSegmented";

export type BackpackTab = "hats" | "skins" | "food" | "toys" | "fish" | "crystals";

export interface BackpackModalProps {
  isOpen: boolean;
  onClose: () => void;
  onFeedFood: (food: FoodItem) => void;
  onPlayToy: (toy: ToyItem) => void;
  onFeedFish: (fish: FishSpecies) => void;
}

/**
 * Unified Backpack Modal (Ransel) displaying owned Hats, Skins, Food, Toys,
 * Caught River Fish, and Mined Crystals with direct action and pairing sync support.
 */
export const BackpackModal: React.FC<BackpackModalProps> = ({
  isOpen,
  onClose,
  onFeedFood,
  onPlayToy,
  onFeedFish,
}) => {
  const [activeTab, setActiveTab] = useState<BackpackTab>("hats");

  const {
    coins,
    unlockedHats,
    activeHat,
    unlockedSkins,
    activeSkin,
    foodInventory,
    ownedToys,
    caughtFish,
    crystals,
    equipHat,
    equipSkin,
    sellFish,
    sellAllFish,
    sellCrystal,
    sellAllCrystals,
    addLog,
  } = useGameStore();
  const showToast = useUIStore((s) => s.showToast);

  if (!isOpen) return null;

  const syncIfPaired = (
    actionType: "accessory" | "skin" | "shop" | "interaction",
    logText: string,
    coinDelta?: number
  ) => {
    addLog("interaction", logText);
    const cg = useCaregiverStore.getState();
    cg.recordAction(actionType, logText, coinDelta ? { coins: coinDelta } : {});
    if (cg.activeRoomCode) {
      cg.syncCurrentState();
    }
  };

  const handleEquipHat = (hatId: string, name: string) => {
    const nextId = activeHat === hatId && hatId !== "hat-none" ? "hat-none" : hatId;
    if (!equipHat(nextId)) {
      soundEffects.playError();
      return;
    }
    soundEffects.playEquip();
    const label = nextId === "hat-none" ? "Melepas topi Juro." : `Memakaikan ${name} kepada Juro.`;
    showToast(nextId === "hat-none" ? "Topi dilepas" : `Topi: ${name}`, "info");
    syncIfPaired("accessory", label);
  };

  const handleEquipSkin = (skinId: string, name: string) => {
    if (!equipSkin(skinId)) {
      soundEffects.playError();
      return;
    }
    soundEffects.playEquip();
    showToast(`Warna: ${name}`, "info");
    syncIfPaired("skin", `Mengganti warna Juro ke ${name}.`);
  };

  const handleSellOneFish = (fish: FishSpecies) => {
    const earned = sellFish(fish.id, 1);
    if (earned <= 0) {
      soundEffects.playError();
      return;
    }
    soundEffects.playCash();
    showToast(`+${earned} koin dari ${fish.name}`, "success");
    syncIfPaired("shop", `Menjual 1x ${fish.name} (+${earned} koin).`, earned);
  };

  const handleSellAllFish = () => {
    const earned = sellAllFish();
    if (earned <= 0) return;
    soundEffects.playCash();
    showToast(`Semua ikan terjual (+${earned} koin)`, "success");
    syncIfPaired("shop", `Menjual seluruh ikan hasil pancingan (+${earned} koin).`, earned);
  };

  const handleSellOneCrystal = (id: CrystalId, name: string) => {
    const earned = sellCrystal(id, 1);
    if (earned <= 0) {
      soundEffects.playError();
      return;
    }
    soundEffects.playCash();
    showToast(`+${earned} koin dari ${name}`, "success");
    syncIfPaired("shop", `Menjual 1x ${name} (+${earned} koin).`, earned);
  };

  const handleSellAllCrystals = () => {
    const earned = sellAllCrystals();
    if (earned <= 0) return;
    soundEffects.playCash();
    showToast(`Semua kristal terjual (+${earned} koin)`, "success");
    syncIfPaired("shop", `Menjual seluruh stok kristal (+${earned} koin).`, earned);
  };

  const ownedHatList = HAT_CATALOG.filter((h) => unlockedHats.includes(h.id));
  const ownedSkinList = SKIN_CATALOG.filter((s) => unlockedSkins.includes(s.id));
  const ownedFoodList = SHOP_FOODS.filter((f) => (foodInventory[f.id] ?? 0) > 0);
  const ownedToyList = SHOP_TOYS.filter((t) => ownedToys.includes(t.id));
  const ownedFishList = FISH_CATALOG.filter((f) => (caughtFish[f.id]?.count ?? 0) > 0);
  const ownedCrystalList = CRYSTAL_CATALOG.filter((c) => (crystals[c.id] ?? 0) > 0);

  const totalFishValue = ownedFishList.reduce(
    (sum, f) => sum + (caughtFish[f.id]?.count ?? 0) * f.sellPrice,
    0
  );
  const totalCrystalValue = ownedCrystalList.reduce(
    (sum, c) => sum + (crystals[c.id] ?? 0) * c.sellPrice,
    0
  );

  const tabCountBadge: Record<BackpackTab, number> = {
    hats: ownedHatList.filter((h) => h.id !== "hat-none").length,
    skins: ownedSkinList.length,
    food: ownedFoodList.reduce((sum, f) => sum + (foodInventory[f.id] ?? 0), 0),
    toys: ownedToyList.length,
    fish: ownedFishList.reduce((sum, f) => sum + (caughtFish[f.id]?.count ?? 0), 0),
    crystals: ownedCrystalList.reduce((sum, c) => sum + (crystals[c.id] ?? 0), 0),
  };

  const tabOptions: SegmentOption<BackpackTab>[] = [
    {
      value: "hats",
      label: "Topi",
      icon: Crown,
      badge: tabCountBadge.hats > 0 ? `${tabCountBadge.hats}` : undefined,
    },
    {
      value: "skins",
      label: "Warna",
      icon: Palette,
      badge: tabCountBadge.skins > 0 ? `${tabCountBadge.skins}` : undefined,
    },
    {
      value: "food",
      label: "Makanan",
      icon: Utensils,
      badge: tabCountBadge.food > 0 ? `${tabCountBadge.food}` : undefined,
    },
    {
      value: "toys",
      label: "Mainan",
      icon: Gamepad2,
      badge: tabCountBadge.toys > 0 ? `${tabCountBadge.toys}` : undefined,
    },
    {
      value: "fish",
      label: "Ikan",
      icon: Fish,
      badge: tabCountBadge.fish > 0 ? `${tabCountBadge.fish}` : undefined,
    },
    {
      value: "crystals",
      label: "Kristal",
      icon: Gem,
      badge: tabCountBadge.crystals > 0 ? `${tabCountBadge.crystals}` : undefined,
    },
  ];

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
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Ransel Inventori Juro"
        className="w-full max-w-[680px] max-h-[88vh] flex flex-col rounded-[6px] bg-[#FDFBF7] dark:bg-[#1E2028] border-2 border-charcoal dark:border-[#4A4E5E] shadow-[0_6px_0_#18181B] dark:shadow-[0_6px_0_#09090B] overflow-hidden"
      >
        {/* Top Header matching ShopPage */}
        <div className="flex items-center justify-between px-3.5 sm:px-4 py-2.5 bg-[#EFE9DC] dark:bg-[#141519] border-b-2 border-charcoal dark:border-[#3F424E] shrink-0">
          <div className="flex items-center gap-2">
            <Briefcase size={17} strokeWidth={2.2} className="text-juro-orange" />
            <h2 className="font-pixel text-xs sm:text-sm font-bold uppercase text-charcoal dark:text-white tracking-wide">
              Ransel
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] bg-[#FDFBF7] dark:bg-[#1E2028] border-2 border-charcoal dark:border-[#3F424E] font-mono-hud text-xs font-bold text-charcoal dark:text-white">
              <Coins size={13} strokeWidth={2.2} className="text-amber-500" />
              <span>{coins}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                soundEffects.playDismiss();
                onClose();
              }}
              className="console-btn-bevel w-8 h-8 rounded-[4px] border-2 border-charcoal dark:border-[#3F424E] bg-[#FDFBF7] dark:bg-[#101114] shadow-[0_2px_0_#18181B] inline-flex items-center justify-center text-charcoal hover:text-juro-orange dark:text-neutral-200 cursor-pointer"
              aria-label="Tutup ransel"
            >
              <X size={16} strokeWidth={2.4} />
            </button>
          </div>
        </div>

        {/* Category Selector matching ShopPage PixelSegmented (dropdown on mobile, segmented bar on desktop) */}
        <div className="px-3.5 pt-3 pb-2 border-b-2 border-dashed border-charcoal/20 dark:border-[#3F424E] shrink-0">
          <PixelSegmented
            mobileDropdown
            fullWidth
            size="sm"
            value={activeTab}
            onChange={setActiveTab}
            options={tabOptions}
          />
        </div>

        {/* Scrollable Content Grid */}
        <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
          {/* TAB 1: TOPI */}
          {activeTab === "hats" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {ownedHatList.map((hat) => {
                const isEquipped = activeHat === hat.id;
                return (
                  <div
                    key={hat.id}
                    className={`flex items-center gap-3 p-2.5 rounded-[5px] border-2 ${
                      isEquipped
                        ? "bg-[#FFF6EB] dark:bg-[#241E18] border-juro-orange shadow-[0_2px_0_#18181B]"
                        : "bg-[#EFE9DC]/60 dark:bg-[#141519] border-charcoal dark:border-[#3F424E]"
                    }`}
                  >
                    <div className="shrink-0 w-12 h-12 rounded-[4px] bg-[#FDFBF7] dark:bg-[#1E2028] border-2 border-charcoal/30 flex items-center justify-center">
                      <ItemIllustration id={hat.illustrationId} size={38} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-pixel text-xs font-bold text-charcoal dark:text-white truncate">
                          {hat.name}
                        </span>
                        {isEquipped && (
                          <Badge variant="orange" size="sm" label="Dipakai" />
                        )}
                      </div>
                      <p className="text-[11px] text-neutral-600 dark:text-neutral-400 line-clamp-2 mt-0.5">
                        {hat.flavorDesc}
                      </p>
                      <button
                        type="button"
                        onClick={() => handleEquipHat(hat.id, hat.name)}
                        className={`mt-2 inline-flex items-center gap-1 px-2.5 py-1 rounded-[4px] border-2 border-charcoal font-pixel text-[10px] font-bold uppercase cursor-pointer ${
                          isEquipped
                            ? "bg-amber-400 hover:bg-amber-500 text-charcoal"
                            : "bg-juro-orange hover:bg-[#EA580C] text-white"
                        }`}
                      >
                        <Check size={11} />
                        <span>
                          {isEquipped && hat.id !== "hat-none"
                            ? "Lepas"
                            : isEquipped
                            ? "Aktif"
                            : "Pakai"}
                        </span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 2: WARNA / SKIN */}
          {activeTab === "skins" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {ownedSkinList.map((skin) => {
                const isEquipped = activeSkin === skin.id;
                return (
                  <div
                    key={skin.id}
                    className={`flex items-center gap-3 p-2.5 rounded-[5px] border-2 ${
                      isEquipped
                        ? "bg-[#FFF6EB] dark:bg-[#241E18] border-juro-orange shadow-[0_2px_0_#18181B]"
                        : "bg-[#EFE9DC]/60 dark:bg-[#141519] border-charcoal dark:border-[#3F424E]"
                    }`}
                  >
                    <div
                      className="shrink-0 w-12 h-12 rounded-full border-2 border-charcoal shadow-inner"
                      style={{
                        background: `radial-gradient(circle at 32% 28%, ${skin.centerColor}, ${skin.colorA} 68%, ${skin.edgeColor})`,
                      }}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-pixel text-xs font-bold text-charcoal dark:text-white truncate">
                          {skin.name}
                        </span>
                        {isEquipped && (
                          <Badge variant="orange" size="sm" label="Aktif" />
                        )}
                      </div>
                      <p className="text-[11px] text-neutral-600 dark:text-neutral-400 line-clamp-2 mt-0.5">
                        {skin.flavorDesc}
                      </p>
                      <button
                        type="button"
                        disabled={isEquipped}
                        onClick={() => handleEquipSkin(skin.id, skin.name)}
                        className={`mt-2 inline-flex items-center gap-1 px-2.5 py-1 rounded-[4px] border-2 border-charcoal font-pixel text-[10px] font-bold uppercase ${
                          isEquipped
                            ? "bg-emerald-600 text-white opacity-90 cursor-default"
                            : "bg-juro-orange hover:bg-[#EA580C] text-white cursor-pointer"
                        }`}
                      >
                        <Check size={11} />
                        <span>{isEquipped ? "Dipakai" : "Gunakan"}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 3: MAKANAN */}
          {activeTab === "food" &&
            (ownedFoodList.length === 0 ? (
              <div className="py-8 text-center space-y-3">
                <p className="text-xs text-neutral-600 dark:text-neutral-400">
                  Stok makanan di ransel sedang kosong.
                </p>
                <Link
                  to="/shop?tab=food"
                  onClick={onClose}
                  className="console-btn-bevel inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[4px] bg-juro-orange text-white border-2 border-charcoal shadow-[0_2px_0_#18181B] font-pixel text-xs font-bold uppercase"
                >
                  <Store size={13} />
                  <span>Beli Makanan di Toko</span>
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {ownedFoodList.map((food) => {
                  const qty = foodInventory[food.id] ?? 0;
                  return (
                    <div
                      key={food.id}
                      className="flex items-center gap-3 p-2.5 rounded-[5px] bg-[#EFE9DC]/60 dark:bg-[#141519] border-2 border-charcoal dark:border-[#3F424E]"
                    >
                      <div className="relative shrink-0 w-12 h-12 rounded-[4px] bg-[#FDFBF7] dark:bg-[#1E2028] border-2 border-charcoal/30 flex items-center justify-center">
                        <ItemIllustration id={food.id} size={36} />
                        <span className="font-mono-hud absolute -top-1.5 -right-1.5 px-1 rounded-[3px] bg-charcoal text-white text-[10px] font-bold leading-tight">
                          ×{qty}
                        </span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <span className="font-pixel text-xs font-bold text-charcoal dark:text-white block truncate">
                          {food.name}
                        </span>
                        <div className="font-mono-hud text-[11px] font-bold text-juro-orange mt-0.5">
                          +{food.hungerRestore} Lapar · +{food.xpReward} XP
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            onFeedFood(food);
                            onClose();
                          }}
                          className="mt-2 inline-flex items-center gap-1 px-2.5 py-1 rounded-[4px] bg-juro-orange hover:bg-[#EA580C] text-white border-2 border-charcoal font-pixel text-[10px] font-bold uppercase cursor-pointer"
                        >
                          <Utensils size={11} />
                          <span>Beri Makan</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}

          {/* TAB 4: MAINAN */}
          {activeTab === "toys" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {ownedToyList.map((toy) => (
                <div
                  key={toy.id}
                  className="flex items-center gap-3 p-2.5 rounded-[5px] bg-[#EFE9DC]/60 dark:bg-[#141519] border-2 border-charcoal dark:border-[#3F424E]"
                >
                  <div className="shrink-0 w-12 h-12 rounded-[4px] bg-[#FDFBF7] dark:bg-[#1E2028] border-2 border-charcoal/30 flex items-center justify-center">
                    <ItemIllustration id={toy.id} size={36} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <span className="font-pixel text-xs font-bold text-charcoal dark:text-white block truncate">
                      {toy.name}
                    </span>
                    <div className="font-mono-hud text-[11px] font-bold text-rose-600 dark:text-rose-400 mt-0.5">
                      +{toy.happinessGain} Bahagia · -{toy.energyCost} Energi
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onPlayToy(toy);
                        onClose();
                      }}
                      className="mt-2 inline-flex items-center gap-1 px-2.5 py-1 rounded-[4px] bg-rose-600 hover:bg-rose-700 text-white border-2 border-charcoal font-pixel text-[10px] font-bold uppercase cursor-pointer"
                    >
                      <Gamepad2 size={11} />
                      <span>Mainkan</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* TAB 5: IKAN HASIL PANCINGAN */}
          {activeTab === "fish" &&
            (ownedFishList.length === 0 ? (
              <div className="py-8 text-center space-y-2">
                <p className="font-pixel text-xs font-bold uppercase text-charcoal dark:text-white">
                  Belum Ada Ikan
                </p>
                <p className="text-xs text-neutral-600 dark:text-neutral-400 max-w-xs mx-auto">
                  Ketuk Dermaga Sungai di lembah untuk memancing ikan segar bersama Juro.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {ownedFishList.map((fish) => {
                  const rec = caughtFish[fish.id];
                  const qty = rec?.count ?? 0;
                  const bestKg = rec?.bestWeight ?? 0;
                  return (
                    <div
                      key={fish.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-2.5 rounded-[5px] bg-[#EFE9DC]/60 dark:bg-[#141519] border-2 border-charcoal dark:border-[#3F424E]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="relative shrink-0 w-12 h-12 rounded-[4px] bg-[#FDFBF7] dark:bg-[#1E2028] border-2 border-charcoal/30 flex items-center justify-center">
                          <FishIllustration fishId={fish.id} size={38} />
                          <span className="font-mono-hud absolute -top-1.5 -right-1.5 px-1 rounded-[3px] bg-charcoal text-white text-[10px] font-bold leading-tight">
                            ×{qty}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-pixel text-xs font-bold text-charcoal dark:text-white truncate">
                              {fish.name}
                            </span>
                            <RarityStars rarity={fish.rarity} size="sm" />
                          </div>
                          <p className="font-mono-hud text-[11px] text-neutral-600 dark:text-neutral-400 mt-0.5">
                            Rekor: {bestKg.toFixed(1)} kg · +{fish.hungerRestore} Lapar · {fish.sellPrice} koin
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            onFeedFish(fish);
                            onClose();
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[4px] bg-juro-orange hover:bg-[#EA580C] text-white border-2 border-charcoal font-pixel text-[10px] font-bold uppercase cursor-pointer"
                        >
                          <Utensils size={11} />
                          <span>Suapi</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSellOneFish(fish)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[4px] bg-emerald-600 hover:bg-emerald-700 text-white border-2 border-charcoal font-pixel text-[10px] font-bold uppercase cursor-pointer"
                        >
                          <Coins size={11} />
                          <span>Jual (+{fish.sellPrice})</span>
                        </button>
                      </div>
                    </div>
                  );
                })}

                {totalFishValue > 0 && (
                  <div className="pt-1 flex justify-end">
                    <button
                      type="button"
                      onClick={handleSellAllFish}
                      className="console-btn-bevel inline-flex items-center gap-1.5 px-3 py-2 rounded-[4px] bg-amber-400 hover:bg-amber-500 text-charcoal border-2 border-charcoal shadow-[0_2px_0_#18181B] font-pixel text-[11px] font-bold uppercase cursor-pointer"
                    >
                      <Coins size={13} />
                      <span>Jual Semua Ikan (+{totalFishValue} koin)</span>
                    </button>
                  </div>
                )}
              </div>
            ))}

          {/* TAB 6: KRISTAL TAMBANG */}
          {activeTab === "crystals" &&
            (ownedCrystalList.length === 0 ? (
              <div className="py-8 text-center space-y-3">
                <p className="text-xs text-neutral-600 dark:text-neutral-400">
                  Belum ada kristal di ransel. Kunjungi tambang untuk mencari kristal.
                </p>
                <Link
                  to="/mine"
                  onClick={onClose}
                  className="console-btn-bevel inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[4px] bg-juro-orange text-white border-2 border-charcoal shadow-[0_2px_0_#18181B] font-pixel text-xs font-bold uppercase"
                >
                  <Pickaxe size={13} />
                  <span>Buka Tambang</span>
                </Link>
              </div>
            ) : (
              <div className="space-y-2.5">
                {ownedCrystalList.map((crystal) => {
                  const qty = crystals[crystal.id] ?? 0;
                  return (
                    <div
                      key={crystal.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-2.5 rounded-[5px] bg-[#EFE9DC]/60 dark:bg-[#141519] border-2 border-charcoal dark:border-[#3F424E]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="relative shrink-0 w-12 h-12 rounded-[4px] bg-[#FDFBF7] dark:bg-[#1E2028] border-2 border-charcoal/30 flex items-center justify-center">
                          <ItemIllustration id={crystal.illustrationId} size={36} />
                          <span className="font-mono-hud absolute -top-1.5 -right-1.5 px-1 rounded-[3px] bg-charcoal text-white text-[10px] font-bold leading-tight">
                            ×{qty}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-pixel text-xs font-bold text-charcoal dark:text-white truncate">
                              {crystal.name}
                            </span>
                            <RarityStars rarity={crystal.rarity} size="sm" />
                          </div>
                          <p className="font-mono-hud text-[11px] text-neutral-600 dark:text-neutral-400 mt-0.5">
                            Harga jual: {crystal.sellPrice} koin / unit
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleSellOneCrystal(crystal.id, crystal.name)}
                        className="shrink-0 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-[4px] bg-emerald-600 hover:bg-emerald-700 text-white border-2 border-charcoal font-pixel text-[10px] font-bold uppercase cursor-pointer"
                      >
                        <Coins size={11} />
                        <span>Jual 1 (+{crystal.sellPrice})</span>
                      </button>
                    </div>
                  );
                })}

                {totalCrystalValue > 0 && (
                  <div className="pt-1 flex justify-end">
                    <button
                      type="button"
                      onClick={handleSellAllCrystals}
                      className="console-btn-bevel inline-flex items-center gap-1.5 px-3 py-2 rounded-[4px] bg-amber-400 hover:bg-amber-500 text-charcoal border-2 border-charcoal shadow-[0_2px_0_#18181B] font-pixel text-[11px] font-bold uppercase cursor-pointer"
                    >
                      <Coins size={13} />
                      <span>Jual Semua Kristal (+{totalCrystalValue} koin)</span>
                    </button>
                  </div>
                )}
              </div>
            ))}
        </div>
      </div>
    </div>
  );

  if (typeof document !== "undefined") {
    return createPortal(modalContent, document.body);
  }
  return modalContent;
};
