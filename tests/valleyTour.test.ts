// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import {
  STORY_TUTORIAL_STEPS,
  resolveStoryStepTarget,
} from "../src/data/storyTutorialCatalog";
import { StoryQuestTrackerHUD } from "../src/components/pet/viewport/StoryQuestTrackerHUD";
import { NpcShopDialogueOverlay } from "../src/components/social/NpcShopDialogueOverlay";
import { notifyStoryTutorialEvent } from "../src/application/useCases/storyTutorialUseCases";
import { ISLAND_RADIUS } from "../src/engine/world/mapTerrain";
import { useUIStore } from "../src/stores/uiStore";
import { useGameStore } from "../src/stores/gameStore";
import { useFarmStore } from "../src/stores/farmStore";

describe("Interactive Story & Mission Tutorial (Kisah Awal Lembah)", () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    window.localStorage.clear();
    useUIStore.setState({
      hasSeenValleyTour: false,
      isValleyTourActive: false,
      valleyTourStep: 0,
      claimedStoryStepIds: [],
    });
    useGameStore.setState({ coins: 100, crystals: { quartz: 0, amber: 0, emerald: 0, amethyst: 0, diamond: 0 } });
    useFarmStore.getState().resetFarm();
  });

  it("defines 6 playable story tutorial steps with valid island coordinates, active daily visitor resolution, and zero X/Y ratios", () => {
    expect(STORY_TUTORIAL_STEPS.map((s) => s.id)).toEqual([
      "first_steps",
      "meet_flora",
      "plant_seed",
      "meet_koko",
      "meet_visitor",
      "visit_board",
    ]);

    for (const step of STORY_TUTORIAL_STEPS) {
      expect(step.title).not.toMatch(/\b\d+\s*\/\s*\d+\b/);
      expect(step.controlHint).not.toMatch(/\b\d+\s*\/\s*\d+\b/);
      const target = resolveStoryStepTarget(step, new Date("2027-01-02T10:00:00"));
      if (target) {
        expect(Math.hypot(target.x, target.z)).toBeLessThan(ISLAND_RADIUS);
      }
      if (step.id === "meet_visitor") {
        expect(target?.visitorId === "lantern-fox" || target?.visitorId === "season-traveler").toBe(
          true
        );
      }
    }
  });

  it("progresses through all 6 story steps via gameplay events, grants one-time rewards, and prevents replay exploit", () => {
    useUIStore.getState().startValleyTour();
    expect(useUIStore.getState().isValleyTourActive).toBe(true);
    expect(useUIStore.getState().valleyTourStep).toBe(0);

    // Wrong event for current step is ignored
    expect(notifyStoryTutorialEvent("farm_plant")).toBe(false);
    expect(useUIStore.getState().valleyTourStep).toBe(0);

    // Step 1: Move / Pet Juro (+30 Coins)
    expect(notifyStoryTutorialEvent("juro_move_or_pet")).toBe(true);
    expect(useUIStore.getState().valleyTourStep).toBe(1);
    expect(useGameStore.getState().coins).toBe(130);

    // Step 2: Meet Bibi Flora (+2 garlic seeds)
    const garlicBefore = useFarmStore.getState().seedInventory.garlic ?? 0;
    expect(notifyStoryTutorialEvent("npc_talk:flora")).toBe(true);
    expect(useUIStore.getState().valleyTourStep).toBe(2);
    expect(useFarmStore.getState().seedInventory.garlic).toBe(garlicBefore + 2);

    // Step 3: Plant seed (+40 Coins)
    expect(notifyStoryTutorialEvent("farm_plant")).toBe(true);
    expect(useUIStore.getState().valleyTourStep).toBe(3);
    expect(useGameStore.getState().coins).toBe(170);

    // Step 4: Meet Pak Koko (+40 Coins + 1 biscuit)
    const biscuitBefore = useGameStore.getState().foodInventory.biscuit ?? 0;
    expect(notifyStoryTutorialEvent("npc_talk:koko")).toBe(true);
    expect(useUIStore.getState().valleyTourStep).toBe(4);
    expect(useGameStore.getState().coins).toBe(210);
    expect(useGameStore.getState().foodInventory.biscuit).toBe(biscuitBefore + 1);

    // Step 5: Meet active Visitor (+50 Coins)
    expect(notifyStoryTutorialEvent("npc_talk:visitor")).toBe(true);
    expect(useUIStore.getState().valleyTourStep).toBe(5);
    expect(useGameStore.getState().coins).toBe(260);

    // Step 6: Open Notice Board (+80 Coins + 1 Diamond -> finishes tutorial)
    expect(notifyStoryTutorialEvent("open_notice_board")).toBe(true);
    expect(useUIStore.getState().isValleyTourActive).toBe(false);
    expect(useUIStore.getState().hasSeenValleyTour).toBe(true);
    expect(useGameStore.getState().coins).toBe(340);
    expect(useGameStore.getState().crystals.diamond).toBe(1);

    // Replay from Settings must NOT duplicate rewards
    useUIStore.getState().startValleyTour();
    expect(notifyStoryTutorialEvent("juro_move_or_pet")).toBe(true);
    expect(useGameStore.getState().coins).toBe(340);

    // Replay Intro from Settings must ALSO preserve claimedStoryStepIds (no reward farming)
    useUIStore.getState().resetIntro();
    expect(useUIStore.getState().claimedStoryStepIds.length).toBe(6);
    useUIStore.getState().startValleyTour();
    expect(notifyStoryTutorialEvent("juro_move_or_pet")).toBe(true);
    expect(useGameStore.getState().coins).toBe(340);

    // Full save wipe explicitly resets claimedStoryStepIds
    useUIStore.getState().resetStoryClaimedSteps();
    expect(useUIStore.getState().claimedStoryStepIds).toEqual([]);
  });

  it("renders StoryQuestTrackerHUD cleanly with Arahkan button and zero X/Y ratios", () => {
    const onNavigate = vi.fn();
    const onSkip = vi.fn();

    const { container } = render(
      React.createElement(StoryQuestTrackerHUD, {
        stepIndex: 1, // meet_flora
        onNavigateToStep: onNavigate,
        onSkip,
      })
    );

    expect(screen.getByTestId("story-quest-tracker")).toBeTruthy();
    expect(screen.getByText("Kenalan dengan Bibi Flora")).toBeTruthy();
    expect(container.textContent ?? "").not.toMatch(/\b\d+\s*\/\s*\d+\b/);

    fireEvent.click(screen.getByTestId("story-quest-navigate-btn"));
    expect(onNavigate).toHaveBeenCalledTimes(1);
  });

  it("displays special Story Introduction dialogue in NpcShopDialogueOverlay when NPC is active story target", () => {
    useUIStore.setState({ isValleyTourActive: true, valleyTourStep: 1 }); // meet_flora

    render(
      React.createElement(NpcShopDialogueOverlay, {
        npcId: "flora",
        onOpenShop: vi.fn(),
        onClose: vi.fn(),
      })
    );

    expect(screen.getByTestId("npc-story-intro")).toBeTruthy();
    const acceptBtn = screen.getByTestId("npc-story-intro-accept");
    expect(acceptBtn.textContent).toContain("Terima Benih");

    fireEvent.click(acceptBtn);
    // Advances automatically to plant_seed step (index 2) and reveals normal Buka Toko button
    expect(useUIStore.getState().valleyTourStep).toBe(2);
    expect(screen.getByTestId("npc-dialogue-open-shop")).toBeTruthy();
  });
});
