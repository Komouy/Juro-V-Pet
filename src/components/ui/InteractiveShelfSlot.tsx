import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  RpgCheckIcon,
  RpgCoinIcon,
  RpgDiamondIcon,
  RpgLockIcon,
  RpgPaletteIcon,
} from "./JuroRpgIcons";
import { HelpHintPopover } from "./HelpHintPopover";
import { triggerHaptic } from "../../utils/haptics";

export type ShelfSlotFooter =
  | { kind: "coin"; amount: number }
  | { kind: "diamond"; amount: number }
  | { kind: "locked"; text: string }
  | { kind: "active" }
  | { kind: "owned" }
  | { kind: "equip" }
  | { kind: "empty" };

export interface ShelfSlotSecondaryAction {
  ariaLabel: string;
  title?: string;
  icon: React.ReactNode;
  tone?: "green" | "orange";
  onClick: () => void;
}

export interface InteractiveShelfSlotProps {
  visual: React.ReactNode;
  label?: string;
  subtitle?: React.ReactNode;
  hideLabel?: boolean;
  ariaLabel: string;
  title?: string;
  ownedCount?: number;
  showZeroOwned?: boolean;
  topLeftBadge?: string;
  footer: ShelfSlotFooter;
  disabled?: boolean;
  highlighted?: boolean;
  enableHoldRepeat?: boolean;
  onAction?: () => void;
  hintLabel?: string;
  hintText?: string;
  secondaryAction?: ShelfSlotSecondaryAction;
  className?: string;
}

const HOLD_DELAY_MS = 320;
const HOLD_INTERVAL_MS = 115;

/**
 * Tactile RPG shelf slot supporting 1-tap instant buy/equip/sell and press-and-hold rapid repeat.
 */
