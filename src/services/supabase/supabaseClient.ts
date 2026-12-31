import type { SupabaseClient } from "@supabase/supabase-js";

let cachedClient: SupabaseClient | null = null;
let pendingInit: Promise<SupabaseClient | null> | null = null;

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
 * Lazily loads `@supabase/supabase-js` and returns the shared browser client,
 * or null when env variables are absent (keeping Solo/offline startup bundle lean).
 */
export async function getSupabaseClient(): Promise<SupabaseClient | null> {
  if (cachedClient) return cachedClient;
  const cfg = getSupabaseConfig();
  if (!cfg) return null;

  if (!pendingInit) {
    pendingInit = import("@supabase/supabase-js")
      .then(({ createClient }) => {
        cachedClient = createClient(cfg.url, cfg.anonKey, {
          auth: {
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true,
            storageKey: "juro-supabase-auth-v1",
          },
        });
        return cachedClient;
      })
      .catch((err) => {
        pendingInit = null;
        console.error("Gagal memuat SDK Supabase:", err);
        return null;
      });
  }
  return pendingInit;
}
