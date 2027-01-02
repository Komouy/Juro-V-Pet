import {
  FORAGE_ITEM_CATALOG,
  FORAGE_SPAWN_SLOTS,
  type ForageItemSpec,
  type ForageSpawnSlot,
} from "../../data/foragingCatalog";

export const FORAGE_WINDOW_MS = 10 * 60 * 1000;
export const FORAGE_MAX_ACTIVE_SPOTS = 3;

export interface ActiveForageSpot extends ForageSpawnSlot {
  spec: ForageItemSpec;
}

export function getForageWindowId(nowMs: number = Date.now()): number {
  return Math.floor(Math.max(0, nowMs) / FORAGE_WINDOW_MS);
}

/**
 * Deterministically picks up to FORAGE_MAX_ACTIVE_SPOTS distinct valley slots
 * for the given time window, excluding already-collected spot IDs.
 */
export function getActiveForageSpots(
  windowId: number,
  collectedSpotIds: readonly string[]
): ActiveForageSpot[] {
  const total = FORAGE_SPAWN_SLOTS.length;
  if (total === 0) return [];

  const pickedIndices: number[] = [];
  let seed = ((windowId * 2654435761) >>> 0) || 1337;

  while (pickedIndices.length < Math.min(FORAGE_MAX_ACTIVE_SPOTS, total)) {
    seed = ((seed * 1664525 + 1013904223) >>> 0);
    const idx = seed % total;
    if (!pickedIndices.includes(idx)) {
      pickedIndices.push(idx);
    }
  }

  const collectedSet = new Set(collectedSpotIds);
  const active: ActiveForageSpot[] = [];
  for (const idx of pickedIndices) {
    const slot = FORAGE_SPAWN_SLOTS[idx];
    if (!collectedSet.has(slot.id)) {
      active.push({
        ...slot,
        spec: FORAGE_ITEM_CATALOG[slot.kind],
      });
    }
  }
  return active;
}
