import type { FirebaseApp } from "firebase/app";
import type { Database } from "firebase/database";

export type FirebaseRtdbModule = typeof import("firebase/database");
export interface LoadedFirebaseRtdb {
  db: Database;
  rtdb: FirebaseRtdbModule;
}

export interface FirebaseCustomConfig {
  apiKey: string;
  authDomain?: string;
  databaseURL: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId?: string;
}

const STORAGE_KEY = "juro_firebase_custom_config";

/**
 * Mendapatkan konfigurasi Firebase aktif:
 * Prioritas 1: Environment Variables (VITE_FIREBASE_DATABASE_URL, dll.)
 * Prioritas 2: Custom config dari localStorage yang diisi pengguna
 */
export function getActiveFirebaseConfig(): FirebaseCustomConfig | null {
  // 1. Cek apakah ada custom config tersimpan di localStorage (prioritas override)
  if (typeof window !== "undefined" && typeof localStorage !== "undefined") {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as FirebaseCustomConfig;
        if (parsed.databaseURL && parsed.apiKey && parsed.projectId) {
          return parsed;
        }
      }
    } catch {
      // Abaikan jika parsing gagal
    }
  }

  // 2. Baca murni dari environment variables (.env / .env.local) tanpa kredensial hardcoded
  const envApiKey = String(import.meta.env.VITE_FIREBASE_API_KEY ?? "").trim();
  const envProjectId = String(import.meta.env.VITE_FIREBASE_PROJECT_ID ?? "").trim();
  const envDbUrl = String(import.meta.env.VITE_FIREBASE_DATABASE_URL ?? "")
    .trim()
    .replace(/\/+$/, "");

  if (envApiKey && envProjectId && envDbUrl) {
    return {
      apiKey: envApiKey,
      authDomain:
        String(import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ?? "").trim() ||
        `${envProjectId}.firebaseapp.com`,
      databaseURL: envDbUrl,
      projectId: envProjectId,
      storageBucket:
        String(import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ?? "").trim() ||
        `${envProjectId}.firebasestorage.app`,
      messagingSenderId: String(import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? "").trim(),
      appId: String(import.meta.env.VITE_FIREBASE_APP_ID ?? "").trim(),
    };
  }

  return null;
}

/**
 * Menyimpan custom konfigurasi Firebase dari UI Settings (berguna untuk testing langsung)
 */
export function saveCustomFirebaseConfig(config: FirebaseCustomConfig | null): void {
  if (typeof window === "undefined" || typeof localStorage === "undefined") return;
  cachedApp = null;
  cachedDb = null;
  cachedLoaded = null;
  pendingLoad = null;
  if (!config) {
    localStorage.removeItem(STORAGE_KEY);
  } else {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  }
}

/**
 * Mengecek apakah Firebase Realtime Database sudah terkonfigurasi dan siap dipakai
 */
export function isFirebaseConfigured(): boolean {
  return getActiveFirebaseConfig() !== null;
}

/**
 * Membantu mem-parsing snippet konfigurasi Firebase (JSON atau JavaScript object)
 * yang disalin langsung dari Firebase Console
 */
export function parseFirebaseConfigSnippet(input: string): FirebaseCustomConfig | null {
  const clean = input.trim();
  if (!clean) return null;

  // 1. Coba parse JSON murni
  try {
    const json = JSON.parse(clean);
    if (json.apiKey && json.projectId) {
      return {
        apiKey: json.apiKey,
        authDomain: json.authDomain || `${json.projectId}.firebaseapp.com`,
        databaseURL: json.databaseURL || `https://${json.projectId}-default-rtdb.firebaseio.com`,
        projectId: json.projectId,
        storageBucket: json.storageBucket || `${json.projectId}.appspot.com`,
        messagingSenderId: json.messagingSenderId || "",
        appId: json.appId || "",
      };
    }
  } catch {
    // Lanjutkan dengan regex parsing jika bukan JSON murni
  }

  // 2. Ekstrak dengan regex dari objek JS (const firebaseConfig = { ... })
  const extract = (key: string): string => {
    const match = clean.match(new RegExp(`['"]?${key}['"]?\\s*:\\s*['"]([^'"]+)['"]`, "i"));
    return match ? match[1].trim() : "";
  };

  const apiKey = extract("apiKey");
  const projectId = extract("projectId");
  let databaseURL = extract("databaseURL");

  if (apiKey && projectId) {
    if (!databaseURL) {
      databaseURL = `https://${projectId}-default-rtdb.firebaseio.com`;
    }
    return {
      apiKey,
      projectId,
      databaseURL,
      authDomain: extract("authDomain") || `${projectId}.firebaseapp.com`,
      storageBucket: extract("storageBucket") || `${projectId}.appspot.com`,
      messagingSenderId: extract("messagingSenderId") || "",
      appId: extract("appId") || "",
    };
  }

  return null;
}

let cachedApp: FirebaseApp | null = null;
let cachedDb: Database | null = null;
let cachedLoaded: LoadedFirebaseRtdb | null = null;
let pendingLoad: Promise<LoadedFirebaseRtdb | null> | null = null;

/**
 * Mengembalikan instance RTDB yang sudah dimuat (sinkron, untuk teardown/unsubscribe).
 */
export function getCachedFirebaseRtdb(): LoadedFirebaseRtdb | null {
  return cachedLoaded;
}

/**
 * Memuat SDK Firebase secara lazy (on-demand) hanya saat fitur Pairing aktif,
 * sehingga mode Solo tidak perlu mengunduh & mem-parse bundle Firebase saat startup.
 */
export async function loadFirebaseRtdb(): Promise<LoadedFirebaseRtdb | null> {
  if (cachedLoaded) return cachedLoaded;
  const config = getActiveFirebaseConfig();
  if (!config) return null;

  if (!pendingLoad) {
    pendingLoad = Promise.all([import("firebase/app"), import("firebase/database")])
      .then(([appMod, rtdb]) => {
        if (!cachedApp) {
          const existingApps = appMod.getApps();
          const matchingApp = existingApps.find(
            (app) =>
              app.options.databaseURL === config.databaseURL &&
              app.options.projectId === config.projectId
          );
          if (matchingApp) {
            cachedApp = matchingApp;
          } else if (existingApps.length === 0) {
            cachedApp = appMod.initializeApp(config);
          } else {
            cachedApp = appMod.initializeApp(config, `juro_${config.projectId}_${Date.now()}`);
          }
        }

        if (!cachedDb && cachedApp) {
          cachedDb = rtdb.getDatabase(cachedApp, config.databaseURL);
        }

        if (!cachedDb) return null;
        cachedLoaded = { db: cachedDb, rtdb };
        return cachedLoaded;
      })
      .catch((err) => {
        pendingLoad = null;
        console.error("Gagal menginisialisasi Firebase Database:", err);
        return null;
      });
  }

  return pendingLoad;
}
