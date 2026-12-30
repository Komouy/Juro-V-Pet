import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { RpgClockIcon, RpgCloseIcon, RpgCoinIcon, RpgLockIcon, RpgQuestScrollIcon } from "../ui/JuroRpgIcons";
import { HelpHintPopover } from "../ui/HelpHintPopover";
import { GameItemSvg } from "../items/GameItemSvg";
import { CoinGainBadge, type CoinGainEvent } from "../ui/CoinGainBadge";
import { CropIllustration } from "./CropIllustration";
import {
  FLORA_KIOSK_TIERS,
  MUTATION_CATALOG,
  SEED_CATALOG,
  getDirectCropBuyPrice,
  getSeedById,
  type FloraKioskLevel,
  type SeedId,
} from "../../data/farmCatalog";
import { calculateCropSellPrice } from "../../domain/farm/farmRules";
import { evaluateFloraUpgrade } from "../../domain/farm/floraUpgrades";
import { getNextRefreshMs } from "../../domain/farm/seedStockEngine";
import { getLocalDateKey } from "../../domain/pet/circadianSchedule";
import {
  evaluateFloraRequestStock,
  getFloraDailyDialogue,
  getFloraDailyRequest,
} from "../../domain/social/npcDailyEngine";
import { fulfillFloraDailyRequest } from "../../application/useCases/socialRitualUseCases";
import { upgradeBibiFloraKiosk } from "../../application/useCases/floraUpgradeUseCases";
import { useFarmStore } from "../../stores/farmStore";
import { useGameStore } from "../../stores/gameStore";
import { useValleyOrderStore } from "../../stores/valleyOrderStore";
import { useSocialRitualStore } from "../../stores/socialRitualStore";
import { soundEffects } from "../../engine/audio/soundEffects";

export interface SeedShopModalProps {
  isOpen: boolean;
  onClose: () => void;
}

function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function formatReadableDuration(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  if (mins === 0) return `${secs} dtk`;
  if (secs === 0) return `${mins} mnt`;
  return `${mins} mnt ${secs} dtk`;
}

const BibiFloraPortrait: React.FC = () => (
  <svg viewBox="0 0 40 40" width={36} height={36} className="shrink-0" aria-hidden="true">
    <rect x="2" y="2" width="36" height="36" rx="6" fill="#EFE9DC" stroke="#3E2411" strokeWidth="2" />
    <ellipse cx="20" cy="24" rx="10.5" ry="9" fill="#FDEBD0" stroke="#3E2411" strokeWidth="1.8" />
    <path d="M12 29 C14 25, 26 25, 28 29 L28 34 L12 34 Z" fill="#15803D" stroke="#3E2411" strokeWidth="1.5" />
    <ellipse cx="20" cy="15.5" rx="14" ry="4" fill="#D97706" stroke="#3E2411" strokeWidth="1.6" />
    <path d="M12 15.5 C13 9, 27 9, 28 15.5 Z" fill="#F59E0B" stroke="#3E2411" strokeWidth="1.6" />
    <circle cx="27" cy="12" r="2.6" fill="#F43F5E" stroke="#3E2411" strokeWidth="1.2" />
    <circle cx="16.5" cy="22" r="1.4" fill="#18181B" />
    <circle cx="23.5" cy="22" r="1.4" fill="#18181B" />
    <path d="M17.5 24.8 Q20 26.8 22.5 24.8" fill="none" stroke="#18181B" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);

