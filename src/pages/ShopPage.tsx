import React, { useState, useRef, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  RpgCloseIcon,
  RpgCoinIcon,
  RpgFoodIcon,
  RpgGemIcon,
  RpgPaletteIcon,
  RpgPickaxeIcon,
  RpgShopIcon,
  RpgToyIcon,
} from "../components/ui/JuroRpgIcons";
import { PixelSegmented } from "../components/ui/PixelSegmented";
import { ShopFoodTab } from "../components/shop/ShopFoodTab";
import { ShopToyTab } from "../components/shop/ShopToyTab";
import { ShopSkinsTab } from "../components/shop/ShopSkinsTab";
import { ShopCrystalTab } from "../components/shop/ShopCrystalTab";
import { ShopPickaxeTab } from "../components/shop/ShopPickaxeTab";
import { useGameStore } from "../stores/gameStore";
import { useCaregiverStore } from "../stores/caregiverStore";
import {
  CRYSTAL_CATALOG,
  type CrystalId,
} from "../data/economyCatalog";
import { soundEffects } from "../engine/audio/soundEffects";
import type { CareActionType } from "../types/caregiver";

type ShopTab = "food" | "toy" | "skins" | "sell" | "tools";

const VALID_TABS: ShopTab[] = ["food", "toy", "skins", "sell", "tools"];

