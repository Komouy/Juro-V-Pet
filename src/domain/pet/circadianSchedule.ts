import type { PetAttributes } from "../../types/pet";

/**
 * 1 bar remaining out of 4 segments in StatBars (25% or below when rounded).
 */
export const ONE_BAR_STAT_THRESHOLD = 25;
export const MIN_CIRCADIAN_STAT_FLOOR = 10;
export const POST_NAP_DAYTIME_ENERGY_FLOOR = 35;

const MAX_INTEGRATION_WINDOW_MS = 36 * 3_600_000;

export function isStatAtOneBar(value: number): boolean {
  return Math.round(value) <= ONE_BAR_STAT_THRESHOLD;
}

export function getLocalDateKey(timestampMs: number = Date.now()): string {
  const d = new Date(timestampMs);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function isDaytimeHour(hour: number): boolean {
  return hour >= 6 && hour < 21;
}

/**
 * Hunger decay synced to 3 meals/day: Pagi (~07:30), Siang (~13:00), Malam (~19:30).
 */
export function getHungerDecayPerHour(hour: number): number {
  if (hour >= 6 && hour < 10) return 15.0;
  if (hour >= 10 && hour < 11) return 8.0;
  if (hour >= 11 && hour < 15) return 15.0;
  if (hour >= 15 && hour < 17) return 7.5;
  if (hour >= 17 && hour < 21) return 15.0;
  return 3.5;
}

/**
 * Cleanliness decay synced to 2 baths/day: Pagi (~07:30) and Sore (~16:30).
 */
export function getCleanlinessDecayPerHour(hour: number): number {
  if (hour >= 6 && hour < 9) return 10.0;
  if (hour >= 9 && hour < 15) return 7.5;
  if (hour >= 15 && hour < 19) return 10.5;
  return 3.2;
}

/**
 * Energy decay when awake: fast at night (21:00 - 05:59), gentle for 1 daytime nap,
 * and minimal once Juro has already napped today.
 */
export function getAwakeEnergyDecayPerHour(
  hour: number,
  hasSleptThisDaytime: boolean
): number {
  if (!isDaytimeHour(hour)) return 30.0;
  if (hasSleptThisDaytime) return 2.5;
  if (hour >= 6 && hour < 12) return 7.5;
  if (hour >= 12 && hour < 16) return 10.0;
  return 4.0;
}

function startOfNextHourMs(timestampMs: number): number {
  const d = new Date(timestampMs);
  d.setMinutes(0, 0, 0);
  d.setHours(d.getHours() + 1);
  return d.getTime();
}

export interface CircadianIntegrationInput extends PetAttributes {
  isSleeping: boolean;
  lastDaytimeSleepDate: string | null;
  fromMs: number;
  toMs: number;
}

export interface CircadianIntegrationResult extends PetAttributes {
  lastDaytimeSleepDate: string | null;
  lastUpdated: number;
}

/**
 * Integrates Juro's needs piecewise over local clock hours so live ticks
 * and offline timestamp jumps produce identical circadian progression.
 */
export function integrateCircadianNeeds(
  input: CircadianIntegrationInput
): CircadianIntegrationResult {
  const { isSleeping, fromMs, toMs } = input;
  let {
    hunger,
    energy,
    happiness,
    cleanliness,
    affection,
    lastDaytimeSleepDate,
  } = input;

  if (!Number.isFinite(fromMs) || !Number.isFinite(toMs) || toMs <= fromMs) {
    return {
      hunger,
      energy,
      happiness,
      cleanliness,
      affection,
      lastDaytimeSleepDate,
      lastUpdated: Number.isFinite(toMs) ? toMs : Date.now(),
    };
  }

  let cursor = Math.max(fromMs, toMs - MAX_INTEGRATION_WINDOW_MS);

  while (cursor < toMs) {
    const nextBoundary = Math.min(toMs, startOfNextHourMs(cursor));
    const dtHours = (nextBoundary - cursor) / 3_600_000;
    const d = new Date(cursor);
    const hour = d.getHours();
    const dateKey = getLocalDateKey(cursor);

    hunger = Math.max(
      MIN_CIRCADIAN_STAT_FLOOR,
      hunger - getHungerDecayPerHour(hour) * dtHours
    );
    cleanliness = Math.max(
      MIN_CIRCADIAN_STAT_FLOOR,
      cleanliness - getCleanlinessDecayPerHour(hour) * dtHours
    );

    const happyRate = isDaytimeHour(hour) ? 3.5 : 1.0;
    const affectRate = isDaytimeHour(hour) ? 2.5 : 0.8;
    happiness = Math.max(18, happiness - happyRate * dtHours);
    affection = Math.max(15, affection - affectRate * dtHours);

    if (isSleeping) {
      energy = Math.min(100, energy + 45 * dtHours);
      if (hour >= 6 && hour < 20 && energy >= 60) {
        lastDaytimeSleepDate = dateKey;
      }
    } else {
      const sleptToday = lastDaytimeSleepDate === dateKey;
      const eFloor =
        isDaytimeHour(hour) && sleptToday
          ? POST_NAP_DAYTIME_ENERGY_FLOOR
          : MIN_CIRCADIAN_STAT_FLOOR;
      energy = Math.max(
        eFloor,
        energy - getAwakeEnergyDecayPerHour(hour, sleptToday) * dtHours
      );
    }

    cursor = nextBoundary;
  }

  return {
    hunger,
    energy,
    happiness,
    cleanliness,
    affection,
    lastDaytimeSleepDate,
    lastUpdated: toMs,
  };
}
