let suppressionDepth = 0;

/**
 * Returns true while an ephemeral co-op room overlay update is being applied
 * locally so PersistenceService does not treat remote room state as a local
 * Solo save mutation or bump Supabase saveRevision.
 */
export function isRemoteCoopSyncSuppressed(): boolean {
  return suppressionDepth > 0;
}

/**
 * Executes a synchronous callback with local Solo auto-save notifications
 * temporarily suppressed (supports safe nesting).
 */
export function runWithCoopSaveSuppressed<T>(fn: () => T): T {
  suppressionDepth += 1;
  try {
    return fn();
  } finally {
    suppressionDepth = Math.max(0, suppressionDepth - 1);
  }
}
