// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import * as THREE from "three";
import { useCozyValleyHabits } from "../src/components/pet/viewport/useCozyValleyHabits";
import { useForagingStore } from "../src/stores/foragingStore";
import { useGameStore } from "../src/stores/gameStore";
import { usePetStore } from "../src/stores/petStore";
import { useCaregiverStore } from "../src/stores/caregiverStore";
import { getActiveForageSpots } from "../src/domain/world/foragingEngine";

vi.mock("../src/engine/audio/soundEffects", () => ({
  soundEffects: {
    playClick: vi.fn(),
    playForageCollect: vi.fn(),
  },
}));

describe("Cozy Foraging Lifecycle & Log Consistency", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    useForagingStore.getState().resetForaging();
    useGameStore.setState({ coins: 0, logs: [] });
    usePetStore.setState({ hunger: 50, affection: 50, energy: 50, happiness: 50, xp: 0 });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("collects forage spot with formal log text, caregiver statChanges, and zero idle polling", () => {
    const windowId = useForagingStore.getState().windowId;
    const spots = getActiveForageSpots(windowId, []);
    const target = spots[0];
    expect(target).toBeDefined();

    const recordActionSpy = vi.fn().mockResolvedValue(undefined);
    const prevRecordAction = useCaregiverStore.getState().recordAction;
    useCaregiverStore.setState({ recordAction: recordActionSpy });

    try {
      const setIntervalSpy = vi.spyOn(window, "setInterval");
      const juroWorldPosRef = { current: new THREE.Vector3(target.x + 10, 0, target.z + 10) };
      const setWalkCommand = vi.fn();
      const showDirectSpeech = vi.fn();

      const { result, unmount } = renderHook(() =>
        useCozyValleyHabits({
          isPaused: false,
          isIntroActive: false,
          isSittingOnBench: false,
          isRaining: false,
          isNight: false,
          level: 1,
          juroWorldPosRef,
          setWalkCommand,
          showDirectSpeech,
        })
      );

      // No 140ms proximity polling interval starts before a forage spot is selected
      expect(setIntervalSpy.mock.calls.some((call) => call[1] === 140)).toBe(false);

      // Two taps within the same millisecond still produce strictly increasing walk nonces
      act(() => {
        result.current.handleSelectForageSpot(target);
        result.current.handleSelectForageSpot(target);
      });
      expect(setWalkCommand).toHaveBeenCalledTimes(2);
      const firstNonce = setWalkCommand.mock.calls[0][0].nonce;
      const secondNonce = setWalkCommand.mock.calls[1][0].nonce;
      expect(secondNonce).toBeGreaterThan(firstNonce);
      expect(setIntervalSpy.mock.calls.filter((call) => call[1] === 140)).toHaveLength(1);

      // Arrive at forage spot and trigger collection
      act(() => {
        juroWorldPosRef.current.set(target.x, 0, target.z);
        vi.advanceTimersByTime(160);
      });

      const logMsg = useGameStore.getState().logs[0]?.message ?? "";
      expect(logMsg).toContain(`Menemukan ${target.spec.name} di lembah`);
      expect(logMsg).not.toMatch(/[()]/);
      expect(recordActionSpy).toHaveBeenCalledWith(
        "interaction",
        `Memungut ${target.spec.name} di lembah.`,
        expect.objectContaining({
          ...(target.spec.rewardCoins > 0 ? { coins: target.spec.rewardCoins } : {}),
        }),
        target.spec.name
      );
      expect(showDirectSpeech).toHaveBeenCalledWith(target.spec.juroLine);

      unmount();
    } finally {
      useCaregiverStore.setState({ recordAction: prevRecordAction });
    }
  });

  it("guards document cursor writes and resets pointer cursor on forage spot unmount", () => {
    const src = readFileSync(
      resolve("src/components/pet/environment/ValleyForageSpots3D.tsx"),
      "utf8"
    );
    expect(src).toContain('typeof document !== "undefined"');
    expect(src).toContain("isHoveredRef");
    expect(src).toContain('document.body.style.cursor = "auto"');
  });
});
