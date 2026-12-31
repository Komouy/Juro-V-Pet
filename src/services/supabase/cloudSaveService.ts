import { getSupabaseClient, isSupabaseConfigured } from "./supabaseClient";

export type CloudSyncStatus =
  | "unconfigured"
  | "idle"
  | "syncing"
  | "synced"
  | "offline"
  | "error";

export interface CloudSavePayload {
  schema_version: number;
  pet: Record<string, unknown>;
  game: Record<string, unknown>;
  preferences: Record<string, unknown>;
  farm: Record<string, unknown>;
  journal: Record<string, unknown>;
  milestones: Record<string, unknown>;
  personality: Record<string, unknown>;
  cooking: Record<string, unknown>;
  visitor_trades: string[];
  valley_orders: Record<string, unknown>;
  social_ritual: Record<string, unknown>;
  client_updated_at: string;
}

export interface CloudAccountSnapshot {
  configured: boolean;
  userId: string | null;
  isAnonymous: boolean;
  email: string | null;
  displayName: string;
  displayNameClaimed: boolean;
  diamondBalance: number | null;
  status: CloudSyncStatus;
  lastSyncedAt: number | null;
  errorMessage: string | null;
}

export interface NameValidationResult {
  ok: boolean;
  message?: string;
  normalized: string;
}

const DISPLAY_NAME_REGEX = /^[A-Za-z0-9._ -]+$/;

export function validateDisplayNameLocally(raw: string): NameValidationResult {
  const normalized = raw.trim();
  if (normalized.length < 3) {
    return { ok: false, normalized, message: "Nama minimal 3 karakter." };
  }
  if (normalized.length > 20) {
    return { ok: false, normalized, message: "Nama maksimal 20 karakter." };
  }
  if (!DISPLAY_NAME_REGEX.test(normalized)) {
    return {
      ok: false,
      normalized,
      message: "Hanya huruf, angka, spasi, titik, garis bawah, atau tanda hubung.",
    };
  }
  if (normalized.toLowerCase() === "pengasuh") {
    return {
      ok: false,
      normalized,
      message: "Nama umum tersebut tidak dapat dipakai. Pilih nama unik lain.",
    };
  }
  return { ok: true, normalized };
}

type CloudListener = (snapshot: CloudAccountSnapshot) => void;

const listeners = new Set<CloudListener>();

let currentSnapshot: CloudAccountSnapshot = {
  configured: isSupabaseConfigured(),
  userId: null,
  isAnonymous: true,
  email: null,
  displayName: "",
  displayNameClaimed: false,
  diamondBalance: null,
  status: isSupabaseConfigured() ? "idle" : "unconfigured",
  lastSyncedAt: null,
  errorMessage: null,
};

function updateSnapshot(patch: Partial<CloudAccountSnapshot>): void {
  currentSnapshot = { ...currentSnapshot, ...patch };
  for (const listener of Array.from(listeners)) {
    listener(currentSnapshot);
  }
}

export function getCloudAccountSnapshot(): CloudAccountSnapshot {
  return currentSnapshot;
}

