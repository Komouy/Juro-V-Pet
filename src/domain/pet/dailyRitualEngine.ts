import {
  DAILY_WISH_CATALOG,
  type DailyWishSpec,
  type DailyWishTrigger,
  type RitualStepId,
} from "../../data/dailyRitualCatalog";
import { getLocalDateKey } from "./circadianSchedule";
import { hashDateSeed } from "../social/npcDailyEngine";
import { PANGSIT_CUSTOMER_CATALOG } from "../../data/pangsitCustomerCatalog";

export type SocialNpcId = "flora" | "koko";
export type AffinityVisitorId = "lantern-fox" | "season-traveler";

export interface PangsitCustomerAffinityStat {
  servedCount: number;
  perfectCount: number;
}

export interface DailyRitualPersistedState {
  dateKey: string;
  completedSteps: RitualStepId[];
  wishCompleted: boolean;
  allStepsBonusGranted: boolean;
  ritualStreak: number;
  lastFullRitualDate: string | null;
  completedNpcRequests: string[];
  npcQuestCounts: Record<SocialNpcId, number>;
  visitorAffinity: Record<AffinityVisitorId, number>;
  pangsitCustomerStats: Record<string, PangsitCustomerAffinityStat>;
}

const VALID_STEPS = new Set<RitualStepId>(["meal", "fresh", "bond"]);
const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function createEmptyDailyRitualState(
  dateKey = getLocalDateKey()
): DailyRitualPersistedState {
  return {
    dateKey,
    completedSteps: [],
    wishCompleted: false,
    allStepsBonusGranted: false,
    ritualStreak: 0,
    lastFullRitualDate: null,
    completedNpcRequests: [],
    npcQuestCounts: {
      flora: 0,
      koko: 0,
    },
    visitorAffinity: {
      "lantern-fox": 0,
      "season-traveler": 0,
    },
    pangsitCustomerStats: {},
  };
}

export function getDailyWishForDate(dateKey: string): DailyWishSpec {
  const idx = hashDateSeed(dateKey, "juro-daily-wish") % DAILY_WISH_CATALOG.length;
  return DAILY_WISH_CATALOG[idx];
}

export function mapTriggerToRitualStep(trigger: DailyWishTrigger): RitualStepId {
  if (trigger === "feed") return "meal";
  if (trigger === "bath") return "fresh";
  return "bond";
}

export function pickRitualReactionSpeech(wish: DailyWishSpec, petLevel: number): string {
  const safeLevel = Number.isFinite(petLevel) ? Math.max(1, Math.floor(petLevel)) : 1;
  if (safeLevel <= 4) return wish.speechEarly;
  if (safeLevel <= 9) return wish.speechMid;
  return wish.speechMature;
}

function parseDateKeyUtcMs(dateKey: string): number | null {
  if (!DATE_KEY_PATTERN.test(dateKey)) return null;
  const [year, month, day] = dateKey.split("-").map(Number);
  if (!year || !month || !day) return null;
  return Date.UTC(year, month - 1, day);
}

export function computeNextRitualStreak(
  prevStreak: number,
  lastDate: string | null,
  todayDateKey: string
): number {
  const safePrev = Number.isFinite(prevStreak) ? Math.max(0, Math.floor(prevStreak)) : 0;
  if (!lastDate) return 1;
  if (lastDate === todayDateKey) return Math.max(1, safePrev);

  const prevMs = parseDateKeyUtcMs(lastDate);
  const todayMs = parseDateKeyUtcMs(todayDateKey);
  if (prevMs === null || todayMs === null) return 1;

  const diffDays = Math.round((todayMs - prevMs) / 86_400_000);
  if (diffDays === 1) return safePrev + 1;
  if (diffDays < 0) return Math.max(1, safePrev);
  return 1;
}

