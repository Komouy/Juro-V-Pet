import React from "react";
import {
  VALLEY_TOUR_STEPS,
  type ValleyTourIconName,
} from "../../../data/valleyTourSteps";
import {
  RpgArrowUpIcon,
  RpgBenchIcon,
  RpgCampfireIcon,
  RpgFishIcon,
  RpgFloraNpcIcon,
  RpgLanternFoxIcon,
  RpgMealBowlIcon,
  RpgMoonIcon,
  RpgPickaxeIcon,
  RpgQuestScrollIcon,
  RpgShopIcon,
  RpgSlidersIcon,
  RpgSproutIcon,
} from "../../ui/JuroRpgIcons";
import { soundEffects } from "../../../engine/audio/soundEffects";
import { ValleyTourPreview } from "./ValleyTourPreview";

export interface ValleyTourHUDProps {
  stepIndex: number;
  onPrev: () => void;
  onNext: () => void;
  onSkip: () => void;
}

const TOUR_ICONS: Record<
  ValleyTourIconName,
  React.FC<{ size?: number; className?: string }>
> = {
  ui_hud: RpgSlidersIcon,
  bed: RpgMoonIcon,
  trampoline: RpgArrowUpIcon,
  overlook: RpgBenchIcon,
  campfire: RpgCampfireIcon,
  farm: RpgSproutIcon,
  bibi_flora: RpgFloraNpcIcon,
  notice_board: RpgQuestScrollIcon,
  shop: RpgShopIcon,
  fishing: RpgFishIcon,
  mine: RpgPickaxeIcon,
  pangsit_portal: RpgMealBowlIcon,
  visitors: RpgLanternFoxIcon,
};

/**
 * Guided bottom-center retro console bar pairing concise tutorials with
 * miniature live UI previews of each valley screen and 3D landmark.
 */
export const ValleyTourHUD: React.FC<ValleyTourHUDProps> = ({
  stepIndex,
  onPrev,
  onNext,
  onSkip,
}) => {
  const total = VALLEY_TOUR_STEPS.length;
  const safeIdx = Math.max(0, Math.min(total - 1, stepIndex));
  const step = VALLEY_TOUR_STEPS[safeIdx];
  const Icon = TOUR_ICONS[step.iconName];
  const isFirst = safeIdx === 0;
  const isLast = safeIdx === total - 1;

  return (
    <div
      role="dialog"
      aria-label={`Panduan Lembah: ${step.title}`}
      className="animate-tray-enter ui-wood-shell absolute bottom-[max(1rem,env(safe-area-inset-bottom))] sm:bottom-6 left-1/2 -translate-x-1/2 z-50 w-[min(468px,calc(100vw-1.5rem))] rounded-[14px] overflow-hidden select-none"
    >
      <div className="ui-wood-header px-3.5 py-2.5 flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-[6px] bg-[#5B3618] dark:bg-[#121216] border-2 border-[#3E2411] flex items-center justify-center shrink-0 text-[#FDE68A]">
          <Icon size={18} />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="font-sans text-xs sm:text-sm font-bold uppercase tracking-wide text-[#FFFBEB] truncate">
            {step.title}
          </h2>
        </div>
      </div>

      <div className="ui-parchment-well m-2 rounded-[10px] p-3 sm:p-3.5">
        <p className="text-xs text-[#2D1A0E] dark:text-neutral-200 leading-snug">
          {step.hint}
        </p>

        {/* Live Visual UI Preview for this object/page */}
        <ValleyTourPreview stepId={step.iconName} />

        {/* Step progress dots + compact navigation controls */}
        <div className="mt-3 pt-2.5 border-t-2 border-[#8B5A2B]/25 dark:border-[#232328] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              soundEffects.playDismiss();
              onSkip();
            }}
            className="px-2.5 py-1.5 rounded-[5px] font-sans text-[11px] font-bold uppercase text-[#6B4B32] hover:text-[#2D1A0E] dark:text-neutral-400 dark:hover:text-white cursor-pointer"
          >
            Lewati
          </button>

          <div className="flex items-center gap-1" aria-hidden="true">
            {VALLEY_TOUR_STEPS.map((s, idx) => (
              <span
                key={s.id}
                className={`h-1.5 rounded-full transition-all duration-200 ${
                  idx === safeIdx
                    ? "w-4 bg-juro-orange"
                    : idx < safeIdx
                    ? "w-1.5 bg-amber-500"
                    : "w-1.5 bg-[#8B5A2B]/25 dark:bg-white/15"
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            {!isFirst && (
              <button
                type="button"
                onClick={() => {
                  soundEffects.playClick();
                  onPrev();
                }}
                className="rpg-slot px-2.5 py-1.5 rounded-[6px] bg-[#FDFBF7] dark:bg-[#09090B] text-[#2D1A0E] dark:text-white border-2 border-[#3E2411] dark:border-[#232328] shadow-[0_2px_0_#241409] font-sans text-[11px] font-bold uppercase cursor-pointer"
              >
                Kembali
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                soundEffects.playClick();
                onNext();
              }}
              className="rpg-slot px-3 py-1.5 rounded-[6px] bg-juro-orange hover:bg-[#EA580C] text-white border-2 border-[#3E2411] shadow-[0_2px_0_#241409] font-sans text-[11px] font-bold uppercase cursor-pointer"
            >
              {isLast ? "Selesai" : "Lanjut"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
