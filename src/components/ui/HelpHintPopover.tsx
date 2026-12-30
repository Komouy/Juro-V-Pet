import React, { useEffect, useRef, useState } from "react";
import { RpgHelpIcon } from "./JuroRpgIcons";
import { soundEffects } from "../../engine/audio/soundEffects";

export interface HelpHintPopoverProps {
  label: string;
  text: string;
  align?: "left" | "right" | "center";
  className?: string;
}

/**
 * Compact question-mark icon button that reveals longer explanations inside
 * a warm parchment popover so primary UI surfaces stay minimal.
 */
export const HelpHintPopover: React.FC<HelpHintPopoverProps> = ({
  label,
  text,
  align = "left",
  className = "",
}) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const posClass =
    align === "right"
      ? "right-0"
      : align === "center"
      ? "left-1/2 -translate-x-1/2"
      : "left-0";

  return (
    <span ref={rootRef} className={`relative inline-flex items-center shrink-0 ${className}`}>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          soundEffects.playClick();
          setOpen((prev) => !prev);
        }}
        aria-label={label}
        aria-expanded={open}
        title={label}
        className={`p-0.5 inline-flex items-center justify-center transition-colors cursor-pointer ${
          open
            ? "text-juro-orange"
            : "text-[#8B5A2B] hover:text-[#2D1A0E] dark:text-neutral-400 dark:hover:text-white"
        }`}
      >
        <RpgHelpIcon size={14} />
      </button>

      {open && (
        <span
          role="note"
          className={`absolute top-6 ${posClass} z-50 w-52 sm:w-60 rounded-[8px] bg-[#FAF3E3] border-2 border-[#3B2314] shadow-[inset_0_2px_0_rgba(255,255,255,0.75),0_3px_0_#241409] px-2.5 py-2 font-sans text-[11px] font-semibold leading-snug text-[#2D1A0E] text-left whitespace-normal animate-tray-enter`}
        >
          {text}
        </span>
      )}
    </span>
  );
};
