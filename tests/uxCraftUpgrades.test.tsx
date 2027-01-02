// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { triggerHaptic } from "../src/utils/haptics";
import { useUIStore } from "../src/stores/uiStore";
import { useFarmStore } from "../src/stores/farmStore";
import { DraggedItemGhost } from "../src/components/pet/viewport/ViewportTransientOverlays";

describe("UX Craft Upgrades (Haptics, Batch Farm, Juro Drop Zone)", () => {
  beforeEach(() => {
    useUIStore.setState({ hapticsEnabled: true });
    useFarmStore.getState().resetFarm();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("triggers navigator.vibrate when hapticsEnabled is true and skips when disabled", () => {
    const vibrateMock = vi.fn(() => true);
    Object.defineProperty(navigator, "vibrate", {
      value: vibrateMock,
      configurable: true,
    });

    expect(triggerHaptic("tap")).toBe(true);
    expect(vibrateMock).toHaveBeenCalledWith(8);

    useUIStore.setState({ hapticsEnabled: false });
    expect(triggerHaptic("confirm")).toBe(false);
    expect(vibrateMock).toHaveBeenCalledTimes(1);
  });

  it("waters all dry growing plots and harvests all ready plots in batch", () => {
    const now = 1_700_000_000_000;
    useFarmStore.setState((s) => ({
      seedInventory: { ...s.seedInventory, garlic: 4 },
    }));

    expect(useFarmStore.getState().plantSeed(0, "garlic", { nowMs: now })).toBe(true);
    expect(useFarmStore.getState().plantSeed(1, "garlic", { nowMs: now })).toBe(true);

    const wateredCount = useFarmStore.getState().waterAllDryPlots(now + 1000);
    expect(wateredCount).toBe(2);
    expect(useFarmStore.getState().plots[0].watered).toBe(true);
    expect(useFarmStore.getState().plots[1].watered).toBe(true);

    // Advance far past garlic growth duration so both plots are ready
    const readyTime = now + 60 * 60 * 1000;
    const harvestedCount = useFarmStore.getState().harvestAllReadyPlots(readyTime);
    expect(harvestedCount).toBe(2);
    expect(useFarmStore.getState().plots[0].seedId).toBeNull();
    expect(useFarmStore.getState().plots[1].seedId).toBeNull();
  });

  it("renders soft Juro drop-zone ring when dragging an item and highlights overJuro", () => {
    const ghostRef = React.createRef<HTMLDivElement>();
    const screenPosRef = {
      current: { x: 240, y: 180, radiusPx: 100 },
    };

    const { rerender } = render(
      <DraggedItemGhost
        dragVisual={{
          payload: { kind: "soap" },
          overJuro: false,
          moved: true,
        }}
        ghostRef={ghostRef}
        juroScreenPosRef={screenPosRef}
      />
    );

    const ring = screen.getByTestId("juro-drop-zone");
    expect(ring.className).toContain("border-[#FFFDF7]/80");

    rerender(
      <DraggedItemGhost
        dragVisual={{
          payload: { kind: "soap" },
          overJuro: true,
          moved: true,
        }}
        ghostRef={ghostRef}
        juroScreenPosRef={screenPosRef}
      />
    );

    expect(screen.getByTestId("juro-drop-zone").className).toContain("border-[#E86A17]");
  });
});