const FloraKioskTierSvg: React.FC<{ level: FloraKioskLevel; active: boolean }> = ({
  level,
}) => (
  <svg
    viewBox="0 0 48 48"
    width={40}
    height={40}
    aria-hidden="true"
    className="shrink-0"
  >
    {/* Lv.4 brass-and-glass greenhouse skylight ridge & Bunga Bintang crest */}
    {level >= 4 && (
      <g>
        <rect
          x="13"
          y="7"
          width="22"
          height="7"
          rx="1.5"
          fill="#BAE6FD"
          stroke="#D97706"
          strokeWidth="1.8"
        />
        <line x1="24" y1="7" x2="24" y2="14" stroke="#D97706" strokeWidth="1.2" />
        <polygon
          points="24,2.5 26,6 29.5,6.5 26.8,9 24,10.5 21.2,9 18.5,6.5 22,6"
          fill="#FACC15"
          stroke="#18181B"
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
        <circle cx="24" cy="6.8" r="1.4" fill="#FB7185" />
      </g>
    )}
    {/* Wooden canopy posts */}
    <rect x="11" y="19" width="3" height="20" fill="#7F5539" stroke="#18181B" strokeWidth="1.2" />
    <rect x="34" y="19" width="3" height="20" fill="#7F5539" stroke="#18181B" strokeWidth="1.2" />
    {/* Lv.3 rear seed display shelf & jars */}
    {level >= 3 && (
      <g>
        <rect x="14" y="21" width="20" height="9" fill="#6C472D" stroke="#18181B" strokeWidth="1.2" />
        <rect x="16" y="23" width="3.5" height="4.5" rx="0.8" fill="#22C55E" stroke="#18181B" strokeWidth="0.9" />
        <rect x="20.5" y="23" width="3.5" height="4.5" rx="0.8" fill="#F59E0B" stroke="#18181B" strokeWidth="0.9" />
        <rect x="25" y="23" width="3.5" height="4.5" rx="0.8" fill="#A855F7" stroke="#18181B" strokeWidth="0.9" />
        <rect x="29.5" y="23" width="3" height="4.5" rx="0.8" fill="#EF4444" stroke="#18181B" strokeWidth="0.9" />
      </g>
    )}
    {/* Green/cream striped awning */}
    <rect
      x="7"
      y="13"
      width="34"
      height="7"
      rx="1"
      fill="#16A34A"
      stroke="#18181B"
      strokeWidth="1.8"
    />
    <rect x="17" y="13" width="14" height="7" fill="#FEF3C7" />
    <line x1="17" y1="13" x2="17" y2="20" stroke="#18181B" strokeWidth="1" />
    <line x1="31" y1="13" x2="31" y2="20" stroke="#18181B" strokeWidth="1" />
    {/* Lv.3 awning pennant tabs */}
    {level >= 3 && (
      <g>
        <polygon points="11,20 15,20 13,23" fill="#F59E0B" stroke="#18181B" strokeWidth="0.7" />
        <polygon points="18,20 22,20 20,23" fill="#15803D" stroke="#18181B" strokeWidth="0.7" />
        <polygon points="26,20 30,20 28,23" fill="#FEF3C7" stroke="#18181B" strokeWidth="0.7" />
        <polygon points="33,20 37,20 35,23" fill="#F59E0B" stroke="#18181B" strokeWidth="0.7" />
      </g>
    )}
    {/* Lv.2 twin hanging warm side bulbs */}
    {level >= 2 && (
      <g>
        <circle cx="12.5" cy="24" r="1.9" fill="#FDE047" stroke="#18181B" strokeWidth="0.9" />
        <circle cx="35.5" cy="24" r="1.9" fill="#FDE047" stroke="#18181B" strokeWidth="0.9" />
      </g>
    )}
    {/* Wooden counter & seed bags */}
    <rect x="12" y="30" width="24" height="9" fill="#9C6644" stroke="#18181B" strokeWidth="1.8" />
    <rect x="10.5" y="28.5" width="27" height="3" fill={level >= 3 ? "#EAB308" : "#DDB892"} stroke="#18181B" strokeWidth="1.4" />
    <rect x="15" y="25.5" width="4" height="3.2" fill="#EF4444" stroke="#18181B" strokeWidth="0.9" />
    <rect x="22" y="25.5" width="4" height="3.2" fill="#22C55E" stroke="#18181B" strokeWidth="0.9" />
    <rect x="29" y="25.5" width="4" height="3.2" fill="#A855F7" stroke="#18181B" strokeWidth="0.9" />
    {/* Lv.2 side flower planter boxes */}
    {level >= 2 && (
      <g>
        <rect x="4" y="34" width="7" height="5" fill="#7F5539" stroke="#18181B" strokeWidth="1.2" />
        <circle cx="7.5" cy="32.2" r="2.2" fill="#16A34A" stroke="#18181B" strokeWidth="0.7" />
        <circle cx="6.8" cy="31.4" r="1" fill="#F97316" />
        <rect x="37" y="34" width="7" height="5" fill="#7F5539" stroke="#18181B" strokeWidth="1.2" />
        <circle cx="40.5" cy="32.2" r="2.2" fill="#16A34A" stroke="#18181B" strokeWidth="0.7" />
        <circle cx="41.2" cy="31.4" r="1" fill="#FB7185" />
      </g>
    )}
    {/* Foundation deck & Lv.4 welcome mat */}
    <rect x="5" y="39" width="38" height="3.5" fill="#8F754F" stroke="#18181B" strokeWidth="1.6" />
    {level >= 4 && (
      <rect x="17" y="39.5" width="14" height="2.8" fill="#14532D" stroke="#FACC15" strokeWidth="1" />
    )}
  </svg>
);

/**
 * Bibi Flora's rotating seed shop & crop exchange modal (Grow A Garden style 5-minute restock).
 */