export const InteractiveShelfSlot: React.FC<InteractiveShelfSlotProps> = ({
  visual,
  label,
  subtitle,
  hideLabel = false,
  ariaLabel,
  title,
  ownedCount,
  showZeroOwned = false,
  topLeftBadge,
  footer,
  disabled = false,
  highlighted = false,
  enableHoldRepeat = false,
  onAction,
  hintLabel,
  hintText,
  secondaryAction,
  className = "",
}) => {
  const [isHolding, setIsHolding] = useState(false);
  const holdDelayRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const holdIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const didHoldRepeatRef = useRef(false);
  const onActionRef = useRef(onAction);
  const disabledRef = useRef(disabled);
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    onActionRef.current = onAction;
  }, [onAction]);

  useEffect(() => {
    disabledRef.current = disabled;
    if (disabled) {
      if (holdDelayRef.current) {
        clearTimeout(holdDelayRef.current);
        holdDelayRef.current = null;
      }
      if (holdIntervalRef.current) {
        clearInterval(holdIntervalRef.current);
        holdIntervalRef.current = null;
      }
      pointerStartRef.current = null;
    }
  }, [disabled]);

  const clearHoldTimers = useCallback(() => {
    if (holdDelayRef.current) {
      clearTimeout(holdDelayRef.current);
      holdDelayRef.current = null;
    }
    if (holdIntervalRef.current) {
      clearInterval(holdIntervalRef.current);
      holdIntervalRef.current = null;
    }
    pointerStartRef.current = null;
    setIsHolding(false);
  }, []);

  useEffect(() => {
    return () => {
      if (holdDelayRef.current) clearTimeout(holdDelayRef.current);
      if (holdIntervalRef.current) clearInterval(holdIntervalRef.current);
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (disabledRef.current || !onActionRef.current) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;

    didHoldRepeatRef.current = false;
    if (!enableHoldRepeat) return;

    clearHoldTimers();
    pointerStartRef.current = { x: e.clientX, y: e.clientY };
    setIsHolding(true);
    holdDelayRef.current = setTimeout(() => {
      if (disabledRef.current || !onActionRef.current) {
        clearHoldTimers();
        return;
      }
      didHoldRepeatRef.current = true;
      triggerHaptic("tap");
      onActionRef.current();
      holdIntervalRef.current = setInterval(() => {
        if (disabledRef.current || !onActionRef.current) {
          clearHoldTimers();
          return;
        }
        triggerHaptic("tap");
        onActionRef.current();
      }, HOLD_INTERVAL_MS);
    }, HOLD_DELAY_MS);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const start = pointerStartRef.current;
    if (!start) return;
    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 12) {
      clearHoldTimers();
    }
  };

  const handleClick = () => {
    if (disabledRef.current || !onActionRef.current) return;
    if (didHoldRepeatRef.current) {
      didHoldRepeatRef.current = false;
      return;
    }
    triggerHaptic("tap");
    onActionRef.current();
  };

  const showOwned =
    ownedCount !== undefined && (showZeroOwned || ownedCount > 0);

  const footerToneClass =
    footer.kind === "active"
      ? "bg-[#E86A17] text-white border-[#3B2314]"
      : footer.kind === "owned"
      ? "bg-[#267347] text-white border-[#3B2314]"
      : footer.kind === "equip"
      ? "bg-[#EFE4CE] text-[#2D1A0E] border-[#3B2314] dark:bg-[#141210] dark:text-white"
      : footer.kind === "locked" || footer.kind === "empty" || disabled
      ? "bg-[#E5D7BC] text-[#6B4F37] border-[#3B2314]/55 dark:bg-[#141210] dark:text-neutral-400"
      : footer.kind === "diamond"
      ? "bg-[#1D547A] text-white border-[#3B2314]"
      : "bg-[#E86A17] text-white border-[#3B2314]";

  return (
    <div className={`relative select-none ${className}`}>
      <button
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        title={title ?? label}
        onContextMenu={(e) => e.preventDefault()}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={clearHoldTimers}
        onPointerLeave={clearHoldTimers}
        onPointerCancel={clearHoldTimers}
        onClick={handleClick}
        className={`console-btn-bevel relative w-full p-2.5 rounded-[10px] border flex flex-col items-center justify-between gap-2 text-center transition-all touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-juro-orange ${
          highlighted || footer.kind === "active"
            ? "bg-[#FFF3DE] dark:bg-[#231B16] border-[#E86A17] shadow-[inset_0_1px_0_#FFFFFF,0_1.5px_0_rgba(154,61,8,0.5)]"
            : "bg-[#FFF9ED] dark:bg-[#1C1917] border-[#3B2314]/65 dark:border-[#4A3628] shadow-[inset_0_1px_0_#FFFFFF,0_1.5px_0_rgba(36,20,9,0.4)]"
        } ${
          disabled
            ? "opacity-75 cursor-not-allowed"
            : "hover:border-[#E86A17] hover:-translate-y-[1px] cursor-pointer"
        } ${isHolding && !disabled ? "ring-2 ring-[#E86A17] scale-[0.98]" : ""}`}
      >
        {topLeftBadge && !hintText && (
          <span className="font-mono-hud absolute top-1.5 left-2 text-[10px] font-extrabold text-[#6B4F37] dark:text-neutral-400 leading-none">
            {topLeftBadge}
          </span>
        )}

        {showOwned && (
          <span
            key={`owned-${ownedCount}`}
            className={`animate-keycap-settle font-mono-hud absolute top-1.5 ${
              secondaryAction ? "right-8" : "right-1.5"
            } min-w-[20px] h-[18px] px-1 rounded-[5px] border border-[#3B2314]/40 bg-[#EFE4CE] text-[#2D1A0E] text-[10px] font-bold leading-none inline-flex items-center justify-center`}
          >
            {ownedCount}
          </span>
        )}

        <div className="w-11 h-11 sm:w-12 sm:h-12 mt-1 rounded-[8px] bg-[#EFE4CE] dark:bg-[#141210] border border-[#3B2314]/35 dark:border-[#3A3530] shadow-[inset_0_1px_0_rgba(255,255,255,0.6)] flex items-center justify-center shrink-0">
          {visual}
        </div>

        {label && !hideLabel && (
          <div className="w-full flex flex-col items-center gap-0.5 px-0.5">
            <span className="font-sans text-[11px] font-bold text-[#2D1A0E] dark:text-white leading-tight truncate w-full">
              {label}
            </span>
            {subtitle && (
              <div className="flex flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5 text-[10px] font-bold text-[#6E4B32] dark:text-amber-200/80 leading-tight">
                {subtitle}
              </div>
            )}
          </div>
        )}

        <span
          className={`w-full h-7 px-2 rounded-[6px] border inline-flex items-center justify-center gap-1 font-mono-hud text-[11px] font-extrabold leading-none ${footerToneClass}`}
        >
          {footer.kind === "coin" && (
            <>
              <RpgCoinIcon size={12} />
              <span>{footer.amount}</span>
            </>
          )}
          {footer.kind === "diamond" && (
            <>
              <RpgDiamondIcon size={12} />
              <span>{footer.amount}</span>
            </>
          )}
          {footer.kind === "locked" && (
            <>
              <RpgLockIcon size={11} />
              <span>{footer.text}</span>
            </>
          )}
          {footer.kind === "active" && <RpgCheckIcon size={14} />}
          {footer.kind === "owned" && <RpgCheckIcon size={14} />}
          {footer.kind === "equip" && <RpgPaletteIcon size={13} />}
          {footer.kind === "empty" && <span>-</span>}
        </span>
      </button>

      {hintText && (
        <div
          className="absolute top-1.5 left-1.5 z-10"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
        >
          <HelpHintPopover label={hintLabel ?? `Info ${label ?? "item"}`} text={hintText} />
        </div>
      )}

      {secondaryAction && (
        <button
          type="button"
          aria-label={secondaryAction.ariaLabel}
          title={secondaryAction.title ?? secondaryAction.ariaLabel}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            secondaryAction.onClick();
          }}
          className={`console-btn-bevel absolute top-1.5 right-1.5 z-10 w-6 h-6 rounded-[6px] border border-[#3B2314]/70 shadow-[0_1.5px_0_rgba(36,20,9,0.4)] inline-flex items-center justify-center cursor-pointer ${
            secondaryAction.tone === "orange"
              ? "bg-[#E86A17] hover:bg-[#D85E10] text-white"
              : "bg-[#267347] hover:bg-[#1E5C38] text-white"
          }`}
        >
          {secondaryAction.icon}
        </button>
      )}
    </div>
  );
};
