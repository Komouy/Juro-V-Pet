import React, { useCallback, useEffect, useState } from "react";
import { soundEffects } from "../../engine/audio/soundEffects";

type LockableScreenOrientation = ScreenOrientation & {
  lock?: (orientation: "landscape" | "landscape-primary") => Promise<void>;
};

function isTouchMobileDevice(): boolean {
  if (typeof window === "undefined") return false;
  const w = window.innerWidth;
  const h = window.innerHeight;
  if (w <= 0 || h <= 0) return false;
  const shortSide = Math.min(w, h);
  const coarse =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(pointer: coarse)").matches;
  const touchPoints = typeof navigator !== "undefined" ? navigator.maxTouchPoints ?? 0 : 0;
  return (coarse || touchPoints > 0) && shortSide < 768;
}

function isMobilePortraitViewport(): boolean {
  if (!isTouchMobileDevice()) return false;
  return window.innerHeight > window.innerWidth * 1.05;
}

async function requestImmersiveFullscreen(): Promise<void> {
  if (typeof document === "undefined" || document.fullscreenElement) return;
  const el = document.documentElement as HTMLElement & {
    webkitRequestFullscreen?: () => Promise<void> | void;
  };
  try {
    if (typeof el.requestFullscreen === "function") {
      await el.requestFullscreen({ navigationUI: "hide" }).catch(() => el.requestFullscreen());
    } else if (typeof el.webkitRequestFullscreen === "function") {
      el.webkitRequestFullscreen();
    }
  } catch {
    // Beberapa browser mobile membatasi fullscreen tanpa gestur langsung
  }
}

async function tryLockLandscape(requestFullscreen = false): Promise<boolean> {
  if (typeof window === "undefined") return false;
  try {
    if (requestFullscreen) {
      await requestImmersiveFullscreen();
    }
    const orientation = window.screen?.orientation as LockableScreenOrientation | undefined;
    if (orientation && typeof orientation.lock === "function") {
      try {
        await orientation.lock("landscape");
        return true;
      } catch {
        await orientation.lock("landscape-primary");
        return true;
      }
    }
  } catch {
    // Beberapa perangkat mengharuskan rotasi perangkat secara fisik saat kunci rotasi aktif
  }
  return false;
}

/**
 * Mengunci sesi mobile ke orientasi lanskap dan mode layar penuh (immersive fullscreen)
 * serta menampilkan petunjuk ringkas bila perangkat dipegang tegak.
 */
export const MobileLandscapeGuard: React.FC = () => {
  const [needsLandscape, setNeedsLandscape] = useState(() => isMobilePortraitViewport());
  const [rotationLockHint, setRotationLockHint] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const update = () => {
      const portrait = isMobilePortraitViewport();
      setNeedsLandscape(portrait);
      if (!portrait) {
        setRotationLockHint(false);
      }
    };

    const handleFirstGesture = () => {
      if (!isTouchMobileDevice()) return;
      void requestImmersiveFullscreen();
      if (isMobilePortraitViewport()) {
        void tryLockLandscape(true);
      } else {
        void tryLockLandscape(false);
      }
    };

    window.addEventListener("resize", update, { passive: true });
    window.addEventListener("orientationchange", update, { passive: true });
    window.addEventListener("pointerdown", handleFirstGesture, { passive: true, once: true });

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
    window.setTimeout(() => {
      const stillPortrait = isMobilePortraitViewport();
      setNeedsLandscape(stillPortrait);
      if (stillPortrait) {
        setRotationLockHint(true);
      }
    }, 320);
  }, []);

  if (!needsLandscape) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Mode Lanskap Diperlukan"
      className="fixed inset-0 z-[200] flex items-center justify-center p-6 bg-[#241409]/92 select-none"
    >
      <div className="w-full max-w-[290px] rounded-[12px] bg-[#FAF3E3] border border-[#3B2314]/75 shadow-[inset_0_1px_0_#FFFFFF,0_3px_0_#1A0E06] p-5 flex flex-col items-center text-center gap-3.5">
        <div className="w-14 h-14 rounded-[10px] bg-[#EFE4CE] border border-[#3B2314]/70 shadow-[inset_0_1px_0_rgba(255,255,255,0.65)] flex items-center justify-center">
          <svg
            viewBox="0 0 48 48"
            width={38}
            height={38}
            fill="none"
            aria-hidden="true"
          >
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
          {rotationLockHint && (
            <p className="font-sans text-[11px] font-semibold text-[#B84D0D] pt-1 leading-snug">
              Matikan kunci rotasi di panel atas ponsel lalu putar mendatar.
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={handleActivateLandscape}
          className="console-btn-bevel w-full py-2 px-4 rounded-[8px] bg-[#E86A17] hover:bg-[#D85E10] text-white border border-[#3B2314]/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_2px_0_#241409] font-sans text-xs font-bold uppercase tracking-wide cursor-pointer"
        >
          Putar ke Lanskap
        </button>
      </div>
    </div>
  );
};
