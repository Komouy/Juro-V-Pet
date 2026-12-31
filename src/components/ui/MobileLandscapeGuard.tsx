import React, { useCallback, useEffect, useState } from "react";
import { soundEffects } from "../../engine/audio/soundEffects";

type LockableScreenOrientation = ScreenOrientation & {
  lock?: (orientation: "landscape" | "landscape-primary") => Promise<void>;
};

function isMobilePortraitViewport(): boolean {
  if (typeof window === "undefined") return false;
  const w = window.innerWidth;
  const h = window.innerHeight;
  if (w <= 0 || h <= 0) return false;
  const shortSide = Math.min(w, h);
  const coarse =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(pointer: coarse)").matches;
  const touchPoints = typeof navigator !== "undefined" ? navigator.maxTouchPoints ?? 0 : 0;
  const isTouchMobile = (coarse || touchPoints > 0) && shortSide < 768;
  return isTouchMobile && h > w * 1.05;
}

async function tryLockLandscape(requestFullscreen = false): Promise<boolean> {
  if (typeof window === "undefined") return false;
  try {
    if (requestFullscreen && document.documentElement && !document.fullscreenElement) {
      const el = document.documentElement as HTMLElement & {
        webkitRequestFullscreen?: () => Promise<void> | void;
      };
      if (typeof el.requestFullscreen === "function") {
        await el.requestFullscreen().catch(() => {});
      } else if (typeof el.webkitRequestFullscreen === "function") {
        el.webkitRequestFullscreen();
      }
    }
    const orientation = window.screen?.orientation as LockableScreenOrientation | undefined;
    if (orientation && typeof orientation.lock === "function") {
      await orientation.lock("landscape");
      return true;
    }
  } catch {
    // Beberapa browser mobile (seperti iOS Safari) mengharuskan rotasi perangkat secara fisik
  }
  return false;
}

/**
 * Automatically locks mobile sessions to landscape orientation when supported and displays
 * a clean, non-AI-slop rotate-to-landscape prompt whenever a phone is held vertically.
 */
export const MobileLandscapeGuard: React.FC = () => {
  const [needsLandscape, setNeedsLandscape] = useState(() => isMobilePortraitViewport());

  useEffect(() => {
    if (typeof window === "undefined") return;

    const update = () => {
      setNeedsLandscape(isMobilePortraitViewport());
    };

    const handleFirstGesture = () => {
      if (isMobilePortraitViewport()) {
        void tryLockLandscape(false);
      }
    };

    window.addEventListener("resize", update, { passive: true });
    window.addEventListener("orientationchange", update, { passive: true });
    window.addEventListener("pointerdown", handleFirstGesture, { passive: true, once: true });

    // Upaya kunci otomatis segera saat membuka di perangkat yang mendukung tanpa fullscreen
    if (isMobilePortraitViewport()) {
      void tryLockLandscape(false);
    }

    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
      window.removeEventListener("pointerdown", handleFirstGesture);
    };
  }, []);

  const handleActivateLandscape = useCallback(async () => {
    soundEffects.playClick();
    await tryLockLandscape(true);
    setNeedsLandscape(isMobilePortraitViewport());
  }, []);

  if (!needsLandscape) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Mode Lanskap Diperlukan"
      className="fixed inset-0 z-[200] flex items-center justify-center p-6 bg-[#241409]/92 select-none"
    >
      <div className="w-full max-w-[300px] rounded-[12px] bg-[#FAF3E3] border-2 border-[#3B2314] shadow-[inset_0_2px_0_#FFFFFF,0_5px_0_#1A0E06] p-5 flex flex-col items-center text-center gap-4">
        <div className="w-16 h-16 rounded-[10px] bg-[#EFE4CE] border-2 border-[#3B2314] shadow-[inset_0_2px_0_rgba(255,255,255,0.65)] flex items-center justify-center">
          <svg
            viewBox="0 0 48 48"
            width={42}
            height={42}
            fill="none"
            aria-hidden="true"
          >
            {/* Landscape phone silhouette */}
            <rect
              x="7"
              y="15"
              width="34"
              height="20"
              rx="4"
              fill="#FFF9ED"
              stroke="#3B2314"
              strokeWidth="2.4"
            />
            <rect x="12" y="19" width="22" height="12" rx="1.5" fill="#FDBA74" stroke="#3B2314" strokeWidth="1.5" />
            <circle cx="37.2" cy="25" r="1.4" fill="#3B2314" />
            {/* Curved rotate arrow above */}
            <path
              d="M15 10 C19 6, 29 6, 33 10"
              stroke="#E86A17"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
            <path
              d="M30 6.5 L33.8 10.4 L29.2 11.4"
              stroke="#E86A17"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        <div className="space-y-1">
          <h2 className="font-sans text-sm font-extrabold uppercase tracking-wide text-[#2D1A0E]">
            Mode Lanskap
          </h2>
          <p className="font-sans text-xs font-medium text-[#5C3D23] leading-relaxed">
            Putar ponsel secara mendatar agar seluruh lembah dan meja Toko Pangsit terlihat utuh.
          </p>
        </div>

        <button
          type="button"
          onClick={handleActivateLandscape}
          className="console-btn-bevel w-full py-2.5 px-4 rounded-[8px] bg-[#E86A17] hover:bg-[#D85E10] text-white border-2 border-[#3B2314] shadow-[inset_0_2px_0_rgba(255,255,255,0.28),0_3px_0_#241409] font-sans text-xs font-bold uppercase tracking-wide cursor-pointer"
        >
          Putar ke Lanskap
        </button>
      </div>
    </div>
  );
};
