import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { RpgHelpIcon } from "./JuroRpgIcons";
import { soundEffects } from "../../engine/audio/soundEffects";

export interface HelpHintPopoverProps {
  label: string;
  text: string;
  align?: "left" | "right" | "center";
  className?: string;
}

const VIEWPORT_PADDING = 10;
const POPOVER_GAP = 6;

/**
 * Compact question-mark icon button that reveals longer explanations inside
 * a viewport-clamped portal popover so it is never clipped by modal overflow
 * containers or pushed off-screen on mobile landscape.
 */
export const HelpHintPopover: React.FC<HelpHintPopoverProps> = ({
  label,
  text,
  align = "center",
  className = "",
}) => {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ left: number; top: number } | null>(null);
  const rootRef = useRef<HTMLSpanElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const updatePosition = useCallback(() => {
    if (typeof window === "undefined" || !buttonRef.current) return;
    const btnRect = buttonRef.current.getBoundingClientRect();
    const popRect = popoverRef.current?.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const popW = Math.min(popRect?.width || 224, vw - VIEWPORT_PADDING * 2);
    const popH = popRect?.height || 68;

    let desiredLeft =
      align === "right"
        ? btnRect.right - popW
        : align === "left"
        ? btnRect.left
        : btnRect.left + btnRect.width / 2 - popW / 2;

    desiredLeft = Math.max(
      VIEWPORT_PADDING,
      Math.min(vw - popW - VIEWPORT_PADDING, desiredLeft)
    );

    const spaceBelow = vh - btnRect.bottom - VIEWPORT_PADDING;
    const placeAbove = spaceBelow < popH + POPOVER_GAP && btnRect.top > popH + POPOVER_GAP;
    let desiredTop = placeAbove
      ? btnRect.top - popH - POPOVER_GAP
      : btnRect.bottom + POPOVER_GAP;

    desiredTop = Math.max(
      VIEWPORT_PADDING,
      Math.min(vh - popH - VIEWPORT_PADDING, desiredTop)
    );

    setCoords({ left: Math.round(desiredLeft), top: Math.round(desiredTop) });
  }, [align]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
  }, [open, updatePosition, text]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (rootRef.current?.contains(target) || popoverRef.current?.contains(target)) {
        return;
      }
      setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
      }
    };
    const onReposition = () => updatePosition();

    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", onReposition);
    window.addEventListener("scroll", onReposition, true);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onReposition);
      window.removeEventListener("scroll", onReposition, true);
    };
  }, [open, updatePosition]);

  const popoverNode =
    open && typeof document !== "undefined"
      ? createPortal(
          <div
            ref={popoverRef}
            role="note"
            style={
              coords
                ? { left: `${coords.left}px`, top: `${coords.top}px` }
                : { left: "-9999px", top: "-9999px" }
            }
            className="fixed z-[9999] w-56 max-w-[calc(100vw-20px)] rounded-[8px] bg-[#FAF3E3] border border-[#3B2314]/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.75),0_2.5px_0_rgba(36,20,9,0.45)] px-2.5 py-2 font-sans text-[11px] font-semibold leading-snug text-[#2D1A0E] text-left whitespace-normal pointer-events-auto"
          >
            {text}
          </div>,
          document.body
        )
      : null;

  return (
    <span ref={rootRef} className={`relative inline-flex items-center shrink-0 ${className}`}>
      <button
        ref={buttonRef}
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
      {popoverNode}
    </span>
  );
};
