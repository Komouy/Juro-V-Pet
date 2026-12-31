import type {
  PetSaveRecord,
  GameSaveRecord,
  PreferencesSaveRecord,
  FarmSaveRecord,
  JournalSaveRecord,
  MilestoneSaveRecord,
  PersonalitySaveRecord,
  ValleyOrdersSaveRecord,
  SocialRitualSaveRecord,
} from "../db";
import { safeNum } from "../../domain/validators/saveSanitizers";

export const LEGACY_FARM_KEY = "juro_farm_state_v1";
export const LEGACY_JOURNAL_KEY = "juro_daily_quests_v1";
export const LEGACY_MILESTONE_KEY = "juro_valley_milestones_v1";
export const LEGACY_PERSONALITY_KEY = "juro_personality_v1";
export const LEGACY_COOKING_KEY = "juro_cooked_dishes_v1";
export const LEGACY_VISITOR_KEY = "juro_visitor_trades_v1";
export const LEGACY_VALLEY_ORDERS_KEY = "juro_valley_orders_v1";
export const LEGACY_SOCIAL_RITUAL_KEY = "juro_social_ritual_v1";
export const AUTO_BACKUP_STORAGE_KEY = "juro_auto_backup_v1";

export interface AutoBackupInfo {
  savedAt: number;
  petName: string;
  level: number;
  coins: number;
}

export interface RollingBackupPayload {
  version: number;
  savedAt: number;
  saveRevision?: number;
  pet: PetSaveRecord;
  game: GameSaveRecord;
  preferences?: PreferencesSaveRecord;
  farm: FarmSaveRecord;
  journal?: JournalSaveRecord;
  milestones?: MilestoneSaveRecord;
  personality?: PersonalitySaveRecord;
  cooking?: Record<string, number>;
  visitorTrades?: string[];
  valleyOrders?: ValleyOrdersSaveRecord;
  socialRitual?: SocialRitualSaveRecord;
}

export function readRollingBackup(): RollingBackupPayload | null {
  if (typeof window === "undefined" || typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(AUTO_BACKUP_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<RollingBackupPayload>;
    if (!parsed || typeof parsed !== "object" || !parsed.pet || !parsed.game) return null;
    return parsed as RollingBackupPayload;
  } catch {
    return null;
  }
}

export function writeRollingBackup(payload: {
  savedAt: number;
  saveRevision: number;
  pet: PetSaveRecord;
  game: GameSaveRecord;
  preferences: PreferencesSaveRecord;
  farm: FarmSaveRecord;
  journal: JournalSaveRecord;
  milestones: MilestoneSaveRecord;
  personality: PersonalitySaveRecord;
  cooking: Record<string, number>;
  visitorTrades: string[];
  valleyOrders: ValleyOrdersSaveRecord;
  socialRitual: SocialRitualSaveRecord;
}): void {
  if (typeof window === "undefined" || typeof localStorage === "undefined") return;
  try {
    const compact: RollingBackupPayload = {
      version: 3,
      savedAt: payload.savedAt,
      saveRevision: payload.saveRevision,
      pet: payload.pet,
      game: {
        ...payload.game,
        logs: Array.isArray(payload.game.logs) ? payload.game.logs.slice(-30) : [],
      },
      preferences: payload.preferences,
      farm: payload.farm,
      journal: payload.journal,
      milestones: payload.milestones,
      personality: payload.personality,
      cooking: payload.cooking,
      visitorTrades: payload.visitorTrades.slice(-60),
      valleyOrders: payload.valleyOrders,
      socialRitual: payload.socialRitual,
    };
    localStorage.setItem(AUTO_BACKUP_STORAGE_KEY, JSON.stringify(compact));
  } catch {
    // ignore storage quota errors
  }
}

export function clearRollingBackup(): void {
  if (typeof window === "undefined" || typeof localStorage === "undefined") return;
  try {
    localStorage.removeItem(AUTO_BACKUP_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function getAutoBackupInfoFromStorage(): AutoBackupInfo | null {
  const backup = readRollingBackup();
  if (!backup) return null;
  return {
    savedAt: safeNum(backup.savedAt, Date.now(), 0),
    petName:
      typeof backup.pet?.name === "string" && backup.pet.name.trim()
        ? backup.pet.name.trim()
        : "Juro",
    level: Math.round(safeNum(backup.pet?.level, 1, 1)),
    coins: Math.round(safeNum(backup.game?.coins, 50, 0)),
  };
}

export function readLegacyJson(key: string): unknown {
  if (typeof window === "undefined" || typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function clearLegacyKeys(): void {
  if (typeof window === "undefined" || typeof localStorage === "undefined") return;
  try {
    localStorage.removeItem(LEGACY_FARM_KEY);
    localStorage.removeItem(LEGACY_JOURNAL_KEY);
    localStorage.removeItem(LEGACY_MILESTONE_KEY);
    localStorage.removeItem(LEGACY_PERSONALITY_KEY);
    localStorage.removeItem(LEGACY_COOKING_KEY);
    localStorage.removeItem(LEGACY_VISITOR_KEY);
    localStorage.removeItem(LEGACY_VALLEY_ORDERS_KEY);
    localStorage.removeItem(LEGACY_SOCIAL_RITUAL_KEY);
  } catch {
    // ignore storage errors
  }
}
