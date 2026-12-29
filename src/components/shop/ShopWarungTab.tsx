import React from "react";
import { Card } from "../ui/Card";
import {
  RpgCoinIcon,
  RpgLockIcon,
  RpgQuestScrollIcon,
} from "../ui/JuroRpgIcons";
import {
  WARUNG_UPGRADE_TIERS,
  type WarungLevel,
} from "../../data/warungUpgradeCatalog";
import { evaluateWarungUpgrade } from "../../domain/economy/warungUpgrades";
import { getValleyRankInfo } from "../../domain/economy/valleyOrders";
import { HelpHintPopover } from "../ui/HelpHintPopover";
import { PriceKeycapButton, ShopStatusStamp } from "./ShopPrimitives";

export interface ShopWarungTabProps {
  coins: number;
  warungLevel: WarungLevel;
  valleyPoints: number;
  onUpgradeWarung: () => void;
}

const WarungTierSvg: React.FC<{ level: WarungLevel; active: boolean }> = ({ level, active }) => (
  <svg
    viewBox="0 0 48 48"
    width={42}
    height={42}
    aria-hidden="true"
    className={`shrink-0 ${active ? "animate-ui-bob" : ""}`}
  >
    {/* Roof spire for Lv.4 */}
    {level >= 4 && (
      <g>
        <rect x="23" y="3" width="2" height="5" fill="#D97706" />
        <polygon
          points="24,1 27,5 24,8 21,5"
          fill="#FACC15"
          stroke="#18181B"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
      </g>
    )}
    {/* Pitched roof */}
    <polygon
      points="6,19 24,8 42,19"
      fill={level >= 3 ? "#B91C1C" : "#C2410C"}
      stroke="#18181B"
      strokeWidth="2"
      strokeLinejoin="round"
    />
    {/* Main walls */}
    <rect
      x="10"
      y="19"
      width="28"
      height="21"
      fill="#FDFBF7"
      stroke="#18181B"
      strokeWidth="2"
    />
    {/* Counter window */}
    <rect x="15" y="24" width="18" height="9" fill="#5C361E" stroke="#18181B" strokeWidth="1.6" />
    {/* Awning stripes */}
    <rect
      x="11"
      y="19"
      width="26"
      height="5"
      fill={level >= 3 ? "#EAB308" : "#EA580C"}
      stroke="#18181B"
      strokeWidth="1.4"
    />
    <rect x="15" y="19" width="4" height="5" fill="#FDFBF7" />
    <rect x="23" y="19" width="4" height="5" fill="#FDFBF7" />
    <rect x="31" y="19" width="4" height="5" fill="#FDFBF7" />
    {/* Lv.2 planter & hanging lanterns */}
    {level >= 2 && (
      <g>
        <rect x="6" y="35" width="7" height="5" fill="#8B5A2B" stroke="#18181B" strokeWidth="1.2" />
        <circle cx="9.5" cy="33" r="2.2" fill="#16A34A" />
        <circle cx="38.5" cy="33" r="2.2" fill="#16A34A" />
        <rect x="35" y="35" width="7" height="5" fill="#8B5A2B" stroke="#18181B" strokeWidth="1.2" />
        <circle cx="13" cy="26" r="1.8" fill="#FDE047" stroke="#18181B" strokeWidth="0.9" />
        <circle cx="35" cy="26" r="1.8" fill="#FDE047" stroke="#18181B" strokeWidth="0.9" />
      </g>
    )}
    {/* Lv.3 pennant bunting & barrel */}
    {level >= 3 && (
      <g>
        <polygon points="15,24 18,24 16.5,27" fill="#EA580C" />
        <polygon points="22.5,24 25.5,24 24,27" fill="#15803D" />
        <polygon points="30,24 33,24 31.5,27" fill="#EA580C" />
      </g>
    )}
    {/* Lv.4 welcome mat */}
    {level >= 4 && (
      <rect x="17" y="39" width="14" height="3" fill="#B91C1C" stroke="#FACC15" strokeWidth="1" />
    )}
    {/* Base plinth */}
    <rect x="5" y="40" width="38" height="3" fill="#A8A29E" stroke="#18181B" strokeWidth="1.6" />
  </svg>
);

