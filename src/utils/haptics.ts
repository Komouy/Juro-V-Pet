import { useUIStore } from "../stores/uiStore";

export type HapticPattern = "tap" | "confirm" | "success" | "warning";

const PATTERN_MS: Record<HapticPattern, number | number[]> = {
  tap: 8,
  confirm: 14,
  success: [10, 26, 16],
  warning: [10, 28, 10],
};

/**
 * Fires subtle tactile vibration feedback on supported mobile browsers/WebViews.
 * Respects the user's `hapticsEnabled` setting and safely no-ops on desktop/iOS.
 */
export function triggerHaptic(pattern: HapticPattern = "tap"): boolean {
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") {
    return false;
  }
  if (!useUIStore.getState().hapticsEnabled) {
    return false;
  }
  try {
    return navigator.vibrate(PATTERN_MS[pattern]);
  } catch {
    return false;
  }
}
