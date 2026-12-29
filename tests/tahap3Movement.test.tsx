// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { findPath, getGlobalNavGrid, hasLineOfSight, worldToGrid } from "../src/engine/world/pathfinding";
import {
  JURO_BED_POS,
  JURO_CAMPFIRE_POS,
  JURO_FARM_POS,
  WALKABLE_RADIUS,
} from "../src/engine/world/mapTerrain";
import { MiniMap } from "../src/components/pet/viewport/MiniMap";
import { clientPointToWorld } from "../src/components/pet/viewport/miniMapUtils";

vi.mock("../src/engine/audio/soundEffects", () => ({
  soundEffects: {
    playClick: vi.fn(),
    playPop: vi.fn(),
  },
}));

describe("Tahap 3 Movement: Obstacle Avoidance & MiniMap Click Navigation", () => {
  it("routes A* path around solid obstacles (WARUNG, Campfire, Bed, Farm fence) without entering blocked cells", () => {
    const grid = getGlobalNavGrid();
    const scenarios = [
      // Across WARUNG plaza
      { from: { x: 11.0, z: 3.0 }, to: { x: 20.5, z: -3.5 } },
      // Around Api Unggun
      { from: { x: JURO_CAMPFIRE_POS.x - 2.0, z: JURO_CAMPFIRE_POS.z }, to: { x: JURO_CAMPFIRE_POS.x + 3.0, z: JURO_CAMPFIRE_POS.z } },
      // Around Bukit Santai bed
      { from: { x: JURO_BED_POS.x + 4.0, z: JURO_BED_POS.z - 2.5 }, to: { x: JURO_BED_POS.x - 3.5, z: JURO_BED_POS.z + 2.5 } },
      // Into Kebun Lembah front entrance
      { from: { x: 0, z: 0 }, to: { x: JURO_FARM_POS.x, z: JURO_FARM_POS.z } },
    ];

    for (const s of scenarios) {
      const path = findPath(grid, s.from, s.to);
      expect(path.length).toBeGreaterThan(0);
      for (const pt of path) {
        const g = worldToGrid(pt.x, pt.z);
        expect(grid.walkable[g.gz * grid.size + g.gx]).toBe(1);
      }
    }
  });

  it("rejects line-of-sight segments that graze solid obstacles", () => {
    const grid = getGlobalNavGrid();
    // Segment cutting straight through WARUNG main building at (16.5, 0.7)
    expect(hasLineOfSight(grid, { x: 13.0, z: 0.7 }, { x: 20.0, z: 0.7 })).toBe(false);
    // Open clearing near center has clear line of sight
    expect(hasLineOfSight(grid, { x: -2.0, z: 0.0 }, { x: 2.0, z: 2.0 })).toBe(true);
  });

  it("converts MiniMap click coordinates accurately and clamps outer corners to WALKABLE_RADIUS", () => {
    const rect = { left: 100, top: 50, width: 88, height: 88 };

    const center = clientPointToWorld(144, 94, rect);
    expect(center.x).toBeCloseTo(0, 1);
    expect(center.z).toBeCloseTo(0, 1);

    // Top-right quadrant: +x, -z
    const topRight = clientPointToWorld(166, 72, rect);
    expect(topRight.x).toBeGreaterThan(10);
    expect(topRight.z).toBeLessThan(-10);

    // Outer corner clamped inside circular walkable world
    const corner = clientPointToWorld(188, 50, rect);
    expect(Math.hypot(corner.x, corner.z)).toBeLessThanOrEqual(WALKABLE_RADIUS + 0.01);
  });

  it("expands MiniMap on click, navigates Juro when clicking the expanded map, and auto-collapses", () => {
    vi.useFakeTimers();
    const onNavigateToPoint = vi.fn();
    render(
      <MiniMap
        playerX={0}
        playerZ={0}
        isPaused={true}
        onNavigateToPoint={onNavigateToPoint}
      />
    );

    expect(screen.queryByText(/^U$/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Perbesar peta lembah/i }));

    const expandedDialog = screen.getByRole("dialog", { name: /Peta Lembah Interaktif/i });
    expect(expandedDialog).toBeTruthy();

    const expandedCanvas = screen.getByLabelText(
      /Peta besar, klik tujuan untuk menggerakkan Juro/i
    );
    vi.spyOn(expandedCanvas, "getBoundingClientRect").mockReturnValue({
      left: 0,
      top: 0,
      width: 320,
      height: 320,
      right: 320,
      bottom: 320,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });

    fireEvent.click(expandedCanvas, { clientX: 240, clientY: 80 });

    expect(onNavigateToPoint).toHaveBeenCalledTimes(1);
    const [pt] = onNavigateToPoint.mock.calls[0];
    expect(pt.x).toBeGreaterThan(10);
    expect(pt.z).toBeLessThan(-10);
    expect(Math.hypot(pt.x, pt.z)).toBeLessThanOrEqual(WALKABLE_RADIUS + 0.01);

    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(screen.queryByRole("dialog", { name: /Peta Lembah Interaktif/i })).toBeNull();
    vi.useRealTimers();
  });
});
