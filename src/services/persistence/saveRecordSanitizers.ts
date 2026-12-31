import type { PreferencesSaveRecord } from "../db";
import { useUIStore } from "../../stores/uiStore";
import { sanitizeCaughtFishRecord } from "../../engine/fishing/fishCatalog";
import { safeNum } from "../../domain/validators/saveSanitizers";
import {
  CRYSTAL_CATALOG,
  DEFAULT_CRYSTALS,
  DEFAULT_FOOD_INVENTORY,
  DEFAULT_OWNED_TOYS,
  DEFAULT_PANTRY_INVENTORY,
  DEFAULT_POTION_INVENTORY,
  DEFAULT_UNLOCKED_HATS,
  DEFAULT_UNLOCKED_SKINS,
  HAT_CATALOG,
  POTION_CATALOG,
  SHOP_FOODS,
  SHOP_PANTRY_ITEMS,
  SHOP_TOYS,
  SKIN_CATALOG,
  type CrystalId,
} from "../../data/economyCatalog";

export const sanitizeCaughtFish = sanitizeCaughtFishRecord;

export function applyPreferencesToUIStore(savedPrefs: PreferencesSaveRecord): void {
  const safeTheme = "light" as const;
  const safeSound =
    typeof savedPrefs.soundEnabled === "boolean" ? savedPrefs.soundEnabled : true;
  const currentUI = useUIStore.getState();
  const nextMaster =
    typeof savedPrefs.masterVolume === "number" && Number.isFinite(savedPrefs.masterVolume)
      ? Math.max(0, Math.min(100, Math.round(savedPrefs.masterVolume)))
      : currentUI.masterVolume;
  const nextBgm =
    typeof savedPrefs.bgmVolume === "number" && Number.isFinite(savedPrefs.bgmVolume)
      ? Math.max(0, Math.min(100, Math.round(savedPrefs.bgmVolume)))
      : currentUI.bgmVolume;
  const nextSfx =
    typeof savedPrefs.sfxVolume === "number" && Number.isFinite(savedPrefs.sfxVolume)
      ? Math.max(0, Math.min(100, Math.round(savedPrefs.sfxVolume)))
      : currentUI.sfxVolume;
  const nextMenuStyle =
    savedPrefs.actionMenuStyle === "floating" || savedPrefs.actionMenuStyle === "dock"
      ? savedPrefs.actionMenuStyle
      : currentUI.actionMenuStyle;
  const nextHasSeenIntro =
    typeof savedPrefs.hasSeenIntro === "boolean"
      ? savedPrefs.hasSeenIntro || currentUI.hasSeenIntro
      : currentUI.hasSeenIntro;
  const nextHasSeenTour =
    typeof savedPrefs.hasSeenValleyTour === "boolean"
      ? savedPrefs.hasSeenValleyTour || currentUI.hasSeenValleyTour
      : currentUI.hasSeenValleyTour;

  useUIStore.setState({
    theme: safeTheme,
    soundEnabled: safeSound,
    masterVolume: nextMaster,
    bgmVolume: nextBgm,
    sfxVolume: nextSfx,
    actionMenuStyle: nextMenuStyle,
    hasSeenIntro: nextHasSeenIntro,
    hasSeenValleyTour: nextHasSeenTour,
  });

  if (typeof window !== "undefined" && window.localStorage) {
    try {
      if (nextHasSeenIntro) window.localStorage.setItem("juro_has_seen_intro", "true");
      if (nextHasSeenTour) window.localStorage.setItem("juro_valley_tour_seen_v1", "true");
      window.localStorage.setItem("juro_action_menu_style", nextMenuStyle);
      window.localStorage.setItem(
        "juro_audio_volumes_v1",
        JSON.stringify({
          masterVolume: nextMaster,
          bgmVolume: nextBgm,
          sfxVolume: nextSfx,
        })
      );
    } catch {
      // ignore storage errors
    }
  }
  if (typeof document !== "undefined") {
    document.documentElement.classList.remove("dark");
  }
}

