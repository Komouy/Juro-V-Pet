// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import * as THREE from "three";
import { useLandmarkInteractions } from "../src/components/pet/viewport/useLandmarkInteractions";
import { JURO_SHOP_POS } from "../src/engine/world/mapTerrain";
import { ShopPage } from "../src/pages/ShopPage";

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
    playHop: vi.fn(),
    playSleep: vi.fn(),
    playWakeUp: vi.fn(),
    playPlop: vi.fn(),
    playBoing: vi.fn(),
    playCash: vi.fn(),
    playError: vi.fn(),
    playUnlock: vi.fn(),
    playLevelUp: vi.fn(),
  },
}));

function setupLandmarks(startX = 0, startZ = 0) {
  const juroWorldPosRef = { current: new THREE.Vector3(startX, 0, startZ) };
  const isHeadingToBedRef = { current: false };
  const isHeadingToBenchRef = { current: false };
  const isHeadingToTrampolineRef = { current: false };
  const isHeadingToPierRef = { current: false };
  const wakeCooldownUntilRef = { current: 0 };

  return renderHook(() =>
    useLandmarkInteractions({
      juroWorldPosRef,
      isHeadingToBedRef,
      isHeadingToBenchRef,
      isHeadingToTrampolineRef,
      isHeadingToPierRef,
      wakeCooldownUntilRef,
      isNightSleep: false,
      now: new Date(2026, 11, 29, 12, 0, 0),
      onPetClick: vi.fn(),
      setWalkCommand: vi.fn(),
      setActiveTray: vi.fn(),
      setShowStatDetails: vi.fn(),
      setIsChatOpen: vi.fn(),
      closeJuroMenu: vi.fn(),
    })
  );
}

describe("Tahap 4: Shop & Mine POV Transitions + Shopkeeper NPC", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("starts shop POV transition and navigates to /shop on arrival or skip", () => {
    const { result } = setupLandmarks(JURO_SHOP_POS.x, JURO_SHOP_POS.z);

    act(() => {
      result.current.handleOpenShopFromMap();
    });

    expect(result.current.povTransition).toEqual({
      kind: "shop",
      lookAtX: 14.32,
      lookAtY: 1.85,
      lookAtZ: -0.56,
    });
    expect(mockNavigate).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(550);
    });

    expect(result.current.povTransition).toBeNull();
    expect(mockNavigate).toHaveBeenCalledWith("/shop");
  });

  it("starts mine POV transition and allows skipping immediately to /mine", () => {
    const { result } = setupLandmarks(0, 0);

    act(() => {
      result.current.handleOpenMineFromMap();
    });

    expect(result.current.povTransition).toEqual({
      kind: "mine",
      lookAtX: -14.2,
      lookAtY: 1.8,
      lookAtZ: -14.2,
    });

    act(() => {
      result.current.skipPovTransition();
    });

    expect(result.current.povTransition).toBeNull();
    expect(mockNavigate).toHaveBeenCalledWith("/mine");
  });

  it("cancels active POV transition when user clicks ground elsewhere", () => {
    const { result } = setupLandmarks(0, 0);

    act(() => {
      result.current.handleOpenShopFromMap();
    });
    expect(result.current.povTransition?.kind).toBe("shop");

    act(() => {
      result.current.handleGroundClick({ x: -2, z: 2 });
    });

    expect(result.current.povTransition).toBeNull();
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it("waits until Juro reaches the shop entrance instead of opening prematurely at 2.4s", () => {
    const juroWorldPosRef = { current: new THREE.Vector3(-12, 0, 12) };
    const { result } = renderHook(() =>
      useLandmarkInteractions({
        juroWorldPosRef,
        isHeadingToBedRef: { current: false },
        isHeadingToBenchRef: { current: false },
        isHeadingToTrampolineRef: { current: false },
        isHeadingToPierRef: { current: false },
        wakeCooldownUntilRef: { current: 0 },
        isNightSleep: false,
        now: new Date(2026, 11, 29, 12, 0, 0),
        onPetClick: vi.fn(),
        setWalkCommand: vi.fn(),
        setActiveTray: vi.fn(),
        setShowStatDetails: vi.fn(),
        setIsChatOpen: vi.fn(),
        closeJuroMenu: vi.fn(),
      })
    );

    act(() => {
      result.current.handleOpenShopFromMap();
    });

    // Simulate Juro steadily walking across the valley for 3 seconds (not arrived yet)
    for (let i = 0; i < 6; i++) {
      act(() => {
        juroWorldPosRef.current.x += 2.0;
        juroWorldPosRef.current.z -= 1.0;
        vi.advanceTimersByTime(500);
      });
    }
    expect(mockNavigate).not.toHaveBeenCalled();
    expect(result.current.povTransition?.kind).toBe("shop");

    // Once Juro reaches the shop entrance, /shop opens cleanly
    act(() => {
      juroWorldPosRef.current.set(JURO_SHOP_POS.x, 0, JURO_SHOP_POS.z);
      vi.advanceTimersByTime(200);
    });
    expect(mockNavigate).toHaveBeenCalledWith("/shop");
    expect(result.current.povTransition).toBeNull();
  });

  it("renders Pak Koko shopkeeper NPC header inside ShopPage without level badge and shows greeting via ? icon", () => {
    render(
      <MemoryRouter initialEntries={["/shop"]}>
        <ShopPage />
      </MemoryRouter>
    );

    expect(screen.getByText("Pak Koko · Penjaga Warung")).toBeTruthy();
    expect(screen.queryByText(/Warung Perintis/i)).toBeNull();
    expect(
      screen.queryByText(/Silakan pilih camilan hangat untuk menjaga energi Juro\./)
    ).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Catatan Pak Koko" }));
    expect(
      screen.getByText(/Silakan pilih camilan hangat untuk menjaga energi Juro\./)
    ).toBeTruthy();
  });
});
