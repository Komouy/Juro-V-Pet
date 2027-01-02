import {
  FLORA_DAILY_DIALOGUES,
  FLORA_DAILY_REQUESTS,
  FLORA_QUEST_THANK_YOU_LINES,
  FLORA_SHOP_GREETINGS,
  KOKO_DAILY_NOTES,
  KOKO_DAILY_REQUESTS,
  KOKO_QUEST_THANK_YOU_LINES,
  KOKO_SHOP_GREETINGS,
  VISITOR_AFFINITY_TIERS,
  VISITOR_BARTER_SPEECH,
  VISITOR_COMPLETED_DIALOGUES,
  VISITOR_DAILY_DIALOGUES,
  VISITOR_SHOP_GREETINGS,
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

export function getFloraShopGreeting(dateKey: string, completedCount = 0): string {
  const safeCount = Number.isFinite(completedCount) ? Math.max(0, Math.floor(completedCount)) : 0;
  const idx = (hashDateSeed(dateKey, "flora-greeting") + safeCount) % FLORA_SHOP_GREETINGS.length;
  return FLORA_SHOP_GREETINGS[idx];
}

export function getFloraQuestThankYou(completedCount: number): string {
  const safeCount = Number.isFinite(completedCount) ? Math.max(0, Math.floor(completedCount)) : 0;
  return FLORA_QUEST_THANK_YOU_LINES[safeCount % FLORA_QUEST_THANK_YOU_LINES.length];
}

export function getFloraQuestSpeech(req: FloraDailyRequest): string {
  return `Bibi lagi butuh ${req.qty} ${req.cropName} buat di rak kios. Ada simpanan?`;
}

function selectRotatingFromPool<T extends { id: string }>(
  pool: T[],
  dateKey: string,
  salt: string,
  completedCount: number
): T {
  const safeCount = Number.isFinite(completedCount) ? Math.max(0, Math.floor(completedCount)) : 0;
  const baseIdx = hashDateSeed(dateKey, salt) % pool.length;
  if (pool.length <= 1 || safeCount === 0) {
    return pool[baseIdx];
  }
  // Cycle smoothly across the entire pool without repeating consecutive quests
  const idx = (baseIdx + safeCount) % pool.length;
  return pool[idx];
}

export function getRotatingFloraQuest(
  dateKey: string,
  floraLevel = 1,
  completedCount = 0
): FloraDailyRequest {
  const safeLevel = Number.isFinite(floraLevel) ? Math.max(1, Math.floor(floraLevel)) : 1;
  const eligible = FLORA_DAILY_REQUESTS.filter((r) => r.requiredFloraLevel <= safeLevel);
  const pool = eligible.length > 0 ? eligible : FLORA_DAILY_REQUESTS;
  return selectRotatingFromPool(pool, dateKey, "flora-request", completedCount);
}

export function getFloraDailyRequest(dateKey: string, floraLevel = 1): FloraDailyRequest {
  return getRotatingFloraQuest(dateKey, floraLevel, 0);
}

export function getKokoDailyNote(dateKey: string): string {
  const idx = hashDateSeed(dateKey, "koko-note") % KOKO_DAILY_NOTES.length;
  return KOKO_DAILY_NOTES[idx];
}

export function getKokoShopGreeting(dateKey: string, completedCount = 0): string {
  const safeCount = Number.isFinite(completedCount) ? Math.max(0, Math.floor(completedCount)) : 0;
  const idx = (hashDateSeed(dateKey, "koko-greeting") + safeCount) % KOKO_SHOP_GREETINGS.length;
  return KOKO_SHOP_GREETINGS[idx];
}

export function getKokoQuestThankYou(completedCount: number): string {
  const safeCount = Number.isFinite(completedCount) ? Math.max(0, Math.floor(completedCount)) : 0;
  return KOKO_QUEST_THANK_YOU_LINES[safeCount % KOKO_QUEST_THANK_YOU_LINES.length];
}

export function getKokoQuestSpeech(req: KokoDailyRequest): string {
  if (req.itemKind === "fish") {
    return `Pak Koko lagi cari ${req.qty} ${req.itemName} segar. Ada tangkapan?`;
  }
  if (req.itemKind === "crystal") {
    return `Pak Koko lagi butuh ${req.qty} ${req.itemName} buat lentera warung. Boleh bantu?`;
  }
  return `Pak Koko lagi cari ${req.qty} ${req.itemName} hangat buat meja depan. Ada sisa?`;
}

export function getRotatingKokoQuest(
  dateKey: string,
  completedCount = 0
): KokoDailyRequest {
  return selectRotatingFromPool(KOKO_DAILY_REQUESTS, dateKey, "koko-request", completedCount);
}

export function getKokoDailyRequest(dateKey: string): KokoDailyRequest {
  return getRotatingKokoQuest(dateKey, 0);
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

export function getVisitorShopGreeting(visitorId: VisitorId, dateKey: string): string {
  const lines = VISITOR_SHOP_GREETINGS[visitorId];
  const idx = hashDateSeed(dateKey, `visitor-greeting-${visitorId}`) % lines.length;
  return lines[idx];
}

export function getVisitorBarterSpeech(visitorId: VisitorId, completedToday: boolean): string {
  return completedToday
    ? VISITOR_COMPLETED_DIALOGUES[visitorId]
    : VISITOR_BARTER_SPEECH[visitorId];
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
