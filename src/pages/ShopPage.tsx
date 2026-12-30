import React, { useState, useRef, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useShallow } from "zustand/react/shallow";
import {
  RpgCloseIcon,
  RpgCoinIcon,
  RpgDiamondIcon,
  RpgFoodIcon,
  RpgGemIcon,
  RpgHomeIcon,
  RpgPaletteIcon,
  RpgPickaxeIcon,
  RpgPotionIcon,
  RpgQuestScrollIcon,
  RpgShopIcon,
  RpgToyIcon,
} from "../components/ui/JuroRpgIcons";
import { PixelSegmented } from "../components/ui/PixelSegmented";
import { HelpHintPopover } from "../components/ui/HelpHintPopover";
import { GameItemSvg } from "../components/items/GameItemSvg";
import { CoinGainBadge, type CoinGainEvent } from "../components/ui/CoinGainBadge";
import { ShopFoodTab } from "../components/shop/ShopFoodTab";
import { ShopToyTab } from "../components/shop/ShopToyTab";
import { ShopSkinsTab } from "../components/shop/ShopSkinsTab";
import { ShopCrystalTab } from "../components/shop/ShopCrystalTab";
import { ShopPickaxeTab } from "../components/shop/ShopPickaxeTab";
import { ShopPotionTab } from "../components/shop/ShopPotionTab";
import { ShopWarungTab } from "../components/shop/ShopWarungTab";
import { useGameStore } from "../stores/gameStore";
import { usePetStore } from "../stores/petStore";
import { useCaregiverStore } from "../stores/caregiverStore";
import { useMilestoneStore } from "../stores/milestoneStore";
import { useValleyOrderStore } from "../stores/valleyOrderStore";
import { useCookingStore } from "../stores/cookingStore";
import { useSocialRitualStore } from "../stores/socialRitualStore";
import { upgradeWarungPakKoko } from "../application/useCases/warungUseCases";
import { fulfillKokoDailyRequest } from "../application/useCases/socialRitualUseCases";
import { getLocalDateKey } from "../domain/pet/circadianSchedule";
import {
  evaluateKokoRequestStock,
  getKokoDailyNote,
  getKokoDailyRequest,
} from "../domain/social/npcDailyEngine";
import {
  evaluateWarungUpgrade,
  getEffectiveCrystalSellPrice,
} from "../domain/economy/warungUpgrades";
import {
  CRYSTAL_CATALOG,
  type CrystalId,
  type StatPotionItem,
} from "../data/economyCatalog";
import { soundEffects } from "../engine/audio/soundEffects";
import type { CareActionType } from "../types/caregiver";

type ShopTab = "food" | "toy" | "skins" | "potion" | "sell" | "tools" | "upgrade";

const VALID_TABS: ShopTab[] = ["food", "toy", "skins", "potion", "sell", "tools", "upgrade"];

const SHOPKEEPER_GREETINGS: Record<ShopTab, string> = {
  food: "Silakan pilih camilan hangat untuk menjaga energi Juro.",
  toy: "Mainan pilihan siap membuat Juro semakin ceria di lembah.",
  potion: "Ramuan racikan lembah membantu memulihkan kondisi Juro dengan cepat.",
  skins: "Coba warna tubuh dan topi baru agar penampilan Juro makin unik.",
  sell: "Tunjukkan kristal hasil tambangmu, saya siap menukarnya dengan koin.",
  tools: "Tingkatkan kekuatan beliung untuk menembus lapisan batu yang lebih dalam.",
  upgrade: "Renovasi warung memberi diskon camilan serta harga jual kristal lebih tinggi.",
};

