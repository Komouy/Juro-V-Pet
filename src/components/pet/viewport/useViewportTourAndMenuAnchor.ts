import { useCallback, useEffect, useRef, useState } from "react";
import type React from "react";
import type { JuroScreenTarget } from "../../../features/character/JuroModel";
import { VALLEY_TOUR_STEPS } from "../../../data/valleyTourSteps";
import type { ActionMenuStyle } from "../../../stores/uiStore";

interface UseViewportTourAndMenuAnchorParams {
  hasSeenIntro: boolean;
  markIntroSeen: () => void;
  hasSeenValleyTour: boolean;
  isValleyTourActive: boolean;
  valleyTourStep: number;
  startValleyTour: () => void;
  nextValleyTourStep: () => void;
  finishValleyTour: () => void;
  actionMenuStyle: ActionMenuStyle;
  juroMenuOpen: boolean;
  closeJuroMenu: () => void;
  containerRef: React.RefObject<HTMLDivElement | null>;
  juroMenuRef: React.RefObject<HTMLDivElement | null>;
  tailRef: React.RefObject<HTMLDivElement | null>;
  juroScreenPosRef: React.RefObject<JuroScreenTarget>;
  lastJuroPointerDownAtRef: React.RefObject<number>;
}

/**
 * Coordinates the Intro -> Valley Tour flow (including absorb-into-sidebar animation)
 * and keeps the floating Juro context menu anchored cleanly above Juro's head.
 */