export function sanitizeSocialRitualState(
  raw: unknown,
  todayDateKey = getLocalDateKey()
): DailyRitualPersistedState {
  const fallback = createEmptyDailyRitualState(todayDateKey);
  if (!raw || typeof raw !== "object") return fallback;

  const src = raw as Record<string, unknown>;
  const dateKey =
    typeof src.dateKey === "string" && DATE_KEY_PATTERN.test(src.dateKey)
      ? src.dateKey
      : todayDateKey;

  const completedSteps = Array.isArray(src.completedSteps)
    ? Array.from(
        new Set(
          src.completedSteps.filter(
            (s): s is RitualStepId => typeof s === "string" && VALID_STEPS.has(s as RitualStepId)
          )
        )
      )
    : [];

  const ritualStreak =
    typeof src.ritualStreak === "number" && Number.isFinite(src.ritualStreak)
      ? Math.max(0, Math.floor(src.ritualStreak))
      : 0;

  const lastFullRitualDate =
    typeof src.lastFullRitualDate === "string" && DATE_KEY_PATTERN.test(src.lastFullRitualDate)
      ? src.lastFullRitualDate
      : null;

  const completedNpcRequests = Array.isArray(src.completedNpcRequests)
    ? Array.from(
        new Set(
          src.completedNpcRequests.filter(
            (x): x is string =>
              typeof x === "string" &&
              /^\d{4}-\d{2}-\d{2}:(flora|koko)$/.test(x)
          )
        )
      ).slice(-40)
    : [];

  const rawNpcQuestCounts =
    src.npcQuestCounts && typeof src.npcQuestCounts === "object"
      ? (src.npcQuestCounts as Record<string, unknown>)
      : {};

  const rawAffinity =
    src.visitorAffinity && typeof src.visitorAffinity === "object"
      ? (src.visitorAffinity as Record<string, unknown>)
      : {};

  const safeAff = (val: unknown) =>
    typeof val === "number" && Number.isFinite(val) ? Math.max(0, Math.floor(val)) : 0;

  const validCustomerIds = new Set<string>(PANGSIT_CUSTOMER_CATALOG.map((c) => c.id));
  const rawPangsitStats =
    src.pangsitCustomerStats && typeof src.pangsitCustomerStats === "object"
      ? (src.pangsitCustomerStats as Record<string, unknown>)
      : {};
  const pangsitCustomerStats: Record<string, PangsitCustomerAffinityStat> = {};
  for (const [custId, entry] of Object.entries(rawPangsitStats)) {
    if (!validCustomerIds.has(custId) || !entry || typeof entry !== "object") continue;
    const obj = entry as Record<string, unknown>;
    const servedCount = safeAff(obj.servedCount);
    const perfectCount = Math.min(servedCount, safeAff(obj.perfectCount));
    if (servedCount > 0) {
      pangsitCustomerStats[custId] = { servedCount, perfectCount };
    }
  }

  return {
    dateKey,
    completedSteps,
    wishCompleted: Boolean(src.wishCompleted),
    allStepsBonusGranted: Boolean(src.allStepsBonusGranted),
    ritualStreak,
    lastFullRitualDate,
    completedNpcRequests,
    npcQuestCounts: {
      flora: safeAff(rawNpcQuestCounts.flora),
      koko: safeAff(rawNpcQuestCounts.koko),
    },
    visitorAffinity: {
      "lantern-fox": safeAff(rawAffinity["lantern-fox"]),
      "season-traveler": safeAff(rawAffinity["season-traveler"]),
    },
    pangsitCustomerStats,
  };
}

