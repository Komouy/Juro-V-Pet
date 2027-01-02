export const GITHUB_RELEASES_API_URL =
  "https://api.github.com/repos/Komouy/JURO-Si-Pangsit/releases/latest";

export const DEFAULT_APK_DOWNLOAD_URL =
  "https://github.com/Komouy/JURO-Si-Pangsit/releases/latest/download/Juro-Virtual-Pet.apk";

export const DEFAULT_RELEASES_PAGE_URL =
  "https://github.com/Komouy/JURO-Si-Pangsit/releases";

const UPDATE_CACHE_KEY = "juro_app_update_cache_v1";
const UPDATE_CACHE_TTL_MS = 30 * 60 * 1000;

export const APP_VERSION: string =
  (typeof import.meta !== "undefined"
    ? (import.meta.env?.VITE_APP_VERSION as string | undefined)?.trim()
    : undefined) || "1.0.0";

export interface GitHubReleaseAsset {
  name?: string;
  browser_download_url?: string;
}

export interface GitHubReleasePayload {
  tag_name?: string;
  name?: string;
  body?: string;
  html_url?: string;
  assets?: GitHubReleaseAsset[];
}

export type AppUpdateResult =
  | {
      status: "update-available";
      currentVersion: string;
      latestVersion: string;
      downloadUrl: string;
      releaseUrl: string;
    }
  | {
      status: "up-to-date";
      currentVersion: string;
      latestVersion: string;
      downloadUrl: string;
      releaseUrl: string;
    }
  | {
      status: "offline";
      currentVersion: string;
    }
  | {
      status: "unavailable";
      currentVersion: string;
    };

let memoryCache: { timestamp: number; result: AppUpdateResult } | null = null;

export function parseSemverTuple(raw: string): [number, number, number] | null {
  const match = raw.match(/v?(\d+)\.(\d+)(?:\.(\d+))?/i);
  if (!match) return null;
  const major = Number.parseInt(match[1], 10);
  const minor = Number.parseInt(match[2], 10);
  const patch = match[3] ? Number.parseInt(match[3], 10) : 0;
  if (!Number.isFinite(major) || !Number.isFinite(minor) || !Number.isFinite(patch)) {
    return null;
  }
  return [major, minor, patch];
}

/**
 * Compares two semver strings. Returns > 0 if `a > b`, < 0 if `a < b`, 0 if equal.
 */
export function compareSemver(a: string, b: string): number {
  const pa = parseSemverTuple(a);
  const pb = parseSemverTuple(b);
  if (!pa || !pb) return 0;
  for (let i = 0; i < 3; i += 1) {
    if (pa[i] !== pb[i]) {
      return pa[i] > pb[i] ? 1 : -1;
    }
  }
  return 0;
}

/**
 * Extracts a normalized X.Y.Z semver string from GitHub release tag, title, or body.
 */
export function extractSemverFromRelease(release: GitHubReleasePayload): string | null {
  const candidates = [release.tag_name, release.name, release.body];
  for (const field of candidates) {
    if (!field || typeof field !== "string") continue;
    const tuple = parseSemverTuple(field);
    if (tuple) {
      return `${tuple[0]}.${tuple[1]}.${tuple[2]}`;
    }
  }
  return null;
}

function readCachedResult(currentVersion: string, nowMs: number): AppUpdateResult | null {
  if (
    memoryCache &&
    nowMs - memoryCache.timestamp < UPDATE_CACHE_TTL_MS &&
    memoryCache.result.currentVersion === currentVersion
  ) {
    return memoryCache.result;
  }
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(UPDATE_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { timestamp?: number; result?: AppUpdateResult };
    if (
      typeof parsed.timestamp === "number" &&
      nowMs - parsed.timestamp < UPDATE_CACHE_TTL_MS &&
      parsed.result &&
      parsed.result.currentVersion === currentVersion
    ) {
      memoryCache = { timestamp: parsed.timestamp, result: parsed.result };
      return parsed.result;
    }
  } catch {
    // Abaikan jika sessionStorage tidak tersedia
  }
  return null;
}

function writeCachedResult(result: AppUpdateResult, nowMs: number): void {
  memoryCache = { timestamp: nowMs, result };
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(
      UPDATE_CACHE_KEY,
      JSON.stringify({ timestamp: nowMs, result })
    );
  } catch {
    // Abaikan jika storage penuh
  }
}

export function clearAppUpdateCache(): void {
  memoryCache = null;
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(UPDATE_CACHE_KEY);
  } catch {
    // Abaikan jika sessionStorage tidak tersedia
  }
}

export async function checkForAppUpdate(options?: {
  force?: boolean;
  currentVersion?: string;
  timeoutMs?: number;
}): Promise<AppUpdateResult> {
  const currentVersion = options?.currentVersion?.trim() || APP_VERSION;
  const force = Boolean(options?.force);
  const timeoutMs = options?.timeoutMs ?? 6000;
  const nowMs = Date.now();

  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return { status: "offline", currentVersion };
  }

  if (!force) {
    const cached = readCachedResult(currentVersion, nowMs);
    if (cached) return cached;
  }

  const controller = new AbortController();
  const timerId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(GITHUB_RELEASES_API_URL, {
      method: "GET",
      headers: {
        Accept: "application/vnd.github+json",
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      return { status: "unavailable", currentVersion };
    }

    const release = (await response.json()) as GitHubReleasePayload;
    const latestVersion = extractSemverFromRelease(release);
    if (!latestVersion) {
      return { status: "unavailable", currentVersion };
    }

    const apkAsset = Array.isArray(release.assets)
      ? release.assets.find(
          (a) =>
            typeof a?.name === "string" &&
            a.name.toLowerCase().endsWith(".apk") &&
            typeof a.browser_download_url === "string"
        )
      : undefined;

    const downloadUrl = apkAsset?.browser_download_url || DEFAULT_APK_DOWNLOAD_URL;
    const releaseUrl =
      typeof release.html_url === "string" && release.html_url.startsWith("https://")
        ? release.html_url
        : DEFAULT_RELEASES_PAGE_URL;

    const result: AppUpdateResult =
      compareSemver(latestVersion, currentVersion) > 0
        ? {
            status: "update-available",
            currentVersion,
            latestVersion,
            downloadUrl,
            releaseUrl,
          }
        : {
            status: "up-to-date",
            currentVersion,
            latestVersion,
            downloadUrl,
            releaseUrl,
          };

    writeCachedResult(result, nowMs);
    return result;
  } catch {
    return { status: "unavailable", currentVersion };
  } finally {
    clearTimeout(timerId);
  }
}
