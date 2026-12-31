// @vitest-environment jsdom
import React, { useEffect, useRef } from "react";
import { describe, it, expect, afterEach, vi } from "vitest";
import { render, cleanup, fireEvent } from "@testing-library/react";
import { usePetSpeech } from "../src/components/pet/viewport/usePetSpeech";
import { PangsitRecipeBookModal } from "../src/components/pangsit/PangsitRecipeBookModal";
import { useGameStore } from "../src/stores/gameStore";

const noop = () => {};

/**
 * Harness reproducing the exact PetViewport effect that triggered
 * `Maximum update depth exceeded` whenever fishing or backpack opened.
 */
const FishingSpeechLoopHarness: React.FC<{
  isFishingOpen: boolean;
  isBackpackOpen: boolean;
  onRender: () => void;
}> = ({ isFishingOpen, isBackpackOpen, onRender }) => {
  onRender();
  const isDizzyRef = useRef(false);
  const bathStateRef = useRef({ soapLevel: 0, isScrubbing: false, isRinsing: false });

  const speech = usePetSpeech({
    weather: "cerah",
    isDraggingPet: false,
    isSittingOnBench: false,
    isBouncingOnTrampoline: false,
    isDizzyRef,
    bathStateRef,
    isChatOpen: false,
    isMenuOpen: false,
    isFishingOpen,
    onCloseChatAndMenu: noop,
    onDismissBenchMenu: noop,
  });

  useEffect(() => {
    if (isFishingOpen || isBackpackOpen) {
      speech.hideSpeechBubble();
    }
  }, [isFishingOpen, isBackpackOpen, speech]);

  return <div data-testid="speech-visible">{String(speech.speechBubble.visible)}</div>;
};

describe("Regression: Fishing/Backpack Maximum update depth exceeded & Recipe Book Stock Page", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("does not trigger an infinite render loop when entering fishing or opening backpack", () => {
    let renders = 0;
    const { rerender, getByTestId } = render(
      <FishingSpeechLoopHarness
        isFishingOpen={false}
        isBackpackOpen={false}
        onRender={() => {
          renders += 1;
        }}
      />
    );

    const beforeFishingRenders = renders;
    rerender(
      <FishingSpeechLoopHarness
        isFishingOpen={true}
        isBackpackOpen={false}
        onRender={() => {
          renders += 1;
        }}
      />
    );

    expect(getByTestId("speech-visible").textContent).toBe("false");
    expect(renders - beforeFishingRenders).toBeLessThanOrEqual(3);

    const beforeBackpackRenders = renders;
    rerender(
      <FishingSpeechLoopHarness
        isFishingOpen={false}
        isBackpackOpen={true}
        onRender={() => {
          renders += 1;
        }}
      />
    );

    expect(renders - beforeBackpackRenders).toBeLessThanOrEqual(3);
  });

  it("turns from Resep page to Stok Bahan page inside PangsitRecipeBookModal without xN or X/Y text", () => {
    useGameStore.setState({
      pantryInventory: { chicken: 7, egg: 6, tapioca: 0, seasoning: 3 },
      caughtFish: {},
    });

    const { getByTestId, getByRole, getByText } = render(
      <PangsitRecipeBookModal
        isOpen={true}
        pangsitLevel={2}
        unlockedSecretRecipeIds={[]}
        activeOrderedRecipeIds={[]}
        onClose={vi.fn()}
      />
    );

    expect(getByText("Buku Resep")).toBeTruthy();
    fireEvent.click(getByRole("button", { name: "Halaman Stok Bahan" }));

    const modal = getByTestId("pangsit-recipe-book-modal");
    expect(getByText("Stok Bahan")).toBeTruthy();
    expect(modal.textContent).toContain("Daging Ayam");
    expect(modal.textContent).not.toMatch(/×\d+/);
    expect(modal.textContent).not.toMatch(/\d+\/\d+/);
  });
});
