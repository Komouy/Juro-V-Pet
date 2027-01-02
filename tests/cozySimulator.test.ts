// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { FORAGE_SPAWN_SLOTS } from "../src/data/foragingCatalog";
import {
  FORAGE_MAX_ACTIVE_SPOTS,
  FORAGE_WINDOW_MS,
  getActiveForageSpots,
  getForageWindowId,
} from "../src/domain/world/foragingEngine";
import { useForagingStore } from "../src/stores/foragingStore";
import { usePersonalityStore } from "../src/stores/personalityStore";
import { useGameStore } from "../src/stores/gameStore";
import { useFarmStore } from "../src/stores/farmStore";
import { usePetStore } from "../src/stores/petStore";
import {
  MAP_OBSTACLES,
  WALKABLE_RADIUS,
  groundHeightAt,
} from "../src/engine/world/mapTerrain";
import { soundEffects } from "../src/engine/audio/soundEffects";
import { ValleyMemoryBookModal } from "../src/components/social/ValleyMemoryBookModal";

describe("Cozy Simulator Pillars (Crisp SFX, Valley Foraging, Memory Book)", () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    window.localStorage.clear();
    useForagingStore.getState().resetForaging();
    usePersonalityStore.getState().resetPersonality();
    useFarmStore.getState().resetFarm();
  });

  it("plays upgraded crisp SFX methods safely without throwing", () => {
    expect(() => {
      soundEffects.playClick();
      soundEffects.playHover();
      soundEffects.playPop();
      soundEffects.playDismiss();
      soundEffects.playTab();
      soundEffects.playToggle(true);
      soundEffects.playToggle(false);
      soundEffects.playPickup();
      soundEffects.playDrop();
      soundEffects.playCash();
      soundEffects.playForageCollect();
      soundEffects.playFeed();
      soundEffects.playMunch();
      soundEffects.playChop();
      soundEffects.playBubble();
    }).not.toThrow();
  });

  it("places every forage spawn slot inside WALKABLE_RADIUS and clear of PET_OBSTACLES", () => {
    expect(FORAGE_SPAWN_SLOTS.length).toBeGreaterThanOrEqual(FORAGE_MAX_ACTIVE_SPOTS);

    for (const slot of FORAGE_SPAWN_SLOTS) {
      const distFromOrigin = Math.hypot(slot.x, slot.z);
      expect(distFromOrigin).toBeLessThan(WALKABLE_RADIUS);
      expect(Number.isFinite(groundHeightAt(slot.x, slot.z))).toBe(true);

      for (const obs of MAP_OBSTACLES) {
        const distToObs = Math.hypot(slot.x - obs.x, slot.z - obs.z);
        expect(distToObs).toBeGreaterThan(obs.radius + 0.3);
      }
    }
  });

  it("selects up to 3 deterministic forage spots per window and prevents duplicate collection", () => {
    const t0 = 1_750_000_000_000;
    const win0 = getForageWindowId(t0);
    const spots = getActiveForageSpots(win0, []);
    expect(spots.length).toBe(FORAGE_MAX_ACTIVE_SPOTS);
    expect(new Set(spots.map((s) => s.id)).size).toBe(FORAGE_MAX_ACTIVE_SPOTS);

    // Collect first spot once -> succeeds
    const firstId = spots[0].id;
    const firstSpec = useForagingStore.getState().collectSpot(firstId, t0);
    expect(firstSpec).not.toBeNull();
    expect(useForagingStore.getState().totalCollectedCount).toBe(1);

    // Duplicate collection in same window -> blocked
    const dup = useForagingStore.getState().collectSpot(firstId, t0);
    expect(dup).toBeNull();
    expect(useForagingStore.getState().totalCollectedCount).toBe(1);

    // Next time window refreshes visible spots while keeping totalCollectedCount
    const tNext = t0 + FORAGE_WINDOW_MS;
    const nextVisible = useForagingStore.getState().getVisibleSpots(tNext);
    expect(nextVisible.length).toBe(FORAGE_MAX_ACTIVE_SPOTS);
    expect(useForagingStore.getState().totalCollectedCount).toBe(1);

    // Pairing Zone-2 merge: unions partner-collected spots in the same window
    const secondId = spots[1].id;
    useForagingStore.setState({ windowId: win0, collectedSpotIds: [firstId] });
    useForagingStore.getState().mergeRemoteForaging({
      windowId: win0,
      collectedSpotIds: [secondId],
    });
    expect(useForagingStore.getState().collectedSpotIds).toEqual([firstId, secondId]);

    // Pairing Zone-2 merge: adopts newer windowId from partner
    useForagingStore.getState().mergeRemoteForaging({
      windowId: win0 + 1,
      collectedSpotIds: [spots[2].id],
    });
    expect(useForagingStore.getState().windowId).toBe(win0 + 1);
    expect(useForagingStore.getState().collectedSpotIds).toEqual([spots[2].id]);
  });

  it("renders ValleyMemoryBookModal cleanly across Memories and Collection tabs with zero X/Y ratios", () => {
    usePetStore.setState({ name: "Juro", level: 4 });
    usePersonalityStore
      .getState()
      .recordMoment("Menemukan Jamur Embun segar di padang lembah.", "care", Date.now());
    useGameStore.setState((s) => ({
      caughtFish: { ...s.caughtFish, "mas-lembah": { count: 2, bestWeight: 1.1 } },
      crystals: { ...s.crystals, quartz: 3 },
    }));
    useFarmStore.setState((s) => ({
      cropInventory: {
        ...s.cropInventory,
        "garlic::normal": {
          key: "garlic::normal",
          seedId: "garlic",
          mutation: "normal",
          count: 5,
        },
      },
    }));

    const onClose = vi.fn();
    const { container } = render(
      React.createElement(ValleyMemoryBookModal, { onClose })
    );

    const modal = screen.getByTestId("valley-memory-book-modal");
    expect(modal).toBeTruthy();
    expect(modal.className).toContain("pointer-events-auto");
    expect(screen.getByText("Buku Kenangan Lembah")).toBeTruthy();
    expect(
      screen.getByText("Menemukan Jamur Embun segar di padang lembah.")
    ).toBeTruthy();
    expect(container.textContent ?? "").not.toMatch(/\b\d+\s*\/\s*\d+\b/);
    expect(container.textContent ?? "").not.toMatch(/[()]/);

    // Switch to Collection tab
    fireEvent.click(screen.getByTestId("memory-book-tab-collection"));
    expect(screen.getByText("Hasil Kebun")).toBeTruthy();
    expect(screen.getByText("Ikan Sungai")).toBeTruthy();
    expect(screen.getByText("Kristal Tambang")).toBeTruthy();
    expect(screen.getByText("×5")).toBeTruthy();
    expect(screen.getByText("×3")).toBeTruthy();
    expect(container.textContent ?? "").not.toMatch(/\b\d+\s*\/\s*\d+\b/);
    expect(container.textContent ?? "").not.toMatch(/[()]/);

    // Close button invokes callback
    fireEvent.click(screen.getByTestId("memory-book-close-btn"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