export function subscribeCloudAccount(listener: CloudListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function extractSaveRevision(preferences: unknown): number {
  if (!preferences || typeof preferences !== "object") return 0;
  const pref = preferences as Record<string, unknown>;
  const raw = pref.saveRevision ?? pref._saveRevision;
  if (typeof raw !== "number" || !Number.isFinite(raw) || raw < 0) return 0;
  return Math.floor(raw);
}

function getSaveProgressScore(pet: unknown, game: unknown): number {
  const p = (pet ?? {}) as Record<string, unknown>;
  const g = (game ?? {}) as Record<string, unknown>;
  const level = typeof p.level === "number" && Number.isFinite(p.level) ? p.level : 1;
  const xp = typeof p.xp === "number" && Number.isFinite(p.xp) ? p.xp : 0;
  const coins = typeof g.coins === "number" && Number.isFinite(g.coins) ? g.coins : 50;
  const warung =
    typeof g.warungLevel === "number" && Number.isFinite(g.warungLevel) ? g.warungLevel : 1;
  const pangsit =
    typeof g.pangsitLevel === "number" && Number.isFinite(g.pangsitLevel) ? g.pangsitLevel : 1;
  const floor =
    typeof g.deepestFloor === "number" && Number.isFinite(g.deepestFloor) ? g.deepestFloor : 1;
  return (
    level * 10000 +
    xp +
    coins +
    (warung - 1) * 500 +
    (pangsit - 1) * 500 +
    (floor - 1) * 200
  );
}

function isLikelyDefaultSave(pet: unknown, game: unknown): boolean {
  const p = (pet ?? {}) as Record<string, unknown>;
  const g = (game ?? {}) as Record<string, unknown>;
  const level = typeof p.level === "number" ? p.level : 1;
  const xp = typeof p.xp === "number" ? p.xp : 0;
  const coins = typeof g.coins === "number" ? g.coins : 50;
  const warung = typeof g.warungLevel === "number" ? g.warungLevel : 1;
  const pangsit = typeof g.pangsitLevel === "number" ? g.pangsitLevel : 1;
  return level === 1 && xp <= 35 && coins === 50 && warung === 1 && pangsit === 1;
}

async function refreshProfileAndWallet(userId: string): Promise<void> {
  const client = await getSupabaseClient();
  if (!client) return;

  const [profileRes, walletRes] = await Promise.all([
    client
      .from("profiles")
      .select("display_name, display_name_claimed")
      .eq("id", userId)
      .maybeSingle(),
    client
      .from("diamond_wallets")
      .select("balance")
      .eq("user_id", userId)
      .maybeSingle(),
  ]);

  const patch: Partial<CloudAccountSnapshot> = {};
  if (profileRes.data) {
    patch.displayName =
      typeof profileRes.data.display_name === "string"
        ? profileRes.data.display_name
        : "";
    patch.displayNameClaimed = Boolean(profileRes.data.display_name_claimed);
  }
  if (walletRes.data && typeof walletRes.data.balance === "number") {
    patch.diamondBalance = walletRes.data.balance;
  }
  if (Object.keys(patch).length > 0) {
    updateSnapshot(patch);
  }
}

let inFlightSessionPromise: Promise<string | null> | null = null;
let lastCloudPullFailed = false;
let lastCloudPushRejectedStale = false;

export function didLastCloudPullFail(): boolean {
  return lastCloudPullFailed;
}

export function wasLastCloudPushRejectedStale(): boolean {
  return lastCloudPushRejectedStale;
}

/**
 * Ensures the player has an active Supabase session without forcing registration.
 * Uses Anonymous Sign-In automatically on first boot (deduplicated across concurrent callers).
 */
export async function ensureCloudSession(): Promise<string | null> {
  if (inFlightSessionPromise) return inFlightSessionPromise;
  inFlightSessionPromise = (async () => {
    const client = await getSupabaseClient();
    if (!client) {
      updateSnapshot({ configured: false, status: "unconfigured", errorMessage: null });
      return null;
    }

    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      updateSnapshot({ status: "offline", errorMessage: "Perangkat sedang offline." });
      return null;
    }

    try {
      const { data: sessionData, error: sessionErr } = await client.auth.getSession();
      if (sessionErr) throw sessionErr;

      let user = sessionData.session?.user ?? null;

      if (!user) {
        const { data: anonData, error: anonErr } = await client.auth.signInAnonymously();
        if (anonErr) {
          const msg =
            anonErr.message.toLowerCase().includes("anonymous")
              ? "Aktifkan Anonymous Sign-Ins di Supabase Authentication."
              : anonErr.message;
          updateSnapshot({ status: "error", errorMessage: msg });
          return null;
        }
        user = anonData.user ?? null;
      }

      if (!user) return null;

      updateSnapshot({
        configured: true,
        userId: user.id,
        isAnonymous: Boolean(user.is_anonymous ?? !user.email),
        email: user.email ?? null,
        errorMessage: null,
      });

      await refreshProfileAndWallet(user.id);
      return user.id;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Gagal terhubung ke Supabase.";
      updateSnapshot({ status: "offline", errorMessage: msg });
      return null;
    }
  })().finally(() => {
    inFlightSessionPromise = null;
  });

  return inFlightSessionPromise;
}

export type PullCloudSaveOutcome =
  | { ok: true; payload: CloudSavePayload | null }
  | { ok: false; error: string };

/**
 * Pulls the player's latest cloud save while clearly distinguishing
 * network/server errors from an empty cloud account.
 */
