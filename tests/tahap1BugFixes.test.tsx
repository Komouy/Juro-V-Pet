// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, afterEach, vi } from "vitest";
import { render, screen, fireEvent, act, cleanup } from "@testing-library/react";
import * as THREE from "three";
import { FishingModal } from "../src/components/fishing/FishingModal";
import { CampfireCookingModal } from "../src/components/cooking/CampfireCookingModal";
import { SeedShopModal } from "../src/components/farm/SeedShopModal";
import { LandmarkActionMenuCard } from "../src/components/pet/viewport/LandmarkActionMenuCard";
import { usePetSpeech } from "../src/components/pet/viewport/usePetSpeech";
import { usePetStore } from "../src/stores/petStore";
import { useFarmStore } from "../src/stores/farmStore";
import { useGameStore } from "../src/stores/gameStore";
import { BehaviorStateMachine } from "../src/engine/behavior/BehaviorStateMachine";
import { SpringOscillator3D } from "../src/engine/physics/SpringOscillator";
import {
  JURO_FISHING_PIER_POS,
  JURO_FISHING_PIER_SLOT_1,
  JURO_FISHING_PIER_SLOT_2,
  getFishingPierTarget,
} from "../src/engine/world/mapTerrain";
import {
  checkLandmarkArrivals,
  enqueueWalkPath,
} from "../src/features/character/navigation/walkPlanner";

