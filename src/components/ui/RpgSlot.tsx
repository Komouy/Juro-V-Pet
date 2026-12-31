import React from "react";

export interface RpgSlotProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
  badge?: string | number;
  size?: "sm" | "md";
  children: React.ReactNode;
}

/**
 * Tactile cozy RPG inventory/action slot with light crisp border,
 * hover lift micro-interaction, and landscape-safe sizing.
 */
export const RpgSlot: React.FC<RpgSlotProps> = ({
  active = false,
  badge: _badge,
  size = "md",
  className = "",
  children,
  ...props
}) => {
  const sizeClass =
    size === "sm"
      ? "w-9 h-9 sm:w-10 sm:h-10"
      : "min-w-[42px] sm:min-w-[48px] h-10 sm:h-11 px-1.5";

  return (
    <button
      type="button"
      className={`rpg-slot relative inline-flex items-center justify-center rounded-[8px] border cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-juro-orange ${sizeClass} ${
        active
          ? "bg-[#E86A17] border-[#3B2314]/85 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_1px_0_rgba(36,20,9,0.5)] translate-y-[1px]"
          : "bg-[#FAF3E3] border-[#3B2314]/70 text-[#2D1A0E] shadow-[inset_0_1px_0_#FFFFFF,0_1.5px_0_rgba(36,20,9,0.4)] hover:border-[#E86A17] hover:bg-[#FFF5E2]"
      } ${className}`}
      {...props}
    >
      <span className="rpg-slot-icon inline-flex items-center justify-center">{children}</span>
    </button>
  );
};
