import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { recordUnifiedCareAction } from "../application/useCases/careUseCases";
import { Card } from "../components/ui/Card";
import { CoinGainBadge, type CoinGainEvent } from "../components/ui/CoinGainBadge";
import { HelpHintPopover } from "../components/ui/HelpHintPopover";
import {
  RpgCloseIcon,
  RpgCoinIcon,
  RpgDiamondIcon,
  RpgLockIcon,
} from "../components/ui/JuroRpgIcons";
import { soundEffects } from "../engine/audio/soundEffects";
import { useGameStore } from "../stores/gameStore";

interface DiamondConvertPackage {
  id: string;
  diamonds: number;
  coins: number;
  bonusLabel?: string;
}

const DIAMOND_CONVERT_PACKAGES: readonly DiamondConvertPackage[] = [
  { id: "conv-1", diamonds: 1, coins: 800 },
  { id: "conv-5", diamonds: 5, coins: 4200, bonusLabel: "+200 Koin" },
  { id: "conv-15", diamonds: 15, coins: 13000, bonusLabel: "+1.000 Koin" },
];

interface TopUpBundlePreview {
  id: string;
  name: string;
  amount: number;
  note: string;
  tier: "pouch" | "chest" | "vault";
}

const TOP_UP_BUNDLES: TopUpBundlePreview[] = [
  {
    id: "bundle-pouch",
    name: "Kantung Berlian",
    amount: 10,
    note: "Paket awal",
    tier: "pouch",
  },
  {
    id: "bundle-chest",
    name: "Peti Berlian",
    amount: 35,
    note: "Bonus +5 Berlian",
    tier: "chest",
  },
  {
    id: "bundle-vault",
    name: "Brankas Lembah",
    amount: 90,
    note: "Bonus +15 Berlian",
    tier: "vault",
  },
];

const SapphireVaultEmblem: React.FC = () => (
  <svg
    viewBox="0 0 48 48"
    width={48}
    height={48}
    shapeRendering="crispEdges"
    className="shrink-0"
    aria-hidden="true"
  >
    <rect x="4" y="14" width="40" height="28" fill="#18181B" />
    <rect x="6" y="16" width="36" height="24" fill="#1E3A5F" />
    <rect x="6" y="16" width="36" height="6" fill="#2563EB" />
    <rect x="4" y="24" width="40" height="4" fill="#D97706" />
    <rect x="8" y="14" width="4" height="28" fill="#F59E0B" />
    <rect x="36" y="14" width="4" height="28" fill="#F59E0B" />
    <rect x="20" y="21" width="8" height="10" fill="#18181B" />
    <rect x="21" y="22" width="6" height="8" fill="#FDE047" />
    <polygon
      points="24,4 31,11 24,18 17,11"
      fill="#38BDF8"
      stroke="#18181B"
      strokeWidth="2"
      strokeLinejoin="round"
    />
    <polygon points="24,6 28,11 24,15 20,11" fill="#BAE6FD" />
  </svg>
);