export async function pullCloudSaveWithStatus(userId: string): Promise<PullCloudSaveOutcome> {
  lastCloudPullFailed = false;
  const client = await getSupabaseClient();
  if (!client) {
    lastCloudPullFailed = true;
    return { ok: false, error: "Supabase belum terkonfigurasi." };
  }

  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    lastCloudPullFailed = true;
    updateSnapshot({ status: "offline", errorMessage: "Perangkat sedang offline." });
    return { ok: false, error: "Perangkat sedang offline." };
  }

  try {
    updateSnapshot({ status: "syncing", errorMessage: null });
    const { data, error } = await client
      .from("player_saves")
      .select(
        "schema_version, pet, game, preferences, farm, journal, milestones, personality, cooking, visitor_trades, valley_orders, social_ritual, client_updated_at"
      )
      .eq("user_id", userId)
      .maybeSingle();

    if (error) {
      lastCloudPullFailed = true;
      updateSnapshot({ status: "error", errorMessage: error.message });
      return { ok: false, error: error.message };
    }

    if (!data) {
      return { ok: true, payload: null };
    }

    updateSnapshot({ status: "synced", lastSyncedAt: Date.now(), errorMessage: null });
    return {
      ok: true,
      payload: {
        schema_version: typeof data.schema_version === "number" ? data.schema_version : 3,
        pet: (data.pet ?? {}) as Record<string, unknown>,
        game: (data.game ?? {}) as Record<string, unknown>,
        preferences: (data.preferences ?? {}) as Record<string, unknown>,
        farm: (data.farm ?? {}) as Record<string, unknown>,
        journal: (data.journal ?? {}) as Record<string, unknown>,
        milestones: (data.milestones ?? {}) as Record<string, unknown>,
        personality: (data.personality ?? {}) as Record<string, unknown>,
        cooking: (data.cooking ?? {}) as Record<string, unknown>,
        visitor_trades: Array.isArray(data.visitor_trades) ? data.visitor_trades : [],
        valley_orders: (data.valley_orders ?? {}) as Record<string, unknown>,
        social_ritual: (data.social_ritual ?? {}) as Record<string, unknown>,
        client_updated_at:
          typeof data.client_updated_at === "string"
            ? data.client_updated_at
            : new Date().toISOString(),
      },
    };
  } catch (err) {
    lastCloudPullFailed = true;
    const msg = err instanceof Error ? err.message : "Gagal mengambil data cloud.";
    updateSnapshot({ status: "offline", errorMessage: msg });
    return { ok: false, error: msg };
  }
}

/**
 * Pulls the player's latest cloud save (if present).
 */
export async function pullCloudSave(userId: string): Promise<CloudSavePayload | null> {
  const outcome = await pullCloudSaveWithStatus(userId);
  return outcome.ok ? outcome.payload : null;
}

export type PushCloudSaveOutcome = "pushed" | "rejected-stale" | "failed";

/**
 * Pushes the local snapshot to Supabase while preventing accidental default-state or stale overwrite.
 */
