import {
  VALLEY_ORDER_POOL,
  VALLEY_RANK_TIERS,
  type ValleyOrderRequirement,
  type ValleyOrderTemplate,
  type ValleyRankTier,
} from "../../data/valleyOrdersCatalog";

export interface ActiveValleyOrder extends ValleyOrderTemplate {
  completed: boolean;
}

export interface ValleyOrderPersistedState {
  dateKey: string;
  orders: ActiveValleyOrder[];
  valleyPoints: number;
  completedOrdersTotal: number;
}

export interface ValleyInventorySnapshot {
  cropInventory: Record<string, { seedId: string; count: number }>;
  caughtFish: Record<string, { count: number }>;
  crystals: Record<string, number>;
  cookedInventory: Record<string, number>;
}

export interface RequirementEvaluation {
  requirement: ValleyOrderRequirement;
  owned: number;
  needed: number;
  fulfilled: boolean;
}

export interface OrderEvaluation {
  items: RequirementEvaluation[];
  canComplete: boolean;
}

export interface ValleyRankInfo {
  currentTier: ValleyRankTier;
  nextTier: ValleyRankTier | null;
  valleyPoints: number;
  progressPct: number;
}

export function getLocalOrderDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Deterministically picks 3 daily cross-activity orders (slots 0, 1, 2) for the given dateKey.
 */
export function buildDailyValleyOrders(dateKey: string): ActiveValleyOrder[] {
  const seed = hashSeed(`orders:${dateKey}`);
  const slots: Array<0 | 1 | 2> = [0, 1, 2];

  return slots.map((slot) => {
    const candidates = VALLEY_ORDER_POOL.filter((o) => o.slot === slot);
    const pick = candidates[(seed + slot * 7) % candidates.length];
    return {
      ...pick,
      requirements: pick.requirements.map((r) => ({ ...r })),
      completed: false,
    };
  });
}

export function countOwnedRequirement(
  req: ValleyOrderRequirement,
  inv: ValleyInventorySnapshot
): number {
  switch (req.kind) {
    case "crop":
      return Object.values(inv.cropInventory).reduce(
        (sum, entry) => (entry.seedId === req.itemId ? sum + Math.max(0, entry.count) : sum),
        0
      );
    case "fish":
      return Math.max(0, inv.caughtFish[req.itemId]?.count ?? 0);
    case "crystal":
      return Math.max(0, inv.crystals[req.itemId] ?? 0);
    case "dish":
      return Math.max(0, inv.cookedInventory[req.itemId] ?? 0);
  }
}

export function evaluateOrderRequirements(
  order: Pick<ValleyOrderTemplate, "requirements">,
  inv: ValleyInventorySnapshot
): OrderEvaluation {
  const items: RequirementEvaluation[] = order.requirements.map((requirement) => {
    const owned = countOwnedRequirement(requirement, inv);
    const needed = requirement.qty;
    return {
      requirement,
      owned,
      needed,
      fulfilled: owned >= needed,
    };
  });
  return {
    items,
    canComplete: items.every((item) => item.fulfilled),
  };
}

export function getValleyRankInfo(valleyPoints: number): ValleyRankInfo {
  const safePoints = Math.max(0, Math.floor(Number.isFinite(valleyPoints) ? valleyPoints : 0));
  let currentIdx = 0;
  for (let i = 0; i < VALLEY_RANK_TIERS.length; i++) {
    if (safePoints >= VALLEY_RANK_TIERS[i].minPoints) {
      currentIdx = i;
    }
  }
  const currentTier = VALLEY_RANK_TIERS[currentIdx];
  const nextTier = VALLEY_RANK_TIERS[currentIdx + 1] ?? null;

  if (!nextTier) {
    return {
      currentTier,
      nextTier: null,
      valleyPoints: safePoints,
      progressPct: 100,
    };
  }

  const span = Math.max(1, nextTier.minPoints - currentTier.minPoints);
  const gained = Math.max(0, safePoints - currentTier.minPoints);
  return {
    currentTier,
    nextTier,
    valleyPoints: safePoints,
    progressPct: Math.min(100, Math.round((gained / span) * 100)),
  };
}

export function sanitizeValleyOrderState(
  raw: unknown,
  fallbackDateKey: string = getLocalOrderDateKey()
): ValleyOrderPersistedState {
  const empty: ValleyOrderPersistedState = {
    dateKey: fallbackDateKey,
    orders: buildDailyValleyOrders(fallbackDateKey),
    valleyPoints: 0,
    completedOrdersTotal: 0,
  };

  if (!raw || typeof raw !== "object") return empty;
  const obj = raw as Record<string, unknown>;
  const dateKey =
    typeof obj.dateKey === "string" && /^\d{4}-\d{2}-\d{2}$/.test(obj.dateKey)
      ? obj.dateKey
      : fallbackDateKey;
  const valleyPoints =
    typeof obj.valleyPoints === "number" && Number.isFinite(obj.valleyPoints) && obj.valleyPoints >= 0
      ? Math.floor(obj.valleyPoints)
      : 0;
  const completedOrdersTotal =
    typeof obj.completedOrdersTotal === "number" &&
    Number.isFinite(obj.completedOrdersTotal) &&
    obj.completedOrdersTotal >= 0
      ? Math.floor(obj.completedOrdersTotal)
      : 0;

  const defaultOrders = buildDailyValleyOrders(dateKey);
  if (!Array.isArray(obj.orders)) {
    return { dateKey, orders: defaultOrders, valleyPoints, completedOrdersTotal };
  }

  const completedMap = new Map<string, boolean>();
  for (const item of obj.orders) {
    if (item && typeof item === "object") {
      const rec = item as Record<string, unknown>;
      if (typeof rec.id === "string" && typeof rec.completed === "boolean") {
        completedMap.set(rec.id, rec.completed);
      }
    }
  }

  return {
    dateKey,
    orders: defaultOrders.map((o) => ({
      ...o,
      completed: completedMap.get(o.id) ?? false,
    })),
    valleyPoints,
    completedOrdersTotal,
  };
}
