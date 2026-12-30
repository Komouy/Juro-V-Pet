// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from "vitest";
import { BehaviorStateMachine } from "../src/engine/behavior/BehaviorStateMachine";
import {
  BUTTERFLY_COOLDOWN_MS,
  canTriggerButterflyMoment,
  evaluatePersonalityState,
  shouldPauseAutonomousWander,
} from "../src/domain/cognition/personalityEngine";
import { usePersonalityStore } from "../src/stores/personalityStore";

describe("Personality & Cognition Engine (Phase 1)", () => {
  beforeEach(() => {
    usePersonalityStore.getState().resetPersonality();
  });

  it("shows angry mood when affection is low", () => {
    const res = evaluatePersonalityState({
      affection: 25,
      hunger: 85,
      cleanliness: 85,
      energy: 80,
      happiness: 80,
    });
    expect(res.mood).toBe("angry");
    expect(res.label).toBe("Marah");
    expect(res.expressionKey).toBe("angry");
    expect(res.showButterflies).toBe(false);
  });

  it("separates dirty, hungry, and bored moods cleanly", () => {
    const dirtyRes = evaluatePersonalityState({
      affection: 80,
      cleanliness: 20,
      hunger: 80,
      energy: 80,
      happiness: 80,
    });
    expect(dirtyRes.mood).toBe("dirty");
    expect(dirtyRes.label).toBe("Kotor");
    expect(dirtyRes.expressionKey).toBe("dirty");

    const hungryRes = evaluatePersonalityState({
      affection: 80,
      cleanliness: 80,
      hunger: 18,
      energy: 80,
      happiness: 80,
    });
    expect(hungryRes.mood).toBe("hungry");
    expect(hungryRes.label).toBe("Lapar");
    expect(hungryRes.expressionKey).toBe("hungry");
    expect(hungryRes.reason).toContain("lapar");

    const boredRes = evaluatePersonalityState({
      affection: 80,
      cleanliness: 80,
      hunger: 80,
      energy: 80,
      happiness: 22,
    });
    expect(boredRes.mood).toBe("bored");
    expect(boredRes.label).toBe("Bosan");
    expect(boredRes.expressionKey).toBe("bored");
  });

  it("prioritizes the numerically lowest stat below threshold across all needs", () => {
    const res = evaluatePersonalityState({
      affection: 24,
      cleanliness: 20,
      hunger: 12,
      energy: 25,
      happiness: 25,
    });
    expect(res.mood).toBe("hungry");
    expect(res.expressionKey).toBe("hungry");
  });

  it("shows sleepy mood when energy is low and others are fine", () => {
    const res = evaluatePersonalityState({
      affection: 75,
      cleanliness: 75,
      hunger: 75,
      energy: 25,
      happiness: 75,
    });
    expect(res.mood).toBe("sleepy");
    expect(res.expressionKey).toBe("tired");
  });

  it("prioritizes butterfly joy when active and Juro is awake", () => {
    const res = evaluatePersonalityState(
      {
        affection: 60,
        cleanliness: 60,
        hunger: 60,
        energy: 60,
        happiness: 60,
      },
      { butterflyActive: true, isSleeping: false, isDizzy: false }
    );
    expect(res.mood).toBe("butterfly_joy");
    expect(res.showButterflies).toBe(true);
    expect(res.expressionKey).toBe("happy");
  });

  it("gates random butterfly moments by cooldown and mood", () => {
    const now = 1_000_000;
    const okAttrs = { affection: 70, cleanliness: 70, hunger: 70, energy: 70, happiness: 70 };

    expect(
      canTriggerButterflyMoment({
        nowMs: now,
        lastButterflyAt: 0,
        butterflyActiveUntil: 0,
        isSleeping: false,
        isDizzy: false,
        attributes: okAttrs,
        randomValue: 0.01,
        chance: 0.1,
      })
    ).toBe(true);

    expect(
      canTriggerButterflyMoment({
        nowMs: now,
        lastButterflyAt: now - BUTTERFLY_COOLDOWN_MS / 2,
        butterflyActiveUntil: 0,
        isSleeping: false,
        isDizzy: false,
        attributes: okAttrs,
        randomValue: 0.01,
        chance: 0.1,
      })
    ).toBe(false);

    expect(
      canTriggerButterflyMoment({
        nowMs: now,
        lastButterflyAt: 0,
        butterflyActiveUntil: 0,
        isSleeping: false,
        isDizzy: false,
        attributes: { ...okAttrs, affection: 15 },
        randomValue: 0.01,
        chance: 0.1,
      })
    ).toBe(false);
  });

  it("evaluates user move dwell pause accurately", () => {
    expect(shouldPauseAutonomousWander(1000, 5000)).toBe(true);
    expect(shouldPauseAutonomousWander(5000, 5000)).toBe(false);
    expect(shouldPauseAutonomousWander(6000, 5000)).toBe(false);
  });

  it("pauses autonomous wander in BehaviorStateMachine during user dwell window", () => {
    const fsm = new BehaviorStateMachine("idle");
    const attrs = { hunger: 90, energy: 90, cleanliness: 90, happiness: 90, affection: 90 };
    fsm.setPauseWanderUntil(Date.now() + 20_000);
    expect(fsm.isWanderPaused()).toBe(true);
    for (let i = 0; i < 15; i++) {
      fsm.timeInState = fsm.stateDuration + 1;
      const next = fsm.update(0.1, attrs, "happy");
      expect(next).not.toBe("wander");
    }
    fsm.setPauseWanderUntil(Date.now() - 1000);
    expect(fsm.isWanderPaused()).toBe(false);
  });

  it("stores up to 5 recent episodic memories in personalityStore", () => {
    const store = usePersonalityStore.getState();
    for (let i = 1; i <= 7; i++) {
      store.recordMoment(`Momen ${i}`, "farm", 1000 + i);
    }
    const memories = usePersonalityStore.getState().episodicMemory;
    expect(memories).toHaveLength(5);
    expect(memories[0].summary).toBe("Momen 7");
    expect(memories[4].summary).toBe("Momen 3");
  });
});
