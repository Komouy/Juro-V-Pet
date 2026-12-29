import React from "react";

export interface RpgSlotProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
  badge?: string | number;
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
      className={`rpg-slot relative inline-flex items-center justify-center rounded-[8px] border-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-juro-orange ${sizeClass} ${
        active
          ? "bg-juro-orange border-charcoal text-white shadow-[inset_0_2px_0_rgba(255,255,255,0.28),0_1px_0_#18181B] translate-y-[1px]"
          : "bg-[#FDFBF7] dark:bg-[#121216] border-charcoal dark:border-[#232328] text-charcoal dark:text-neutral-100 shadow-[inset_0_2px_0_rgba(255,255,255,0.75),0_3px_0_#18181B] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_3px_0_#000000] hover:border-juro-orange hover:bg-[#FFF6EB]"
      } ${className}`}
      {...props}
    >
      <span className="rpg-slot-icon inline-flex items-center justify-center">{children}</span>
      {badge !== undefined && badge !== "" && !active && (
        <span className="font-mono-hud absolute -top-1.5 -right-1.5 min-w-[18px] px-1 py-0.5 rounded-[4px] bg-[#3E2411] text-[#FEF3C7] border border-[#D97706] shadow-[0_1px_0_#18181B] text-[9px] font-bold leading-none text-center pointer-events-none">
          {badge}
        </span>
      )}
    </button>
  );
};
