// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, afterEach } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { resolveNearestProximityLandmark } from "../src/components/pet/viewport/proximityLandmarkUtils";
import { ActionTray } from "../src/components/pet/viewport/ActionTray";
import { WorldOverlayHost } from "../src/components/pet/viewport/WorldOverlay";
import {
  clearWorldOverlaysForTests,
  getWorldOverlayEntry,
  upsertWorldOverlay,
} from "../src/components/pet/viewport/worldOverlayStore";
import {
  getFarmPlotWorldPos,
  JURO_BED_POS,
  JURO_CAMPFIRE_POS,
  JURO_FISHING_PIER_POS,
  JURO_MINE_POS,
  JURO_PANGSIT_PORTAL_ENTRY_POS,
  JURO_SEED_NPC_ENTRY_POS,
  JURO_SHOP_POS,
  JURO_TRAMPOLINE_POS,
} from "../src/engine/world/mapTerrain";
import { usePetStore } from "../src/stores/petStore";

describe("ProximityLandmarkNavCards & ActionTray UX", () => {
  afterEach(() => {
    cleanup();
  });

  it("returns null when Juro is far from all landmarks", () => {
    const match = resolveNearestProximityLandmark({ x: 0, z: 0 }, null, 6);
    expect(match).toBeNull();
  });

  it("detects each of the 9 valley landmarks only when Juro is close", () => {
    const farmPlot0 = getFarmPlotWorldPos(0);
    const cases: Array<{ expected: string; pos: { x: number; z: number } }> = [
      { expected: "warung", pos: { x: JURO_SHOP_POS.x, z: JURO_SHOP_POS.z } },
      { expected: "bibi_flora", pos: { x: JURO_SEED_NPC_ENTRY_POS.x, z: JURO_SEED_NPC_ENTRY_POS.z } },
      { expected: "trampoline", pos: { x: JURO_TRAMPOLINE_POS.x + 1.2, z: JURO_TRAMPOLINE_POS.z } },
      { expected: "campfire", pos: { x: JURO_CAMPFIRE_POS.x + 1.5, z: JURO_CAMPFIRE_POS.z } },
      { expected: "fishing_pier", pos: { x: JURO_FISHING_PIER_POS.shoreX, z: JURO_FISHING_PIER_POS.shoreZ } },
      { expected: "farm", pos: { x: farmPlot0.x, z: farmPlot0.z + 1.1 } },
      { expected: "pangsit_portal", pos: { x: JURO_PANGSIT_PORTAL_ENTRY_POS.x, z: JURO_PANGSIT_PORTAL_ENTRY_POS.z } },
      { expected: "mine", pos: { x: JURO_MINE_POS.x, z: JURO_MINE_POS.z } },
      { expected: "bed", pos: { x: JURO_BED_POS.x + 1.8, z: JURO_BED_POS.z } },
    ];

    for (const c of cases) {
      const match = resolveNearestProximityLandmark(c.pos, null, 6);
      expect(match?.id).toBe(c.expected);
    }
  });

  it("suppresses fishing_pier while fishing and farm while a plot menu is open", () => {
    const pier = resolveNearestProximityLandmark(
      { x: JURO_FISHING_PIER_POS.shoreX, z: JURO_FISHING_PIER_POS.shoreZ },
      null,
      6,
      { isFishingOnPier: true }
    );
    expect(pier).toBeNull();

    const plot0 = getFarmPlotWorldPos(0);
    const farm = resolveNearestProximityLandmark(
      { x: plot0.x, z: plot0.z },
      null,
      6,
      { selectedFarmPlotId: 0 }
    );
    expect(farm).toBeNull();
  });

  it("renders minimalist drag cues in ActionTray for food, toy, and bath steps", () => {
    usePetStore.setState({ hunger: 50 });

    const { rerender } = render(
      <MemoryRouter>
        <ActionTray
          activeTray="food"
          onClose={() => {}}
          foodInventory={{ "rice-ball": 2 }}
          ownedToys={["ball"]}
          soapBadgePercent={0}
          onStartItemDrag={() => {}}
        />
      </MemoryRouter>
    );
    expect(screen.getByText("Seret ke Juro · Ketuk")).toBeTruthy();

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
    expect(screen.getByText("Seret sabun ke Juro")).toBeTruthy();

    rerender(
      <MemoryRouter>
        <ActionTray
          activeTray="bath"
          onClose={() => {}}
          foodInventory={{}}
          ownedToys={[]}
          soapBadgePercent={50}
          onStartItemDrag={() => {}}
        />
      </MemoryRouter>
    );
    expect(screen.getByText("Seret shower untuk bilas")).toBeTruthy();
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

    // Re-upsert content (simulating React re-render while camera is stationary)
    upsertWorldOverlay("prox-test", 24, <div>Kartu Update</div>);
    expect(getWorldOverlayEntry("prox-test")?.domEl?.style.visibility).toBe("visible");
    clearWorldOverlaysForTests();
  });
});
