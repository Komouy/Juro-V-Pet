import React from "react";
import { type RpgIconComponent } from "../ui/JuroRpgIcons";
import { soundEffects } from "../../engine/audio/soundEffects";

export interface PriceKeycapButtonProps {
  label: string;
  priceText?: string;
  icon?: RpgIconComponent;
  tone?: "orange" | "charcoal";
  disabled?: boolean;
  onClick: () => void;
  className?: string;
}

/**
 * Primary cartridge keycap button for shop purchases, upgrades, and bulk sales.
 */
export const PriceKeycapButton: React.FC<PriceKeycapButtonProps> = ({
  label,
  priceText,
  icon: Icon,
  tone = "orange",
  disabled = false,
  onClick,
  className = "",
}) => {
  const toneStyle = disabled
    ? "ui-plaque-muted"
    : tone === "orange"
    ? "bg-[#E86A17] text-white border-[#3B2314] shadow-[inset_0_2px_0_rgba(255,255,255,0.3),0_3px_0_#241409] hover:bg-[#D85E10] active:shadow-none"
    : "bg-[#3B2314] text-[#FAF3E3] border-[#241409] shadow-[inset_0_2px_0_rgba(255,255,255,0.16),0_3px_0_#1A0E06] hover:bg-[#4F311D] active:shadow-none dark:bg-[#EFE8DC] dark:text-[#2D1A0E]";

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => {
        if (disabled) return;
        soundEffects.playClick();
        onClick();
      }}
      className={`console-btn-bevel inline-flex items-center justify-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-[7px] border-2 cursor-pointer select-none disabled:cursor-not-allowed disabled:translate-y-0 ${toneStyle} ${className}`}
    >
      {Icon && <Icon size={13} strokeWidth={2.3} className="shrink-0" />}
      <span className="font-sans text-[11px] font-bold uppercase leading-none whitespace-nowrap">
        {label}
      </span>
      {priceText && (
        <span
          className={`font-mono-hud text-[11px] font-bold px-1.5 py-0.5 rounded-[4px] leading-none whitespace-nowrap ${
            disabled
              ? "bg-[#3B2314]/12 text-[#5C4028]"
              : "bg-black/20 text-white"
          }`}
        >
          {priceText}
        </span>
      )}
    </button>
  );
};

export interface NotchedActionKeycapProps {
  label: string;
  subText?: string;
  icon?: RpgIconComponent;
  disabled?: boolean;
  onClick: () => void;
  className?: string;
}

/**
 * Clean rectangular secondary keycap button for single-unit sales and quick actions.
 */
export const NotchedActionKeycap: React.FC<NotchedActionKeycapProps> = ({
  label,
  subText,
  icon: Icon,
  disabled = false,
  onClick,
  className = "",
}) => {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => {
        if (disabled) return;
        soundEffects.playClick();
        onClick();
      }}
      className={`console-btn-bevel inline-flex items-center justify-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-[7px] border-2 border-[#3B2314] dark:border-[#4A3628] bg-[#EFE4CE] hover:bg-[#E5D6B8] dark:bg-[#1C1917] dark:hover:bg-[#27221E] text-[#2D1A0E] dark:text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_2px_0_#241409] cursor-pointer select-none disabled:opacity-45 disabled:cursor-not-allowed disabled:translate-y-0 transition-colors ${className}`}
    >
      {Icon && <Icon size={13} strokeWidth={2.3} className="shrink-0" />}
      <span className="font-sans text-[11px] font-bold uppercase leading-none whitespace-nowrap">
        {label}
      </span>
      {subText && (
        <span className="font-mono-hud text-[11px] font-bold text-[#6B4F37] dark:text-neutral-400 leading-none whitespace-nowrap">
          {subText}
        </span>
      )}
    </button>
  );
};

export interface EquipTogglePillProps {
  label: string;
  icon: RpgIconComponent;
  onClick: () => void;
  className?: string;
}

/**
 * Compact interactive pill button for equipping or removing unlocked cosmetics.
 */
export const EquipTogglePill: React.FC<EquipTogglePillProps> = ({
  label,
  icon: Icon,
  onClick,
  className = "",
}) => {
  return (
    <button
      type="button"
      onClick={() => {
        soundEffects.playClick();
        onClick();
      }}
      className={`console-btn-bevel inline-flex items-center justify-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-[7px] border-2 border-[#3B2314] dark:border-[#4A3628] bg-[#FAF3E3] dark:bg-[#1C1917] text-[#2D1A0E] dark:text-white shadow-[inset_0_1px_0_#FFFFFF,0_2px_0_#241409] hover:border-[#E86A17] hover:text-[#B84D0D] cursor-pointer select-none ${className}`}
    >
      <Icon size={13} strokeWidth={2.3} className="shrink-0 text-juro-orange" />
      <span className="font-sans text-[11px] font-bold uppercase leading-none whitespace-nowrap">
        {label}
      </span>
    </button>
  );
};

export interface ShopStatusStampProps {
  label: string;
  icon?: RpgIconComponent;
  tone?: "accent" | "good" | "neutral";
  className?: string;
}

/**
 * Non-interactive dense cozy-RPG status stamp.
 */
export const ShopStatusStamp: React.FC<ShopStatusStampProps> = ({
  label,
  icon: Icon,
  tone = "neutral",
  className = "",
}) => {
  const toneClass =
    tone === "accent"
      ? "bg-[#FFF3DE] text-[#B84D0D] border-2 border-[#E86A17] shadow-[0_2px_0_#9A3D08] dark:bg-[#2A2018] dark:text-[#F4A26E]"
      : tone === "good"
      ? "ui-plaque-done"
      : Icon
      ? "ui-plaque-locked"
      : "ui-plaque-muted";

  return (
    <span
      className={`inline-flex items-center justify-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-[7px] font-sans text-[11px] font-bold uppercase leading-none select-none whitespace-nowrap ${toneClass} ${className}`}
    >
      {Icon && <Icon size={12} strokeWidth={2.2} className="shrink-0" />}
      <span>{label}</span>
    </span>
  );
};
