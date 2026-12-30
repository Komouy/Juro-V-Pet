import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let cachedClient: SupabaseClient | null = null;
let didAttemptInit = false;

function looksLikeServiceRoleKey(key: string): boolean {
  const parts = key.split(".");
  if (parts.length !== 3) return false;
  try {
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
    if (typeof atob !== "function") return false;
    const decoded = atob(padded);
    const payload = JSON.parse(decoded) as { role?: string };
    return payload.role === "service_role";
  } catch {
    return false;
  }
}

export function getSupabaseConfig(): { url: string; anonKey: string } | null {
  const url = String(import.meta.env.VITE_SUPABASE_URL ?? "").trim().replace(/\/+$/, "");
  const anonKey = String(import.meta.env.VITE_SUPABASE_ANON_KEY ?? "").trim();

  if (!url || !anonKey) return null;
  if (!/^https?:\/\//i.test(url)) return null;
  if (looksLikeServiceRoleKey(anonKey)) {
    console.error("Kunci service_role Supabase tidak boleh dipakai di browser client.");
    return null;
  }
  return { url, anonKey };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseConfig() !== null;
}

/**
 * Returns the shared Supabase browser client or null when env variables are absent
 * (allowing offline gameplay and unit tests to run cleanly without network access).
 */
export function getSupabaseClient(): SupabaseClient | null {
  if (didAttemptInit) return cachedClient;
  didAttemptInit = true;

  const cfg = getSupabaseConfig();
  if (!cfg) {
    cachedClient = null;
    return null;
  }

  cachedClient = createClient(cfg.url, cfg.anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storageKey: "juro-supabase-auth-v1",
    },
  });
  return cachedClient;
}
