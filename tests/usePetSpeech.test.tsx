// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useRef } from "react";
import type { BathLiveState } from "../src/features/character/JuroModel";
import { usePetStore } from "../src/stores/petStore";

let resolveFirstMonologue: ((reply: string) => void) | null = null;
const mockGenerateJuroMonologue = vi.fn<(...args: unknown[]) => Promise<string>>();

vi.mock("../src/services/geminiService", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../src/services/geminiService")>();
  return {
    ...actual,
    chatWithJuro: vi.fn(async () => "Halo!"),
    generateJuroMonologue: (...args: unknown[]) => mockGenerateJuroMonologue(...args),
  };
});

import { usePetSpeech } from "../src/components/pet/viewport/usePetSpeech";

describe("usePetSpeech regression guards", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resolveFirstMonologue = null;
    usePetStore.setState({
      name: "Juro",
      level: 3,
      hunger: 80,
      energy: 80,
      happiness: 80,
      cleanliness: 80,
      affection: 80,
      currentState: "idle",
    });
  });

  it("resets isSpeechBusyRef when showDirectSpeech interrupts an in-flight interaction speech", async () => {
    mockGenerateJuroMonologue
      .mockImplementationOnce(
        () =>
          new Promise<string>((resolve) => {
            resolveFirstMonologue = resolve;
          })
      )
      .mockResolvedValueOnce("Bermain bola seru sekali!");

    const { result } = renderHook(() => {
      const isDizzyRef = useRef(false);
      const bathStateRef = useRef<BathLiveState>({
        isScrubbing: false,
        isRinsing: false,
        soapLevel: 0,
      });
      return usePetSpeech({
        weather: "sunny",
        isDraggingPet: false,
        isSittingOnBench: false,
        isBouncingOnTrampoline: false,
        isDizzyRef,
        bathStateRef,
        isChatOpen: false,
        isMenuOpen: false,
        isFishingOpen: false,
        onCloseChatAndMenu: vi.fn(),
        onDismissBenchMenu: vi.fn(),
      });
    });

    // Start an in-flight interaction speech (sets isSpeechBusyRef = true)
    let firstPromise: Promise<void>;
    act(() => {
      firstPromise = result.current.triggerInteractionSpeech("feed");
    });

    // Interrupt with showDirectSpeech (e.g., pet:full_belly or pet:ritual_speech)
    act(() => {
      result.current.showDirectSpeech("Perut Juro sudah penuh sekali!", 4000);
    });
    expect(result.current.speechBubble.text).toBe("Perut Juro sudah penuh sekali!");

    // Let the stale first request resolve; its finally block sees a mismatched reqId
    await act(async () => {
      resolveFirstMonologue?.("Ucapan lama yang harus diabaikan.");
      await firstPromise!;
    });

    // Next interaction speech must NOT be blocked by a stuck isSpeechBusyRef
    await act(async () => {
      await result.current.triggerInteractionSpeech("play");
    });

    expect(mockGenerateJuroMonologue).toHaveBeenCalledTimes(2);
    expect(result.current.speechBubble.text).toBe("Bermain bola seru sekali!");
    expect(result.current.speechBubble.visible).toBe(true);
  });

  it("keeps speech bubble visible when walking on canvas or moving mobile analog joystick", () => {
    vi.useFakeTimers();
    try {
      const { result } = renderHook(() => {
        const isDizzyRef = useRef(false);
        const bathStateRef = useRef<BathLiveState>({
          isScrubbing: false,
          isRinsing: false,
          soapLevel: 0,
        });
        return usePetSpeech({
          weather: "sunny",
          isDraggingPet: false,
          isSittingOnBench: false,
          isBouncingOnTrampoline: false,
          isDizzyRef,
          bathStateRef,
          isChatOpen: false,
          isMenuOpen: false,
          isFishingOpen: false,
          onCloseChatAndMenu: vi.fn(),
          onDismissBenchMenu: vi.fn(),
        });
      });

      act(() => {
        result.current.showDirectSpeech("Ayo jalan-jalan ke lembah!", 6000);
        vi.advanceTimersByTime(150);
      });
      expect(result.current.speechBubble.visible).toBe(true);

      // Simulate desktop click/drag on 3D canvas
      const canvas = document.createElement("canvas");
      document.body.appendChild(canvas);
      act(() => {
        canvas.dispatchEvent(new Event("pointerdown", { bubbles: true }));
      });
      expect(result.current.speechBubble.visible).toBe(true);

      // Simulate mobile analog joystick touch
      const analog = document.createElement("div");
      analog.setAttribute("data-juro-analog", "true");
      const knob = document.createElement("div");
      analog.appendChild(knob);
      document.body.appendChild(analog);
      act(() => {
        knob.dispatchEvent(new Event("pointerdown", { bubbles: true }));
      });
      expect(result.current.speechBubble.visible).toBe(true);

      canvas.remove();
      analog.remove();
    } finally {
      vi.useRealTimers();
    }
  });
});