export const ShopPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTabParam = searchParams.get("tab") as ShopTab | null;
  const activeTab: ShopTab =
    initialTabParam && VALID_TABS.includes(initialTabParam) ? initialTabParam : "food";

  const setActiveTab = (tab: ShopTab) => {
    setSearchParams({ tab }, { replace: true });
  };

  const {
    coins,
    crystals,
    foodInventory,
    ownedToys,
    unlockedSkins,
    activeSkin,
    unlockedHats,
    activeHat,
    pickaxeLevel,
    buyFood,
    buyToy,
    unlockSkin,
    equipSkin,
    unlockHat,
    equipHat,
    sellCrystal,
    sellAllCrystals,
    upgradePickaxe,
    addLog,
  } = useGameStore();

  const [walletPulse, setWalletPulse] = useState(false);
  const pulseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (pulseTimerRef.current) clearTimeout(pulseTimerRef.current);
    };
  }, []);

  const triggerWalletPulse = () => {
    setWalletPulse(true);
    if (pulseTimerRef.current) clearTimeout(pulseTimerRef.current);
    pulseTimerRef.current = setTimeout(() => {
      setWalletPulse(false);
      pulseTimerRef.current = null;
    }, 280);
  };

  const commitTransaction = (opts: {
    ok: boolean;
    sound: "cash" | "unlock" | "equip";
    pulse?: boolean;
    logText: string;
    careAction: CareActionType;
    coinDelta?: number;
  }) => {
    if (!opts.ok) {
      soundEffects.playError();
      return;
    }
    if (opts.sound === "cash") soundEffects.playCash();
    else if (opts.sound === "unlock") soundEffects.playUnlock();
    else soundEffects.playEquip();

    if (opts.pulse) triggerWalletPulse();
    const cg = useCaregiverStore.getState();
    if (cg.myProfile) {
      cg.recordAction(opts.careAction, opts.logText, opts.coinDelta ? { coins: opts.coinDelta } : {});
    } else {
      addLog("interaction", opts.logText);
    }
  };

  const totalCrystals = CRYSTAL_CATALOG.reduce((acc, c) => acc + (crystals[c.id] ?? 0), 0);
  const totalCrystalValue = CRYSTAL_CATALOG.reduce(
    (acc, c) => acc + (crystals[c.id] ?? 0) * c.sellPrice,
    0
  );

  const handleBuyFood = (foodId: string, name: string, qty: number, unitPrice: number) =>
    commitTransaction({
      ok: buyFood(foodId, qty),
      sound: "cash",
      pulse: true,
      logText: `Membeli ${qty}× ${name} di Toko (-${unitPrice * qty} koin).`,
      careAction: "shop",
      coinDelta: -(unitPrice * qty),
    });

  const handleBuyToy = (toyId: string, name: string, price: number) =>
    commitTransaction({
      ok: buyToy(toyId),
      sound: "unlock",
      pulse: true,
      logText: `Membeli mainan ${name} (-${price} koin).`,
      careAction: "shop",
      coinDelta: -price,
    });

  const handleEquipSkin = (skinId: string, name: string) =>
    commitTransaction({
      ok: equipSkin(skinId),
      sound: "equip",
      logText: `Mengganti tampilan warna Juro ke ${name}.`,
      careAction: "skin",
    });

  const handleUnlockSkin = (skinId: string, name: string, costLabel: string) =>
    commitTransaction({
      ok: unlockSkin(skinId),
      sound: "unlock",
      pulse: true,
      logText: `Membuka warna ${name} (-${costLabel}).`,
      careAction: "skin",
    });

  const handleEquipHat = (hatId: string, name: string) => {
    const logText = hatId === "hat-none" ? "Melepas topi Juro." : `Memakaikan ${name} pada Juro.`;
    commitTransaction({
      ok: equipHat(hatId),
      sound: "equip",
      logText,
      careAction: "accessory",
    });
  };

  const handleUnlockHat = (hatId: string, name: string, price: number) =>
    commitTransaction({
      ok: unlockHat(hatId),
      sound: "unlock",
      pulse: true,
      logText: `Membeli ${name} di Toko (-${price} koin).`,
      careAction: "shop",
      coinDelta: -price,
    });

  const handleSellCrystal = (id: CrystalId, name: string, qty: number) => {
    const earned = sellCrystal(id, qty);
    if (earned <= 0) return;
    commitTransaction({
      ok: true,
      sound: "cash",
      pulse: true,
      logText: `Menjual ${qty}× ${name} (+${earned} koin).`,
      careAction: "shop",
      coinDelta: earned,
    });
  };

  const handleSellAll = () => {
    const earned = sellAllCrystals();
    if (earned <= 0) return;
    commitTransaction({
      ok: true,
      sound: "cash",
      pulse: true,
      logText: `Menjual seluruh kristal (+${earned} koin).`,
      careAction: "shop",
      coinDelta: earned,
    });
  };

  const handleUpgradePickaxe = (tierName: string, price: number) =>
    commitTransaction({
      ok: upgradePickaxe(),
      sound: "unlock",
      pulse: true,
      logText: `Upgrade beliung ke ${tierName} (-${price} koin).`,
      careAction: "shop",
      coinDelta: -price,
    });

  return (
    <section className="w-full px-3.5 sm:px-6 py-4 sm:py-5 pb-5 sm:pb-6 space-y-3.5 sm:space-y-4">
      <div className="border-b-2 border-dashed border-charcoal/20 dark:border-[#232328] pb-3 flex items-center justify-between gap-2.5">
        <h1 className="font-sans text-sm sm:text-lg font-bold uppercase text-charcoal dark:text-white tracking-wide flex items-center gap-2 shrink-0">
          <RpgShopIcon size={19} />
          <span>Toko</span>
        </h1>

        <div className="flex items-center gap-2 sm:gap-2.5">
          <div
            className={`inline-flex items-center gap-2.5 px-2.5 py-1 rounded-[4px] bg-[#EFE9DC] dark:bg-[#09090B] border-2 border-charcoal dark:border-[#232328] font-mono-hud text-xs sm:text-sm font-bold transition-transform ${
              walletPulse ? "animate-wallet-pop text-juro-orange" : "text-charcoal dark:text-white"
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              <RpgCoinIcon size={15} />
              <span>{coins}</span>
            </span>
            <span className="w-0.5 h-3.5 bg-charcoal/25 dark:bg-[#232328]" aria-hidden="true" />
            <span className="inline-flex items-center gap-1.5">
              <RpgGemIcon size={15} />
              <span>{totalCrystals}</span>
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              soundEffects.playDismiss();
              navigate("/");
            }}
            className="console-btn-bevel w-8 h-8 rounded-[4px] border-2 border-charcoal dark:border-[#232328] bg-[#FDFBF7] dark:bg-[#09090B] shadow-[0_2px_0_#18181B] inline-flex items-center justify-center text-charcoal hover:text-juro-orange dark:text-neutral-200 transition-colors cursor-pointer"
            aria-label="Tutup dan kembali ke Home"
            title="Kembali ke Home"
          >
            <RpgCloseIcon size={15} />
          </button>
        </div>
      </div>

      <div className="w-full flex items-stretch gap-2.5">
        <PixelSegmented
          mobileDropdown
          fullWidth
          className="flex-1 min-w-0"
          value={activeTab}
          onChange={setActiveTab}
          options={[
            { value: "food", label: "Makanan", icon: RpgFoodIcon },
            { value: "toy", label: "Mainan", icon: RpgToyIcon },
            { value: "skins", label: "Aksesoris", icon: RpgPaletteIcon },
            {
              value: "sell",
              label: "Kristal",
              icon: RpgGemIcon,
              badge: totalCrystals > 0 ? `${totalCrystals}` : undefined,
            },
            { value: "tools", label: "Beliung", icon: RpgPickaxeIcon },
          ]}
        />
      </div>

      <div className="w-full min-h-[340px]">
        {activeTab === "food" && (
          <ShopFoodTab coins={coins} foodInventory={foodInventory} onBuyFood={handleBuyFood} />
        )}
        {activeTab === "toy" && (
          <ShopToyTab coins={coins} ownedToys={ownedToys} onBuyToy={handleBuyToy} />
        )}
        {activeTab === "skins" && (
          <ShopSkinsTab
            coins={coins}
            crystals={crystals}
            unlockedHats={unlockedHats}
            activeHat={activeHat}
            unlockedSkins={unlockedSkins}
            activeSkin={activeSkin}
            onEquipHat={handleEquipHat}
            onUnlockHat={handleUnlockHat}
            onEquipSkin={handleEquipSkin}
            onUnlockSkin={handleUnlockSkin}
          />
        )}
        {activeTab === "sell" && (
          <ShopCrystalTab
            crystals={crystals}
            totalCrystals={totalCrystals}
            totalCrystalValue={totalCrystalValue}
            onSellCrystal={handleSellCrystal}
            onSellAll={handleSellAll}
            onGoToMine={() => navigate("/mine")}
          />
        )}
        {activeTab === "tools" && (
          <ShopPickaxeTab
            coins={coins}
            pickaxeLevel={pickaxeLevel}
            onUpgradePickaxe={handleUpgradePickaxe}
          />
        )}
      </div>
    </section>
  );
};
