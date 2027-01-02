// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
import * as THREE from "three";
import {
  resolveFarmPlotEntryPoint,
  resolveLandmarkEntryPoint,
} from "../src/core/controls/controlIntents";
import {
  dispatchControlIntent,
  getLatestGroundTarget,
  subscribeGroundTarget,
} from "../src/application/services/interactionDispatcher";
import { MiniMap } from "../src/components/pet/viewport/MiniMap";
import { MobileLandscapeGuard } from "../src/components/ui/MobileLandscapeGuard";
import { useViewportLandmarkMenus } from "../src/components/pet/viewport/useViewportLandmarkMenus";
import { useLandmarkInteractions } from "../src/components/pet/viewport/useLandmarkInteractions";
import { useCaregiverStore } from "../src/stores/caregiverStore";
import { useGameStore } from "../src/stores/gameStore";
import { usePetStore } from "../src/stores/petStore";
import {
  JURO_BED_SLOT_1,
  JURO_BENCH_SLOT_1,
  JURO_CAMPFIRE_ENTRY_POS,
  JURO_SEED_NPC_ENTRY_POS,
  JURO_SHOP_POS,
  JURO_TRAMPOLINE_POS,
  WALKABLE_RADIUS,
} from "../src/engine/world/mapTerrain";
import { VISITOR_CATALOG } from "../src/data/visitorCatalog";

const mockNavigate = vi.fn();

