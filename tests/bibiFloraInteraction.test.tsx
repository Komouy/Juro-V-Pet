// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, renderHook } from "@testing-library/react";
import * as THREE from "three";
import { useViewportLandmarkMenus } from "../src/components/pet/viewport/useViewportLandmarkMenus";
import { JURO_SEED_NPC_ENTRY_POS } from "../src/engine/world/mapTerrain";
import { useGameStore } from "../src/stores/gameStore";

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

describe("Bibi Flora NPC 1-Tap Direct Interaction Regression", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useGameStore.setState({ logs: [] });
  });

  it("walks Juro directly toward JURO_SEED_NPC_ENTRY_POS on 1-tap handleSeedNpcClick without an intermediate popup", () => {
    const { result, onOpenSeedShop, setWalkCommand } = setupLandmarkMenus(0, 0);

    act(() => {
      result.current.handleSeedNpcClick();
    });

    expect(result.current.isSeedNpcMenuOpen).toBe(false);
    expect(onOpenSeedShop).not.toHaveBeenCalled();
    expect(setWalkCommand).toHaveBeenCalledWith(
      expect.objectContaining({
        x: JURO_SEED_NPC_ENTRY_POS.x,
        z: JURO_SEED_NPC_ENTRY_POS.z,
      })
    );
    expect(useGameStore.getState().logs[0]?.message).toBe(
      "Juro berjalan menuju Kios Bibi Flora."
    );
  });

  it("opens SeedShop immediately on 1-tap handleSeedNpcClick when Juro is already near Bibi Flora entry", () => {
    const { result, onOpenSeedShop, setWalkCommand } = setupLandmarkMenus(
      JURO_SEED_NPC_ENTRY_POS.x,
      JURO_SEED_NPC_ENTRY_POS.z
    );

    act(() => {
      result.current.handleSeedNpcClick();
    });

    expect(result.current.isSeedNpcMenuOpen).toBe(false);
    expect(onOpenSeedShop).toHaveBeenCalledTimes(1);
    expect(setWalkCommand).not.toHaveBeenCalled();
    expect(useGameStore.getState().logs[0]?.message).toBe(
      "Juro menghampiri Kios Bibi Flora."
    );
  });

  it("walks Juro toward JURO_SEED_NPC_ENTRY_POS before opening SeedShop when handleStartSeedShop is called directly", () => {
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