export function sanitizeLastPosition(
  rawPos: unknown
): { x: number; y: number; z: number } | undefined {
  if (!rawPos || typeof rawPos !== "object") return undefined;
  const p = rawPos as Record<string, unknown>;
  if (
    typeof p.x === "number" &&
    Number.isFinite(p.x) &&
    typeof p.y === "number" &&
    Number.isFinite(p.y) &&
    typeof p.z === "number" &&
    Number.isFinite(p.z)
  ) {
    return { x: p.x, y: p.y, z: p.z };
  }
  return undefined;
}

export function sanitizeCrystals(raw: unknown): Record<CrystalId, number> {
  const result: Record<CrystalId, number> = { ...DEFAULT_CRYSTALS };
  if (!raw || typeof raw !== "object") return result;
  const source = raw as Record<string, unknown>;
  for (const c of CRYSTAL_CATALOG) {
    result[c.id] = Math.round(safeNum(source[c.id], 0, 0, 999_999));
  }
  return result;
}

export function sanitizeFoodInventory(raw: unknown): Record<string, number> {
  const result: Record<string, number> = { ...DEFAULT_FOOD_INVENTORY };
  if (!raw || typeof raw !== "object") return result;
  const source = raw as Record<string, unknown>;
  for (const f of SHOP_FOODS) {
    const fallback = DEFAULT_FOOD_INVENTORY[f.id] ?? 0;
    result[f.id] = Math.round(safeNum(source[f.id], fallback, 0, 9999));
  }
  return result;
}

export function sanitizePotionInventory(raw: unknown): Record<string, number> {
  const result: Record<string, number> = { ...DEFAULT_POTION_INVENTORY };
  if (!raw || typeof raw !== "object") return result;
  const source = raw as Record<string, unknown>;
  for (const p of POTION_CATALOG) {
    const fallback = DEFAULT_POTION_INVENTORY[p.id] ?? 0;
    result[p.id] = Math.round(safeNum(source[p.id], fallback, 0, 9999));
  }
  return result;
}

export function sanitizePantryInventory(raw: unknown): Record<string, number> {
  const result: Record<string, number> = { ...DEFAULT_PANTRY_INVENTORY };
  if (!raw || typeof raw !== "object") return result;
  const source = raw as Record<string, unknown>;
  for (const item of SHOP_PANTRY_ITEMS) {
    const fallback = DEFAULT_PANTRY_INVENTORY[item.id] ?? 0;
    result[item.id] = Math.round(safeNum(source[item.id], fallback, 0, 9999));
  }
  return result;
}

export function sanitizeOwnedToys(raw: unknown): string[] {
  const validIds = new Set(SHOP_TOYS.map((t) => t.id));
  if (!Array.isArray(raw)) return [...DEFAULT_OWNED_TOYS];
  const filtered = raw.filter(
    (id): id is string => typeof id === "string" && validIds.has(id)
  );
  return Array.from(new Set([...DEFAULT_OWNED_TOYS, ...filtered]));
}

export function sanitizeUnlockedSkins(raw: unknown): string[] {
  const validIds = new Set(SKIN_CATALOG.map((s) => s.id));
  if (!Array.isArray(raw)) return [...DEFAULT_UNLOCKED_SKINS];
  const filtered = raw.filter(
    (id): id is string => typeof id === "string" && validIds.has(id)
  );
  return Array.from(new Set([...DEFAULT_UNLOCKED_SKINS, ...filtered]));
}

export function sanitizeUnlockedHats(raw: unknown): string[] {
  const validIds = new Set(HAT_CATALOG.map((h) => h.id));
  if (!Array.isArray(raw)) return [...DEFAULT_UNLOCKED_HATS];
  const filtered = raw.filter(
    (id): id is string => typeof id === "string" && validIds.has(id)
  );
  return Array.from(new Set([...DEFAULT_UNLOCKED_HATS, ...filtered]));
}
