import React from "react";
import { Flame } from "lucide-react";
import {
  VALLEY_TOUR_STEPS,
  type ValleyTourIconName,
} from "../../../data/valleyTourSteps";
import {
  RpgArrowUpIcon,
  RpgFishIcon,
  RpgMoonIcon,
  RpgPickaxeIcon,
  RpgShopIcon,
  RpgSproutIcon,
} from "../../ui/JuroRpgIcons";
import { soundEffects } from "../../../engine/audio/soundEffects";

export interface ValleyTourHUDProps {
  stepIndex: number;
  onPrev: () => void;
  onNext: () => void;
  onSkip: () => void;
}

const CampfireTourIcon: React.FC<{ size?: number; className?: string }> = ({
  size = 20,
  className = "",
}) => <Flame size={size} className={`text-juro-orange ${className}`} />;

const TOUR_ICONS: Record<
  ValleyTourIconName,
  React.FC<{ size?: number; className?: string }>
> = {
  bed: RpgMoonIcon,
  trampoline: RpgArrowUpIcon,
  campfire: CampfireTourIcon,
  farm: RpgSproutIcon,
  shop: RpgShopIcon,
  fishing: RpgFishIcon,
  mine: RpgPickaxeIcon,
};

/**
 * Compact bottom-center retro console bar for the 7-stop 3D Valley Tour.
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
      className="animate-tray-enter absolute bottom-[max(1rem,env(safe-area-inset-bottom))] sm:bottom-6 left-1/2 -translate-x-1/2 z-50 w-[min(420px,calc(100vw-1.5rem))] rounded-[10px] bg-[#FDFBF7] dark:bg-[#121216] border-2 border-charcoal dark:border-[#232328] shadow-[0_5px_0_#18181B] dark:shadow-[0_5px_0_#000000] p-3 sm:p-3.5 select-none"
    >
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-[8px] bg-[#EFE9DC] dark:bg-[#09090B] border-2 border-charcoal dark:border-[#232328] flex items-center justify-center shrink-0">
          <Icon size={20} />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-sans text-xs sm:text-sm font-bold uppercase tracking-wide text-charcoal dark:text-white truncate">
              {step.title}
            </h2>
            <span className="font-mono-hud text-[11px] font-bold text-neutral-500 dark:text-neutral-400 shrink-0">
              {safeIdx + 1}/{total}
            </span>
          </div>
          <p className="text-xs text-neutral-600 dark:text-neutral-300 leading-snug mt-0.5">
            {step.hint}
          </p>
        </div>
      </div>

      {/* Step progress dots + compact navigation controls */}
      <div className="mt-3 pt-2.5 border-t-2 border-dashed border-charcoal/15 dark:border-[#232328] flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            soundEffects.playDismiss();
            onSkip();
          }}
          className="px-2.5 py-1.5 rounded-[4px] font-sans text-[11px] font-bold uppercase text-neutral-500 hover:text-charcoal dark:text-neutral-400 dark:hover:text-white cursor-pointer"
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
                  ? "w-1.5 bg-amber-400"
                  : "w-1.5 bg-charcoal/20 dark:bg-white/15"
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
              className="console-btn-bevel px-2.5 py-1.5 rounded-[4px] bg-[#EFE9DC] dark:bg-[#09090B] text-charcoal dark:text-white border-2 border-charcoal dark:border-[#232328] shadow-[0_2px_0_#18181B] font-sans text-[11px] font-bold uppercase cursor-pointer"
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
            className="console-btn-bevel px-3 py-1.5 rounded-[4px] bg-juro-orange hover:bg-[#EA580C] text-white border-2 border-charcoal shadow-[0_2px_0_#18181B] font-sans text-[11px] font-bold uppercase cursor-pointer"
          >
            {isLast ? "Selesai" : "Lanjut"}
          </button>
        </div>
      </div>
    </div>
  );
};
