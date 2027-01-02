// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import * as THREE from "three";
import { ActionTray } from "../src/components/pet/viewport/ActionTray";
import { useLandmarkInteractions } from "../src/components/pet/viewport/useLandmarkInteractions";
import { RootLayout } from "../src/components/layout/RootLayout";
import { CaregiverOnboardingModal } from "../src/components/caregiver/CaregiverOnboardingModal";
import { SettingsPage } from "../src/pages/SettingsPage";
import { AudioCore } from "../src/engine/audio/audioManager";
import { usePetStore } from "../src/stores/petStore";
import { useGameStore } from "../src/stores/gameStore";
import { useSocialRitualStore } from "../src/stores/socialRitualStore";
import { SHOP_FOODS } from "../src/data/economyCatalog";

vi.mock("../src/engine/audio/soundEffects", () => ({
  soundEffects: {
    playClick: vi.fn(),
    playPop: vi.fn(),
    playDismiss: vi.fn(),
    playToggle: vi.fn(),
    playSuccess: vi.fn(),
    playWarning: vi.fn(),
    playBoing: vi.fn(),
    playWakeUp: vi.fn(),
    playPlop: vi.fn(),
    playSleep: vi.fn(),
    setBgmTrack: vi.fn(),
    unlockAudio: vi.fn(),
  },
}));

