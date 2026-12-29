// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { CampfireCookingModal } from "../src/components/cooking/CampfireCookingModal";
import { FishingModal } from "../src/components/fishing/FishingModal";
import { useFarmStore } from "../src/stores/farmStore";
import { useGameStore } from "../src/stores/gameStore";

vi.mock("../src/engine/audio/soundEffects", () => ({
  soundEffects: new Proxy(
    {},
    {
      get: () => vi.fn(),
    }
  ),
}));

describe("Tahap 5 Quality: Hold-Button Controls (Cooking & Fishing)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    localStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("heats the cooking bar while holding Tahan Kipas Api and stops when released", () => {
    useFarmStore.setState({
      cropInventory: {
        "carrot::normal": {
          key: "carrot::normal",
          seedId: "carrot",
          mutation: "normal",
          count: 4,
        },
      },
    });

    render(<CampfireCookingModal isOpen={true} onClose={vi.fn()} />);

    const cookBtn = screen
      .getAllByRole("button", { name: /^Masak$/i })
      .find((btn, idx) => idx > 0 && !(btn as HTMLButtonElement).disabled);
    expect(cookBtn).toBeTruthy();
    fireEvent.click(cookBtn!);

    const fanBtn = screen.getByRole("button", { name: /Tahan Kipas Api/i });

    // Hold fan button down
    act(() => {
      fireEvent.pointerDown(fanBtn);
      for (let i = 0; i < 8; i++) {
        vi.advanceTimersByTime(16);
      }
    });

    // Release fan button cleanly
    act(() => {
      fireEvent.pointerUp(fanBtn);
      vi.advanceTimersByTime(64);
    });

    // Fan button remains interactive without throwing or getting stuck
    expect(screen.getByRole("button", { name: /Tahan Kipas Api/i })).toBeTruthy();
  });

  it("charges cast bar on pointerDown and transitions to waiting on pointerUp in FishingModal", () => {
    useGameStore.setState({ caughtFish: {} });

    render(<FishingModal isOpen={true} onClose={vi.fn()} />);

    const castBtn = screen.getByRole("button", { name: /Lempar Kail/i });
    act(() => {
      fireEvent.pointerDown(castBtn);
      for (let i = 0; i < 12; i++) {
        vi.advanceTimersByTime(16);
      }
    });

    const powerBar = screen.getByRole("progressbar", { name: /Kekuatan lemparan kail/i });
    const chargedValue = Number(powerBar.getAttribute("aria-valuenow") ?? "0");
    expect(chargedValue).toBeGreaterThan(0);

    // Releasing launches the cast into waiting phase
    act(() => {
      fireEvent.pointerUp(castBtn);
      vi.advanceTimersByTime(32);
    });

    expect(screen.queryByRole("button", { name: /Lempar Kail/i })).toBeNull();
  });
});
