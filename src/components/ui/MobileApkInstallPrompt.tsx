import React, { useState } from "react";
import { RpgCloseIcon, RpgDownloadIcon } from "./JuroRpgIcons";
import { soundEffects } from "../../engine/audio/soundEffects";
import { DEFAULT_APK_DOWNLOAD_URL } from "../../services/appUpdateService";

export const APK_DOWNLOAD_URL = DEFAULT_APK_DOWNLOAD_URL;

const DISMISS_KEY = "juro_apk_prompt_dismissed_v1";

function isNativeOrStandaloneApp(): boolean {
  if (typeof window === "undefined") return false;
  const cap = (window as unknown as {
    Capacitor?: { isNativePlatform?: () => boolean };
  }).Capacitor;
  if (cap?.isNativePlatform?.()) return true;

  const nav = window.navigator as Navigator & { standalone?: boolean };
  if (nav.standalone === true) return true;

  if (typeof window.matchMedia === "function") {
    if (
      window.matchMedia("(display-mode: standalone)").matches ||
      window.matchMedia("(display-mode: fullscreen)").matches
    ) {
      return true;
    }
  }
  return false;
}

function isMobileBrowser(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return false;
  }
  const ua = navigator.userAgent || "";
  if (/Android|iPhone|iPad|iPod|Mobile|Silk|Opera Mini|IEMobile/i.test(ua)) {
    return true;
  }
  if (typeof window.matchMedia === "function") {
    const isCoarse = window.matchMedia("(pointer: coarse)").matches;
    const shortSide = Math.min(window.innerWidth, window.innerHeight);
    if (isCoarse && shortSide < 900) return true;
  }
  return false;
}

function shouldShowPromptInitial(): boolean {
  if (typeof window === "undefined") return false;
  if (isNativeOrStandaloneApp()) return false;
  if (!isMobileBrowser()) return false;
  try {
    return window.sessionStorage.getItem(DISMISS_KEY) !== "1";
  } catch {
    return true;
  }
}

export const MobileApkInstallPrompt: React.FC = () => {
  const [visible, setVisible] = useState<boolean>(shouldShowPromptInitial);

  if (!visible) return null;

  const handleDismiss = () => {
    soundEffects.playClick();
    try {
      window.sessionStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // Abaikan jika sessionStorage tidak tersedia
    }
    setVisible(false);
  };

  const handleDownload = () => {
    soundEffects.playClick();
    window.open(APK_DOWNLOAD_URL, "_blank", "noopener,noreferrer");
  };

  return (
    <div
      className="fixed left-1/2 -translate-x-1/2 top-[max(0.5rem,env(safe-area-inset-top))] land-short:top-auto land-short:left-auto land-short:translate-x-0 land-short:right-[max(0.75rem,env(safe-area-inset-right))] land-short:bottom-[max(3.5rem,calc(env(safe-area-inset-bottom)+3rem))] z-[90] w-fit max-w-[calc(100vw-1.5rem)] pointer-events-none"
    >
      <div
        role="region"
        aria-label="Unduh aplikasi JURO Si Pangsit"
        className="pointer-events-auto flex items-center gap-2 rounded-lg border border-[#3B2314]/70 bg-[#FFF8EA]/95 px-2.5 py-1.5 shadow-[0_2px_0_rgba(36,20,9,0.35)] backdrop-blur-[2px]"
      >
        <RpgDownloadIcon className="h-4 w-4 shrink-0 text-[#B45309]" />
        <span className="text-[11px] font-medium leading-tight text-[#3B2314] whitespace-nowrap">
          Pasang aplikasi JURO Si Pangsit
        </span>
        <button
          type="button"
          onClick={handleDownload}
          className="shrink-0 rounded-md border border-[#3B2314]/70 bg-[#E8822A] px-2 py-0.5 text-[11px] font-semibold text-[#FFFDF8] shadow-[0_1.5px_0_rgba(59,35,20,0.45)] transition-transform active:translate-y-[1px] hover:bg-[#D9741D] cursor-pointer"
        >
          Unduh APK
        </button>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Tutup tawaran unduh aplikasi"
          className="shrink-0 rounded-md p-0.5 text-[#3B2314]/70 transition-colors hover:bg-[#3B2314]/10 hover:text-[#3B2314] cursor-pointer"
        >
          <RpgCloseIcon className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
};