describe("Tahap 1 Bug Fixes Regression Suite", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("advances FishingModal cast power bar across animation frames without being cancelled by reeling effect", () => {
    vi.useFakeTimers();
    const rafQueue = new Map<number, FrameRequestCallback>();
    let nextRafId = 1;
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
      const id = nextRafId++;
      rafQueue.set(id, cb);
      return id;
    });
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation((id) => {
      rafQueue.delete(id);
    });

    render(<FishingModal isOpen={true} onClose={vi.fn()} />);

    const castBtn = screen.getByRole("button", { name: /^Lempar Kail$/i });
    fireEvent.pointerDown(castBtn, { button: 0, pointerType: "mouse", pointerId: 1 });

    // Charging RAF loop must remain scheduled and advance cast power above initial 8%
    expect(rafQueue.size).toBeGreaterThan(0);

    act(() => {
      const now = performance.now();
      for (let step = 1; step <= 4; step++) {
        const entries = Array.from(rafQueue.entries());
        rafQueue.clear();
        for (const [, cb] of entries) {
          cb(now + step * 40);
        }
      }
    });

    const castMeter = screen.getByRole("progressbar", { name: /Kekuatan lemparan kail/i });
    const valueNow = Number(castMeter.getAttribute("aria-valuenow") ?? "0");
    expect(valueNow).toBeGreaterThan(8);
  });

  it("keeps CampfireCookingModal fan hold active when parent re-renders with a new inline onClose", () => {
    vi.useFakeTimers();
    const rafQueue = new Map<number, FrameRequestCallback>();
    let nextRafId = 1;
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
      const id = nextRafId++;
      rafQueue.set(id, cb);
      return id;
    });
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation((id) => {
      rafQueue.delete(id);
    });

    useFarmStore.setState((s) => ({
      ...s,
      cropInventory: {
        ...s.cropInventory,
        carrot_normal: {
          key: "carrot_normal",
          seedId: "carrot",
          mutation: "normal",
          count: 3,
        },
      },
    }));

    const { rerender } = render(<CampfireCookingModal isOpen={true} onClose={() => {}} />);

    const cookBtns = screen.getAllByRole("button", { name: /^Masak$/i });
    const enabledRecipeBtn = cookBtns
      .slice(1)
      .find((btn) => !(btn as HTMLButtonElement).disabled);
    expect(enabledRecipeBtn).toBeDefined();
    fireEvent.click(enabledRecipeBtn!);

    const fanBtn = screen.getByRole("button", { name: /Tahan Kipas Api/i });
    fireEvent.pointerDown(fanBtn, { button: 0, pointerType: "mouse", pointerId: 7 });

    // Simulate parent PetViewport re-render passing a brand-new inline onClose function
    rerender(<CampfireCookingModal isOpen={true} onClose={() => {}} />);

    const heatBefore = Number(
      screen.getByTestId("cooking-heat-meter").getAttribute("aria-valuenow") ?? "0"
    );

    act(() => {
      const now = performance.now();
      for (let step = 1; step <= 6; step++) {
        const entries = Array.from(rafQueue.entries());
        rafQueue.clear();
        for (const [, cb] of entries) {
          cb(now + step * 40);
        }
      }
    });

    const heatAfter = Number(
      screen.getByTestId("cooking-heat-meter").getAttribute("aria-valuenow") ?? "0"
    );
    expect(heatAfter).toBeGreaterThan(heatBefore);
  });

  it("blocks pet interaction speech while sleeping and hides visible speech bubble upon sleep", async () => {
    usePetStore.setState({ currentState: "idle" });

    let latestSpeech: ReturnType<typeof usePetSpeech> | null = null;
    const SpeechHarness: React.FC = () => {
      const speech = usePetSpeech({
        weather: "clear",
        isDraggingPet: false,
        isSittingOnBench: false,
        isBouncingOnTrampoline: false,
        isDizzyRef: { current: false },
        bathStateRef: { current: { soapLevel: 0, isScrubbing: false, isRinsing: false } },
        isChatOpen: false,
        isMenuOpen: false,
        isFishingOpen: false,
        onCloseChatAndMenu: vi.fn(),
        onDismissBenchMenu: vi.fn(),
      });
      latestSpeech = speech;
      return <div data-visible={String(speech.speechBubble.visible)}>{speech.speechBubble.text}</div>;
    };

    render(<SpeechHarness />);

    act(() => {
      latestSpeech!.showDirectSpeech("Juro masih terjaga!");
    });
    expect(latestSpeech!.speechBubble.visible).toBe(true);

    // Transition to sleep: existing speech bubble must immediately hide
    act(() => {
      usePetStore.getState().setBehaviorState("sleep");
    });
    expect(latestSpeech!.speechBubble.visible).toBe(false);

    // Triggering interaction speech while asleep must stay silent
    await act(async () => {
      await latestSpeech!.triggerInteractionSpeech("pet");
    });
    expect(latestSpeech!.speechBubble.visible).toBe(false);
  });

  it("preserves dual-player fishing pier slots and completes arrival when Juro stalls", () => {
    usePetStore.setState({ currentState: "idle" });

    // 1. Solo vs Paired slot separation
    const soloTarget = getFishingPierTarget(false, "a", "b");
    expect(soloTarget.x).toBe(JURO_FISHING_PIER_POS.x);
    expect(soloTarget.z).toBe(JURO_FISHING_PIER_POS.z);

    const slotA = getFishingPierTarget(true, "alpha", "beta");
    const slotB = getFishingPierTarget(true, "beta", "alpha");
    expect(slotA).toEqual(JURO_FISHING_PIER_SLOT_1);
    expect(slotB).toEqual(JURO_FISHING_PIER_SLOT_2);
    expect(Math.hypot(slotA.x - slotB.x, slotA.z - slotB.z)).toBeGreaterThan(1.5);

    // 2. enqueueWalkPath keeps SLOT_2 instead of overwriting with JURO_FISHING_PIER_POS
    const spring = new SpringOscillator3D(new THREE.Vector3(8, 0, 12));
    const fsm = new BehaviorStateMachine("idle");
    const waypointQueueRef = { current: [] as Array<{ x: number; z: number }> };
    const lastFsmWanderRef = { current: new THREE.Vector3() };
    const isHeadingToPierRef = { current: true };

    enqueueWalkPath({
      walkCommand: { x: slotB.x, z: slotB.z, nonce: 1 },
      spring,
      fsm,
      waypointQueueRef,
      lastFsmWanderRef,
      myBedSlot: { x: -15.35, z: 3.2 },
      myPierSlot: slotB,
      isHeadingToPierRef,
      setBehaviorState: vi.fn(),
    });

    expect(fsm.wanderTarget.x).toBeCloseTo(slotB.x, 3);
    expect(fsm.wanderTarget.z).toBeCloseTo(slotB.z, 3);

    // 3. checkLandmarkArrivals recovers and snaps to slotB when stalled far from pier
    const onFishingPierArrival = vi.fn();
    const pierHeadingStateRef = {
      current: { elapsed: 0, stall: 0, lastX: Number.NaN, lastZ: Number.NaN },
    };
    const jumpRef = {
      current: {
        active: false,
        elapsed: 0,
        duration: 0.5,
        startX: 0,
        startY: 0,
        startZ: 0,
        endX: 0,
        endY: 0,
        endZ: 0,
        peakY: 0,
      },
    };

    for (let i = 0; i < 12; i++) {
      checkLandmarkArrivals({
        delta: 0.2,
        currentState: "wander",
        isEatingNow: false,
        isScrubbing: false,
        currentBottomOffset: 0.5,
        spring,
        jumpRef,
        bedHeadingTimerRef: { current: 0 },
        wakeCooldownRef: { current: 0 },
        myBedSlot: { x: -15.35, z: 3.2 },
        myPierSlot: slotB,
        pierHeadingStateRef,
        isHeadingToPierRef,
        isSittingOnBench: false,
        isBouncingOnTrampoline: false,
        onFishingPierArrival,
      });
    }

    expect(onFishingPierArrival).toHaveBeenCalledTimes(1);
    expect(isHeadingToPierRef.current).toBe(false);
    expect(spring.position.x).toBeCloseTo(slotB.x, 3);
    expect(spring.position.z).toBeCloseTo(slotB.z, 3);
  });

  it("renders Bibi Flora action card and portals SeedShopModal above 3D Html layers", () => {
    useGameStore.setState({ coins: 200 });
    const onAction = vi.fn();
    const onClose = vi.fn();

    render(
      <>
        <LandmarkActionMenuCard
          menuId="bibi-flora"
          headerIcon={<span>Ikon</span>}
          title="Bibi Flora"
          closeLabel="Tutup menu Bibi Flora"
          onClose={onClose}
          actionIcon={<span>Benih</span>}
          actionLabel="Kios Benih"
          actionColorClass="bg-emerald-600 text-white"
          onAction={onAction}
        />
        <SeedShopModal isOpen={true} onClose={onClose} />
      </>
    );

    fireEvent.click(screen.getByText("Kios Benih"));
    expect(onAction).toHaveBeenCalledTimes(1);

    const dialog = screen.getByRole("dialog", { name: /Kios Benih Bibi Flora/i });
    expect(dialog.parentElement).toBe(document.body);
    expect(dialog.className).toContain("z-[120]");
  });
});
