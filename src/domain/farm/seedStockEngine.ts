import {
  NPC_RESTOCK_INTERVAL_MS,
  SEED_CATALOG,
  type SeedId,
} from "../../data/farmCatalog";

export function getStockWindowId(nowMs: number): number {
  return Math.floor(Math.max(0, nowMs) / NPC_RESTOCK_INTERVAL_MS);
}

export function getNextRefreshMs(nowMs: number): number {
  const windowId = getStockWindowId(nowMs);
  const nextWindowStart = (windowId + 1) * NPC_RESTOCK_INTERVAL_MS;
  return Math.max(0, nextWindowStart - nowMs);
}

function createSeededRng(seed: number): () => number {
  let state = (seed * 2654435761) >>> 0;
  if (state === 0) state = 0x6d2b79f5;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates deterministic seed stock for Bibi Flora every 5-minute window
 * so solo players and paired caregivers automatically see the same rotating shop.
 */
export function generateNpcSeedStock(windowId: number): Record<SeedId, number> {
  const rng = createSeededRng(windowId + 1337);
  const stock = {} as Record<SeedId, number>;

  for (const seed of SEED_CATALOG) {
    const roll = rng();
    if (roll <= seed.restockChance) {
      const qty = Math.max(1, Math.ceil(rng() * seed.maxStockPerCycle));
      stock[seed.id] = qty;
    } else {
      stock[seed.id] = 0;
    }
  }

  return stock;
}
