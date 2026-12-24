import { describe, it, expect, beforeEach } from "vitest";
import { VALLEY_TOUR_STEPS } from "../src/data/valleyTourSteps";
import { ISLAND_RADIUS } from "../src/engine/world/mapTerrain";
import { useUIStore } from "../src/stores/uiStore";

describe("Valley Guided Tour", () => {
  beforeEach(() => {
    useUIStore.setState({
      hasSeenValleyTour: false,
      isValleyTourActive: false,
      valleyTourStep: 0,
    });
  });

  it("covers all 7 core landmarks inside the playable island radius", () => {
    const ids = VALLEY_TOUR_STEPS.map((s) => s.id);
    expect(ids).toEqual(["bed", "trampoline", "campfire", "farm", "shop", "fishing", "mine"]);

    for (const step of VALLEY_TOUR_STEPS) {
      const dist = Math.hypot(step.targetPos[0], step.targetPos[2]);
      expect(dist).toBeLessThan(ISLAND_RADIUS);
    }
  });

  it("advances, steps back, and completes the tour cleanly", () => {
    useUIStore.getState().startValleyTour();
    expect(useUIStore.getState().isValleyTourActive).toBe(true);
    expect(useUIStore.getState().valleyTourStep).toBe(0);

    useUIStore.getState().nextValleyTourStep();
    expect(useUIStore.getState().valleyTourStep).toBe(1);

    useUIStore.getState().prevValleyTourStep();
    expect(useUIStore.getState().valleyTourStep).toBe(0);

    // Advance past final stop marks tour seen and exits tour mode
    for (let i = 0; i < VALLEY_TOUR_STEPS.length; i++) {
      useUIStore.getState().nextValleyTourStep();
    }
    expect(useUIStore.getState().isValleyTourActive).toBe(false);
    expect(useUIStore.getState().hasSeenValleyTour).toBe(true);
    expect(useUIStore.getState().valleyTourStep).toBe(0);
  });
});
