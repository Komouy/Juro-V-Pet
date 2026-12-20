/**
 * Pure domain validators for economy, currency, and inventory quantities.
 */

/**
 * Returns a positive finite integer, or 0 if the input is invalid,
 * non-finite, fractional-to-zero, or non-positive.
 */
export function toPositiveInt(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const floored = Math.floor(value);
  return floored > 0 ? floored : 0;
}

/**
 * Returns a finite integer strictly greater than zero, or null if invalid.
 * Useful when callers want to reject non-integer quantities (e.g. 1.5).
 */
export function parseStrictPositiveInt(value: number): number | null {
  if (!Number.isFinite(value) || !Number.isInteger(value) || value <= 0) {
    return null;
  }
  return value;
}

/**
 * Clamps a numeric value to a non-negative finite number.
 * Returns fallback (default 0) when input is NaN or Infinity.
 */
export function toNonNegativeFinite(value: number, fallback = 0): number {
  if (!Number.isFinite(value)) return fallback;
  return value < 0 ? 0 : value;
}

/**
 * Checks whether a balance can cover a non-negative finite cost.
 */
export function canAfford(balance: number, cost: number): boolean {
  if (!Number.isFinite(balance) || !Number.isFinite(cost) || cost < 0) {
    return false;
  }
  return balance >= cost;
}
