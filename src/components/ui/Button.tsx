import React from "react";
import { soundEffects } from "../../engine/audio/soundEffects";
import { useUIStore } from "../../stores/uiStore";

export type ButtonIcon = React.ComponentType<{
  size?: number;
  strokeWidth?: number;
  className?: string;
}>;

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  icon?: ButtonIcon;
  variant?: "primary" | "secondary" | "accent" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
  playClickSound?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  label,
  icon: Icon,
  variant = "primary",
  size = "md",
  loading = false,
  playClickSound = true,
  className = "",
  disabled,
  onClick,
  ...props
}) => {
  const soundEnabled = useUIStore((s) => s.soundEnabled);

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (disabled || loading) return;
    if (playClickSound && soundEnabled) {
      soundEffects.playClick();
    }
    onClick?.(e);
  };

  const sizeStyles = {
    sm: "px-2.5 py-1 text-[11px] gap-1.5 min-h-[30px]",
    md: "px-3.5 py-1.5 text-xs gap-1.5 min-h-[34px]",
    lg: "px-4 py-2 text-xs sm:text-sm gap-2 min-h-[38px]",
  };

  const variantStyles = {
    primary:
      "bg-[#3B2314] text-[#FAF3E3] border-[#241409]/85 shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_1.5px_0_rgba(26,14,6,0.55)] hover:bg-[#4F311D] active:shadow-none dark:bg-[#EFE8DC] dark:text-[#2D1A0E] dark:border-[#3A3028]",
    secondary:
      "bg-[#FAF3E3] text-[#2D1A0E] border-[#3B2314]/65 shadow-[inset_0_1px_0_#FFFFFF,0_1.5px_0_rgba(36,20,9,0.38)] hover:bg-[#F2E5CB] hover:border-[#3B2314] active:shadow-none dark:bg-[#1C1917] dark:text-[#EFE8DC] dark:border-[#4A3628]",
    accent:
      "bg-[#E86A17] text-white border-[#3B2314]/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_1.5px_0_rgba(36,20,9,0.5)] hover:bg-[#D85E10] active:shadow-none",
    ghost:
      "bg-transparent text-[#2D1A0E] border-transparent shadow-none hover:bg-[#E8DCC4] hover:border-[#3B2314]/40 dark:text-neutral-200 dark:hover:bg-[#1C1917]",
    danger:
      "bg-[#C83E43] text-white border-[#3B2314]/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_1.5px_0_rgba(36,20,9,0.5)] hover:bg-[#B23338] active:shadow-none",
  };

  return (
    <button
      onClick={handleClick}
      disabled={disabled || loading}
      className={`
        group console-btn-bevel relative inline-flex items-center justify-center rounded-[7px] border
        font-sans font-bold uppercase tracking-wide
        cursor-pointer select-none
        focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-juro-orange focus-visible:ring-offset-1
        disabled:opacity-50 disabled:cursor-not-allowed disabled:translate-y-0 disabled:shadow-none
        ${sizeStyles[size]}
        ${variantStyles[variant]}
        ${className}
      `}
      {...props}
    >
      {loading ? (
        <span className="inline-block w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
      ) : (
        Icon && (
          <Icon
            size={size === "sm" ? 13 : size === "lg" ? 16 : 14}
            strokeWidth={2.1}
            className="transition-transform duration-150 group-hover:scale-105 shrink-0"
          />
        )
      )}
      <span className="leading-none">{label}</span>
    </button>
  );
};
