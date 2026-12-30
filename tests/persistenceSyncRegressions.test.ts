// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { describe, it, expect, vi, beforeEach } from "vitest";
import type { CloudAccountSnapshot, CloudSavePayload } from "../src/services/supabase/cloudSaveService";

const cloudListeners = new Set<(snapshot: CloudAccountSnapshot) => void>();
const mockPushCloudSave = vi.fn<(...args: unknown[]) => Promise<boolean>>(async () => true);
let pullDeferredResolve: ((val: CloudSavePayload | null) => void) | null = null;
const mockPullCloudSave = vi.fn<(...args: unknown[]) => Promise<CloudSavePayload | null>>();

vi.mock("../src/services/supabase/supabaseClient", () => ({
  isSupabaseConfigured: () => true,
  getSupabaseClient: () => null,
}));

vi.mock("../src/services/supabase/cloudSaveService", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../src/services/supabase/cloudSaveService")>();
  return {
    ...actual,
    ensureCloudSession: vi.fn(async () => "user-test-1"),
    pullCloudSave: (...args: unknown[]) => mockPullCloudSave(...args),
    pushCloudSave: (...args: unknown[]) => mockPushCloudSave(...args),
    subscribeCloudAccount: (listener: (snapshot: CloudAccountSnapshot) => void) => {
      cloudListeners.add(listener);
      return () => {
        cloudListeners.delete(listener);
      };
    },
  };
});

import { persistenceService } from "../src/services/persistenceService";
import { useCaregiverStore } from "../src/stores/caregiverStore";
import { usePetStore } from "../src/stores/petStore";
import { useGameStore } from "../src/stores/gameStore";

function emitCloudSnapshot(patch: Partial<CloudAccountSnapshot>) {
  const snap: CloudAccountSnapshot = {
    configured: true,
    userId: "user-test-1",
    isAnonymous: true,
    email: null,
    displayName: "Pengasuh-abc123",
    displayNameClaimed: false,
    diamondBalance: 0,
    status: "synced",
    lastSyncedAt: Date.now(),
    errorMessage: null,
    ...patch,
  };
  for (const listener of Array.from(cloudListeners)) {
    listener(snap);
  }
}

describe("Persistence & Cloud Sync Regression Guards", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    pullDeferredResolve = null;
    localStorage.clear();
    await persistenceService.initialize();
    persistenceService.rebindListenersAfterHmr();
  });

  it("does not overwrite a locally chosen onboarding name with an unclaimed cloud placeholder", () => {
    useCaregiverStore.getState().setProfile("Dhavi");

    emitCloudSnapshot({
      displayName: "Pengasuh-998877",
      displayNameClaimed: false,
    });

    expect(useCaregiverStore.getState().myProfile?.name).toBe("Dhavi");

    // Once a real claimed name arrives from cloud, local profile aligns cleanly
    emitCloudSnapshot({
      displayName: "DhaviAsli",
      displayNameClaimed: true,
    });

    expect(useCaregiverStore.getState().myProfile?.name).toBe("DhaviAsli");
  });

  it("aborts cloud override in syncCloudNow when local saveRevision advances during an in-flight cloud pull", async () => {
    usePetStore.setState({ name: "JuroLokal", level: 4, xp: 80, xpToNextLevel: 400 });
    useGameStore.setState({ coins: 300, warungLevel: 2 });
    await persistenceService.saveNow();

    const startRev = persistenceService.getSaveRevision();

    mockPullCloudSave.mockImplementationOnce(
      () =>
        new Promise<CloudSavePayload | null>((resolve) => {
          pullDeferredResolve = resolve;
        })
    );

    const syncPromise = persistenceService.syncCloudNow();

    // Wait a microtask so syncCloudNow reaches pullCloudSave
    await Promise.resolve();
    await Promise.resolve();

    // Player spends coins locally while pullCloudSave is still in flight
    useGameStore.setState({ coins: 120 });
    await persistenceService.saveNow();
    expect(persistenceService.getSaveRevision()).toBeGreaterThan(startRev);

    // Cloud responds with a higher revision than startRev (would have overwritten local without the guard)
    pullDeferredResolve?.({
      schema_version: 3,
      pet: { id: "current", name: "JuroCloudLama", level: 4, xp: 80, lastUpdated: Date.now() },
      game: { id: "current", coins: 500, warungLevel: 2, logs: [] },
      preferences: {
        id: "current",
        theme: "light",
        soundEnabled: true,
        saveRevision: startRev + 5,
      },
      farm: {},
      journal: {},
      milestones: {},
      personality: {},
      cooking: {},
      visitor_trades: [],
      valley_orders: {},
      social_ritual: {},
      client_updated_at: new Date().toISOString(),
    });

    const synced = await syncPromise;
    expect(synced).toBe(true);
    // Player's in-flight local action must survive and be pushed to cloud with bumped revision
    expect(usePetStore.getState().name).toBe("JuroLokal");
    expect(useGameStore.getState().coins).toBe(120);
    expect(mockPushCloudSave).toHaveBeenCalledTimes(1);
    expect(persistenceService.getSaveRevision()).toBeGreaterThanOrEqual(startRev + 6);
  });
});
