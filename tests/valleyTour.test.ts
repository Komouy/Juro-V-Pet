// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { VALLEY_TOUR_STEPS } from "../src/data/valleyTourSteps";
import { ValleyTourHUD } from "../src/components/pet/viewport/ValleyTourHUD";
import { ISLAND_RADIUS } from "../src/engine/world/mapTerrain";
import { useUIStore } from "../src/stores/uiStore";

describe("Valley Guided Tour", () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    useUIStore.setState({
      hasSeenValleyTour: false,
      isValleyTourActive: false,
      valleyTourStep: 0,
    });
  });

  it("covers all core HUD, 3D landmarks, and object UI steps inside the playable island radius", () => {
    const ids = VALLEY_TOUR_STEPS.map((s) => s.id);
    expect(ids).toEqual([
      "ui_hud",
      "bed",
      "trampoline",
      "overlook",
      "campfire",
      "farm",
      "bibi_flora",
      "notice_board",
      "shop",
      "fishing",
      "mine",
      "pangsit_portal",
      "visitors",
    ]);

    for (const step of VALLEY_TOUR_STEPS) {
      const dist = Math.hypot(step.targetPos[0], step.targetPos[2]);
      expect(dist).toBeLessThan(ISLAND_RADIUS);
      expect(step.hint.trim().length).toBeGreaterThan(15);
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

  it("renders ValleyTourHUD with miniature visual UI preview and without X/Y ratio counters", () => {
    const mineIdx = VALLEY_TOUR_STEPS.findIndex((s) => s.id === "mine");
    render(
      React.createElement(ValleyTourHUD, {
        stepIndex: mineIdx,
        onPrev: vi.fn(),
        onNext: vi.fn(),
        onSkip: vi.fn(),
      })
    );

    const mineStep = VALLEY_TOUR_STEPS[mineIdx];
    expect(screen.getByText(mineStep.title)).toBeTruthy();
    expect(screen.getByText(mineStep.hint)).toBeTruthy();
    expect(screen.getByTestId("valley-tour-preview")).toBeTruthy();
    expect(screen.getByText(/^Stamina$/i)).toBeTruthy();
    expect(screen.queryByText(/Pratinjau/i)).toBeNull();
    expect(
      screen.queryByText(new RegExp(`^${VALLEY_TOUR_STEPS.length}/${VALLEY_TOUR_STEPS.length}$`))
    ).toBeNull();
  });

  it("renders all 13 ValleyTourHUD steps with Fase 3-4 and Toko Pangsit previews, zero Pratinjau text, and zero X/Y ratios", () => {
    for (let i = 0; i < VALLEY_TOUR_STEPS.length; i++) {
      const step = VALLEY_TOUR_STEPS[i];
      const { container, unmount } = render(
        React.createElement(ValleyTourHUD, {
          stepIndex: i,
          onPrev: vi.fn(),
          onNext: vi.fn(),
          onSkip: vi.fn(),
        })
      );

      expect(screen.getByTestId("valley-tour-preview")).toBeTruthy();
      expect(screen.queryByText(/Pratinjau/i)).toBeNull();
      const text = container.textContent ?? "";
      expect(text).not.toMatch(/\b\d+\s*\/\s*\d+\b/);

      if (step.id === "ui_hud") {
        expect(text).toMatch(/Evolusi/i);
        expect(text).toMatch(/Sayang/i);
        expect(text).toMatch(/Top Up/i);
      }
      if (step.id === "bibi_flora" || step.id === "shop") {
        expect(text).toMatch(/Renovasi/i);
      }
      if (step.id === "visitors") {
        expect(text).toMatch(/Sahabat/i);
      }

      unmount();
    }
  });

  it("resets both Intro and Valley Guided Tour when resetIntro() is called so replay covers both", () => {
    useUIStore.getState().markIntroSeen();
    useUIStore.getState().finishValleyTour();
    expect(useUIStore.getState().hasSeenIntro).toBe(true);
    expect(useUIStore.getState().hasSeenValleyTour).toBe(true);

    useUIStore.getState().resetIntro();
    expect(useUIStore.getState().hasSeenIntro).toBe(false);
    expect(useUIStore.getState().hasSeenValleyTour).toBe(false);
    expect(useUIStore.getState().isValleyTourActive).toBe(false);
    expect(localStorage.getItem("juro_has_seen_intro")).toBeNull();
    expect(localStorage.getItem("juro_valley_tour_seen_v1")).toBeNull();
  });
});
