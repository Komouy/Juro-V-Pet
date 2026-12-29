import {
  FLORA_DAILY_DIALOGUES,
  FLORA_DAILY_REQUESTS,
  KOKO_DAILY_NOTES,
  KOKO_DAILY_REQUESTS,
  VISITOR_AFFINITY_TIERS,
  VISITOR_COMPLETED_DIALOGUES,
  VISITOR_DAILY_DIALOGUES,
  type FloraDailyRequest,
  type KokoDailyRequest,
  type VisitorAffinityTier,
} from "../../data/npcSocialCatalog";
import type { VisitorId } from "../../data/visitorCatalog";

export function hashDateSeed(dateKey: string, salt: string): number {
  const input = `${dateKey}:${salt}`;
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function getFloraDailyDialogue(dateKey: string): string {
  const idx = hashDateSeed(dateKey, "flora-dialogue") % FLORA_DAILY_DIALOGUES.length;
  return FLORA_DAILY_DIALOGUES[idx];
}

export function getFloraDailyRequest(dateKey: string, floraLevel = 1): FloraDailyRequest {
  const safeLevel = Number.isFinite(floraLevel) ? Math.max(1, Math.floor(floraLevel)) : 1;
  const eligible = FLORA_DAILY_REQUESTS.filter((r) => r.requiredFloraLevel <= safeLevel);
  const pool = eligible.length > 0 ? eligible : FLORA_DAILY_REQUESTS;
  const idx = hashDateSeed(dateKey, "flora-request") % pool.length;
  return pool[idx];
}

export function getKokoDailyNote(dateKey: string): string {
  const idx = hashDateSeed(dateKey, "koko-note") % KOKO_DAILY_NOTES.length;
  return KOKO_DAILY_NOTES[idx];
}

export function getKokoDailyRequest(dateKey: string): KokoDailyRequest {
  const idx = hashDateSeed(dateKey, "koko-request") % KOKO_DAILY_REQUESTS.length;
  return KOKO_DAILY_REQUESTS[idx];
}

export function getVisitorDailyDialogue(
  visitorId: VisitorId,
  dateKey: string,
  completedToday: boolean
): string {
  if (completedToday) {
    return VISITOR_COMPLETED_DIALOGUES[visitorId];
  }
  const lines = VISITOR_DAILY_DIALOGUES[visitorId];
  const idx = hashDateSeed(dateKey, `visitor-${visitorId}`) % lines.length;
  return lines[idx];
}

export function resolveVisitorAffinityTier(tradeCount: number): VisitorAffinityTier {
  const safeCount = Number.isFinite(tradeCount) ? Math.max(0, Math.floor(tradeCount)) : 0;
  let current = VISITOR_AFFINITY_TIERS[0];
  for (const tier of VISITOR_AFFINITY_TIERS) {
    if (safeCount >= tier.minTrades) {
      current = tier;
    }
  }
  return current;
}

export interface NpcRequestStockEvaluation {
  availableCount: number;
  missingCount: number;
  canFulfill: boolean;
}

export function evaluateFloraRequestStock(
  req: FloraDailyRequest,
  cropInventory: Record<string, { seedId: string; count: number }>
): NpcRequestStockEvaluation {
  let available = 0;
  for (const entry of Object.values(cropInventory)) {
    if (entry.seedId === req.seedId && entry.count > 0) {
      available += Math.floor(entry.count);
    }
  }
  const missing = Math.max(0, req.qty - available);
  return {
    availableCount: available,
    missingCount: missing,
    canFulfill: available >= req.qty,
  };
}

export interface KokoStockSources {
  cookedInventory: Record<string, number>;
  caughtFish: Record<string, { count: number; bestWeight: number }>;
  crystals: Record<string, number>;
}

export function evaluateKokoRequestStock(
  req: KokoDailyRequest,
  sources: KokoStockSources
): NpcRequestStockEvaluation {
  let available = 0;
  if (req.itemKind === "dish") {
    available = Math.max(0, Math.floor(sources.cookedInventory[req.itemId] ?? 0));
  } else if (req.itemKind === "fish") {
    available = Math.max(0, Math.floor(sources.caughtFish[req.itemId]?.count ?? 0));
  } else if (req.itemKind === "crystal" && req.itemId !== "diamond") {
    available = Math.max(0, Math.floor(sources.crystals[req.itemId] ?? 0));
  }
  const missing = Math.max(0, req.qty - available);
  return {
    availableCount: available,
    missingCount: missing,
    canFulfill: available >= req.qty,
  };
}
