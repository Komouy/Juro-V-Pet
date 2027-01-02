import React, { useEffect, useState } from "react";
import { checkForAppUpdate } from "../../services/appUpdateService";
import { soundEffects } from "../../engine/audio/soundEffects";
import { RpgCloseIcon, RpgDownloadIcon } from "./JuroRpgIcons";

const DISMISS_SESSION_KEY = "juro_update_banner_dismissed_ver_v1";

interface AvailableUpdateInfo {
  currentVersion: string;
  latestVersion: string;
  downloadUrl: string;
}

function readDismissedVersion(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage.getItem(DISMISS_SESSION_KEY);
  } catch {
    return null;
  }
}

function writeDismissedVersion(version: string): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(DISMISS_SESSION_KEY, version);
  } catch {
    // Abaikan jika sessionStorage tidak tersedia
  }
}

function openExternalDownload(url: string): void {
  if (typeof document === "undefined") return;
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.target = "_blank";
  anchor.rel = "noopener noreferrer";
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}

/**
 * Automatic in-game update notification banner:
 * Checks GitHub Releases quietly when online and invites players on older versions
 * to download the latest APK without blocking gameplay.
 */
export const AppUpdateNotificationBanner: React.FC = () => {
  const [updateInfo, setUpdateInfo] = useState<AvailableUpdateInfo | null>(null);

  useEffect(() => {
    let cancelled = false;

    const runCheck = () => {
      void checkForAppUpdate().then((res) => {
        if (cancelled || res.status !== "update-available") return;
        if (readDismissedVersion() === res.latestVersion) return;
        setUpdateInfo({
          currentVersion: res.currentVersion,
          latestVersion: res.latestVersion,
          downloadUrl: res.downloadUrl,
        });
      });
    };

    runCheck();
    window.addEventListener("online", runCheck);
    return () => {
      cancelled = true;
      window.removeEventListener("online", runCheck);
    };
  }, []);

  if (!updateInfo) return null;

  return (
    <div
      data-testid="app-update-notification-banner"
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed top-[max(0.5rem,env(safe-area-inset-top,0.5rem))] inset-x-0 z-[120] flex justify-center px-3 select-none"
    >
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="pointer-events-auto flex items-center gap-2.5 max-w-[440px] rounded-[11px] bg-[#FAF3E3] dark:bg-[#1C1917] border border-[#3B2314]/75 dark:border-[#4A3628] shadow-[inset_0_1px_0_#FFFFFF,0_2.5px_0_rgba(36,20,9,0.4)] px-3 py-2 text-[#2D1A0E] dark:text-[#FAF3E3]"
      >
        <div className="min-w-0 flex-1">
          <div className="text-[11px] sm:text-[12px] font-black leading-tight truncate">
            Pembaruan v{updateInfo.latestVersion} Tersedia
          </div>
          <div className="text-[10px] font-semibold text-[#6B4A31] dark:text-[#C4B29D] truncate">
            Versi saat ini v{updateInfo.currentVersion} · Unduh versi terbaru
          </div>
        </div>

        <button
          type="button"
          data-testid="app-update-download-btn"
          onClick={() => {
            soundEffects.playPop();
            openExternalDownload(updateInfo.downloadUrl);
          }}
          className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[8px] bg-[#E86A17] hover:bg-[#D45B0E] text-white border border-[#3B2314]/70 shadow-[0_1.5px_0_rgba(36,20,9,0.4)] text-[11px] font-black cursor-pointer"
        >
          <RpgDownloadIcon size={13} />
          <span>Unduh</span>
        </button>

        <button
          type="button"
          data-testid="app-update-dismiss-btn"
          aria-label="Tutup notifikasi pembaruan"
          onClick={() => {
            soundEffects.playDismiss();
            writeDismissedVersion(updateInfo.latestVersion);
            setUpdateInfo(null);
          }}
          className="shrink-0 w-7 h-7 flex items-center justify-center rounded-[7px] bg-[#EFE4CE] dark:bg-[#29231E] border border-[#3B2314]/55 hover:border-[#E86A17] cursor-pointer"
        >
          <RpgCloseIcon size={13} />
        </button>
      </div>
    </div>
  );
};
