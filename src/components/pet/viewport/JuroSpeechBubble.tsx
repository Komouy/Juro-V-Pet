import React, { useRef, useState, useEffect } from "react";
import { RpgCloseIcon } from "../../ui/JuroRpgIcons";
import type { JuroScreenTarget } from "../../../features/character/JuroModel";

export interface JuroSpeechBubbleProps {
  open: boolean;
  text: string;
  isLoading: boolean;
  targetPosRef?: React.RefObject<JuroScreenTarget>;
  containerRef?: React.RefObject<HTMLDivElement | null>;
  screenX?: number;
  headY?: number;
  containerWidth?: number;
  containerHeight?: number;
  isDockMode?: boolean;
  onClose: () => void;
  petName?: string;
}

/**
 * Juro's Floating Retro Speech Bubble
 * Centered directly above Juro's head with a downward pointing tail that tracks Juro's horizontal position.
 * Keeps clear of top StatBars / MiniMap and bottom ActionDock while tracking smoothly at 60fps.
 */
export const JuroSpeechBubble: React.FC<JuroSpeechBubbleProps> = ({
  open,
  text,
  isLoading,
  targetPosRef,
  containerRef,
  screenX,
  headY,
  containerWidth,
  containerHeight,
  isDockMode = false,
  onClose,
  petName = "JURO",
}) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const tailRef = useRef<HTMLDivElement>(null);
  const [isPlacedAbove, setIsPlacedAbove] = useState<boolean>(true);

  // Dynamic 60fps position tracking directly above Juro's head without per-frame layout thrashing
  useEffect(() => {
    if (!open) return;
    let animId: number;
    let lastX = -9999;
    let lastY = -9999;
    let lastTailX = -9999;
    let lastPlacedAbove = true;

    const topSafe = 58;
    const bottomSafe = isDockMode ? 78 : 18;

    let cachedContW = containerRef?.current?.clientWidth || window.innerWidth;
    let cachedContH = containerRef?.current?.clientHeight || window.innerHeight;
    let cachedBubbleW = rootRef.current?.offsetWidth || 220;
    let cachedBubbleH = rootRef.current?.offsetHeight || 60;

    const measureDimensions = () => {
      if (containerRef?.current) {
        cachedContW = containerRef.current.clientWidth || window.innerWidth;
        cachedContH = containerRef.current.clientHeight || window.innerHeight;
      }
      if (rootRef.current) {
        cachedBubbleW = rootRef.current.offsetWidth || 220;
        cachedBubbleH = rootRef.current.offsetHeight || 60;
      }
    };

    const resizeObserver =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(measureDimensions) : null;
    if (resizeObserver) {
      if (containerRef?.current) resizeObserver.observe(containerRef.current);
      if (rootRef.current) resizeObserver.observe(rootRef.current);
    }

    const updatePosition = () => {
      if (rootRef.current && targetPosRef?.current) {
        const pos = targetPosRef.current;
        const contW = cachedContW;
        const contH = cachedContH;
        const bubbleW = cachedBubbleW;
        const bubbleH = cachedBubbleH;

        // Horizontally center bubble right over Juro's X coordinate
        const targetX = pos.x - bubbleW / 2;
        const clampedX = Math.max(12, Math.min(contW - bubbleW - 12, targetX));

        // Crown/head Y position
        const crownY = pos.headY ?? (pos.y - pos.radiusPx);

        // Check vertical clearance below StatBars
        const spaceAbove = crownY - topSafe;
        const placeAbove = spaceAbove >= bubbleH + 10;

        if (placeAbove !== lastPlacedAbove) {
          lastPlacedAbove = placeAbove;
          setIsPlacedAbove(placeAbove);
        }

        let clampedY: number;
        if (placeAbove) {
          clampedY = Math.max(topSafe, Math.min(contH - bubbleH - bottomSafe, crownY - bubbleH - 12));
        } else {
          clampedY = Math.min(contH - bubbleH - bottomSafe, pos.y + pos.radiusPx * 0.75 + 14);
        }

        if (Math.abs(clampedX - lastX) >= 0.4 || Math.abs(clampedY - lastY) >= 0.4) {
          lastX = clampedX;
          lastY = clampedY;
          rootRef.current.style.transform = `translate3d(${clampedX}px, ${clampedY}px, 0)`;
        }

        // Position pointer tail to point directly towards Juro's center
        if (tailRef.current) {
          const tailX = Math.max(16, Math.min(bubbleW - 16, pos.x - clampedX));
          if (Math.abs(tailX - lastTailX) >= 0.4) {
            lastTailX = tailX;
            tailRef.current.style.left = `${tailX}px`;
          }
        }
      }
      animId = requestAnimationFrame(updatePosition);
    };

    updatePosition();
    return () => {
      cancelAnimationFrame(animId);
      resizeObserver?.disconnect();
    };
  }, [open, targetPosRef, containerRef, isDockMode]);

  if (!open) return null;

  // Fallback initial calculations for static rendering or isolated tests
  const contW = containerWidth || (typeof window !== "undefined" ? window.innerWidth : 800);
  const contH = containerHeight || (typeof window !== "undefined" ? window.innerHeight : 600);
  const fallbackX = screenX ?? contW / 2;
  const fallbackY = headY ?? contH / 2;
  const bubbleW = Math.min(260, contW - 24);
  const bubbleH = 64;

  const initialX = Math.max(16, Math.min(contW - bubbleW - 16, fallbackX - bubbleW / 2));
  const placeAboveInitial = fallbackY - 14 >= bubbleH + 12;
  const initialY = placeAboveInitial
    ? Math.max(14, fallbackY - bubbleH - 12)
    : Math.min(contH - bubbleH - 16, fallbackY + 45);
  const initialTailLeft = Math.max(16, Math.min(bubbleW - 16, fallbackX - initialX));

  return (
    <div
      ref={rootRef}
      data-speech-bubble="true"
      style={{
        transform: `translate3d(${initialX}px, ${initialY}px, 0)`,
        maxWidth: `${bubbleW}px`,
        width: "max-content",
      }}
      className="absolute top-0 left-0 z-35 pointer-events-auto will-change-transform select-none"
    >
      <div className="relative animate-tray-enter p-3 rounded-[6px] bg-[#FDFBF7] dark:bg-[#121216] border-2 border-charcoal dark:border-[#232328] shadow-[0_4px_0_#18181B] dark:shadow-[0_4px_0_#000000]">
        {/* Dynamic Pointer Tail */}
        {isPlacedAbove ? (
          <div
            ref={tailRef}
            style={{ left: `${initialTailLeft}px` }}
            className="absolute -bottom-2 -translate-x-1/2 w-3 h-3 bg-[#FDFBF7] dark:bg-[#121216] rotate-45 border-r-2 border-b-2 border-charcoal dark:border-[#232328] pointer-events-none"
            aria-hidden="true"
          />
        ) : (
          <div
            ref={tailRef}
            style={{ left: `${initialTailLeft}px` }}
            className="absolute -top-2 -translate-x-1/2 w-3 h-3 bg-[#FDFBF7] dark:bg-[#121216] rotate-45 border-l-2 border-t-2 border-charcoal dark:border-[#232328] pointer-events-none"
            aria-hidden="true"
          />
        )}

        {/* Header Bar */}
        <div className="flex items-center justify-between gap-3 pb-1.5 border-b-2 border-dashed border-charcoal/20 dark:border-[#232328] mb-2">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-[1px] bg-juro-orange border border-charcoal inline-block" />
            <span className="font-sans text-xs font-bold uppercase text-juro-orange">
              {petName}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="text-neutral-500 hover:text-charcoal dark:hover:text-white p-0.5 rounded-[3px] transition-colors cursor-pointer"
            aria-label="Tutup pesan"
          >
            <RpgCloseIcon size={14} />
          </button>
        </div>

        {/* Content: Loading Blocks or Juro's Reply */}
        {isLoading ? (
          <div className="flex items-center gap-2 py-0.5 text-charcoal dark:text-neutral-200">
            <span className="font-sans text-[11px] text-neutral-600 dark:text-neutral-400">
              Juro berpikir
            </span>
            <span className="inline-flex gap-1">
              <span className="w-1.5 h-1.5 bg-juro-orange rounded-[1px] animate-bounce [animation-delay:-0.3s]" />
              <span className="w-1.5 h-1.5 bg-juro-orange rounded-[1px] animate-bounce [animation-delay:-0.15s]" />
              <span className="w-1.5 h-1.5 bg-juro-orange rounded-[1px] animate-bounce" />
            </span>
          </div>
        ) : (
          <div className="relative">
            <p className="text-xs sm:text-sm leading-relaxed text-charcoal dark:text-neutral-100">
              {text}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
