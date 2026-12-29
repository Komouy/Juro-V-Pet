import React from "react";
import { useNavigate } from "react-router-dom";
import { Card } from "../components/ui/Card";
import {
  RpgCloseIcon,
  RpgCoinIcon,
  RpgDiamondIcon,
  RpgLockIcon,
} from "../components/ui/JuroRpgIcons";
import { soundEffects } from "../engine/audio/soundEffects";
import { useGameStore } from "../stores/gameStore";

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
    note: "Paket awal praktis",
    tier: "pouch",
  },
  {
    id: "bundle-chest",
    name: "Peti Berlian",
    amount: 35,
    note: "Termasuk bonus 5 Berlian",
    tier: "chest",
  },
  {
    id: "bundle-vault",
    name: "Brankas Lembah",
    amount: 90,
    note: "Termasuk bonus 15 Berlian",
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

  return (
    <section className="w-full space-y-4">
      {/* Wooden Header matching other valley expansion overlays */}
      <div className="ui-wood-header px-4 sm:px-6 py-3 flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-8 h-8 rounded-[7px] bg-[#0F2942] border-2 border-[#38BDF8] flex items-center justify-center shrink-0">
            <RpgDiamondIcon size={18} />
          </span>
          <h1 className="font-sans text-sm sm:text-lg font-bold uppercase text-[#FFFBEB] tracking-wide truncate">
            Top Up Berlian
          </h1>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <div className="inline-flex items-center gap-2 px-2.5 sm:px-3 py-1 rounded-full bg-[#3E2411] dark:bg-[#09090B] border-2 border-[#D97706] shadow-[0_2px_0_#241409] font-mono-hud text-xs sm:text-sm font-bold text-[#FEF3C7]">
            <span className="inline-flex items-center gap-1" title="Koin">
              <RpgCoinIcon size={14} />
              <span>{coins}</span>
            </span>
            <span className="w-0.5 h-3.5 bg-[#D97706]/50" aria-hidden="true" />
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
            className="rpg-slot w-8 h-8 rounded-[7px] border-2 border-[#3E2411] dark:border-[#232328] bg-[#FDFBF7] dark:bg-[#09090B] shadow-[0_2px_0_#3E2411] inline-flex items-center justify-center text-[#3E2411] hover:text-juro-orange dark:text-neutral-200 cursor-pointer"
            aria-label="Tutup dan kembali ke Home"
            title="Kembali ke Home"
          >
            <RpgCloseIcon size={15} />
          </button>
        </div>
      </div>

      <div className="px-4 sm:px-6 pb-5 space-y-4">
        {/* Coming Soon Banner */}
        <Card variant="warm" shadowOffset="sm" className="p-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3.5">
            <div className="animate-ui-bob w-14 h-14 rounded-[10px] bg-[#0F2942] border-2 border-[#38BDF8] shadow-[0_3px_0_#1E3A5F] flex items-center justify-center shrink-0">
              <SapphireVaultEmblem />
            </div>
            <div className="space-y-1 min-w-0">
              <h2 className="font-sans text-sm sm:text-base font-bold uppercase text-[#2D1A0E] dark:text-white">
                Layanan Top Up Resmi Segera Hadir
              </h2>
              <p className="font-sans text-xs sm:text-sm text-[#5C3D23] dark:text-neutral-300 leading-relaxed">
                Sistem pembelian Berlian resmi sedang dipersiapkan. Selagi menunggu, kumpulkan Berlian gratis melalui aktivitas di Lembah Juro.
              </p>
            </div>
          </div>
        </Card>

        {/* Preview Diamond Bundles */}
        <div className="space-y-2.5">
          <div className="border-b-2 border-[#8B5A2B]/25 dark:border-[#232328] pb-2">
            <h2 className="font-sans text-xs sm:text-sm font-bold uppercase text-[#2D1A0E] dark:text-white">
              Pratinjau Paket Berlian
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            {TOP_UP_BUNDLES.map((bundle) => (
              <Card
                key={bundle.id}
                shadowOffset="sm"
                className="ui-shelf-card p-4 flex flex-col justify-between gap-3.5"
              >
                <div className="flex flex-col items-center text-center gap-2.5">
                  <div className="w-16 h-16 rounded-[10px] bg-[#0F2942]/10 dark:bg-[#0F2942]/50 border-2 border-[#38BDF8]/70 shadow-[inset_0_2px_0_rgba(255,255,255,0.5)] flex items-center justify-center">
                    <BundleIllustration tier={bundle.tier} />
                  </div>
                  <div className="space-y-1">
                    <h3 className="font-sans text-sm font-bold text-[#2D1A0E] dark:text-white">
                      {bundle.name}
                    </h3>
                    <div className="inline-flex items-center justify-center gap-1.5 font-mono-hud text-sm font-bold text-sky-700 dark:text-sky-300">
                      <RpgDiamondIcon size={15} />
                      <span>{bundle.amount} Berlian</span>
                    </div>
                    <p className="font-sans text-xs text-[#5C3D23] dark:text-neutral-400">
                      {bundle.note}
                    </p>
                  </div>
                </div>

                <div className="pt-2.5 border-t-2 border-[#8B5A2B]/20 dark:border-[#232328]">
                  <span className="animate-ui-stamp w-full min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-[6px] bg-[#EFE9DC] dark:bg-[#1A1C23] border-2 border-[#3E2411]/45 dark:border-[#3F424E] font-sans text-[11px] font-bold uppercase text-[#5C3D23] dark:text-neutral-300 select-none">
                    <RpgLockIcon size={12} />
                    <span>Segera Hadir</span>
                  </span>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
