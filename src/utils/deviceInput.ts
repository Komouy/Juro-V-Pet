/**
 * Detects touch/mobile devices where the on-screen analog joystick is shown.
 * Shared across JuroAnalogJoystick, ActionDock, and ActionTray so HUD layout
 * stays synchronized and never overlaps the analog control.
 */
export function isTouchMobileDevice(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return false;
  }
  const ua = navigator.userAgent || "";
  if (/Android|iPhone|iPad|iPod|Mobile|Silk|Opera Mini|IEMobile/i.test(ua)) {
    return true;
  }
  if (typeof window.matchMedia === "function") {
    if (window.matchMedia("(pointer: coarse)").matches) return true;
  }
  return false;
}

/**
 * Returns true when running inside the packaged Capacitor Android/iOS native app.
 */
export function isNativeCapacitorApp(): boolean {
  if (typeof window === "undefined") return false;
  const cap = (window as unknown as {
    Capacitor?: { isNativePlatform?: () => boolean };
  }).Capacitor;
  return Boolean(cap?.isNativePlatform?.());
}
