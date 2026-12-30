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
          ? "bg-[#E86A17] border-[#3B2314] text-white shadow-[inset_0_2px_0_rgba(255,255,255,0.32),0_1px_0_#241409] translate-y-[1px]"
          : "bg-[#FAF3E3] border-[#3B2314] text-[#2D1A0E] shadow-[inset_0_2px_0_#FFFFFF,0_3px_0_#241409] hover:border-[#E86A17] hover:bg-[#FFF5E2]"
      } ${className}`}
      {...props}
    >
      <span className="rpg-slot-icon inline-flex items-center justify-center">{children}</span>
      {badge !== undefined && badge !== "" && !active && (
        <span className="font-mono-hud absolute -top-1.5 -right-1.5 min-w-[18px] px-1 py-0.5 rounded-[5px] bg-[#3B2314] text-[#FEF3C7] border-[1.5px] border-[#E86A17] shadow-[0_1px_0_#241409] text-[9px] font-bold leading-none text-center pointer-events-none">
          {badge}
        </span>
      )}
    </button>
  );
};
