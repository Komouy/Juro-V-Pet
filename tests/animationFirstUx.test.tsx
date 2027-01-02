// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { FishingModal } from "../src/components/fishing/FishingModal";
import { MiningPage } from "../src/pages/MiningPage";
import { ActionTray } from "../src/components/pet/viewport/ActionTray";
import { useUIStore } from "../src/stores/uiStore";
import { useGameStore } from "../src/stores/gameStore";

vi.mock("../src/engine/audio/soundEffects", () => ({
  soundEffects: {
    playClick: vi.fn(),
    playPop: vi.fn(),
    playDismiss: vi.fn(),
    playWarning: vi.fn(),
    playError: vi.fn(),
    playSplash: vi.fn(),
    playReelTick: vi.fn(),
    playBite: vi.fn(),
    playCatch: vi.fn(),
    playMineHit: vi.fn(),
    playCrystalFound: vi.fn(),
    playHappy: vi.fn(),
    playTired: vi.fn(),
    playStairs: vi.fn(),
    playBoing: vi.fn(),
  },
}));

describe("UX Berbasis Animasi Visual Tanpa Teks Petunjuk", () => {
  beforeEach(() => {
    localStorage.clear();
    useUIStore.setState({
      minigameGuides: { fishing: 0, mining: 0, farm: 0 },
    });
    useGameStore.getState().syncMiningStamina();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("Mancing memakai isyarat visual hold-ring tepat di tengah tanpa konflik kelas relative dan tanpa pil teks", () => {
    const { container } = render(<FishingModal isOpen={true} onClose={vi.fn()} />);

    expect(screen.queryByTestId("minigame-step-hint")).toBeNull();
    expect(screen.queryByText(/Tahan layar lalu lepas/i)).toBeNull();
    const holdCue = container.querySelector('[data-visual-cue="hold-ring"]');
    expect(holdCue).not.toBeNull();
    expect(holdCue?.className).toContain("absolute inset-0");
    expect(holdCue?.className).not.toContain("relative");
  });

  it("Tambang menyorot blok galian dengan animasi target-nudge tanpa teks petunjuk", () => {
    const { container } = render(
      <MemoryRouter initialEntries={["/mine"]}>
        <MiningPage />
      </MemoryRouter>
    );

    expect(screen.queryByTestId("minigame-step-hint")).toBeNull();
    expect(screen.queryByText(/Ketuk blok tanah/i)).toBeNull();
    expect(container.querySelector('[data-visual-cue="target-nudge"]')).not.toBeNull();
  });

  it("ActionTray menampilkan animasi drag-up singkat tanpa teks dan tetap mengguncang item saat diketuk", () => {
    const { container } = render(
      <MemoryRouter>
        <ActionTray
          activeTray="food"
          onClose={vi.fn()}
          foodInventory={{ "warm-milk": 2 }}
          ownedToys={[]}
          soapBadgePercent={0}
          onStartItemDrag={vi.fn()}
        />
      </MemoryRouter>
    );

    expect(screen.queryByText(/Seret ke Juro/i)).toBeNull();
    expect(container.querySelector('[data-visual-cue="drag-up"]')).not.toBeNull();

    const itemBtn = screen.getByRole("button", { name: /Berikan/i });
    fireEvent.pointerDown(itemBtn, { pointerId: 1, clientX: 50, clientY: 50 });
    fireEvent.pointerUp(itemBtn, { pointerId: 1, clientX: 52, clientY: 52 });
    expect(screen.getByRole("button", { name: /Berikan/i }).getAttribute("data-item-shaking")).toBe("true");
  });
});
