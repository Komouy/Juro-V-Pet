import React, { useEffect } from "react";

type LockableScreenOrientation = ScreenOrientation & {
  lock?: (orientation: "landscape" | "landscape-primary") => Promise<void>;
};

function isCapacitorNative(): boolean {
  if (typeof window === "undefined") return false;
  const cap = (window as unknown as {
    Capacitor?: { isNativePlatform?: () => boolean };
  }).Capacitor;
  return Boolean(cap?.isNativePlatform?.());
}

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
    // Browser yang tidak mendukung orientation.lock (misalnya iOS Safari atau saat kunci rotasi OS aktif)
    // tetap dapat bermain langsung tanpa penghalang modal.
  }
  return false;
}

/**
 * Mengaktifkan mode layar penuh dan kunci lanskap secara senyap pada perangkat mobile (Opsi A):
 * - Di APK Android native: orientasi sensorLandscape & fullscreen ditangani langsung oleh MainActivity.java.
 * - Di browser web mobile (Vercel): meminta fullscreen + orientation.lock('landscape') pada ketukan pertama
 *   tanpa menampilkan modal penghalang rotasi yang menutupi intro maupun permainan.
 */
export const MobileLandscapeGuard: React.FC = () => {
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (isCapacitorNative()) return;

    const handleFirstGesture = () => {
      if (!isTouchMobileDevice()) return;
      void tryLockLandscape(true);
    };

    const handleOrientationChange = () => {
      if (!isTouchMobileDevice()) return;
      if (typeof document !== "undefined" && document.fullscreenElement) {
        void tryLockLandscape(false);
      }
    };

    window.addEventListener("pointerdown", handleFirstGesture, { passive: true, once: true });
    window.addEventListener("orientationchange", handleOrientationChange, { passive: true });

    if (isTouchMobileDevice()) {
      void tryLockLandscape(false);
    }

    return () => {
      window.removeEventListener("pointerdown", handleFirstGesture);
      window.removeEventListener("orientationchange", handleOrientationChange);
    };
  }, []);

  return null;
};
