/**
 * Lightweight zero-re-render analog joystick state for World Juro manual 360-degree movement.
 * When released, Juro stays put for 3 seconds before resuming autonomous free-roam.
 */
export const ANALOG_IDLE_FREE_ROAM_MS = 3000;

export const juroAnalogInput = {
  x: 0,
  y: 0,
  lastActiveAt: 0,
};

export function setJuroAnalogInput(x: number, y: number): void {
  juroAnalogInput.x = x;
  juroAnalogInput.y = y;
  if (Math.hypot(x, y) > 0.08) {
    juroAnalogInput.lastActiveAt = Date.now();
  }
}

export function isJuroAnalogActive(): boolean {
  return Math.hypot(juroAnalogInput.x, juroAnalogInput.y) > 0.08;
}

export function isJuroAnalogIdleCooldownActive(nowMs = Date.now()): boolean {
  if (juroAnalogInput.lastActiveAt === 0) return false;
  return nowMs - juroAnalogInput.lastActiveAt < ANALOG_IDLE_FREE_ROAM_MS;
}
