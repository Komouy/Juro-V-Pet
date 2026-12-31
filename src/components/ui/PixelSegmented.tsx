import { useEffect, useRef, useState } from "react";
import { RpgChevronDownIcon, type RpgIconComponent } from "./JuroRpgIcons";
import { soundEffects } from "../../engine/audio/soundEffects";
import { useUIStore } from "../../stores/uiStore";

export interface SegmentOption<T extends string = string> {
  value: T;
  label: string;
  summary?: string;
  icon?: RpgIconComponent;
}

export interface PixelSegmentedProps<T extends string = string> {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  size?: "sm" | "md";
  fullWidthOnMobile?: boolean;
  fullWidth?: boolean;
  mobileDropdown?: boolean;
  iconOnly?: boolean;
  className?: string;
}

export function PixelSegmented<T extends string = string>({
  options,
  value,
  onChange,
  size = "md",
  fullWidthOnMobile = false,
  fullWidth = false,
  mobileDropdown = false,
  iconOnly = false,
  className = "",
}: PixelSegmentedProps<T>) {
  const soundEnabled = useUIStore((s) => s.soundEnabled);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!dropdownOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [dropdownOpen]);

  const handleSelect = (val: T) => {
    setDropdownOpen(false);
    if (val === value) return;
    if (soundEnabled) {
      soundEffects.playTab();
    }
    onChange(val);
  };

  const sizeClasses = {
    sm: "px-3 py-1 text-[11px] gap-1.5 min-h-[32px]",
    md: "px-3.5 py-1.5 text-xs gap-2 min-h-[36px]",
  };

  const activeOption = options.find((opt) => opt.value === value) ?? options[0];
  const ActiveIcon = activeOption?.icon;

  if (iconOnly) {
    return (
      <div className={className}>
        <div className="rounded-[8px] bg-[#E5D7BC] dark:bg-[#141210] p-1 border border-[#3B2314]/65 dark:border-[#4A3628] shadow-[inset_0_1px_0_rgba(59,35,20,0.08)] grid grid-flow-col auto-cols-fr gap-1.5 w-full">
          {options.map((opt) => {
            const isSelected = opt.value === value;
            const OptIcon = opt.icon;
            return (
              <button
                key={opt.value}
                type="button"
                aria-label={opt.label}
                title={opt.label}
                onClick={() => handleSelect(opt.value)}
                className={`rounded-[6px] min-h-[34px] px-2 py-1 transition-all duration-120 select-none inline-flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-juro-orange ${
                  isSelected
                    ? "bg-[#E86A17] text-white border border-[#3B2314]/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_1.5px_0_rgba(36,20,9,0.45)]"
                    : "bg-transparent border border-transparent text-[#4F3520] dark:text-neutral-300 hover:text-[#2D1A0E] hover:bg-[#FAF3E3]/70 dark:hover:text-white dark:hover:bg-[#1C1917]"
                }`}
              >
                {OptIcon ? (
                  <OptIcon size={16} strokeWidth={2.2} />
                ) : (
                  <span className="font-sans text-[11px] font-bold uppercase truncate">
                    {opt.label}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className={className}>
      {/* Mobile Navbar-style Dropdown Menu Selector */}
      {mobileDropdown && activeOption && (
        <div ref={dropdownRef} className="relative sm:hidden w-full">
          <button
            type="button"
            aria-expanded={dropdownOpen}
            aria-haspopup="listbox"
            onClick={() => {
              if (soundEnabled) soundEffects.playClick();
              setDropdownOpen((prev) => !prev);
            }}
            className="console-btn-bevel w-full min-h-[44px] px-3 py-2 rounded-[5px] bg-[#EFE9DC] dark:bg-[#09090B] border-2 border-charcoal dark:border-[#232328] shadow-[0_2px_0_#18181B] dark:shadow-[0_2px_0_#000000] flex items-center justify-between gap-2 cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-juro-orange"
          >
            <span className="flex items-center gap-2 min-w-0">
              {ActiveIcon && (
                <span className="w-6 h-6 rounded-[3px] bg-juro-orange text-white border border-charcoal flex items-center justify-center shrink-0">
                  <ActiveIcon size={13} strokeWidth={2.4} />
                </span>
              )}
              <span className="font-sans text-xs font-bold uppercase text-charcoal dark:text-white tracking-wide truncate">
                {activeOption.label}
              </span>
            </span>

            <span className="flex items-center gap-2 shrink-0">
              {activeOption.summary && (
                <span className="font-mono-hud text-[11px] font-bold text-neutral-600 dark:text-neutral-400">
                  {activeOption.summary}
                </span>
              )}
              <RpgChevronDownIcon
                size={16}
                strokeWidth={2.4}
                className={`text-charcoal dark:text-neutral-200 transition-transform duration-150 ${dropdownOpen ? "rotate-180 text-juro-orange" : ""
                  }`}
              />
            </span>
          </button>

          {dropdownOpen && (
            <div
              role="listbox"
              aria-label="Pilih kategori Warung"
              className="absolute left-0 right-0 top-full mt-2 bg-[#FDFBF7] dark:bg-[#121216] border-2 border-charcoal dark:border-[#232328] rounded-[6px] shadow-[4px_4px_0_#18181B] dark:shadow-[4px_4px_0_#000000] p-1.5 z-40 flex flex-col gap-0.5 animate-tray-enter select-none"
            >
              {options.map((opt) => {
                const isSelected = opt.value === value;
                const OptIcon = opt.icon;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handleSelect(opt.value)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-[4px] text-left transition-colors cursor-pointer ${isSelected
                        ? "bg-juro-orange text-white border border-charcoal"
                        : "hover:bg-[#EFE9DC] dark:hover:bg-[#09090B] text-charcoal dark:text-neutral-100"
                      }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      {OptIcon && (
                        <OptIcon
                          size={15}
                          strokeWidth={2.2}
                          className={
                            isSelected ? "text-white shrink-0" : "text-juro-orange shrink-0"
                          }
                        />
                      )}
                      <span className="font-sans text-xs font-bold uppercase tracking-wide truncate">
                        {opt.label}
                      </span>
                    </span>

                    {opt.summary && (
                      <span className="font-mono-hud text-[11px] font-bold shrink-0 opacity-85">
                        {opt.summary}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Segmented Tab Strip (Desktop / Default) */}
      <div
        className={`rounded-[8px] bg-[#E5D7BC] dark:bg-[#141210] p-1 border border-[#3B2314]/65 dark:border-[#4A3628] shadow-[inset_0_1px_0_rgba(59,35,20,0.08)] ${mobileDropdown ? "hidden sm:grid sm:grid-flow-col sm:auto-cols-fr gap-1.5 w-full" : ""
          } ${!mobileDropdown && fullWidth
            ? "grid grid-flow-col auto-cols-fr gap-1.5 w-full overflow-x-auto"
            : !mobileDropdown && fullWidthOnMobile
              ? "grid grid-flow-col auto-cols-fr gap-1.5 w-full sm:inline-flex sm:w-fit sm:flex-nowrap overflow-x-auto"
              : !mobileDropdown
                ? "inline-flex flex-nowrap items-center gap-1.5 w-fit max-w-full overflow-x-auto shrink-0"
                : ""
          }`}
      >
        {options.map((opt) => {
          const isSelected = opt.value === value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => handleSelect(opt.value)}
              className={`
                rounded-[6px] font-sans font-bold uppercase tracking-wide transition-all duration-120 select-none
                inline-flex items-center justify-center whitespace-nowrap cursor-pointer min-w-0
                focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-juro-orange
                ${sizeClasses[size]}
                ${isSelected
                  ? "bg-[#E86A17] text-white border border-[#3B2314]/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_1.5px_0_rgba(36,20,9,0.45)]"
                  : "bg-transparent border border-transparent text-[#4F3520] dark:text-neutral-300 hover:text-[#2D1A0E] hover:bg-[#FAF3E3]/70 dark:hover:text-white dark:hover:bg-[#1C1917]"
                }
              `}
            >
              <span className="truncate leading-none">{opt.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