describe("Pre-Publish Audit Regressions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it("requires dragging ActionTray items instead of auto-using on tap or keyboard click (shakes item instead)", () => {
    const onStartItemDrag = vi.fn();
    const onDirectUse = vi.fn();
    const food = SHOP_FOODS[0];

    render(
      <MemoryRouter>
        <ActionTray
          activeTray="food"
          onClose={vi.fn()}
          foodInventory={{ [food.id]: 5 }}
          ownedToys={[]}
          soapBadgePercent={0}
          onStartItemDrag={onStartItemDrag}
          onDirectUse={onDirectUse}
        />
      </MemoryRouter>
    );

    const foodBtn = screen.getByRole("button", { name: `Berikan ${food.name}` });

    // Real pointer tap emits pointerdown + click with detail = 1 -> starts drag check, never auto-uses
    fireEvent.pointerDown(foodBtn, { pointerId: 1, button: 0, clientX: 50, clientY: 50 });
    fireEvent.pointerUp(foodBtn, { pointerId: 1, clientX: 52, clientY: 51 });
    expect(onStartItemDrag).toHaveBeenCalledTimes(1);
    expect(onDirectUse).toHaveBeenCalledTimes(0);
    expect(
      screen.getByRole("button", { name: `Berikan ${food.name}` }).getAttribute("data-item-shaking")
    ).toBe("true");

    // Keyboard activation (Enter/Space) also shakes instead of bypassing drag
    fireEvent.click(screen.getByRole("button", { name: `Berikan ${food.name}` }), { detail: 0 });
    expect(onDirectUse).toHaveBeenCalledTimes(0);
  });

  it("recovers AudioCore when AudioContext enters suspended or interrupted state", () => {
    const resumeMock = vi.fn().mockResolvedValue(undefined);
    const suspendMock = vi.fn().mockResolvedValue(undefined);
    let currentState = "suspended";

    class FakeAudioContext {
      get state() {
        return currentState;
      }
      currentTime = 0;
      destination = {};
      resume = resumeMock;
      suspend = suspendMock;
      createGain() {
        return {
          gain: { setValueAtTime: vi.fn() },
          connect: vi.fn(),
        };
      }
    }

    const prevCtx = window.AudioContext;
    (window as unknown as { AudioContext: unknown }).AudioContext = FakeAudioContext;
    try {
      const core = new AudioCore();
      core.unlockAudio();
      expect(resumeMock).toHaveBeenCalledTimes(1);

      // Simulate iOS/mobile "interrupted" audio focus state
      currentState = "interrupted";
      expect(core.isContextRunning()).toBe(false);
      core.resumeFromBackground();
      expect(resumeMock).toHaveBeenCalledTimes(2);
    } finally {
      window.AudioContext = prevCtx;
    }
  });

  it("prevents handleTrampolineArrival from granting duplicate rewards on consecutive animation frames", () => {
    usePetStore.setState({ happiness: 40, affection: 40 });
    useGameStore.setState({ logs: [] });
    useSocialRitualStore.setState({
      wishCompleted: true,
      allStepsBonusGranted: true,
    });
    const isHeadingToTrampolineRef = { current: true };

    const { result } = renderHook(
      () =>
        useLandmarkInteractions({
          juroWorldPosRef: { current: new THREE.Vector3(0, 0, 0) },
          isHeadingToBedRef: { current: false },
          isHeadingToBenchRef: { current: false },
          isHeadingToTrampolineRef,
          isHeadingToPierRef: { current: false },
          wakeCooldownUntilRef: { current: 0 },
          isNightSleep: false,
          now: new Date(),
          onPetClick: vi.fn(),
          setWalkCommand: vi.fn(),
          setActiveTray: vi.fn(),
          setShowStatDetails: vi.fn(),
          setIsChatOpen: vi.fn(),
          closeJuroMenu: vi.fn(),
        }),
      {
        wrapper: ({ children }) => <MemoryRouter>{children}</MemoryRouter>,
      }
    );

    result.current.handleTrampolineArrival();
    result.current.handleTrampolineArrival();
    result.current.handleTrampolineArrival();

    expect(isHeadingToTrampolineRef.current).toBe(false);
    expect(usePetStore.getState().happiness).toBe(55);
    expect(usePetStore.getState().affection).toBe(46);
  });

  it("prioritizes closing an open modal inside /pangsit before navigating back on Android Back", () => {
    const onEscape = vi.fn();
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape") onEscape();
    });

    const DummyHome = () => <div data-testid="dummy-home">Home</div>;
    const DummyPangsitWithModal = () => (
      <div data-testid="dummy-pangsit">
        <div role="dialog" aria-modal="true">
          Buku Resep
        </div>
      </div>
    );

    render(
      <MemoryRouter initialEntries={["/pangsit"]}>
        <Routes>
          <Route path="/" element={<RootLayout HomeComponent={DummyHome} />}>
            <Route path="pangsit" element={<DummyPangsitWithModal />} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    const win = window as unknown as { __juroHandleAndroidBack?: () => boolean };
    expect(typeof win.__juroHandleAndroidBack).toBe("function");

    const handled = win.__juroHandleAndroidBack?.();
    expect(handled).toBe(true);
    expect(onEscape).toHaveBeenCalledTimes(1);
    // Still inside /pangsit (did not exit to /) because the modal was dismissed first
    expect(screen.getByTestId("dummy-pangsit")).toBeTruthy();
  });

  it("gives CaregiverOnboardingModal dialog semantics and scrollable mobile landscape height cap", () => {
    render(<CaregiverOnboardingModal />);
    const dialog = screen.getByRole("dialog", { name: "Lembah Juro" });
    expect(dialog.getAttribute("data-back-dismissable")).toBe("true");
    const panel = dialog.firstElementChild as HTMLElement;
    expect(panel.className).toContain("max-h-[calc(100dvh-1.25rem)]");
    expect(panel.className).toContain("overflow-y-auto");
  });

  it("does not fall back to WhatsApp when user cancels native navigator.share (AbortError)", async () => {
    const abortErr = new Error("Share cancelled");
    abortErr.name = "AbortError";
    const shareMock = vi.fn().mockRejectedValue(abortErr);
    const openMock = vi.spyOn(window, "open").mockImplementation(() => null);
    const prevShare = Object.getOwnPropertyDescriptor(navigator, "share");
    Object.defineProperty(navigator, "share", {
      configurable: true,
      value: shareMock,
    });

    try {
      render(
        <MemoryRouter>
          <SettingsPage />
        </MemoryRouter>
      );
      fireEvent.click(screen.getByRole("button", { name: /Bagikan/i }));
      await Promise.resolve();
      await Promise.resolve();
      expect(shareMock).toHaveBeenCalledTimes(1);
      expect(openMock).not.toHaveBeenCalled();
    } finally {
      openMock.mockRestore();
      if (prevShare) {
        Object.defineProperty(navigator, "share", prevShare);
      } else {
        delete (navigator as unknown as { share?: unknown }).share;
      }
    }
  });
});
