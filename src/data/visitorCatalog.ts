import {
  JURO_CAMPFIRE_POS,
  JURO_FISHING_PIER_POS,
  JURO_VISITOR_FOX_POS,
  JURO_VISITOR_TRAVELER_POS,
} from "../engine/world/worldLandmarks";

export type VisitorId = "lantern-fox" | "season-traveler";

export type VisitorLocation = "pier" | "campfire";

export interface VisitorSpec {
  id: VisitorId;
  name: string;
  location: VisitorLocation;
  position: { x: number; z: number };
  rotationY: number;
  requestKind: "epic_or_legendary_fish" | "any_dish";
  requestLabel: string;
  rewardCoins: number;
  rewardCrystal?: {
    id: "amber" | "emerald" | "amethyst";
    amount: number;
    label: string;
  };
}

/**
 * Rotating mysterious valley visitors (1 active per day, deterministic across Solo & Pairing).
 * Positioned safely beside the fishing pier and campfire without overlapping obstacles.
 */
export const VISITOR_CATALOG: VisitorSpec[] = [
  {
    id: "lantern-fox",
    name: "Rubah Lentera",
    location: "pier",
    position: {
      x: JURO_VISITOR_FOX_POS.x,
      z: JURO_VISITOR_FOX_POS.z,
    },
    rotationY: Math.atan2(
      JURO_FISHING_PIER_POS.x - JURO_VISITOR_FOX_POS.x,
      JURO_FISHING_PIER_POS.z - JURO_VISITOR_FOX_POS.z
    ),
    requestKind: "epic_or_legendary_fish",
    requestLabel: "Ikan Epik / Legendaris",
    rewardCoins: 140,
    rewardCrystal: { id: "amethyst", amount: 1, label: "Ametis" },
  },
  {
    id: "season-traveler",
    name: "Pengelana Musim",
    location: "campfire",
    position: {
      x: JURO_VISITOR_TRAVELER_POS.x,
      z: JURO_VISITOR_TRAVELER_POS.z,
    },
    rotationY: Math.atan2(
      JURO_CAMPFIRE_POS.x - JURO_VISITOR_TRAVELER_POS.x,
      JURO_CAMPFIRE_POS.z - JURO_VISITOR_TRAVELER_POS.z
    ),
    requestKind: "any_dish",
    requestLabel: "Hidangan",
    rewardCoins: 85,
    rewardCrystal: { id: "emerald", amount: 1, label: "Zamrud" },
  },
];

export function getVisitorDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Returns true during the 2026 year-end special event (Dec 24–31, 2026),
 * when both Rubah Lentera and Pengelana Musim visit the valley simultaneously.
 */
export function isDualVisitorYearEndEvent(date: Date = new Date()): boolean {
  return (
    date.getFullYear() === 2026 &&
    date.getMonth() === 11 &&
    date.getDate() >= 24 &&
    date.getDate() <= 31
  );
}

/**
 * Returns active valley visitors for the given date.
 * Both visitors stay together until end of 2026; afterwards they rotate daily.
 */
export function getActiveVisitorsForDate(date: Date = new Date()): VisitorSpec[] {
  if (isDualVisitorYearEndEvent(date)) {
    return VISITOR_CATALOG;
  }
  return [getActiveVisitorForDate(date)];
}

/**
 * Deterministic daily rotation so both players in Pairing Mode always see the same visitor.
 */
export function getActiveVisitorForDate(date: Date = new Date()): VisitorSpec {
  const daySeed =
    date.getFullYear() * 372 + (date.getMonth() + 1) * 31 + date.getDate();
  return VISITOR_CATALOG[daySeed % VISITOR_CATALOG.length];
}