const ShopkeeperPortrait: React.FC = () => (
  <svg viewBox="0 0 40 40" width={36} height={36} className="shrink-0" aria-hidden="true">
    <rect x="2" y="2" width="36" height="36" rx="6" fill="#EFE9DC" stroke="#18181B" strokeWidth="2" />
    <ellipse cx="20" cy="24" rx="11.5" ry="9.5" fill="#FB923C" stroke="#18181B" strokeWidth="1.8" />
    <path d="M12.5 27 C14 23, 26 23, 27.5 27 L27 33 L13 33 Z" fill="#FEF3C7" stroke="#18181B" strokeWidth="1.5" />
    <path d="M11 16 C12 9.5, 28 9.5, 29 16 Z" fill="#15803D" stroke="#18181B" strokeWidth="1.8" />
    <rect x="10" y="14.5" width="22" height="3" rx="1.5" fill="#166534" stroke="#18181B" strokeWidth="1.4" />
    <circle cx="16" cy="21.5" r="1.6" fill="#18181B" />
    <circle cx="24" cy="21.5" r="1.6" fill="#18181B" />
    <path d="M17.5 24 Q20 26 22.5 24" fill="none" stroke="#18181B" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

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
    caughtFish,
    foodInventory,
    potionInventory,
    ownedToys,
    unlockedSkins,
    activeSkin,
    unlockedHats,
    activeHat,
    warungLevel,
    pickaxeLevel,
    buyFood,
    buyPotion,
    consumePotion,
    buyToy,
    unlockSkin,
    equipSkin,
    unlockHat,
    equipHat,
    sellCrystal,
    sellAllCrystals,
    upgradePickaxe,
    addLog,
  } = useGameStore(
    useShallow((s) => ({
      coins: s.coins,
      crystals: s.crystals,
      caughtFish: s.caughtFish,
      foodInventory: s.foodInventory,
      potionInventory: s.potionInventory,
      ownedToys: s.ownedToys,
      unlockedSkins: s.unlockedSkins,
      activeSkin: s.activeSkin,
      unlockedHats: s.unlockedHats,
      activeHat: s.activeHat,
      warungLevel: s.warungLevel,
      pickaxeLevel: s.pickaxeLevel,
      buyFood: s.buyFood,
      buyPotion: s.buyPotion,
      consumePotion: s.consumePotion,
      buyToy: s.buyToy,
      unlockSkin: s.unlockSkin,
      equipSkin: s.equipSkin,
      unlockHat: s.unlockHat,
      equipHat: s.equipHat,
      sellCrystal: s.sellCrystal,
      sellAllCrystals: s.sellAllCrystals,
      upgradePickaxe: s.upgradePickaxe,
      addLog: s.addLog,
    }))
  );

  const [walletPulse, setWalletPulse] = useState(false);
  const [coinGain, setCoinGain] = useState<CoinGainEvent | null>(null);
  const pulseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const gainTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (pulseTimerRef.current) clearTimeout(pulseTimerRef.current);
      if (gainTimerRef.current) clearTimeout(gainTimerRef.current);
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

  const triggerCoinGain = (amount: number) => {
    if (amount <= 0) return;
    setCoinGain({ id: Date.now() + Math.random(), amount });
    if (gainTimerRef.current) clearTimeout(gainTimerRef.current);
    gainTimerRef.current = setTimeout(() => {
      setCoinGain(null);
      gainTimerRef.current = null;
    }, 1150);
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

  const valleyPoints = useValleyOrderStore((s) => s.valleyPoints);
  const cookedInventory = useCookingStore((s) => s.cookedInventory);
  const completedNpcRequests = useSocialRitualStore((s) => s.completedNpcRequests);
  const warungEval = evaluateWarungUpgrade(warungLevel, coins, valleyPoints);
  const dateKey = getLocalDateKey();
  const kokoNote = getKokoDailyNote(dateKey);
  const kokoRequest = getKokoDailyRequest(dateKey);
  const kokoRequestDone = completedNpcRequests.includes(`${dateKey}:koko`);
  const kokoStock = evaluateKokoRequestStock(kokoRequest, {
    cookedInventory,
    caughtFish,
    crystals,
  });

  const handleFulfillKokoRequest = () => {
    const res = fulfillKokoDailyRequest(dateKey);
    if (!res.ok) {
      soundEffects.playError();
      return;
    }
    triggerWalletPulse();
    triggerCoinGain(res.coinsEarned);
  };

  const totalCrystals = CRYSTAL_CATALOG.filter((c) => c.id !== "diamond").reduce(
    (acc, c) => acc + (crystals[c.id] ?? 0),
    0
  );
  const totalCrystalValue = CRYSTAL_CATALOG.filter((c) => c.id !== "diamond").reduce(
    (acc, c) => acc + (crystals[c.id] ?? 0) * getEffectiveCrystalSellPrice(c.id, c.sellPrice, warungLevel),
    0
  );

  const handleBuyFood = (foodId: string, name: string, qty: number, unitPrice: number) =>
    commitTransaction({
      ok: buyFood(foodId, qty),
      sound: "cash",
      pulse: true,
      logText: `Membeli ${qty}× ${name} di Warung (-${unitPrice * qty} koin).`,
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
      logText: `Membeli ${name} di Warung (-${price} koin).`,
      careAction: "shop",
      coinDelta: -price,
    });

  const handleUnlockSkin = (skinId: string, name: string, diamondCost: number) =>
    commitTransaction({
      ok: unlockSkin(skinId),
      sound: "unlock",
      pulse: true,
      logText: `Membeli paket skin ${name} di Warung (-${diamondCost} Kristal Berlian).`,
      careAction: "shop",
    });

  const handleEquipSkin = (skinId: string, name: string) =>
    commitTransaction({
      ok: equipSkin(skinId),
      sound: "equip",
      logText: `Mengganti skin Juro menjadi ${name}.`,
      careAction: "skin",
    });

  const handleSellCrystal = (id: CrystalId, name: string, qty: number) => {
    const earned = sellCrystal(id, qty);
    if (earned <= 0) return;
    triggerCoinGain(earned);
    commitTransaction({
      ok: true,
      sound: "cash",
      pulse: true,
      logText: `Menjual ${qty}× ${name} (${earned} koin).`,
      careAction: "shop",
      coinDelta: earned,
    });
  };

  const handleSellAll = () => {
    const earned = sellAllCrystals();
    if (earned <= 0) return;
    triggerCoinGain(earned);
    commitTransaction({
      ok: true,
      sound: "cash",
      pulse: true,
      logText: `Menjual seluruh kristal (${earned} koin).`,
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

  const handleBuyPotion = (potion: StatPotionItem, effectivePrice: number) =>
    commitTransaction({
      ok: buyPotion(potion.id),
      sound: "cash",
      pulse: true,
      logText: `Membeli ${potion.name} di Warung (-${effectivePrice} koin).`,
      careAction: "shop",
      coinDelta: -effectivePrice,
    });

  const handleUpgradeWarung = () => {
    const res = upgradeWarungPakKoko();
    if (res.ok) {
      triggerWalletPulse();
    }
  };

  const handleUsePotion = (potion: StatPotionItem) => {
    const ok = consumePotion(potion.id);
    if (!ok) {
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
    commitTransaction({
      ok: true,
      sound: "unlock",
      logText: `Memberikan ${potion.name} kepada Juro.`,
      careAction: "interaction",
    });
    soundEffects.playLevelUp();
  };

  return (
    <section className="w-full space-y-3.5 sm:space-y-4">
      {/* Striped Warung Awning Canopy + Oak Counter Header */}
      <div className="overflow-hidden border-b-2 border-[#3B2314]">
        <div aria-hidden="true" className="ui-awning-warung h-2.5 w-full" />
        <div className="px-3.5 sm:px-6 py-3 bg-[#E9DCC3] dark:bg-[#1A1410] flex items-center justify-between gap-2">
          <h1 className="font-sans text-sm sm:text-lg font-bold uppercase text-[#2B190E] dark:text-white tracking-wide flex items-center gap-2 shrink-0">
            <span className="w-8 h-8 rounded-[7px] bg-[#FFF9ED] border-2 border-[#3B2314] shadow-[inset_0_1px_0_#FFFFFF,0_2px_0_#241409] flex items-center justify-center shrink-0">
              <RpgShopIcon size={18} />
            </span>
            <span>Warung</span>
          </h1>

          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => {
                soundEffects.playClick();
                navigate("/topup");
              }}
              title="Top Up Berlian (Segera Hadir)"
              aria-label={`Saldo: ${coins} Koin dan ${crystals.diamond ?? 0} Berlian`}
              className={`console-btn-bevel relative inline-flex items-center gap-2 sm:gap-2.5 px-3 py-1 rounded-[8px] bg-[#3B2314] dark:bg-[#09090B] border-2 border-[#D97706] shadow-[0_2px_0_#241409] font-mono-hud text-xs sm:text-sm font-bold hover:border-[#FDE047] hover:-translate-y-[1px] cursor-pointer transition-all whitespace-nowrap ${
                walletPulse ? "animate-wallet-pop text-[#FDE047]" : "text-[#FEF3C7]"
              }`}
            >
              <span className="inline-flex items-center gap-1.5" title="Koin">
                <RpgCoinIcon size={15} />
                <span>{coins}</span>
              </span>
              <span className="w-0.5 h-3.5 bg-[#D97706]/50" aria-hidden="true" />
              <span className="inline-flex items-center gap-1.5 text-sky-300" title="Kristal Berlian">
                <RpgDiamondIcon size={15} />
                <span>{crystals.diamond ?? 0}</span>
              </span>
              <CoinGainBadge event={coinGain} />
            </button>

            <button
              type="button"
              onClick={() => {
                soundEffects.playDismiss();
                navigate("/");
              }}
              className="rpg-slot w-8 h-8 rounded-[7px] border-2 border-[#3B2314] bg-[#FFF9ED] shadow-[inset_0_1px_0_#FFFFFF,0_2px_0_#241409] inline-flex items-center justify-center text-[#2B190E] hover:bg-[#FFF0D8] hover:text-[#C85310] cursor-pointer"
              aria-label="Tutup dan kembali ke Home"
              title="Kembali ke Home"
            >
              <RpgCloseIcon size={15} />
            </button>
          </div>
        </div>
      </div>

      <div className="px-3.5 sm:px-6 pb-5 sm:pb-6 space-y-3.5 sm:space-y-4">
      <div className="ui-shelf-card px-3.5 py-2.5 rounded-[10px] bg-[#FFF9ED] border-2 border-[#3B2314] shadow-[inset_0_2px_0_#FFFFFF,0_3px_0_#241409] space-y-2">
        <div className="flex items-center gap-3">
          <div className="animate-ui-bob shrink-0">
            <ShopkeeperPortrait />
          </div>
          <div className="min-w-0 flex-1 flex items-center gap-1.5">
            <div className="font-sans text-xs font-bold uppercase tracking-wide text-[#2B190E] dark:text-white truncate">
              Pak Koko · Penjaga Warung
            </div>
            <HelpHintPopover
              label="Catatan Pak Koko"
              text={`${SHOPKEEPER_GREETINGS[activeTab]} ${kokoNote}`}
            />
          </div>
        </div>

        <div className="pt-2 border-t-2 border-[#3B2314]/20 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div className="w-9 h-9 rounded-[7px] bg-[#EFE4CE] border-2 border-[#3B2314] shadow-[inset_0_1px_0_rgba(255,255,255,0.6),0_2px_0_#241409] flex items-center justify-center shrink-0">
              <GameItemSvg
                kind={kokoRequest.itemKind}
                itemId={kokoRequest.itemId}
                size={25}
              />
            </div>
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="font-sans text-[11px] font-bold text-[#2B190E] truncate">
                Permintaan: {kokoRequest.itemName} ×{kokoRequest.qty}
              </div>
              <div className="font-mono-hud text-[10px] font-bold text-[#5C3D23] flex flex-wrap items-center gap-x-2 gap-y-0.5 leading-tight">
                <span className="inline-flex items-center gap-1 text-[#2B190E]">
                  <RpgCoinIcon size={12} />
                  <span>+{kokoRequest.rewardCoins}</span>
                </span>
                <span className="inline-flex items-center gap-1 text-juro-orange">
                  <RpgQuestScrollIcon size={12} />
                  <span>+{kokoRequest.rewardValleyPoints}P</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <GameItemSvg
                    kind="food"
                    itemId={kokoRequest.bonusFoodId}
                    size={15}
                  />
                  <span>+{kokoRequest.bonusFoodQty} {kokoRequest.bonusFoodName}</span>
                </span>
              </div>
            </div>
          </div>
          {kokoRequestDone ? (
            <span className="ui-plaque-done animate-ui-stamp shrink-0 px-2.5 py-1.5 rounded-[7px] font-sans text-[10px] font-bold uppercase whitespace-nowrap">
              Selesai
            </span>
          ) : kokoStock.canFulfill ? (
            <button
              type="button"
              onClick={handleFulfillKokoRequest}
              className="rpg-slot shrink-0 px-3 py-1.5 rounded-[7px] font-sans text-[11px] font-bold uppercase whitespace-nowrap bg-[#E86A17] hover:bg-[#D45B0E] text-white border-2 border-[#3B2314] shadow-[inset_0_2px_0_rgba(255,255,255,0.28),0_2px_0_#241409] cursor-pointer"
            >
              Kirim
            </button>
          ) : null}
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
            { value: "potion", label: "Ramuan", icon: RpgPotionIcon },
            { value: "skins", label: "Aksesoris", icon: RpgPaletteIcon },
            {
              value: "sell",
              label: "Kristal",
              icon: RpgGemIcon,
              badge: totalCrystals > 0 ? `${totalCrystals}` : undefined,
            },
            { value: "tools", label: "Beliung", icon: RpgPickaxeIcon },
            {
              value: "upgrade",
              label: "Renovasi",
              icon: RpgHomeIcon,
              badge: warungEval.canUpgrade ? "Siap" : undefined,
            },
          ]}
        />
      </div>

      <div className="w-full min-h-[340px]">
        {activeTab === "food" && (
          <ShopFoodTab
            coins={coins}
            foodInventory={foodInventory}
            warungLevel={warungLevel}
            onBuyFood={handleBuyFood}
          />
        )}
        {activeTab === "toy" && (
          <ShopToyTab
            coins={coins}
            ownedToys={ownedToys}
            warungLevel={warungLevel}
            onBuyToy={handleBuyToy}
          />
        )}
        {activeTab === "potion" && (
          <ShopPotionTab
            coins={coins}
            potionInventory={potionInventory}
            warungLevel={warungLevel}
            onBuyPotion={handleBuyPotion}
            onUsePotion={handleUsePotion}
          />
        )}
        {activeTab === "skins" && (
          <ShopSkinsTab
            coins={coins}
            diamonds={crystals.diamond ?? 0}
            unlockedSkins={unlockedSkins}
            activeSkin={activeSkin}
            unlockedHats={unlockedHats}
            activeHat={activeHat}
            warungLevel={warungLevel}
            onUnlockSkin={handleUnlockSkin}
            onEquipSkin={handleEquipSkin}
            onEquipHat={handleEquipHat}
            onUnlockHat={handleUnlockHat}
          />
        )}
        {activeTab === "sell" && (
          <ShopCrystalTab
            crystals={crystals}
            totalCrystals={totalCrystals}
            totalCrystalValue={totalCrystalValue}
            warungLevel={warungLevel}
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
        {activeTab === "upgrade" && (
          <ShopWarungTab
            coins={coins}
            warungLevel={warungLevel}
            valleyPoints={valleyPoints}
            onUpgradeWarung={handleUpgradeWarung}
          />
        )}
      </div>
      </div>
    </section>
  );
};