vi.mock("react-router-dom", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-router-dom")>();
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

vi.mock("../src/engine/audio/soundEffects", () => ({
  soundEffects: {
    playClick: vi.fn(),
    playPop: vi.fn(),
    playDismiss: vi.fn(),
    playWakeUp: vi.fn(),
    playHop: vi.fn(),
    playPlop: vi.fn(),
    playBoing: vi.fn(),
    playSleep: vi.fn(),
  },
}));

describe("Fase 1: Control Intents, Expandable Map, and Instant Landmark UX", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("maps landmarks & farm plots to deterministic safe entry points via ControlIntent domain helpers", () => {
    expect(resolveLandmarkEntryPoint("cafe")).toEqual({
      x: JURO_SHOP_POS.x,
      z: JURO_SHOP_POS.z,
    });
    expect(resolveLandmarkEntryPoint("seed_npc")).toEqual({
      x: JURO_SEED_NPC_ENTRY_POS.x,
      z: JURO_SEED_NPC_ENTRY_POS.z,
    });
    expect(resolveLandmarkEntryPoint("campfire")).toEqual({
      x: JURO_CAMPFIRE_ENTRY_POS.x,
      z: JURO_CAMPFIRE_ENTRY_POS.z,
    });
    const plot0 = resolveFarmPlotEntryPoint(0);
    expect(Math.hypot(plot0.x, plot0.z)).toBeLessThanOrEqual(WALKABLE_RADIUS);
  });

  it("dispatches walk_to_point with 3D ground target ring emission and instant landmark actions", () => {
    const received: Array<{ x: number; z: number }> = [];
    const unsub = subscribeGroundTarget((m) => received.push({ x: m.x, z: m.z }));

    const onWalkTo = vi.fn();
    const walkRes = dispatchControlIntent(
      { type: "walk_to_point", x: 100, z: 0, source: "expanded_map" },
      { currentPos: { x: 0, z: 0 }, onWalkTo }
    );

    expect(walkRes).toEqual({ walked: true, triggeredAction: false });
    expect(onWalkTo).toHaveBeenCalledTimes(1);
    expect(onWalkTo.mock.calls[0][0]).toBeLessThanOrEqual(WALKABLE_RADIUS);
    expect(received).toHaveLength(1);
    expect(getLatestGroundTarget()?.x).toBe(onWalkTo.mock.calls[0][0]);

    unsub();

    const onImmediate = vi.fn();
    const onWalkLandmark = vi.fn();
    const interactRes = dispatchControlIntent(
      { type: "interact_landmark", landmarkId: "campfire", immediateMenu: true },
      {
        currentPos: { x: 0, z: 0 },
        arriveRadius: 2.0,
        onWalkTo: onWalkLandmark,
        onImmediateAction: onImmediate,
      }
    );

    expect(interactRes).toEqual({ walked: true, triggeredAction: true });
    expect(onImmediate).toHaveBeenCalledTimes(1);
    expect(onWalkLandmark).toHaveBeenCalledWith(
      JURO_CAMPFIRE_ENTRY_POS.x,
      JURO_CAMPFIRE_ENTRY_POS.z,
      expect.any(Number)
    );
  });

  it("walks Juro toward Campfire, Farm Plot, and Visitor first when far away before opening UI upon arrival", () => {
    vi.useFakeTimers();
    const juroWorldPosRef = { current: new THREE.Vector3(0, 0, 0) };
    const setWalkCommand = vi.fn();
    const onOpenSeedShop = vi.fn();
    const onOpenCampfire = vi.fn();
    const onOpenVisitor = vi.fn();

    const { result } = renderHook(() =>
      useViewportLandmarkMenus({
        juroWorldPosRef,
        isFishingOpenRef: { current: false },
        isHeadingToBedRef: { current: false },
        wakeCooldownUntilRef: { current: 0 },
        setWalkCommand,
        setActiveTray: vi.fn(),
        setShowStatDetails: vi.fn(),
        setIsChatOpen: vi.fn(),
        closeJuroMenu: vi.fn(),
        prepareForCustomWalkRef: { current: vi.fn() },
        closeBuiltInLandmarkMenus: vi.fn(),
        onOpenSeedShop,
        onOpenCampfire,
        onOpenVisitor,
      })
    );

    // 1. Far away from Campfire -> walks first, UI waits until arrival
    act(() => {
      result.current.handleStartCampfire();
    });
    expect(onOpenCampfire).not.toHaveBeenCalled();
    expect(setWalkCommand).toHaveBeenCalledTimes(1);

    // Simulate Juro arriving near Campfire
    act(() => {
      juroWorldPosRef.current.set(JURO_CAMPFIRE_ENTRY_POS.x, 0, JURO_CAMPFIRE_ENTRY_POS.z);
      vi.advanceTimersByTime(100);
    });
    expect(onOpenCampfire).toHaveBeenCalledTimes(1);

    // 2. When already near Farm Plot -> opens immediately without extra walk
    const plot2 = resolveFarmPlotEntryPoint(2);
    juroWorldPosRef.current.set(plot2.x, 0, plot2.z);
    act(() => {
      result.current.handleFarmPlotClick(2);
    });
    expect(result.current.selectedFarmPlotId).toBe(2);

    // 3. Far away from Visitor -> walks first, opens UI once Juro walks close
    juroWorldPosRef.current.set(0, 0, 0);
    const fox = VISITOR_CATALOG[0];
    act(() => {
      result.current.handleStartVisitorTrade(fox);
    });
    expect(onOpenVisitor).not.toHaveBeenCalled();
    expect(setWalkCommand).toHaveBeenCalledTimes(2);

    const standX = fox.position.x + Math.sin(fox.rotationY) * 1.65;
    const standZ = fox.position.z + Math.cos(fox.rotationY) * 1.65;
    act(() => {
      juroWorldPosRef.current.set(standX, 0, standZ);
      vi.advanceTimersByTime(100);
    });
    expect(onOpenVisitor).toHaveBeenCalledWith(fox);
  });

  it("lets players click a landmark pin inside the expanded map to move Juro and auto-collapse", () => {
    vi.useFakeTimers();
    const onNavigateToPoint = vi.fn();
    render(
      <MiniMap
        playerX={0}
        playerZ={0}
        isPaused={true}
        onNavigateToPoint={onNavigateToPoint}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /Perbesar peta lembah/i }));
    const warungPin = screen.getByRole("button", { name: "Warung" });
    fireEvent.click(warungPin);

    expect(onNavigateToPoint).toHaveBeenCalledWith({
      x: JURO_SHOP_POS.x,
      z: JURO_SHOP_POS.z,
    });

    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(screen.queryByRole("dialog", { name: /Peta Lembah Interaktif/i })).toBeNull();
  });

  it("directly starts bench sitting, trampoline bouncing, and bed sleeping without intermediate menus", () => {
    const setWalkCommand = vi.fn();
    const isHeadingToBedRef = { current: false };
    const isHeadingToBenchRef = { current: false };
    const isHeadingToTrampolineRef = { current: false };
    const isHeadingToPierRef = { current: false };

    const { result } = renderHook(() =>
      useLandmarkInteractions({
        juroWorldPosRef: { current: new THREE.Vector3(0, 0, 0) },
        isHeadingToBedRef,
        isHeadingToBenchRef,
        isHeadingToTrampolineRef,
        isHeadingToPierRef,
        wakeCooldownUntilRef: { current: 0 },
        isNightSleep: false,
        now: new Date(2026, 11, 29, 12, 0, 0),
        onPetClick: vi.fn(),
        setWalkCommand,
        setActiveTray: vi.fn(),
        setShowStatDetails: vi.fn(),
        setIsChatOpen: vi.fn(),
        closeJuroMenu: vi.fn(),
      })
    );

    act(() => {
      result.current.handleBenchClick();
    });
    expect(result.current.isBenchMenuOpen).toBe(false);
    expect(isHeadingToBenchRef.current).toBe(true);
    expect(setWalkCommand).toHaveBeenLastCalledWith(
      expect.objectContaining({ x: JURO_BENCH_SLOT_1.x, z: JURO_BENCH_SLOT_1.z })
    );

    act(() => {
      result.current.handleTrampolineClick();
    });
    expect(result.current.isTrampolineMenuOpen).toBe(false);
    expect(isHeadingToTrampolineRef.current).toBe(true);
    expect(setWalkCommand).toHaveBeenLastCalledWith(
      expect.objectContaining({ x: JURO_TRAMPOLINE_POS.x, z: JURO_TRAMPOLINE_POS.z })
    );

    act(() => {
      result.current.handleBedClick();
    });
    expect(isHeadingToBedRef.current).toBe(true);
    expect(setWalkCommand).toHaveBeenLastCalledWith(
      expect.objectContaining({ x: JURO_BED_SLOT_1.x, z: JURO_BED_SLOT_1.z })
    );
  });

  it("triggers onActivateLandmarkPin when clicking Trampolin, Kasur, or Kursi SVG pins on the expanded map", () => {
    const onNavigateToPoint = vi.fn();
    const onActivateLandmarkPin = vi.fn();
    render(
      <MiniMap
        playerX={0}
        playerZ={0}
        isPaused={true}
        onNavigateToPoint={onNavigateToPoint}
        onActivateLandmarkPin={onActivateLandmarkPin}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /Perbesar peta lembah/i }));
    fireEvent.click(screen.getByRole("button", { name: "Trampolin" }));

    expect(onActivateLandmarkPin).toHaveBeenCalledWith("trampoline", {
      x: JURO_TRAMPOLINE_POS.x,
      z: JURO_TRAMPOLINE_POS.z,
    });
    expect(onNavigateToPoint).not.toHaveBeenCalled();
  });

  it("records caregiver sleep action exactly once on arrival and never prematurely while walking or duplicated when near the bed", () => {
    const initialState = usePetStore.getState().currentState;
    const initialLogs = useGameStore.getState().logs;
    const recordActionSpy = vi.spyOn(useCaregiverStore.getState(), "recordAction");

    try {
      usePetStore.setState({ currentState: "idle" });
      useGameStore.setState({ logs: [] });

      // Case 1: Starting far from bed logs walking intent without recording a caregiver sleep action yet
      const isHeadingToBedRef = { current: false };
      const farHook = renderHook(() =>
        useLandmarkInteractions({
          juroWorldPosRef: { current: new THREE.Vector3(0, 0, 0) },
          isHeadingToBedRef,
          isHeadingToBenchRef: { current: false },
          isHeadingToTrampolineRef: { current: false },
          isHeadingToPierRef: { current: false },
          wakeCooldownUntilRef: { current: 0 },
          isNightSleep: false,
          now: new Date(2026, 11, 31, 17, 0, 0),
          onPetClick: vi.fn(),
          setWalkCommand: vi.fn(),
          setActiveTray: vi.fn(),
          setShowStatDetails: vi.fn(),
          setIsChatOpen: vi.fn(),
          closeJuroMenu: vi.fn(),
        })
      );

      act(() => {
        farHook.result.current.handleBedClick();
      });
      expect(isHeadingToBedRef.current).toBe(true);
      expect(recordActionSpy).not.toHaveBeenCalled();

      act(() => {
        farHook.result.current.handleBedArrival();
      });
      expect(isHeadingToBedRef.current).toBe(false);
      expect(usePetStore.getState().currentState).toBe("sleep");
      expect(recordActionSpy).toHaveBeenCalledTimes(1);
      expect(recordActionSpy).toHaveBeenCalledWith(
        "sleep",
        "Menidurkan Juro di sofa empuk untuk beristirahat.",
        { energy: 35 }
      );
      farHook.unmount();

      // Case 2: Already standing beside bed triggers sleep and logs exactly once (no duplicate)
      recordActionSpy.mockClear();
      usePetStore.setState({ currentState: "idle" });
      useGameStore.setState({ logs: [] });
      const nearSetWalk = vi.fn();
      const nearHook = renderHook(() =>
        useLandmarkInteractions({
          juroWorldPosRef: {
            current: new THREE.Vector3(JURO_BED_SLOT_1.x, 1.42, JURO_BED_SLOT_1.z),
          },
          isHeadingToBedRef: { current: false },
          isHeadingToBenchRef: { current: false },
          isHeadingToTrampolineRef: { current: false },
          isHeadingToPierRef: { current: false },
          wakeCooldownUntilRef: { current: 0 },
          isNightSleep: false,
          now: new Date(2026, 11, 31, 17, 0, 0),
          onPetClick: vi.fn(),
          setWalkCommand: nearSetWalk,
          setActiveTray: vi.fn(),
          setShowStatDetails: vi.fn(),
          setIsChatOpen: vi.fn(),
          closeJuroMenu: vi.fn(),
        })
      );

      act(() => {
        nearHook.result.current.handleBedClick();
      });
      expect(nearSetWalk).not.toHaveBeenCalled();
      expect(usePetStore.getState().currentState).toBe("sleep");
      expect(recordActionSpy).toHaveBeenCalledTimes(1);
      expect(useGameStore.getState().logs.filter((l) => l.type === "sleep")).toHaveLength(1);
      nearHook.unmount();
    } finally {
      recordActionSpy.mockRestore();
      usePetStore.setState({ currentState: initialState });
      useGameStore.setState({ logs: initialLogs });
    }
  });

  it("renders MobileLandscapeGuard without any blocking portrait rotation dialog (Opsi A)", () => {
    const { container } = render(<MobileLandscapeGuard />);
    expect(container.firstChild).toBeNull();
    expect(screen.queryByRole("dialog", { name: /Mode Lanskap/i })).toBeNull();
  });
});
