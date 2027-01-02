// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, afterEach } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ActionTray } from "../src/components/pet/viewport/ActionTray";
import { WorldOverlayHost } from "../src/components/pet/viewport/WorldOverlay";
import {
  clampProjectedOverlayCoords,
  clearWorldOverlaysForTests,
  getWorldOverlayEntry,
  upsertWorldOverlay,
} from "../src/components/pet/viewport/worldOverlayStore";
import { usePetStore } from "../src/stores/petStore";

describe("WorldOverlayHost & ActionTray UX", () => {
  afterEach(() => {
    cleanup();
  });

  it("removes instructional drag text and shakes an item when tapped instead of dragged", () => {
    usePetStore.setState({ hunger: 50 });

    const { rerender } = render(
      <MemoryRouter>
        <ActionTray
          activeTray="food"
          onClose={() => {}}
          foodInventory={{ "warm-milk": 2 }}
          ownedToys={["ball"]}
          soapBadgePercent={0}
          onStartItemDrag={() => {}}
        />
      </MemoryRouter>
    );
    expect(screen.queryByText(/Seret ke Juro/i)).toBeNull();

    const foodBtn = screen.getByRole("button", { name: /Berikan/i });
    fireEvent.pointerDown(foodBtn, { pointerId: 1, clientX: 100, clientY: 100 });
    fireEvent.pointerUp(foodBtn, { pointerId: 1, clientX: 102, clientY: 101 });
    expect(screen.getByRole("button", { name: /Berikan/i }).getAttribute("data-item-shaking")).toBe("true");

    rerender(
      <MemoryRouter>
        <ActionTray
          activeTray="bath"
          onClose={() => {}}
          foodInventory={{}}
          ownedToys={[]}
          soapBadgePercent={0}
          onStartItemDrag={() => {}}
        />
      </MemoryRouter>
    );
    expect(screen.queryByText(/Seret sabun/i)).toBeNull();
    expect(screen.getByRole("button", { name: "Sabun Busa" })).toBeTruthy();
  });

  it("does not reset WorldOverlayHost visibility to hidden on content updates", () => {
    clearWorldOverlaysForTests();
    upsertWorldOverlay("prox-test", 24, <div>Kartu Awal</div>);
    render(<WorldOverlayHost />);

    const entry = getWorldOverlayEntry("prox-test");
    expect(entry?.domEl).toBeTruthy();
    if (entry?.domEl) {
      entry.domEl.style.visibility = "visible";
      entry.lastVisible = true;
    }

    act(() => {
      upsertWorldOverlay("prox-test", 24, <div>Kartu Update</div>);
    });
    expect(getWorldOverlayEntry("prox-test")?.domEl?.style.visibility).toBe("visible");

    act(() => {
      upsertWorldOverlay("sibling-test", 20, <div>Sibling</div>);
    });
    expect(getWorldOverlayEntry("prox-test")?.domEl?.style.visibility).toBe("visible");

    act(() => {
      upsertWorldOverlay("mobile-fixed", 26, <div>Kartu Mobile</div>, "fixed right-3 bottom-16");
    });
    expect(getWorldOverlayEntry("mobile-fixed")?.domEl?.style.visibility).toBe("visible");

    act(() => {
      clearWorldOverlaysForTests();
    });
  });

  it("clamps projected coordinates safely inside short mobile landscape viewports", () => {
    const topClipped = clampProjectedOverlayCoords(420, -90, 844, 390);
    expect(topClipped.sy).toBeGreaterThanOrEqual(64);
    expect(topClipped.sx).toBe(420);

    const edgeClipped = clampProjectedOverlayCoords(920, 500, 844, 390);
    expect(edgeClipped.sx).toBeLessThanOrEqual(844 - 96);
    expect(edgeClipped.sy).toBeLessThanOrEqual(390 - 84);
  });
});