export function mergeSocialRitualStates(
  local: DailyRitualPersistedState,
  remoteRaw: unknown,
  todayDateKey = getLocalDateKey()
): { state: DailyRitualPersistedState; changed: boolean } {
  const remote = sanitizeSocialRitualState(remoteRaw, todayDateKey);
  const useRemoteDay = remote.dateKey > local.dateKey;
  const sameDay = remote.dateKey === local.dateKey;

  const nextDateKey = useRemoteDay ? remote.dateKey : local.dateKey;
  const nextCompletedSteps = useRemoteDay
    ? remote.completedSteps
    : sameDay
    ? Array.from(new Set([...local.completedSteps, ...remote.completedSteps]))
    : local.completedSteps;

  const nextWishCompleted = useRemoteDay
    ? remote.wishCompleted
    : sameDay
    ? local.wishCompleted || remote.wishCompleted
    : local.wishCompleted;

  const nextAllStepsBonusGranted = useRemoteDay
    ? remote.allStepsBonusGranted
    : sameDay
    ? local.allStepsBonusGranted || remote.allStepsBonusGranted
    : local.allStepsBonusGranted;

  const nextLastFullDate =
    !local.lastFullRitualDate
      ? remote.lastFullRitualDate
      : !remote.lastFullRitualDate
      ? local.lastFullRitualDate
      : remote.lastFullRitualDate > local.lastFullRitualDate
      ? remote.lastFullRitualDate
      : local.lastFullRitualDate;

  const nextStreak = Math.max(local.ritualStreak, remote.ritualStreak);

  const nextNpcRequests = Array.from(
    new Set([...local.completedNpcRequests, ...remote.completedNpcRequests])
  )
    .sort()
    .slice(-40);

  const nextNpcQuestCounts: Record<SocialNpcId, number> = {
    flora: Math.max(local.npcQuestCounts?.flora ?? 0, remote.npcQuestCounts?.flora ?? 0),
    koko: Math.max(local.npcQuestCounts?.koko ?? 0, remote.npcQuestCounts?.koko ?? 0),
  };

  const nextAffinity: Record<AffinityVisitorId, number> = {
    "lantern-fox": Math.max(
      local.visitorAffinity["lantern-fox"],
      remote.visitorAffinity["lantern-fox"]
    ),
    "season-traveler": Math.max(
      local.visitorAffinity["season-traveler"],
      remote.visitorAffinity["season-traveler"]
    ),
  };

  const nextPangsitStats: Record<string, PangsitCustomerAffinityStat> = {};
  const allCustIds = new Set<string>([
    ...Object.keys(local.pangsitCustomerStats ?? {}),
    ...Object.keys(remote.pangsitCustomerStats ?? {}),
  ]);
  let pangsitStatsChanged = false;
  for (const custId of allCustIds) {
    const loc = local.pangsitCustomerStats?.[custId] ?? { servedCount: 0, perfectCount: 0 };
    const rem = remote.pangsitCustomerStats?.[custId] ?? { servedCount: 0, perfectCount: 0 };
    const servedCount = Math.max(loc.servedCount, rem.servedCount);
    const perfectCount = Math.min(servedCount, Math.max(loc.perfectCount, rem.perfectCount));
    if (servedCount > 0) {
      nextPangsitStats[custId] = { servedCount, perfectCount };
    }
    if (servedCount !== loc.servedCount || perfectCount !== loc.perfectCount) {
      pangsitStatsChanged = true;
    }
  }

  const merged: DailyRitualPersistedState = {
    dateKey: nextDateKey,
    completedSteps: nextCompletedSteps,
    wishCompleted: nextWishCompleted,
    allStepsBonusGranted: nextAllStepsBonusGranted,
    ritualStreak: nextStreak,
    lastFullRitualDate: nextLastFullDate,
    completedNpcRequests: nextNpcRequests,
    npcQuestCounts: nextNpcQuestCounts,
    visitorAffinity: nextAffinity,
    pangsitCustomerStats: nextPangsitStats,
  };

  const changed =
    merged.dateKey !== local.dateKey ||
    merged.completedSteps.length !== local.completedSteps.length ||
    merged.wishCompleted !== local.wishCompleted ||
    merged.allStepsBonusGranted !== local.allStepsBonusGranted ||
    merged.ritualStreak !== local.ritualStreak ||
    merged.lastFullRitualDate !== local.lastFullRitualDate ||
    merged.completedNpcRequests.length !== local.completedNpcRequests.length ||
    merged.npcQuestCounts.flora !== (local.npcQuestCounts?.flora ?? 0) ||
    merged.npcQuestCounts.koko !== (local.npcQuestCounts?.koko ?? 0) ||
    merged.visitorAffinity["lantern-fox"] !== local.visitorAffinity["lantern-fox"] ||
    merged.visitorAffinity["season-traveler"] !== local.visitorAffinity["season-traveler"] ||
    pangsitStatsChanged;

  return { state: merged, changed };
}
