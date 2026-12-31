import React from "react";
import {
  RpgCheckIcon,
  RpgCloseIcon,
  RpgCoinIcon,
  RpgGemIcon,
  RpgResetIcon,
} from "../ui/JuroRpgIcons";
import type { FishSpecies } from "../../engine/fishing/fishCatalog";
import type { FishingRewardSummary } from "../../engine/fishing/fishingPhysics";
import { RarityStars } from "../ui/RarityStars";
import { HelpHintPopover } from "../ui/HelpHintPopover";
import { FishIllustration } from "./FishIllustration";
import { DiamondGemSvg, TreasureChestSvg } from "./FishingStageArt";

export interface FishingCaughtCardProps {
  activeFish: FishSpecies;
  caughtWeight: number;
  isNewRecord: boolean;
  lastRewards: FishingRewardSummary | null;
  soldCurrentCatch: boolean;
  unlockedRewardSkinName: string | null;
  onFishAgain: () => void;
  onSellFish: () => void;
  onClose: () => void;
}

export const FishingCaughtCard: React.FC<FishingCaughtCardProps> = ({
  activeFish,
  caughtWeight,
  isNewRecord,
  lastRewards,
  soldCurrentCatch,
  unlockedRewardSkinName,
  onFishAgain,
  onSellFish,
  onClose,
}) => (
  <div className="h-full w-full flex items-center justify-center p-2.5 sm:p-4 pointer-events-none animate-fade-in">
    <div
      onPointerDown={(e) => e.stopPropagation()}
      className="ui-wood-shell pointer-events-auto w-full max-w-[330px] max-h-[calc(100dvh-1.5rem)] overflow-y-auto rounded-[12px] p-1.5 animate-scale-up"
    >
      <div className="ui-parchment-well rounded-[9px] p-3.5 sm:p-4 flex flex-col items-center text-center gap-2.5 sm:gap-3">
        <div className="flex items-center gap-2">
          <RarityStars rarity={activeFish.rarity} size="md" />
          {isNewRecord && (
            <span className="animate-ui-stamp font-sans text-[11px] font-bold uppercase text-juro-orange">
              Rekor Baru
            </span>
          )}
        </div>

        <div>
          <FishIllustration fishId={activeFish.id} size={58} />
        </div>

        <div className="space-y-1">
          <h3 className="font-sans text-sm font-bold text-[#2E241D] dark:text-white">
            {activeFish.name}
          </h3>
          <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 font-mono-hud text-xs font-bold tabular-nums">
            <span className="text-[#2473A8] dark:text-sky-400">
              {caughtWeight.toFixed(1)} kg
            </span>
            <span className="text-[#A89A8D]" aria-hidden="true">
              ·
            </span>
            <span className="inline-flex items-center gap-1 text-[#A6651A] dark:text-amber-400">
              <RpgCoinIcon size={13} />
              {activeFish.sellPrice}
            </span>
            {lastRewards && (
              <>
                <span className="text-[#A89A8D]" aria-hidden="true">
                  ·
                </span>
                <span className="text-[#276E4A] dark:text-emerald-400">
                  +{lastRewards.totalXp} XP
                </span>
              </>
            )}
          </div>

          {lastRewards && lastRewards.perfectBonusXp > 0 && (
            <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-[11px] font-semibold text-[#6B5A4D] dark:text-neutral-400">
              <span className="text-[#276E4A] dark:text-emerald-400">Sempurna</span>
            </div>
          )}
        </div>

        {lastRewards?.treasureLoot && (
          <div className="w-full pt-2 border-t-2 border-[#3B2314]/20 dark:border-[#2F2925] flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs font-bold text-[#2B190E] dark:text-neutral-100">
            <TreasureChestSvg size={18} captured />
            <span className="font-mono-hud text-[#A6651A] dark:text-amber-400">
              +{lastRewards.treasureLoot.coins} koin
            </span>
            <span className="inline-flex items-center gap-1 font-mono-hud text-[#6E48A3] dark:text-purple-300">
              · <RpgGemIcon size={13} /> +{lastRewards.treasureLoot.crystalReward.amount}{" "}
              {lastRewards.treasureLoot.crystalReward.label}
            </span>
            {lastRewards.treasureLoot.diamondAwarded && (
              <span className="inline-flex items-center gap-1 font-mono-hud text-[#2473A8] dark:text-sky-400">
                · <DiamondGemSvg size={14} /> +1 Berlian
              </span>
            )}
          </div>
        )}

        {unlockedRewardSkinName && (
          <div className="w-full pt-2 border-t border-[#E0702B]/35 text-center">
            <p className="font-sans text-[11px] font-bold text-[#D46522]">
              Skin Baru: {unlockedRewardSkinName}
            </p>
          </div>
        )}

        <div className="w-full grid grid-cols-3 gap-2.5 pt-1">
          <button
            type="button"
            aria-label="Memancing lagi"
            title="Memancing lagi"
            onClick={onFishAgain}
            className="console-btn-bevel min-h-[34px] inline-flex items-center justify-center py-1.5 px-2 rounded-[7px] bg-[#E86A17] hover:bg-[#D85E10] text-white border border-[#3B2314]/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_1.5px_0_rgba(36,20,9,0.42)] cursor-pointer"
          >
            <RpgResetIcon size={15} />
          </button>
          <button
            type="button"
            aria-label={soldCurrentCatch ? "Ikan terjual" : "Jual ikan"}
            title={soldCurrentCatch ? "Terjual" : "Jual ikan"}
            disabled={soldCurrentCatch}
            onClick={onSellFish}
            className={`console-btn-bevel min-h-[34px] inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-[7px] font-mono-hud text-xs font-extrabold ${
              soldCurrentCatch
                ? "ui-plaque-done cursor-not-allowed"
                : "bg-[#267347] hover:bg-[#1E5C38] text-white border border-[#3B2314]/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.24),0_1.5px_0_rgba(36,20,9,0.42)] cursor-pointer"
            }`}
          >
            {soldCurrentCatch ? (
              <RpgCheckIcon size={15} />
            ) : (
              <>
                <RpgCoinIcon size={13} />
                <span>+{activeFish.sellPrice}</span>
              </>
            )}
          </button>
          <button
            type="button"
            aria-label="Selesai memancing"
            title="Selesai"
            onClick={onClose}
            className="console-btn-bevel min-h-[34px] inline-flex items-center justify-center py-1.5 px-2 rounded-[7px] bg-[#EFE4CE] hover:bg-[#E5D6B8] dark:bg-[#1C1917] text-[#2D1A0E] dark:text-white border border-[#3B2314]/65 shadow-[inset_0_1px_0_#FFFFFF,0_1.5px_0_rgba(36,20,9,0.4)] cursor-pointer"
          >
            <RpgCloseIcon size={14} />
          </button>
        </div>
      </div>
    </div>
  </div>
);

export interface FishingMissedCardProps {
  missReason: "early" | "late" | "escaped";
  onRetry: () => void;
  onClose: () => void;
}

export const FishingMissedCard: React.FC<FishingMissedCardProps> = ({
  missReason,
  onRetry,
  onClose,
}) => {
  const missTitle =
    missReason === "early"
      ? "Terlalu Cepat"
      : missReason === "late"
      ? "Terlambat Menarik"
      : "Ikan Terlepas";

  const missSubtitle =
    missReason === "early"
      ? "Tunggu riak kuat dan tanda seru sebelum menarik."
      : missReason === "late"
      ? "Segera ketuk layar begitu tanda seru muncul."
      : "Jaga ikan tetap di dalam bar hijau sampai penuh.";

  return (
    <div className="h-full w-full flex items-center justify-center p-3 sm:p-4 pointer-events-none animate-fade-in">
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="ui-wood-shell pointer-events-auto w-full max-w-[270px] max-h-[calc(100dvh-1.5rem)] overflow-y-auto rounded-[12px] p-1.5 animate-scale-up"
      >
        <div className="ui-parchment-well rounded-[8px] p-3.5 flex flex-col items-center text-center gap-3">
          <div className="flex items-center justify-center gap-1.5">
            <h3 className="font-sans text-xs font-extrabold uppercase text-[#9E2B30] dark:text-rose-300">
              {missTitle}
            </h3>
            <HelpHintPopover label={`Petunjuk ${missTitle}`} text={missSubtitle} align="center" />
          </div>
          <div className="w-full grid grid-cols-2 gap-2.5">
            <button
              type="button"
              aria-label="Lempar ulang"
              title="Lempar ulang"
              onClick={onRetry}
              className="console-btn-bevel min-h-[34px] inline-flex items-center justify-center py-1.5 px-3 rounded-[7px] bg-[#E86A17] hover:bg-[#D85E10] text-white border border-[#3B2314]/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_1.5px_0_rgba(36,20,9,0.42)] cursor-pointer"
            >
              <RpgResetIcon size={15} />
            </button>
            <button
              type="button"
              aria-label="Tutup"
              title="Tutup"
              onClick={onClose}
              className="console-btn-bevel min-h-[34px] inline-flex items-center justify-center py-1.5 px-3 rounded-[7px] bg-[#EFE4CE] hover:bg-[#E5D6B8] dark:bg-[#1C1917] text-[#2D1A0E] dark:text-white border border-[#3B2314]/65 shadow-[inset_0_1px_0_#FFFFFF,0_1.5px_0_rgba(36,20,9,0.4)] cursor-pointer"
            >
              <RpgCloseIcon size={14} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