export async function pushCloudSaveWithOutcome(
  userId: string,
  payload: CloudSavePayload,
  options?: { forceOverwrite?: boolean }
): Promise<PushCloudSaveOutcome> {
  lastCloudPushRejectedStale = false;
  const client = await getSupabaseClient();
  if (!client) return "failed";

  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    updateSnapshot({ status: "offline", errorMessage: "Perangkat sedang offline." });
    return "failed";
  }

  try {
    updateSnapshot({ status: "syncing", errorMessage: null });

    if (!options?.forceOverwrite) {
      const incomingRev = extractSaveRevision(payload.preferences);
      const existing = await client
        .from("player_saves")
        .select("pet, game, preferences")
        .eq("user_id", userId)
        .maybeSingle();

      if (existing.error) {
        updateSnapshot({ status: "error", errorMessage: existing.error.message });
        return "failed";
      }

      if (existing.data) {
        const cloudRev = extractSaveRevision(existing.data.preferences);
        if (cloudRev > incomingRev) {
          lastCloudPushRejectedStale = true;
          updateSnapshot({ status: "synced", lastSyncedAt: Date.now(), errorMessage: null });
          return "rejected-stale";
        }
        if (
          isLikelyDefaultSave(payload.pet, payload.game) &&
          getSaveProgressScore(existing.data.pet, existing.data.game) >
            getSaveProgressScore(payload.pet, payload.game)
        ) {
          lastCloudPushRejectedStale = true;
          updateSnapshot({ status: "synced", lastSyncedAt: Date.now(), errorMessage: null });
          return "rejected-stale";
        }
      }
    }

    const { error } = await client.from("player_saves").upsert(
      {
        user_id: userId,
        schema_version: payload.schema_version,
        pet: payload.pet,
        game: payload.game,
        preferences: payload.preferences,
        farm: payload.farm,
        journal: payload.journal,
        milestones: payload.milestones,
        personality: payload.personality,
        cooking: payload.cooking,
        visitor_trades: payload.visitor_trades,
        valley_orders: payload.valley_orders,
        social_ritual: payload.social_ritual,
        client_updated_at: payload.client_updated_at,
      },
      { onConflict: "user_id" }
    );

    if (error) {
      updateSnapshot({ status: "error", errorMessage: error.message });
      return "failed";
    }

    updateSnapshot({ status: "synced", lastSyncedAt: Date.now(), errorMessage: null });
    return "pushed";
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Gagal menyinkronkan ke cloud.";
    updateSnapshot({ status: "offline", errorMessage: msg });
    return "failed";
  }
}

/**
 * Pushes the local snapshot to Supabase while preventing accidental default-state overwrite.
 */
export async function pushCloudSave(
  userId: string,
  payload: CloudSavePayload,
  options?: { forceOverwrite?: boolean }
): Promise<boolean> {
  const outcome = await pushCloudSaveWithOutcome(userId, payload, options);
  return outcome === "pushed";
}

export function shouldCloudOverrideLocal(
  localPet: unknown,
  localGame: unknown,
  localUpdatedAtMs: number,
  cloudSave: CloudSavePayload,
  localRevision = 0
): boolean {
  const cloudTimeMs = Date.parse(cloudSave.client_updated_at) || 0;
  const localScore = getSaveProgressScore(localPet, localGame);
  const cloudScore = getSaveProgressScore(cloudSave.pet, cloudSave.game);
  const cloudRev = extractSaveRevision(cloudSave.preferences);
  const safeLocalRev = Math.max(0, Math.floor(Number.isFinite(localRevision) ? localRevision : 0));

  // When both local and cloud track monotonic saveRevision, revision strictly wins
  // (protects both local coin spending and explicit offline Reset Data from rollback)
  if (safeLocalRev > 0 && cloudRev > 0) {
    if (cloudRev > safeLocalRev) return true;
    if (safeLocalRev > cloudRev) return false;
    return cloudTimeMs > localUpdatedAtMs + 2000;
  }

  // Never downgrade a richer local save back to an empty/default cloud save
  if (isLikelyDefaultSave(cloudSave.pet, cloudSave.game) && !isLikelyDefaultSave(localPet, localGame)) {
    return false;
  }
  // Always recover local if local is default/empty and cloud holds progress
  if (isLikelyDefaultSave(localPet, localGame) && !isLikelyDefaultSave(cloudSave.pet, cloudSave.game)) {
    return true;
  }

  // Fallback when only one side carries revision metadata (e.g., migrating legacy saves)
  if (cloudRev > 0 || safeLocalRev > 0) {
    if (cloudRev > safeLocalRev) return true;
    if (safeLocalRev > cloudRev) return false;
    return cloudTimeMs > localUpdatedAtMs + 2000;
  }

  // Legacy fallback when neither local nor cloud has revision metadata yet
  if (cloudScore > localScore + 10) return true;
  if (localScore > cloudScore + 10) return false;
  return cloudTimeMs > localUpdatedAtMs + 2000;
}

/**
 * Checks whether a display name is unused (case-insensitive) via Supabase RPC.
 */