export const SeedShopModal: React.FC<SeedShopModalProps> = ({ isOpen, onClose }) => {
  const coins = useGameStore((s) => s.coins);
  const seedInventory = useFarmStore((s) => s.seedInventory);
  const cropInventory = useFarmStore((s) => s.cropInventory);
  const floraLevel = useFarmStore((s) => s.floraLevel);
  const valleyPoints = useValleyOrderStore((s) => s.valleyPoints);
  const refreshStockIfNeeded = useFarmStore((s) => s.refreshStockIfNeeded);
  const getAvailableNpcStock = useFarmStore((s) => s.getAvailableNpcStock);
  const buySeed = useFarmStore((s) => s.buySeed);
  const buyDirectCrop = useFarmStore((s) => s.buyDirectCrop);
  const sellCrop = useFarmStore((s) => s.sellCrop);
  const sellAllCrops = useFarmStore((s) => s.sellAllCrops);
  const feedCropToJuro = useFarmStore((s) => s.feedCropToJuro);
  const completedNpcRequests = useSocialRitualStore((s) => s.completedNpcRequests);

  const [activeTab, setActiveTab] = useState<"seeds" | "veggies" | "crops" | "upgrade">("seeds");
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [coinGain, setCoinGain] = useState<CoinGainEvent | null>(null);
  const [walletPulse, setWalletPulse] = useState(false);
  const gainTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pulseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (gainTimerRef.current) clearTimeout(gainTimerRef.current);
      if (pulseTimerRef.current) clearTimeout(pulseTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    refreshStockIfNeeded(Date.now());
    const timer = window.setInterval(() => {
      const now = Date.now();
      setNowMs(now);
      refreshStockIfNeeded(now);
    }, 1000);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        soundEffects.playDismiss();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("keydown", onKey);
    };
  }, [isOpen, refreshStockIfNeeded, onClose]);

  if (!isOpen) return null;

  const stock = getAvailableNpcStock(nowMs);
  const refreshMs = getNextRefreshMs(nowMs);
  const cropEntries = Object.values(cropInventory);
  const dateKey = getLocalDateKey(nowMs);
  const floraDialogue = getFloraDailyDialogue(dateKey);
  const floraRequest = getFloraDailyRequest(dateKey, floraLevel);
  const floraEval = evaluateFloraUpgrade(floraLevel, coins, valleyPoints);
  const floraDone = completedNpcRequests.includes(`${dateKey}:flora`);
  const floraStock = evaluateFloraRequestStock(floraRequest, cropInventory);

  const handleFulfillFloraRequest = () => {
    const res = fulfillFloraDailyRequest(dateKey);
    if (!res.ok) {
      soundEffects.playError();
      return;
    }
    triggerSaleFeedback(res.coinsEarned);
  };

  const handleUpgradeFlora = () => {
    const res = upgradeBibiFloraKiosk();
    if (res.ok) {
      setWalletPulse(true);
      if (pulseTimerRef.current) clearTimeout(pulseTimerRef.current);
      pulseTimerRef.current = setTimeout(() => {
        setWalletPulse(false);
        pulseTimerRef.current = null;
      }, 280);
    }
  };

  const triggerSaleFeedback = (amount: number) => {
    if (amount <= 0) return;
    setWalletPulse(true);
    setCoinGain({ id: Date.now() + Math.random(), amount });
    if (pulseTimerRef.current) clearTimeout(pulseTimerRef.current);
    if (gainTimerRef.current) clearTimeout(gainTimerRef.current);
    pulseTimerRef.current = setTimeout(() => {
      setWalletPulse(false);
      pulseTimerRef.current = null;
    }, 280);
    gainTimerRef.current = setTimeout(() => {
      setCoinGain(null);
      gainTimerRef.current = null;
    }, 1150);
  };

  const handleBuy = (seedId: SeedId) => {
    const ok = buySeed(seedId, 1, nowMs);
    if (!ok) {
      soundEffects.playError();
    }
  };

  const handleBuyDirectCrop = (seedId: SeedId, qty: number) => {
    const ok = buyDirectCrop(seedId, qty);
    if (!ok) {
      soundEffects.playError();
      return;
    }
    setWalletPulse(true);
    if (pulseTimerRef.current) clearTimeout(pulseTimerRef.current);
    pulseTimerRef.current = setTimeout(() => {
      setWalletPulse(false);
      pulseTimerRef.current = null;
    }, 280);
  };

  const countOwnedCropBySeed = (seedId: SeedId): number =>
    cropEntries.reduce((sum, entry) => (entry.seedId === seedId ? sum + entry.count : sum), 0);

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Kios Benih Bibi Flora"
      className="fixed inset-0 z-[120] flex items-center justify-center p-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:p-4 bg-[#1A1008]/60 select-none animate-fade-in"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={() => {
        soundEffects.playDismiss();
        onClose();
      }}
    >
      <div
        className="ui-wood-shell w-full max-w-md rounded-[12px] flex flex-col max-h-[min(86dvh,calc(100dvh-2rem))] overflow-hidden animate-scale-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div aria-hidden="true" className="ui-awning-flora h-2.5 w-full shrink-0" />
        <header className="ui-wood-header px-3.5 py-2.5 flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <h2 className="font-sans text-sm font-extrabold uppercase tracking-wide text-[#FFFBEB] leading-tight">
              Bibi Flora
            </h2>
            <div className="inline-flex items-center gap-1 font-mono-hud text-[11px] font-bold text-[#FDE68A] mt-0.5">
              <RpgClockIcon size={12} />
              <span>Restok {formatCountdown(refreshMs)}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`relative h-[34px] inline-flex items-center gap-1.5 px-3 rounded-[7px] bg-[#3B2314] dark:bg-[#141210] border-2 border-[#D98B2B] shadow-[0_2px_0_#241409] font-mono-hud text-xs font-bold leading-none transition-transform ${
                walletPulse ? "animate-wallet-pop text-[#FDE047]" : "text-[#FEF3C7]"
              }`}
            >
              <RpgCoinIcon size={14} />
              <span>{coins}</span>
              <CoinGainBadge event={coinGain} />
            </span>
            <button
              type="button"
              onClick={() => {
                soundEffects.playDismiss();
                onClose();
              }}
              className="rpg-slot w-[34px] h-[34px] rounded-[7px] border-2 border-[#3B2314] dark:border-[#4A3628] bg-[#FAF3E3] dark:bg-[#1C1917] text-[#2D1A0E] hover:text-[#E86A17] dark:text-white shadow-[inset_0_2px_0_#FFFFFF,0_2px_0_#241409] inline-flex items-center justify-center cursor-pointer"
              aria-label="Tutup kios benih"
            >
              <RpgCloseIcon size={15} />
            </button>
          </div>
        </header>

        <div className="ui-parchment-well flex-1 min-h-0 flex flex-col m-2 rounded-[9px] overflow-hidden">
        {/* Daily Botanical Request Strip (Dialogue stored in ?) */}
        <div className="px-3 py-2.5 border-b-2 border-[#3B2314]/20 bg-[#EFE4CE] dark:bg-[#161412] space-y-2 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <BibiFloraPortrait />
              <div className="min-w-0 flex items-center gap-1.5">
                <span className="font-sans text-xs font-extrabold uppercase text-[#2D1A0E] dark:text-white truncate">
                  Permintaan Harian
                </span>
                <HelpHintPopover label="Catatan Bibi Flora" text={floraDialogue} />
              </div>
            </div>
            <span className="font-mono-hud text-[11px] font-bold uppercase text-[#5C3D23] dark:text-[#FDE68A] shrink-0">
              Kios Lv.{floraLevel}
            </span>
          </div>
          <div className="ui-shelf-card px-2.5 py-2 rounded-[8px] border-2 border-[#3B2314] bg-[#FFF9ED] dark:bg-[#1C1917] shadow-[inset_0_1px_0_#FFFFFF,0_2px_0_#241409] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-[6px] border-2 border-[#3B2314] bg-[#EFE4CE] dark:bg-[#141210] flex items-center justify-center shrink-0">
                <CropIllustration seedId={floraRequest.seedId} variant="crop" size={24} />
              </div>
              <div className="min-w-0">
                <div className="font-sans text-[11px] font-bold text-[#2D1A0E] dark:text-white truncate">
                  {floraRequest.cropName} ×{floraRequest.qty}
                </div>
                <div className="font-mono-hud text-[10px] font-bold text-[#5C3D23] dark:text-neutral-400 flex flex-wrap items-center gap-x-2 gap-y-0.5 leading-tight">
                  <span className="inline-flex items-center gap-0.5 text-[#2D1A0E] dark:text-neutral-200">
                    <RpgCoinIcon size={11} />
                    <span>+{floraRequest.rewardCoins}</span>
                  </span>
                  <span className="inline-flex items-center gap-0.5 text-[#D85E10]">
                    <RpgQuestScrollIcon size={11} />
                    <span>+{floraRequest.rewardValleyPoints}P</span>
                  </span>
                  <span className="inline-flex items-center gap-1 min-w-0">
                    <GameItemSvg kind="seed" itemId={floraRequest.bonusSeedId} size={15} />
                    <span className="truncate">+{floraRequest.bonusSeedQty} {floraRequest.bonusSeedName}</span>
                  </span>
                </div>
              </div>
            </div>
            {floraDone ? (
              <span className="ui-plaque-done animate-ui-stamp shrink-0 px-2.5 py-1.5 rounded-[6px] font-sans text-[10px] font-bold uppercase whitespace-nowrap">
                Selesai
              </span>
            ) : floraStock.canFulfill ? (
              <button
                type="button"
                onClick={handleFulfillFloraRequest}
                className="rpg-slot shrink-0 px-2.5 py-1.5 rounded-[7px] font-sans text-[10px] font-bold uppercase whitespace-nowrap bg-[#267347] hover:bg-[#1E5C38] text-white border-2 border-[#3B2314] shadow-[inset_0_1px_0_rgba(255,255,255,0.24),0_2px_0_#241409] cursor-pointer"
              >
                Serahkan
              </button>
            ) : null}
          </div>
        </div>

        {/* Equal-width Tab Switcher */}
        <div className="px-3 py-2 border-b-2 border-[#3B2314]/25 dark:border-[#4A3628] bg-[#E8DCC4] dark:bg-[#141210] grid grid-cols-4 gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              soundEffects.playClick();
              setActiveTab("seeds");
            }}
            className={`rpg-slot py-1.5 rounded-[7px] border-2 font-sans text-[11px] font-bold uppercase tracking-wide cursor-pointer transition-colors ${
              activeTab === "seeds"
                ? "bg-[#267347] text-white border-[#3B2314] shadow-[inset_0_2px_0_rgba(255,255,255,0.24),0_2px_0_#241409]"
                : "bg-[#FAF3E3] dark:bg-[#1C1917] text-[#4F3520] dark:text-neutral-300 border-[#3B2314]/45 hover:border-[#3B2314]"
            }`}
          >
            Benih
          </button>
          <button
            type="button"
            onClick={() => {
              soundEffects.playClick();
              setActiveTab("veggies");
            }}
            className={`rpg-slot py-1.5 rounded-[7px] border-2 font-sans text-[11px] font-bold uppercase tracking-wide cursor-pointer transition-colors ${
              activeTab === "veggies"
                ? "bg-[#267347] text-white border-[#3B2314] shadow-[inset_0_2px_0_rgba(255,255,255,0.24),0_2px_0_#241409]"
                : "bg-[#FAF3E3] dark:bg-[#1C1917] text-[#4F3520] dark:text-neutral-300 border-[#3B2314]/45 hover:border-[#3B2314]"
            }`}
          >
            Sayur
          </button>
          <button
            type="button"
            onClick={() => {
              soundEffects.playClick();
              setActiveTab("crops");
            }}
            className={`rpg-slot py-1.5 rounded-[7px] border-2 font-sans text-[11px] font-bold uppercase tracking-wide cursor-pointer transition-colors ${
              activeTab === "crops"
                ? "bg-[#E86A17] text-white border-[#3B2314] shadow-[inset_0_2px_0_rgba(255,255,255,0.28),0_2px_0_#241409]"
                : "bg-[#FAF3E3] dark:bg-[#1C1917] text-[#4F3520] dark:text-neutral-300 border-[#3B2314]/45 hover:border-[#3B2314]"
            }`}
          >
            Panen
          </button>
          <button
            type="button"
            onClick={() => {
              soundEffects.playClick();
              setActiveTab("upgrade");
            }}
            className={`rpg-slot py-1.5 rounded-[7px] border-2 font-sans text-[11px] font-bold uppercase tracking-wide cursor-pointer transition-colors ${
              activeTab === "upgrade"
                ? "bg-[#7E4F2B] text-white border-[#3B2314] shadow-[inset_0_2px_0_rgba(255,255,255,0.22),0_2px_0_#241409]"
                : "bg-[#FAF3E3] dark:bg-[#1C1917] text-[#4F3520] dark:text-neutral-300 border-[#3B2314]/45 hover:border-[#3B2314]"
            }`}
          >
            Renovasi
          </button>
        </div>

        <div className="p-3 overflow-y-auto space-y-2 flex-1">
          {activeTab === "seeds" ? (
            SEED_CATALOG.map((seed) => {
              const avail = stock[seed.id] ?? 0;
              const owned = seedInventory[seed.id] ?? 0;
              const isLocked = floraLevel < seed.requiredFloraLevel;
              const canBuy = !isLocked && avail > 0 && coins >= seed.seedPrice;
              const shortName = seed.name.replace(/^Benih\s+/i, "");

              return (
                <div
                  key={seed.id}
                  className={`ui-shelf-card px-2.5 py-2 rounded-[8px] border-2 border-[#3B2314] dark:border-[#4A3628] bg-[#FFF9ED] dark:bg-[#1C1917] shadow-[inset_0_2px_0_#FFFFFF,0_3px_0_#241409] flex items-center justify-between gap-3 group ${
                    isLocked ? "opacity-75" : ""
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="w-11 h-11 rounded-[7px] border-2 border-[#3B2314]/80 dark:border-[#4A3628] shrink-0 flex items-center justify-center"
                      style={{ backgroundColor: `${seed.cropColor}1F` }}
                    >
                      <CropIllustration seedId={seed.id} variant="seed" size={32} />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-sans text-[13px] font-bold text-[#2D1A0E] dark:text-white truncate leading-tight">
                          {shortName}
                        </span>
                        {owned > 0 && (
                          <span className="font-mono-hud text-[11px] font-bold text-[#6B4F37] dark:text-neutral-400 shrink-0">
                            ×{owned}
                          </span>
                        )}
                      </div>
                      <div className="font-mono-hud text-[11px] font-semibold text-[#6B4F37] dark:text-neutral-400 flex items-center gap-1.5 mt-0.5 leading-none">
                        <span>{formatReadableDuration(seed.growDurationMs)}</span>
                        {!isLocked && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>Stok {avail}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {isLocked ? (
                    <button
                      type="button"
                      onClick={() => {
                        soundEffects.playClick();
                        setActiveTab("upgrade");
                      }}
                      className="ui-plaque-locked rpg-slot shrink-0 min-w-[78px] h-[34px] inline-flex items-center justify-center gap-1.5 px-2.5 rounded-[7px] font-sans text-[11px] font-bold uppercase cursor-pointer"
                    >
                      <RpgLockIcon size={12} />
                      <span>Lv.{seed.requiredFloraLevel}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={!canBuy}
                      onClick={() => handleBuy(seed.id)}
                      className={`rpg-slot shrink-0 min-w-[78px] h-[34px] inline-flex items-center justify-center gap-1.5 px-3 rounded-[7px] font-sans text-xs font-bold uppercase leading-none ${
                        canBuy
                          ? "bg-[#E86A17] hover:bg-[#D85E10] text-white border-2 border-[#3B2314] shadow-[inset_0_2px_0_rgba(255,255,255,0.28),0_2px_0_#241409] cursor-pointer"
                          : "ui-plaque-muted cursor-not-allowed"
                      }`}
                    >
                      {avail > 0 ? (
                        <>
                          <RpgCoinIcon size={13} />
                          <span className="font-mono-hud">{seed.seedPrice}</span>
                        </>
                      ) : (
                        <span>Habis</span>
                      )}
                    </button>
                  )}
                </div>
              );
            })
          ) : activeTab === "veggies" ? (
            SEED_CATALOG.map((seed) => {
              const unitPrice = getDirectCropBuyPrice(seed);
              const owned = countOwnedCropBySeed(seed.id);
              const isLocked = floraLevel < seed.requiredFloraLevel;
              const canBuy1 = !isLocked && coins >= unitPrice;
              const canBuy5 = !isLocked && coins >= unitPrice * 5;

              return (
                <div
                  key={seed.id}
                  className={`ui-shelf-card px-2.5 py-2 rounded-[8px] border-2 border-[#3B2314] dark:border-[#4A3628] bg-[#FFF9ED] dark:bg-[#1C1917] shadow-[inset_0_2px_0_#FFFFFF,0_3px_0_#241409] flex items-center justify-between gap-2.5 group ${
                    isLocked ? "opacity-75" : ""
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="w-11 h-11 rounded-[7px] border-2 border-[#3B2314]/80 dark:border-[#4A3628] shrink-0 flex items-center justify-center"
                      style={{ backgroundColor: `${seed.cropColor}1F` }}
                    >
                      <CropIllustration seedId={seed.id} variant="crop" size={32} />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-sans text-[13px] font-bold text-[#2D1A0E] dark:text-white truncate leading-tight">
                          {seed.cropName}
                        </span>
                        {owned > 0 && (
                          <span className="font-mono-hud text-[11px] font-bold text-[#15803D] dark:text-emerald-400 shrink-0">
                            ×{owned}
                          </span>
                        )}
                      </div>
                      <div className="font-mono-hud text-[10px] font-semibold text-[#6B4F37] dark:text-neutral-400 mt-0.5 leading-none">
                        Siap masak
                      </div>
                    </div>
                  </div>

                  {isLocked ? (
                    <button
                      type="button"
                      onClick={() => {
                        soundEffects.playClick();
                        setActiveTab("upgrade");
                      }}
                      className="ui-plaque-locked rpg-slot shrink-0 min-w-[78px] h-[34px] inline-flex items-center justify-center gap-1.5 px-2.5 rounded-[7px] font-sans text-[11px] font-bold uppercase cursor-pointer"
                    >
                      <RpgLockIcon size={12} />
                      <span>Lv.{seed.requiredFloraLevel}</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={!canBuy1}
                        aria-label={`Beli ${seed.cropName} ×1`}
                        onClick={() => handleBuyDirectCrop(seed.id, 1)}
                        className={`rpg-slot h-[34px] inline-flex items-center justify-center gap-1 px-2.5 rounded-[7px] font-sans text-xs font-bold leading-none ${
                          canBuy1
                            ? "bg-[#E86A17] hover:bg-[#D85E10] text-white border-2 border-[#3B2314] shadow-[inset_0_2px_0_rgba(255,255,255,0.28),0_2px_0_#241409] cursor-pointer"
                            : "ui-plaque-muted cursor-not-allowed"
                        }`}
                      >
                        <RpgCoinIcon size={12} />
                        <span className="font-mono-hud">{unitPrice}</span>
                      </button>
                      <button
                        type="button"
                        disabled={!canBuy5}
                        aria-label={`Beli ${seed.cropName} ×5`}
                        onClick={() => handleBuyDirectCrop(seed.id, 5)}
                        className={`rpg-slot h-[34px] inline-flex items-center justify-center px-2 rounded-[7px] font-mono-hud text-[11px] font-bold leading-none ${
                          canBuy5
                            ? "bg-[#267347] hover:bg-[#1E5C38] text-white border-2 border-[#3B2314] shadow-[inset_0_2px_0_rgba(255,255,255,0.24),0_2px_0_#241409] cursor-pointer"
                            : "ui-plaque-muted cursor-not-allowed"
                        }`}
                      >
                        ×5
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          ) : activeTab === "upgrade" ? (
            <div className="space-y-2">
              <div className="px-3 py-2.5 rounded-[8px] border-2 border-[#3B2314] bg-[#EFE4CE] dark:bg-[#141210] shadow-[inset_0_2px_0_rgba(255,255,255,0.55)] space-y-2">
                <div className="flex items-center justify-between gap-2.5 text-[11px] font-bold">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-11 h-11 rounded-[7px] bg-[#FFF9ED] dark:bg-[#1C1917] border-2 border-[#3B2314] shadow-[0_2px_0_#241409] flex items-center justify-center shrink-0">
                      <FloraKioskTierSvg level={floraLevel} active />
                    </div>
                    <span className="font-sans uppercase font-extrabold text-[#2D1A0E] dark:text-white truncate">
                      {floraEval.currentTier.name}
                    </span>
                  </div>
                  <span className="font-mono-hud text-[#D85E10] shrink-0">
                    {valleyPoints} Poin Lembah
                  </span>
                </div>
                {floraEval.nextTier && (
                  <div className="relative w-full h-2.5 rounded-[4px] bg-[#FAF3E3] dark:bg-[#1C1917] border-2 border-[#3B2314] overflow-hidden">
                    <div
                      className="h-full bg-[#267347] transition-all duration-300"
                      style={{ width: `${floraEval.pointsProgressPct}%` }}
                    />
                  </div>
                )}
              </div>

              {FLORA_KIOSK_TIERS.map((tier) => {
                const isCurrent = tier.level === floraLevel;
                const isUnlocked = tier.level < floraLevel;
                const isNext = tier.level === floraLevel + 1;
                return (
                  <div
                    key={tier.level}
                    className={`px-2.5 py-2 rounded-[8px] border-2 shadow-[0_2px_0_#241409] flex items-center justify-between gap-2.5 ${
                      isCurrent
                        ? "bg-[#FFF3DE] dark:bg-[#231E1A] border-[#E86A17]"
                        : "bg-[#FFF9ED] dark:bg-[#1C1917] border-[#3B2314] dark:border-[#4A3628]"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <div className="w-11 h-11 rounded-[7px] bg-[#EFE4CE] dark:bg-[#141210] border-2 border-[#3B2314]/80 flex items-center justify-center shrink-0">
                        <FloraKioskTierSvg level={tier.level} active={false} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono-hud text-[10px] font-bold text-[#9A3412] dark:text-amber-400 shrink-0">
                            Lv.{tier.level}
                          </span>
                          <span className="font-sans text-xs font-bold text-[#2D1A0E] dark:text-white truncate">
                            {tier.name}
                          </span>
                          <HelpHintPopover label={`Detail ${tier.name}`} text={tier.visualSummary} />
                        </div>
                        <div className="font-mono-hud text-[10px] font-semibold text-[#5C3D23] dark:text-neutral-400 mt-0.5">
                          {tier.unlockSummary}
                          {tier.level > 1 ? ` · ${tier.requiredValleyPoints}P` : ""}
                        </div>
                      </div>
                    </div>

                    {isCurrent ? (
                      <span className="shrink-0 px-2.5 py-1 rounded-[6px] bg-[#FFF3DE] border-2 border-[#E86A17] shadow-[0_2px_0_#9A3D08] font-sans text-[10px] font-bold uppercase text-[#B84D0D]">
                        Aktif
                      </span>
                    ) : isUnlocked ? (
                      <span className="ui-plaque-done shrink-0 px-2.5 py-1 rounded-[6px] font-sans text-[10px] font-bold uppercase">
                        Terbuka
                      </span>
                    ) : isNext ? (
                      floraEval.hasEnoughValleyPoints ? (
                        <button
                          type="button"
                          disabled={!floraEval.hasEnoughCoins}
                          onClick={handleUpgradeFlora}
                          className={`rpg-slot shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[7px] font-sans text-[10px] font-bold uppercase ${
                            floraEval.hasEnoughCoins
                              ? "bg-[#E86A17] hover:bg-[#D85E10] text-white border-2 border-[#3B2314] shadow-[inset_0_2px_0_rgba(255,255,255,0.28),0_2px_0_#241409] cursor-pointer"
                              : "ui-plaque-muted cursor-not-allowed"
                          }`}
                        >
                          <RpgCoinIcon size={11} />
                          <span>{tier.coinCost}</span>
                        </button>
                      ) : (
                        <span className="ui-plaque-locked shrink-0 px-2.5 py-1 rounded-[6px] font-mono-hud text-[10px] font-bold">
                          -{floraEval.missingValleyPoints}P
                        </span>
                      )
                    ) : (
                      <span className="ui-plaque-locked shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] font-sans text-[10px] font-bold">
                        <RpgLockIcon size={11} />
                        <span>Lv.{tier.level - 1}</span>
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          ) : cropEntries.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-[8px] bg-[#EFE4CE] dark:bg-[#141210] border-2 border-[#3B2314]/50 dark:border-[#4A3628]">
                <CropIllustration seedId="garlic" variant="crop" size={28} className="opacity-50" />
              </div>
              <p className="text-xs font-semibold text-[#6B4F37] dark:text-neutral-400">
                Belum ada hasil panen.
              </p>
            </div>
          ) : (
            <>
              {cropEntries.length > 1 && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      const earned = sellAllCrops();
                      triggerSaleFeedback(earned);
                    }}
                    className="rpg-slot inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[7px] bg-[#E8B143] hover:bg-[#DBA132] text-[#2D1A0E] border-2 border-[#3B2314] shadow-[inset_0_2px_0_rgba(255,255,255,0.35),0_2px_0_#241409] font-sans text-[11px] font-bold uppercase cursor-pointer"
                  >
                    <RpgCoinIcon size={13} />
                    <span>Jual Semua</span>
                  </button>
                </div>
              )}

              {cropEntries.map((entry) => {
                const seed = getSeedById(entry.seedId);
                if (!seed) return null;
                const mut = MUTATION_CATALOG[entry.mutation];
                const unitPrice = calculateCropSellPrice(seed, entry.mutation);

                return (
                  <div
                    key={entry.key}
                    className="ui-shelf-card px-2.5 py-2 rounded-[8px] border-2 border-[#3B2314] dark:border-[#4A3628] bg-[#FFF9ED] dark:bg-[#1C1917] shadow-[inset_0_2px_0_#FFFFFF,0_3px_0_#241409] flex items-center justify-between gap-2.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="w-11 h-11 rounded-[7px] border-2 border-[#3B2314]/80 dark:border-[#4A3628] shrink-0 flex items-center justify-center"
                        style={{ backgroundColor: `${seed.cropColor}1F` }}
                      >
                        <CropIllustration
                          seedId={seed.id}
                          variant="crop"
                          mutation={entry.mutation}
                          size={30}
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-sans text-[13px] font-bold text-[#2D1A0E] dark:text-white truncate leading-tight">
                            {seed.cropName}
                          </span>
                          <span className="font-mono-hud text-[10px] font-bold text-[#6B4F37] dark:text-neutral-400 shrink-0">
                            ×{entry.count}
                          </span>
                        </div>
                        <div className="font-mono-hud text-[11px] font-semibold text-[#6B4F37] dark:text-neutral-400 flex items-center gap-1.5 mt-0.5 leading-none">
                          {entry.mutation !== "normal" && (
                            <>
                              <span className="text-[#A6651A] dark:text-amber-400 font-bold">
                                {mut.label}
                              </span>
                              <span aria-hidden="true">·</span>
                            </>
                          )}
                          <span>{unitPrice} koin</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => feedCropToJuro(entry.key)}
                        className="rpg-slot h-[34px] px-2.5 rounded-[7px] bg-[#E86A17] hover:bg-[#D85E10] text-white border-2 border-[#3B2314] shadow-[inset_0_2px_0_rgba(255,255,255,0.28),0_2px_0_#241409] font-sans text-[11px] font-bold uppercase cursor-pointer"
                      >
                        Makan
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const earned = sellCrop(entry.key, 1);
                          triggerSaleFeedback(earned);
                        }}
                        className="rpg-slot h-[34px] inline-flex items-center gap-1 px-2.5 rounded-[7px] bg-[#267347] hover:bg-[#1E5C38] text-white border-2 border-[#3B2314] shadow-[inset_0_2px_0_rgba(255,255,255,0.24),0_2px_0_#241409] font-sans text-[11px] font-bold uppercase cursor-pointer"
                      >
                        <RpgCoinIcon size={12} />
                        <span>Jual</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </>
          )}
        </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== "undefined"
    ? createPortal(modalContent, document.body)
    : modalContent;
};