export function useViewportTourAndMenuAnchor({
  hasSeenIntro,
  markIntroSeen,
  hasSeenValleyTour,
  isValleyTourActive,
  valleyTourStep,
  startValleyTour,
  nextValleyTourStep,
  finishValleyTour,
  actionMenuStyle,
  juroMenuOpen,
  closeJuroMenu,
  containerRef,
  juroMenuRef,
  tailRef,
  juroScreenPosRef,
  lastJuroPointerDownAtRef,
}: UseViewportTourAndMenuAnchorParams) {
  const [highlightSidebarCatch, setHighlightSidebarCatch] = useState(false);
  const [isTourAbsorbing, setIsTourAbsorbing] = useState(false);
  const [forceSidebarOpenNonce, setForceSidebarOpenNonce] = useState(0);
  const guideButtonRef = useRef<HTMLButtonElement | null>(null);
  const sidebarCatchTimerRef = useRef<number | null>(null);

  const handleFinishIntro = useCallback(() => {
    markIntroSeen();
    if (!hasSeenValleyTour) {
      startValleyTour();
    }
  }, [markIntroSeen, hasSeenValleyTour, startValleyTour]);

  useEffect(() => {
    if (hasSeenIntro && !hasSeenValleyTour && !isValleyTourActive) {
      startValleyTour();
    }
  }, [hasSeenIntro, hasSeenValleyTour, isValleyTourActive, startValleyTour]);

  useEffect(() => {
    return () => {
      if (sidebarCatchTimerRef.current !== null) {
        window.clearTimeout(sidebarCatchTimerRef.current);
      }
    };
  }, []);

  const handleTourAbsorbStart = useCallback(() => {
    setIsTourAbsorbing(true);
    setForceSidebarOpenNonce((n) => n + 1);
  }, []);

  const handleFinishTourWithCatch = useCallback(() => {
    finishValleyTour();
    setIsTourAbsorbing(false);
    setHighlightSidebarCatch(true);
    if (sidebarCatchTimerRef.current !== null) {
      window.clearTimeout(sidebarCatchTimerRef.current);
    }
    sidebarCatchTimerRef.current = window.setTimeout(() => {
      sidebarCatchTimerRef.current = null;
      setHighlightSidebarCatch(false);
    }, 560);
  }, [finishValleyTour]);

  const handleNextTourStepWithCatch = useCallback(() => {
    if (valleyTourStep >= VALLEY_TOUR_STEPS.length - 1) {
      handleFinishTourWithCatch();
    } else {
      nextValleyTourStep();
    }
  }, [valleyTourStep, handleFinishTourWithCatch, nextValleyTourStep]);

  // Keep Juro Context Menu anchored above Juro's head without per-frame layout thrashing
  useEffect(() => {
    if (!juroMenuOpen || actionMenuStyle !== "floating") return;
    let animId: number;
    let lastX = -9999;
    let lastY = -9999;
    let lastTailX = -9999;

    let cachedContW = containerRef.current?.clientWidth || window.innerWidth;
    let cachedContH = containerRef.current?.clientHeight || window.innerHeight;
    let cachedMenuW = juroMenuRef.current?.offsetWidth || Math.min(280, cachedContW - 24);
    let cachedMenuH = juroMenuRef.current?.offsetHeight || 52;

    const measure = () => {
      if (containerRef.current) {
        cachedContW = containerRef.current.clientWidth || window.innerWidth;
        cachedContH = containerRef.current.clientHeight || window.innerHeight;
      }
      if (juroMenuRef.current) {
        cachedMenuW = juroMenuRef.current.offsetWidth || Math.min(280, cachedContW - 24);
        cachedMenuH = juroMenuRef.current.offsetHeight || 52;
      }
    };

    const resizeObserver =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    if (resizeObserver) {
      if (containerRef.current) resizeObserver.observe(containerRef.current);
      if (juroMenuRef.current) resizeObserver.observe(juroMenuRef.current);
    }

    const update = () => {
      if (juroMenuRef.current && juroScreenPosRef.current) {
        const pos = juroScreenPosRef.current;
        const contW = cachedContW;
        const contH = cachedContH;
        const menuW = cachedMenuW;
        const menuH = cachedMenuH;
        const halfMenuW = menuW / 2;
        const pad = 12;
        const clampedX = Math.max(halfMenuW + pad, Math.min(contW - halfMenuW - pad, pos.x));

        const crownY = pos.headY ?? pos.y - pos.radiusPx;
        const isNearTop = crownY < menuH + 30;
        const clampedY = isNearTop
          ? Math.max(10, Math.min(contH - menuH - 20, crownY + 45))
          : Math.max(menuH + 10, Math.min(contH - 20, crownY - 14));

        if (Math.abs(clampedX - lastX) >= 0.4 || Math.abs(clampedY - lastY) >= 0.4) {
          lastX = clampedX;
          lastY = clampedY;
          juroMenuRef.current.style.left = `${clampedX}px`;
          juroMenuRef.current.style.top = `${clampedY}px`;
        }

        if (tailRef.current) {
          const menuLeft = clampedX - halfMenuW;
          const clampedTailOffset = Math.max(20, Math.min(menuW - 20, pos.x - menuLeft));
          if (Math.abs(clampedTailOffset - lastTailX) >= 0.4) {
            lastTailX = clampedTailOffset;
            tailRef.current.style.left = `${clampedTailOffset}px`;
          }
        }
      }
      animId = requestAnimationFrame(update);
    };
    update();
    return () => {
      cancelAnimationFrame(animId);
      resizeObserver?.disconnect();
    };
  }, [juroMenuOpen, actionMenuStyle, containerRef, juroMenuRef, tailRef, juroScreenPosRef]);

  // Dismiss Juro menu when tapping outside
  useEffect(() => {
    if (!juroMenuOpen || actionMenuStyle !== "floating") return;
    const onWindowPointer = (e: Event) => {
      if (Date.now() - lastJuroPointerDownAtRef.current < 80) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest?.('[data-juro-menu="true"]') || juroMenuRef.current?.contains(target)) {
        return;
      }
      closeJuroMenu();
    };
    const timer = setTimeout(() => {
      window.addEventListener("pointerdown", onWindowPointer);
    }, 80);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pointerdown", onWindowPointer);
    };
  }, [juroMenuOpen, actionMenuStyle, closeJuroMenu, juroMenuRef, lastJuroPointerDownAtRef]);

  return {
    highlightSidebarCatch,
    isTourAbsorbing,
    forceSidebarOpenNonce,
    guideButtonRef,
    handleFinishIntro,
    handleTourAbsorbStart,
    handleFinishTourWithCatch,
    handleNextTourStepWithCatch,
  };
}