export async function checkDisplayNameAvailable(
  rawName: string
): Promise<{ available: boolean; message: string }> {
  const validation = validateDisplayNameLocally(rawName);
  if (!validation.ok) {
    return { available: false, message: validation.message ?? "Nama tidak valid." };
  }

  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return { available: false, message: "Perangkat sedang offline. Coba lagi saat online." };
  }

  const client = await getSupabaseClient();
  if (!client) {
    return { available: false, message: "Layanan cloud belum terhubung." };
  }

  const userId = currentSnapshot.userId ?? (await ensureCloudSession());
  if (!userId) {
    return { available: false, message: "Tidak dapat terhubung ke server." };
  }

  try {
    const { data, error } = await client.rpc("is_display_name_available", {
      check_name: validation.normalized,
    });

    if (error) {
      return {
        available: false,
        message: "Gagal memeriksa ketersediaan nama saat ini. Coba lagi nanti.",
      };
    }

    return data === true
      ? { available: true, message: "Nama tersedia." }
      : { available: false, message: "Nama sudah dipakai pemain lain." };
  } catch {
    return { available: false, message: "Koneksi terputus saat memeriksa nama." };
  }
}

/**
 * Claims a unique player display name atomically in PostgreSQL.
 */
export async function claimUniqueDisplayName(
  rawName: string
): Promise<{ ok: boolean; displayName?: string; message: string }> {
  const validation = validateDisplayNameLocally(rawName);
  if (!validation.ok) {
    return { ok: false, message: validation.message ?? "Nama tidak valid." };
  }

  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return { ok: false, message: "Perangkat sedang offline. Nama lokal tetap tersimpan." };
  }

  const client = await getSupabaseClient();
  if (!client) {
    return { ok: false, message: "Layanan cloud belum terhubung." };
  }

  const userId = currentSnapshot.userId ?? (await ensureCloudSession());
  if (!userId) {
    return { ok: false, message: "Tidak dapat terhubung ke server." };
  }

  try {
    const { data, error } = await client.rpc("claim_display_name", {
      new_name: validation.normalized,
    });

    if (error) {
      if (error.code === "23505") {
        return { ok: false, message: "Nama sudah dipakai pemain lain." };
      }
      return {
        ok: false,
        message: "Gagal menyimpan nama ke cloud saat ini. Coba lagi nanti.",
      };
    }

    const res = (data ?? {}) as { ok?: boolean; code?: string; display_name?: string };
    if (!res.ok) {
      if (res.code === "name_taken") {
        return { ok: false, message: "Nama sudah dipakai pemain lain." };
      }
      if (res.code === "reserved_name") {
        return { ok: false, message: "Nama tersebut tidak dapat dipakai." };
      }
      if (res.code === "invalid_length") {
        return { ok: false, message: "Nama harus 3 sampai 20 karakter." };
      }
      if (res.code === "invalid_chars") {
        return {
          ok: false,
          message: "Hanya huruf, angka, spasi, titik, garis bawah, atau tanda hubung.",
        };
      }
      return { ok: false, message: "Gagal menyimpan nama pemain." };
    }

    const savedName = res.display_name ?? validation.normalized;
    updateSnapshot({ displayName: savedName, displayNameClaimed: true, errorMessage: null });
    return { ok: true, displayName: savedName, message: "Nama pemain berhasil disimpan." };
  } catch {
    return { ok: false, message: "Koneksi terputus saat menyimpan nama ke cloud." };
  }
}

/**
 * Optionally upgrades an anonymous player session into a permanent Email + Password account
 * so progress can be recovered on any phone or browser.
 */
export async function linkAccountWithEmail(
  email: string,
  password: string
): Promise<{ ok: boolean; message: string }> {
  const cleanEmail = email.trim();
  if (!cleanEmail.includes("@")) {
    return { ok: false, message: "Masukkan alamat email yang valid." };
  }
  if (password.length < 6) {
    return { ok: false, message: "Kata sandi minimal 6 karakter." };
  }

  const client = await getSupabaseClient();
  if (!client) {
    return { ok: false, message: "Supabase belum terhubung." };
  }

  const userId = currentSnapshot.userId ?? (await ensureCloudSession());
  if (!userId) {
    return { ok: false, message: "Sesi belum siap. Periksa koneksi internet." };
  }

  const { data, error } = await client.auth.updateUser({
    email: cleanEmail,
    password,
  });

  if (error) {
    return { ok: false, message: error.message };
  }

  updateSnapshot({
    isAnonymous: false,
    email: data.user?.email ?? cleanEmail,
    errorMessage: null,
  });
  return {
    ok: true,
    message: "Akun ditautkan. Periksa email Anda bila diminta konfirmasi.",
  };
}
