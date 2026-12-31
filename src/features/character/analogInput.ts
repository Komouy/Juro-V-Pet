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

export function resetJuroAnalogInput(): void {
  juroAnalogInput.x = 0;
  juroAnalogInput.y = 0;
}

export function setJuroAnalogInput(x: number, y: number): void {
  const safeX = Number.isFinite(x) ? Math.max(-1, Math.min(1, x)) : 0;
  const safeY = Number.isFinite(y) ? Math.max(-1, Math.min(1, y)) : 0;
  juroAnalogInput.x = safeX;
  juroAnalogInput.y = safeY;
  if (Math.hypot(safeX, safeY) > 0.08) {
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
