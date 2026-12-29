// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, renderHook } from "@testing-library/react";
import * as THREE from "three";
import { useViewportLandmarkMenus } from "../src/components/pet/viewport/useViewportLandmarkMenus";
import { JURO_SEED_NPC_ENTRY_POS } from "../src/engine/world/mapTerrain";

vi.mock("../src/engine/audio/soundEffects", () => ({
  soundEffects: {
    playPop: vi.fn(),
    playClick: vi.fn(),
    playDismiss: vi.fn(),
    playWakeUp: vi.fn(),
  },
}));

function setupLandmarkMenus(initialX = 0, initialZ = 0) {
  const juroWorldPosRef = { current: new THREE.Vector3(initialX, 0, initialZ) };
  const isFishingOpenRef = { current: false };
  const isHeadingToBedRef = { current: false };
  const wakeCooldownUntilRef = { current: 0 };
  const prepareForCustomWalkRef = { current: vi.fn() };

  const setWalkCommand = vi.fn();
  const setActiveTray = vi.fn();
  const setShowStatDetails = vi.fn();
  const setIsChatOpen = vi.fn();
  const closeJuroMenu = vi.fn();
  const closeBuiltInLandmarkMenus = vi.fn();
  const onOpenSeedShop = vi.fn();
  const onOpenCampfire = vi.fn();
  const onOpenVisitor = vi.fn();

  const hook = renderHook(() =>
    useViewportLandmarkMenus({
      juroWorldPosRef,
      isFishingOpenRef,
      isHeadingToBedRef,
      wakeCooldownUntilRef,
      setWalkCommand,
      setActiveTray,
      setShowStatDetails,
      setIsChatOpen,
      closeJuroMenu,
      prepareForCustomWalkRef,
      closeBuiltInLandmarkMenus,
      onOpenSeedShop,
      onOpenCampfire,
      onOpenVisitor,
    })
  );

  return {
    ...hook,
    setWalkCommand,
    onOpenSeedShop,
  };
}

describe("Bibi Flora NPC Interaction Regression", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("opens and toggles isSeedNpcMenuOpen when handleSeedNpcClick is called", () => {
    const { result } = setupLandmarkMenus();
    expect(result.current.isSeedNpcMenuOpen).toBe(false);

    act(() => {
      result.current.handleSeedNpcClick();
    });
    expect(result.current.isSeedNpcMenuOpen).toBe(true);

    act(() => {
      result.current.handleSeedNpcClick();
    });
    expect(result.current.isSeedNpcMenuOpen).toBe(false);
  });

  it("closes Bibi Flora menu cleanly via handleCloseSeedNpcMenu", () => {
    const { result } = setupLandmarkMenus();

    act(() => {
      result.current.handleSeedNpcClick();
    });
    expect(result.current.isSeedNpcMenuOpen).toBe(true);

    act(() => {
      result.current.handleCloseSeedNpcMenu();
    });
    expect(result.current.isSeedNpcMenuOpen).toBe(false);
  });

  it("opens SeedShop immediately when Juro is already near Bibi Flora entry", () => {
    const { result, onOpenSeedShop, setWalkCommand } = setupLandmarkMenus(
      JURO_SEED_NPC_ENTRY_POS.x,
      JURO_SEED_NPC_ENTRY_POS.z
    );

    act(() => {
      result.current.handleSeedNpcClick();
    });
    expect(result.current.isSeedNpcMenuOpen).toBe(true);

    act(() => {
      result.current.handleStartSeedShop();
    });

    expect(result.current.isSeedNpcMenuOpen).toBe(false);
    expect(onOpenSeedShop).toHaveBeenCalledTimes(1);
    expect(setWalkCommand).not.toHaveBeenCalled();
  });

  it("walks Juro toward JURO_SEED_NPC_ENTRY_POS before opening SeedShop when Juro is far away", () => {
    const { result, onOpenSeedShop, setWalkCommand } = setupLandmarkMenus(0, 0);

    act(() => {
      result.current.handleStartSeedShop();
    });

    expect(onOpenSeedShop).not.toHaveBeenCalled();
    expect(setWalkCommand).toHaveBeenCalledWith(
      expect.objectContaining({
        x: JURO_SEED_NPC_ENTRY_POS.x,
        z: JURO_SEED_NPC_ENTRY_POS.z,
      })
    );
  });
});
