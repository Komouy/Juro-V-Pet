import React from "react";

export interface RpgSlotProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
  badge?: string | number;
  alertDotColor?: string;
  size?: "sm" | "md";
  children: React.ReactNode;
}

/**
 * Tactile cozy RPG inventory/action slot with crisp bevel border,
 * hover lift micro-interaction, and optional corner counter badge.
 */
export const RpgSlot: React.FC<RpgSlotProps> = ({
  active = false,
  badge,
  alertDotColor,
  size = "md",
  className = "",
  children,
  ...props
}) => {
  const sizeClass =
    size === "sm"
      ? "w-10 h-10 sm:w-11 sm:h-11"
      : "min-w-[46px] sm:min-w-[54px] h-11 sm:h-12 px-1.5";

  return (
    <button
      type="button"
      className={`rpg-slot relative inline-flex items-center justify-center rounded-[6px] border-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-juro-orange ${sizeClass} ${
        active
          ? "bg-juro-orange border-charcoal text-white shadow-[0_1px_0_#18181B] translate-y-[1px]"
          : "bg-[#FDFBF7] dark:bg-[#121216] border-charcoal dark:border-[#232328] text-charcoal dark:text-neutral-100 shadow-[0_3px_0_#18181B] dark:shadow-[0_3px_0_#000000] hover:border-juro-orange"
      } ${className}`}
      {...props}
    >
      <span className="rpg-slot-icon inline-flex items-center justify-center">{children}</span>
      {alertDotColor && (
        <span
          className={`absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full border border-charcoal ${alertDotColor}`}
          aria-hidden="true"
        />
      )}
      {badge !== undefined && badge !== "" && !active && (
        <span className="font-mono-hud absolute -bottom-1 -right-1 px-1 py-0.5 rounded-[3px] bg-charcoal text-[#FDFBF7] dark:bg-juro-orange dark:text-white text-[10px] font-bold leading-none border border-[#FDFBF7]/30">
          {badge}
        </span>
      )}
    </button>
  );
};