export const ShopWarungTab: React.FC<ShopWarungTabProps> = ({
  coins,
  warungLevel,
  valleyPoints,
  onUpgradeWarung,
}) => {
  const evalState = evaluateWarungUpgrade(warungLevel, coins, valleyPoints);
  const rank = getValleyRankInfo(valleyPoints);
  const { currentTier, nextTier } = evalState;

  return (
    <div className="space-y-3.5">
      {/* Current Warung Status & Valley Prosperity Progress */}
      <Card variant="warm" shadowOffset="sm" className="p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-12 h-12 rounded-[8px] bg-[#FDFBF7] dark:bg-[#121216] border-2 border-[#3E2411] shadow-[0_2px_0_#241409] flex items-center justify-center shrink-0">
              <WarungTierSvg level={currentTier.level} active />
            </div>
            <div className="min-w-0">
              <h2 className="font-sans text-sm font-bold uppercase text-[#2D1A0E] dark:text-white truncate">
                Lv.{currentTier.level} · {currentTier.name}
              </h2>
              <div className="inline-flex flex-wrap items-center gap-1.5 font-mono-hud text-[11px] font-semibold text-[#5C3D23] dark:text-neutral-300 mt-0.5">
                <RpgQuestScrollIcon size={12} className="text-juro-orange shrink-0" />
                <span>{valleyPoints} Poin Lembah</span>
                <span aria-hidden="true">·</span>
                <span>{rank.currentTier.title}</span>
              </div>
            </div>
          </div>

          <div className="font-mono-hud text-[11px] font-bold text-[#2D1A0E] dark:text-neutral-100">
            {currentTier.level === 1 ? (
              <span className="text-[#6B4B32] dark:text-neutral-400">Standar Awal</span>
            ) : (
              <span>
                +{currentTier.crystalSellBonusPct}% Jual Kristal · -{currentTier.consumableDiscountPct}% Makanan &amp; Ramuan
              </span>
            )}
          </div>
        </div>

        {nextTier ? (
          <div className="space-y-1.5 pt-2.5 border-t-2 border-[#8B5A2B]/20 dark:border-[#232328]">
            <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
              <span className="font-sans uppercase text-[#2D1A0E] dark:text-neutral-200 truncate">
                Menuju {nextTier.name}
              </span>
              <span className="font-mono-hud font-bold text-juro-orange shrink-0">
                {evalState.hasEnoughValleyPoints
                  ? "Siap Renovasi"
                  : `Kurang ${evalState.missingValleyPoints} Poin Lembah`}
              </span>
            </div>
            <div
              role="progressbar"
              aria-label="Progres Poin Lembah Renovasi Warung"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={evalState.pointsProgressPct}
              className="relative w-full h-3 rounded-[4px] bg-[#DFD5C1] dark:bg-[#09090B] border-2 border-[#3E2411] overflow-hidden"
            >
              <div
                className="h-full bg-juro-orange transition-all duration-300"
                style={{ width: `${evalState.pointsProgressPct}%` }}
              />
              <span
                aria-hidden="true"
                className="ui-bar-gloss pointer-events-none absolute inset-x-0 top-0 h-1/2 opacity-55"
              />
            </div>
          </div>
        ) : (
          <div className="pt-2 border-t-2 border-[#8B5A2B]/20 dark:border-[#232328] text-xs font-semibold text-[#5C3D23] dark:text-neutral-300">
            Tingkat Maksimal
          </div>
        )}
      </Card>

      {/* 4-Tier Renovation Ledger */}
      <Card shadowOffset="sm" className="overflow-hidden p-0">
        <div className="divide-y-2 divide-[#8B5A2B]/20 dark:divide-[#232328]">
          {WARUNG_UPGRADE_TIERS.map((tier) => {
            const isCurrent = tier.level === warungLevel;
            const isUnlocked = tier.level < warungLevel;
            const isNext = tier.level === warungLevel + 1;

            return (
              <div
                key={tier.level}
                className={`px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                  isCurrent
                    ? "bg-[#FFF5E9] dark:bg-[#231B16]"
                    : "hover:bg-[#FFF5E9]/45 dark:hover:bg-[#191B22]"
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className={`w-11 h-11 rounded-[6px] border-2 flex flex-col items-center justify-center shrink-0 select-none ${
                      isCurrent
                        ? "bg-juro-orange text-white border-[#3E2411] shadow-[0_2px_0_#241409]"
                        : isUnlocked
                        ? "bg-[#EFE9DC] text-[#2D1A0E] border-[#3E2411] dark:bg-[#1A1C23] dark:text-neutral-100 dark:border-[#3F424E]"
                        : "bg-[#E5DEC9]/60 text-neutral-500 border-[#3E2411]/35 dark:bg-[#09090B] dark:border-[#232328]"
                    }`}
                  >
                    <span className="font-mono-hud text-[9px] font-bold uppercase leading-none opacity-80">
                      LV
                    </span>
                    <span className="font-mono-hud text-sm font-bold leading-tight">
                      {tier.level}
                    </span>
                  </div>

                  <div className="w-12 h-12 rounded-[7px] bg-[#EFE9DC] dark:bg-[#09090B] border-2 border-[#3E2411]/70 dark:border-[#232328] flex items-center justify-center shrink-0">
                    <WarungTierSvg level={tier.level} active={false} />
                  </div>

                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <h3 className="text-sm font-bold text-[#2D1A0E] dark:text-white truncate">
                        {tier.name}
                      </h3>
                      <HelpHintPopover label={`Detail ${tier.name}`} text={tier.visualSummary} />
                    </div>
                    {tier.level > 1 && (
                      <p className="font-mono-hud text-[11px] font-bold text-juro-orange">
                        +{tier.crystalSellBonusPct}% Kristal · -{tier.consumableDiscountPct}% Diskon · {tier.requiredValleyPoints}P
                      </p>
                    )}
                  </div>
                </div>

                <div className="pt-2.5 border-t-2 border-[#8B5A2B]/15 dark:border-[#232328] sm:pt-0 sm:border-t-0 flex items-center justify-end shrink-0 w-full sm:w-auto">
                  {isCurrent ? (
                    <ShopStatusStamp label="Aktif" tone="accent" className="w-full sm:w-auto animate-ui-stamp" />
                  ) : isUnlocked ? (
                    <ShopStatusStamp label="Terpasang" tone="good" className="w-full sm:w-auto" />
                  ) : isNext ? (
                    !evalState.hasEnoughValleyPoints ? (
                      <ShopStatusStamp
                        label={`Kurang ${evalState.missingValleyPoints} Poin`}
                        icon={RpgLockIcon}
                        tone="neutral"
                        className="w-full sm:w-auto"
                      />
                    ) : (
                      <PriceKeycapButton
                        label="Renovasi"
                        priceText={`${tier.coinCost}`}
                        icon={RpgCoinIcon}
                        disabled={!evalState.hasEnoughCoins}
                        onClick={onUpgradeWarung}
                        className="w-full sm:w-auto"
                      />
                    )
                  ) : (
                    <ShopStatusStamp
                      label={`Butuh Lv.${tier.level - 1}`}
                      icon={RpgLockIcon}
                      tone="neutral"
                      className="w-full sm:w-auto"
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
};
