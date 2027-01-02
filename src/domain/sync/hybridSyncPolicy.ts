import type { PangsitShopLevel } from "../../data/pangsitUpgradeCatalog";
import type { FloraKioskLevel } from "../../data/farmCatalog";
import { sanitizeWarungLevel } from "../economy/warungUpgrades";
import { sanitizeFloraLevel } from "../farm/floraUpgrades";

type WarungLevel = ReturnType<typeof sanitizeWarungLevel>;

export type HybridSessionMode = "solo" | "connecting" | "paired" | "reconnecting";

/**
 * Zone 2 (Shared World Progress) fields that merge monotonically upwards
 * during Pairing sessions without overwriting Zone 1 (Personal Pet & Economy).
 */
export interface SharedWorldProgressInput {
  unlockedSkins?: string[];
  unlockedHats?: string[];
  ownedToys?: string[];
  deepestFloor?: number;
  pickaxeLevel?: number;
  warungLevel?: number;
  pangsitLevel?: number;
  floraLevel?: number;
}

export interface MergedWorldProgress {
  unlockedSkins: string[];
  unlockedHats: string[];
  ownedToys: string[];
  deepestFloor: number;
  pickaxeLevel: number;
  warungLevel: WarungLevel;
  pangsitLevel: PangsitShopLevel;
  floraLevel: FloraKioskLevel;
}

function clampSafePangsitLevel(level: number): PangsitShopLevel {
  if (!Number.isFinite(level)) return 1;
  const rounded = Math.floor(level);
  if (rounded <= 1) return 1;
  if (rounded >= 4) return 4;
  return rounded as PangsitShopLevel;
}

function clampSafeMinInt(val: number | undefined, minVal: number, fallback: number): number {
  if (typeof val !== "number" || !Number.isFinite(val)) return fallback;
  return Math.max(minVal, Math.floor(val));
}

function mergeUniqueStrings(
  localArr: readonly string[] | undefined,
  remoteArr: readonly string[] | undefined
): string[] {
  const seen = new Set<string>();
  if (localArr) {
    for (const item of localArr) {
      if (typeof item === "string" && item.trim()) seen.add(item);
    }
  }
  if (remoteArr) {
    for (const item of remoteArr) {
      if (typeof item === "string" && item.trim()) seen.add(item);
    }
  }
  return Array.from(seen);
}

/**
 * Single authoritative Zone-2 monotonic merger used identically during both
 * `joinRoom` and live `onJuroStateSync` updates. Never touches Zone-1 personal
 * pet vitals, pet name, coins, crystals, fish, food, pantry, or active cosmetics.
 */
export function mergeMonotonicWorldProgress(
  local: SharedWorldProgressInput,
  incoming: SharedWorldProgressInput
): MergedWorldProgress {
  const localFloor = clampSafeMinInt(local.deepestFloor, 1, 1);
  const remoteFloor = clampSafeMinInt(incoming.deepestFloor, 1, 1);
  const localPickaxe = clampSafeMinInt(local.pickaxeLevel, 1, 1);
  const remotePickaxe = clampSafeMinInt(incoming.pickaxeLevel, 1, 1);
  const localWarung = clampSafeMinInt(local.warungLevel, 1, 1);
  const remoteWarung = clampSafeMinInt(incoming.warungLevel, 1, 1);
  const localPangsit = clampSafeMinInt(local.pangsitLevel, 1, 1);
  const remotePangsit = clampSafeMinInt(incoming.pangsitLevel, 1, 1);
  const localFlora = clampSafeMinInt(local.floraLevel, 1, 1);
  const remoteFlora = clampSafeMinInt(incoming.floraLevel, 1, 1);

  return {
    unlockedSkins: mergeUniqueStrings(local.unlockedSkins, incoming.unlockedSkins),
    unlockedHats: mergeUniqueStrings(local.unlockedHats, incoming.unlockedHats),
    ownedToys: mergeUniqueStrings(local.ownedToys, incoming.ownedToys),
    deepestFloor: Math.max(localFloor, remoteFloor),
    pickaxeLevel: Math.max(localPickaxe, remotePickaxe),
    warungLevel: sanitizeWarungLevel(Math.max(localWarung, remoteWarung)),
    pangsitLevel: clampSafePangsitLevel(Math.max(localPangsit, remotePangsit)),
    floraLevel: sanitizeFloraLevel(Math.max(localFlora, remoteFlora)),
  };
}