const BundleIllustration: React.FC<{ tier: TopUpBundlePreview["tier"] }> = ({ tier }) => {
  if (tier === "pouch") {
    return (
      <svg viewBox="0 0 40 40" width={40} height={40} aria-hidden="true" className="shrink-0">
        <polygon
          points="20,6 32,16 20,34 8,16"
          fill="#38BDF8"
          stroke="#18181B"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <polygon points="20,6 27,16 20,34 13,16" fill="#7DD3FC" />
        <polygon points="20,6 24,16 16,16" fill="#E0F2FE" />
      </svg>
    );
  }

  if (tier === "chest") {
    return (
      <svg viewBox="0 0 40 40" width={40} height={40} aria-hidden="true" className="shrink-0">
        <polygon
          points="14,10 23,18 14,32 5,18"
          fill="#0284C7"
          stroke="#18181B"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <polygon points="14,10 19,18 14,32 9,18" fill="#38BDF8" />
        <polygon
          points="25,8 35,17 25,33 15,17"
          fill="#38BDF8"
          stroke="#18181B"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <polygon points="25,8 30,17 25,33 20,17" fill="#7DD3FC" />
        <polygon points="25,8 28,17 22,17" fill="#E0F2FE" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 44 40" width={44} height={40} aria-hidden="true" className="shrink-0">
      <rect x="6" y="20" width="32" height="16" rx="2" fill="#78350F" stroke="#18181B" strokeWidth="2.2" />
      <rect x="6" y="24" width="32" height="4" fill="#F59E0B" stroke="#18181B" strokeWidth="1.4" />
      <polygon
        points="14,12 20,19 14,26 8,19"
        fill="#0EA5E9"
        stroke="#18181B"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <polygon
        points="30,12 36,19 30,26 24,19"
        fill="#0EA5E9"
        stroke="#18181B"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <polygon
        points="22,5 31,14 22,25 13,14"
        fill="#38BDF8"
        stroke="#18181B"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <polygon points="22,5 26,14 22,25 18,14" fill="#7DD3FC" />
      <polygon points="22,5 25,14 19,14" fill="#E0F2FE" />
    </svg>
  );
};

export const TopUpPage: React.FC = () => {
  const navigate = useNavigate();
  const coins = useGameStore((s) => s.coins);
  const diamonds = useGameStore((s) => s.crystals.diamond ?? 0);
  const convertDiamondsToCoins = useGameStore((s) => s.convertDiamondsToCoins);
  const [coinGainPop, setCoinGainPop] = useState<CoinGainEvent | null>(null);

  const handleConvert = (pkg: DiamondConvertPackage) => {
    const ok = convertDiamondsToCoins(pkg.diamonds, pkg.coins);
    if (!ok) {
      soundEffects.playError();
      return;
    }
    soundEffects.playCash();
    setCoinGainPop((prev) => ({ amount: pkg.coins, id: (prev?.id ?? 0) + 1 }));
    recordUnifiedCareAction({
      actionType: "shop",
      fallbackLogType: "interaction",
      description: `Menukar ${pkg.diamonds} Berlian menjadi ${pkg.coins} Koin Juro.`,
      statChanges: { coins: pkg.coins },
    });
  };

  return (
    <section className="w-full space-y-4 land-short:space-y-2">
      {/* Wooden Header matching other valley expansion overlays */}
      <div className="ui-wood-header juro-page-header px-4 sm:px-6 py-3 flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-8 h-8 rounded-[7px] bg-[#0F2942] border border-[#38BDF8]/80 flex items-center justify-center shrink-0">
            <RpgDiamondIcon size={18} />
          </span>
          <h1 className="font-sans text-sm sm:text-lg font-bold uppercase text-[#FFFBEB] tracking-wide truncate">
            Top Up Berlian
          </h1>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <div className="relative inline-flex items-center gap-2 px-2.5 sm:px-3 py-1 rounded-[8px] bg-[#3B2314] border border-[#D97706]/80 shadow-[0_1.5px_0_rgba(36,20,9,0.45)] font-mono-hud text-xs sm:text-sm font-bold text-[#FEF3C7]">
            <CoinGainBadge event={coinGainPop} />
            <span className="inline-flex items-center gap-1" title="Koin">
              <RpgCoinIcon size={14} />
              <span>{coins}</span>
            </span>
            <span className="w-px h-3.5 bg-[#D97706]/50" aria-hidden="true" />
            <span className="inline-flex items-center gap-1 text-sky-300" title="Berlian">
              <RpgDiamondIcon size={14} />
              <span>{diamonds}</span>
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              soundEffects.playDismiss();
              navigate("/");
            }}
            className="rpg-slot w-8 h-8 rounded-[7px] border border-[#3B2314]/75 bg-[#FFF9ED] shadow-[inset_0_1px_0_#FFFFFF,0_1.5px_0_rgba(36,20,9,0.4)] inline-flex items-center justify-center text-[#2B190E] hover:bg-[#FFF0D8] hover:text-[#C85310] cursor-pointer"
            aria-label="Tutup dan kembali ke Home"
            title="Kembali ke Home"
          >
            <RpgCloseIcon size={15} />
          </button>
        </div>
      </div>

      <div className="juro-page-body px-4 sm:px-6 pb-5 space-y-4">
        {/* Coming Soon Banner */}
        <Card variant="warm" shadowOffset="sm" className="p-4 land-short:p-2.5">
          <div className="flex items-center gap-3.5 land-short:gap-2.5">
            <div className="w-12 h-12 land-short:w-9 land-short:h-9 rounded-[8px] bg-[#E8F1F8] border border-[#3B2314]/75 shadow-[inset_0_1px_0_#FFFFFF,0_1.5px_0_rgba(36,20,9,0.4)] flex items-center justify-center shrink-0">
              <SapphireVaultEmblem />
            </div>
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="font-sans text-sm sm:text-base land-short:text-xs font-bold text-[#2B190E]">
                Top Up Segera Hadir
              </h2>
              <HelpHintPopover
                label="Info Top Up Berlian"
                text="Sistem pembelian Berlian resmi sedang dipersiapkan. Selagi menunggu, kumpulkan Berlian gratis melalui aktivitas di Lembah Juro."
              />
            </div>
          </div>
        </Card>

        {/* Preview Diamond Bundles */}
        <div className="space-y-2.5 land-short:space-y-1.5">
          <div className="border-b border-[#3B2314]/20 pb-2 land-short:pb-1">
            <h2 className="font-sans text-xs sm:text-sm land-short:text-[11px] font-bold uppercase text-[#2B190E]">
              Paket Berlian
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 land-short:grid-cols-3 gap-3.5 land-short:gap-2">
            {TOP_UP_BUNDLES.map((bundle) => (
              <Card
                key={bundle.id}
                shadowOffset="sm"
                className="ui-shelf-card p-4 land-short:p-2.5 flex flex-col justify-between gap-3.5 land-short:gap-2"
              >
                <div className="flex flex-col items-center text-center gap-2.5 land-short:gap-1.5">
                  <div className="w-14 h-14 land-short:w-10 land-short:h-10 rounded-[8px] bg-[#E8F1F8] border border-[#3B2314]/75 shadow-[inset_0_1px_0_#FFFFFF,0_1.5px_0_rgba(36,20,9,0.4)] flex items-center justify-center">
                    <BundleIllustration tier={bundle.tier} />
                  </div>
                  <div className="space-y-1">
                    <h3 className="font-sans text-sm land-short:text-xs font-bold text-[#2B190E]">
                      {bundle.name}
                    </h3>
                    <div className="inline-flex items-center justify-center gap-1.5 font-mono-hud text-sm land-short:text-xs font-bold text-sky-700">
                      <RpgDiamondIcon size={15} />
                      <span>{bundle.amount} Berlian</span>
                    </div>
                    <p className="font-sans text-xs land-short:text-[11px] text-[#6B5A4D]">
                      {bundle.note}
                    </p>
                  </div>
                </div>

                <div className="pt-2.5 land-short:pt-1.5 border-t border-[#3B2314]/20">
                  <span className="ui-plaque-locked w-full min-h-[34px] land-short:min-h-[28px] inline-flex items-center justify-center gap-1.5 px-3 py-1 rounded-[7px] font-sans text-[11px] font-bold uppercase select-none">
                    <RpgLockIcon size={12} />
                    <span>Segera Hadir</span>
                  </span>
                </div>
              </Card>
            ))}
          </div>
        </div>

        {/* Tukar Berlian ke Koin (paling bawah, di bawah border Paket Berlian) */}
        <div className="space-y-2.5 land-short:space-y-1.5">
          <div className="flex items-center justify-between gap-2 border-b border-[#3B2314]/20 pb-2 land-short:pb-1">
            <div className="flex items-center gap-2">
              <h2 className="font-sans text-xs sm:text-sm land-short:text-[11px] font-bold uppercase text-[#2B190E]">
                Tukar Berlian ke Koin
              </h2>
              <HelpHintPopover
                label="Info Tukar Berlian"
                text="Ubah Berlian yang Anda miliki menjadi Koin Juro secara langsung untuk kebutuhan belanja, kebun, atau renovasi."
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 land-short:grid-cols-3 gap-3 land-short:gap-2">
            {DIAMOND_CONVERT_PACKAGES.map((pkg) => {
              const affordable = diamonds >= pkg.diamonds;
              return (
                <Card
                  key={pkg.id}
                  shadowOffset="sm"
                  className="ui-shelf-card p-3.5 land-short:p-2.5 flex flex-col justify-between gap-3 land-short:gap-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-mono-hud text-sm land-short:text-xs font-bold text-sky-700">
                      <RpgDiamondIcon size={15} />
                      <span>{pkg.diamonds}</span>
                    </span>
                    <span className="font-sans text-xs font-bold text-[#7C5A3C]" aria-hidden="true">
                      →
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-mono-hud text-sm land-short:text-xs font-bold text-[#B45309]">
                      <RpgCoinIcon size={15} />
                      <span>{pkg.coins.toLocaleString("id-ID")}</span>
                    </span>
                  </div>

                  {pkg.bonusLabel ? (
                    <span className="self-start px-2 py-0.5 rounded-[6px] bg-[#FEF3C7] border border-[#D97706]/50 font-sans text-[10px] font-bold text-[#92400E]">
                      {pkg.bonusLabel}
                    </span>
                  ) : (
                    <span className="h-[18px]" aria-hidden="true" />
                  )}

                  <button
                    type="button"
                    disabled={!affordable}
                    onClick={() => handleConvert(pkg)}
                    className={`w-full min-h-[34px] land-short:min-h-[28px] inline-flex items-center justify-center gap-1.5 px-3 py-1 rounded-[7px] font-sans text-xs land-short:text-[11px] font-bold uppercase transition-colors ${
                      affordable
                        ? "bg-[#E86A17] hover:bg-[#D85E10] text-[#FFFBEB] border border-[#3B2314]/80 shadow-[0_1.5px_0_rgba(36,20,9,0.45)] cursor-pointer active:translate-y-[1px]"
                        : "bg-[#EFE6D4] text-[#8A7562] border border-[#3B2314]/30 cursor-not-allowed"
                    }`}
                  >
                    {affordable ? (
                      <>
                        <RpgDiamondIcon size={12} />
                        <span>Tukar</span>
                      </>
                    ) : (
                      <span>-</span>
                    )}
                  </button>
                </Card>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
