import React from "react";
import { soundEffects } from "../../engine/audio/soundEffects";
import { useUIStore } from "../../stores/uiStore";

export interface PixelSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  description?: string;
  disabled?: boolean;
}

export const PixelSwitch: React.FC<PixelSwitchProps> = ({
  checked,
  onChange,
  label,
  description,
  disabled = false,
}) => {
  const soundEnabled = useUIStore((s) => s.soundEnabled);

  const handleToggle = () => {
    if (disabled) return;
    if (soundEnabled) {
      soundEffects.playToggle(!checked);
    }
    onChange(!checked);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      handleToggle();
    }
  };

  return (
    <div
      onClick={handleToggle}
      className={`
        flex items-center justify-between gap-4 select-none
        ${disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer group"}
      `}
    >
      {(label || description) && (
        <div className="flex-1 min-w-0">
          {label && (
            <p className="text-sm font-semibold text-charcoal dark:text-neutral-100 group-hover:text-juro-orange transition-colors">
              {label}
            </p>
          )}
          {description && (
            <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-0.5 leading-relaxed">
              {description}
            </p>
          )}
        </div>
      )}

      {/* Dense Tactile Cartridge Toggle Switch */}
      <div
        role="switch"
        aria-checked={checked}
        tabIndex={disabled ? -1 : 0}
        onKeyDown={handleKeyDown}
        className={`
          relative w-11 h-6 rounded-[6px] border-2 border-[#3B2314] shrink-0
          shadow-[inset_0_2px_0_rgba(36,20,9,0.2)]
          transition-colors duration-150 flex items-center px-0.5
          focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-juro-orange focus-visible:ring-offset-1
          ${
            checked
              ? "bg-[#E86A17]"
              : "bg-[#DFD1B8]"
          }
        `}
      >
        <div
          className={`
            w-4 h-4 rounded-[4px] bg-[#FAF3E3] border-2 border-[#3B2314]
            shadow-[0_1px_0_#241409]
            transition-transform duration-150
            ${checked ? "translate-x-[19px]" : "translate-x-0"}
          `}
        />
      </div>
    </div>
  );
};
