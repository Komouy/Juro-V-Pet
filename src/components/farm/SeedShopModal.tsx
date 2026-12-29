import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { RpgClockIcon, RpgCloseIcon, RpgCoinIcon } from "../ui/JuroRpgIcons";
import { CoinGainBadge, type CoinGainEvent } from "../ui/CoinGainBadge";
import { CropIllustration } from "./CropIllustration";
import {
  MUTATION_CATALOG,
  SEED_CATALOG,
  getSeedById,
  type SeedId,
} from "../../data/farmCatalog";
import { calculateCropSellPrice } from "../../domain/farm/farmRules";
import { getNextRefreshMs } from "../../domain/farm/seedStockEngine";
import { getLocalDateKey } from "../../domain/pet/circadianSchedule";
import {
  evaluateFloraRequestStock,
  getFloraDailyDialogue,
  getFloraDailyRequest,
} from "../../domain/social/npcDailyEngine";
import { fulfillFloraDailyRequest } from "../../application/useCases/socialRitualUseCases";
import { useFarmStore } from "../../stores/farmStore";
import { useGameStore } from "../../stores/gameStore";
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

/**
 * Bibi Flora's rotating seed shop & crop exchange modal (Grow A Garden style 5-minute restock).
 */
export const SeedShopModal: React.FC<SeedShopModalProps> = ({ isOpen, onClose }) => {
  const coins = useGameStore((s) => s.coins);
  const seedInventory = useFarmStore((s) => s.seedInventory);
  const cropInventory = useFarmStore((s) => s.cropInventory);
  const refreshStockIfNeeded = useFarmStore((s) => s.refreshStockIfNeeded);
  const getAvailableNpcStock = useFarmStore((s) => s.getAvailableNpcStock);
  const buySeed = useFarmStore((s) => s.buySeed);
  const sellCrop = useFarmStore((s) => s.sellCrop);
  const sellAllCrops = useFarmStore((s) => s.sellAllCrops);
  const feedCropToJuro = useFarmStore((s) => s.feedCropToJuro);
  const completedNpcRequests = useSocialRitualStore((s) => s.completedNpcRequests);

  const [activeTab, setActiveTab] = useState<"seeds" | "crops">("seeds");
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
  const floraRequest = getFloraDailyRequest(dateKey);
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

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Kios Benih Bibi Flora"
      className="fixed inset-0 z-[120] flex items-center justify-center p-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:p-4 bg-black/55 select-none animate-fade-in"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={() => {
        soundEffects.playDismiss();
        onClose();
      }}
    >
      <div
        className="ui-wood-shell w-full max-w-md rounded-[16px] flex flex-col max-h-[min(86dvh,calc(100dvh-2rem))] overflow-hidden animate-scale-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div aria-hidden="true" className="ui-awning-flora h-2.5 w-full shrink-0" />
        <header className="ui-wood-header px-4 py-3 flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <h2 className="font-sans text-sm font-bold uppercase tracking-wide text-[#FFFBEB] leading-tight">
              Bibi Flora
            </h2>
            <div className="inline-flex items-center gap-1 font-mono-hud text-[11px] font-medium text-[#FDE68A] mt-0.5">
              <RpgClockIcon size={12} />
              <span>Restok {formatCountdown(refreshMs)}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`relative h-[34px] inline-flex items-center gap-1.5 px-3 rounded-full bg-[#3E2411] dark:bg-[#09090B] border-2 border-[#D97706] shadow-[0_2px_0_#241409] font-mono-hud text-xs font-bold leading-none transition-transform ${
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
              className="rpg-slot w-[34px] h-[34px] rounded-[7px] border-2 border-[#3E2411] dark:border-[#232328] bg-[#FDFBF7] dark:bg-[#121216] text-[#3E2411] dark:text-white shadow-[0_2px_0_#3E2411] inline-flex items-center justify-center cursor-pointer"
              aria-label="Tutup kios benih"
            >
              <RpgCloseIcon size={15} />
            </button>
          </div>
        </header>

        <div className="ui-parchment-well flex-1 min-h-0 flex flex-col m-2.5 rounded-[12px] overflow-hidden">
        {/* Daily Botanical Dialogue & Small Request Strip */}
        <div className="px-3.5 py-2.5 border-b-2 border-[#8B5A2B]/25 bg-[#F7F1E3] space-y-2 shrink-0">
          <div className="flex items-start gap-2.5">
            <BibiFloraPortrait />
            <p className="font-sans text-[11px] leading-snug text-[#4A2E16] flex-1">
              {floraDialogue}
            </p>
          </div>
          <div className="ui-shelf-card px-2.5 py-2 rounded-[8px] border-2 border-[#8B5A2B]/55 bg-[#FDFBF7] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-[6px] border border-[#8B5A2B]/45 bg-[#EFE9DC] flex items-center justify-center shrink-0">
                <CropIllustration seedId={floraRequest.seedId} variant="crop" size={24} />
              </div>
              <div className="min-w-0">
                <div className="font-sans text-[11px] font-bold text-[#2D1A0E] truncate">
                  {floraRequest.cropName} ×{floraRequest.qty}
                </div>
                <div className="font-mono-hud text-[10px] font-medium text-[#5C3D23] flex flex-wrap items-center gap-x-1.5 leading-tight">
                  <span className="inline-flex items-center gap-0.5 font-bold text-[#2D1A0E]">
                    <RpgCoinIcon size={10} />
                    <span>+{floraRequest.rewardCoins}</span>
                  </span>
                  <span>+{floraRequest.rewardValleyPoints}P</span>
                  <span className="truncate">+{floraRequest.bonusSeedQty} {floraRequest.bonusSeedName}</span>
                </div>
              </div>
            </div>
            {floraDone ? (
              <span className="animate-ui-stamp shrink-0 px-2 py-1 rounded-[5px] bg-[#EAE0CC] border border-[#3E2411]/55 font-sans text-[10px] font-bold uppercase text-[#3E2411]">
                Selesai
              </span>
            ) : (
              <button
                type="button"
                disabled={!floraStock.canFulfill}
                onClick={handleFulfillFloraRequest}
                className={`rpg-slot shrink-0 px-2.5 py-1.5 rounded-[6px] border-2 font-sans text-[10px] font-bold uppercase whitespace-nowrap ${
                  floraStock.canFulfill
                    ? "bg-[#15803D] text-white border-[#14532D] shadow-[0_2px_0_#14532D] cursor-pointer"
                    : "bg-[#EFE9DC] text-[#6B5744] border-[#8B5A2B]/35 cursor-not-allowed"
                }`}
              >
                {floraStock.canFulfill ? "Serahkan" : `Kurang ${floraStock.missingCount}`}
              </button>
            )}
          </div>
        </div>

        {/* Equal-width Tab Switcher */}
        <div className="px-3.5 py-2.5 border-b-2 border-[#8B5A2B]/25 dark:border-[#232328] bg-[#EAE0CC]/70 dark:bg-[#121216] grid grid-cols-2 gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              soundEffects.playClick();
              setActiveTab("seeds");
            }}
            className={`rpg-slot py-2 rounded-[7px] border-2 font-sans text-xs font-bold uppercase tracking-wide cursor-pointer ${
              activeTab === "seeds"
                ? "bg-[#15803D] text-white border-[#14532D] shadow-[0_2px_0_#14532D]"
                : "bg-[#FDFBF7] dark:bg-[#09090B] text-[#5C3D23] dark:text-neutral-300 border-[#8B5A2B]/40 dark:border-[#232328]"
            }`}
          >
            Beli Benih
          </button>
          <button
            type="button"
            onClick={() => {
              soundEffects.playClick();
              setActiveTab("crops");
            }}
            className={`rpg-slot py-2 rounded-[7px] border-2 font-sans text-xs font-bold uppercase tracking-wide cursor-pointer ${
              activeTab === "crops"
                ? "bg-juro-orange text-white border-[#3E2411] shadow-[0_2px_0_#241409]"
                : "bg-[#FDFBF7] dark:bg-[#09090B] text-[#5C3D23] dark:text-neutral-300 border-[#8B5A2B]/40 dark:border-[#232328]"
            }`}
          >
            Hasil Panen
          </button>
        </div>

        <div className="p-3 sm:p-3.5 overflow-y-auto space-y-2.5 flex-1">
          {activeTab === "seeds" ? (
            SEED_CATALOG.map((seed) => {
              const avail = stock[seed.id] ?? 0;
              const owned = seedInventory[seed.id] ?? 0;
              const canBuy = avail > 0 && coins >= seed.seedPrice;
              const shortName = seed.name.replace(/^Benih\s+/i, "");

              return (
                <div
                  key={seed.id}
                  className="ui-shelf-card px-3 py-2.5 rounded-[8px] border-2 border-[#8B5A2B]/65 dark:border-[#232328] bg-[#FDFBF7] dark:bg-[#09090B] shadow-[0_2px_0_#3E2411] flex items-center justify-between gap-3 group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-11 h-11 rounded-[8px] border-2 border-charcoal/80 dark:border-[#232328] shrink-0 flex items-center justify-center"
                      style={{ backgroundColor: `${seed.cropColor}1F` }}
                    >
                      <CropIllustration seedId={seed.id} variant="seed" size={32} />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-sans text-[13px] font-bold text-charcoal dark:text-white truncate leading-tight">
                          {shortName}
                        </span>
                        {owned > 0 && (
                          <span className="font-mono-hud text-[11px] font-bold text-neutral-500 dark:text-neutral-400 shrink-0">
                            ×{owned}
                          </span>
                        )}
                      </div>
                      <div className="font-mono-hud text-[11px] font-medium text-neutral-500 dark:text-neutral-400 flex items-center gap-1.5 mt-1 leading-none">
                        <span>{formatReadableDuration(seed.growDurationMs)}</span>
                        <span aria-hidden="true">·</span>
                        <span>Stok {avail}</span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!canBuy}
                    onClick={() => handleBuy(seed.id)}
                    className={`rpg-slot shrink-0 min-w-[78px] h-[36px] inline-flex items-center justify-center gap-1.5 px-3 rounded-[6px] border-2 font-sans text-xs font-bold uppercase leading-none ${
                      canBuy
                        ? "bg-juro-orange text-white border-charcoal shadow-[0_2px_0_#18181B] cursor-pointer"
                        : "bg-[#EFE9DC] dark:bg-[#121216] text-neutral-400 border-charcoal/25 dark:border-[#232328] cursor-not-allowed"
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
                </div>
              );
            })
          ) : cropEntries.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-[10px] bg-[#EFE9DC] dark:bg-[#09090B] border-2 border-dashed border-charcoal/25 dark:border-[#232328]">
                <CropIllustration seedId="strawberry" variant="crop" size={28} className="opacity-45" />
              </div>
              <p className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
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
                    className="rpg-slot inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] bg-amber-400 text-charcoal border-2 border-charcoal shadow-[0_2px_0_#18181B] font-sans text-[11px] font-bold uppercase cursor-pointer"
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
                    className="px-3 py-2.5 rounded-[8px] border-2 border-charcoal dark:border-[#232328] bg-[#FDFBF7] dark:bg-[#09090B] shadow-[0_2px_0_#18181B] flex items-center justify-between gap-2.5"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-11 h-11 rounded-[8px] border-2 border-charcoal/80 dark:border-[#232328] shrink-0 flex items-center justify-center"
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
                          <span className="font-sans text-[13px] font-bold text-charcoal dark:text-white truncate leading-tight">
                            {seed.cropName}
                          </span>
                          <span className="font-mono-hud text-[10px] font-bold text-neutral-500 dark:text-neutral-400 shrink-0">
                            ×{entry.count}
                          </span>
                        </div>
                        <div className="font-mono-hud text-[11px] font-medium text-neutral-500 dark:text-neutral-400 flex items-center gap-1.5 mt-1 leading-none">
                          {entry.mutation !== "normal" && (
                            <>
                              <span className="text-amber-600 dark:text-amber-400 font-bold">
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
                        className="rpg-slot h-[34px] px-2.5 rounded-[6px] bg-juro-orange text-white border-2 border-charcoal shadow-[0_2px_0_#18181B] font-sans text-[11px] font-bold uppercase cursor-pointer"
                      >
                        Makan
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const earned = sellCrop(entry.key, 1);
                          triggerSaleFeedback(earned);
                        }}
                        className="rpg-slot h-[34px] inline-flex items-center gap-1 px-2.5 rounded-[6px] bg-emerald-600 text-white border-2 border-charcoal shadow-[0_2px_0_#18181B] font-sans text-[11px] font-bold uppercase cursor-pointer"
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
