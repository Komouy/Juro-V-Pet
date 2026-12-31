// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import React, { useRef } from "react";
import { render, act, cleanup, fireEvent } from "@testing-library/react";
import { usePetSpeech } from "../src/components/pet/viewport/usePetSpeech";
import { JuroChatModal } from "../src/components/pet/viewport/JuroChatModal";
import { usePetStore } from "../src/stores/petStore";
import { useCaregiverStore } from "../src/stores/caregiverStore";

vi.mock("../src/services/geminiService", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../src/services/geminiService")>();
  return {
    ...actual,
    chatWithJuro: vi.fn(async (msg: string) => `Balasan untuk: ${msg}`),
    generateJuroMonologue: vi.fn(async () => "Juro senang!"),
  };
});

describe("Solo Speech Bubble Chat", () => {
  beforeEach(() => {
    localStorage.clear();
    useCaregiverStore.getState().resetProfile();
    usePetStore.setState({
      name: "Juro",
      level: 3,
      hunger: 80,
      energy: 80,
      cleanliness: 80,
      happiness: 80,
      affection: 60,
      currentState: "idle",
    });
  });

  afterEach(() => {
    cleanup();
  });

  it("replies directly through speechBubble and sets awake idle Juro to happy", async () => {
    let speechApi: ReturnType<typeof usePetSpeech> | null = null;

    const Harness: React.FC = () => {
      const isDizzyRef = useRef(false);
      const bathStateRef = useRef({ soapLevel: 0, isScrubbing: false, isRinsing: false });
      speechApi = usePetSpeech({
        weather: "auto",
        isDraggingPet: false,
        isSittingOnBench: false,
        isBouncingOnTrampoline: false,
        isDizzyRef,
        bathStateRef,
        isChatOpen: false,
        isMenuOpen: false,
        onCloseChatAndMenu: () => {},
        onDismissBenchMenu: () => {},
      });
      return null;
    };

    render(<Harness />);
    expect(speechApi).not.toBeNull();

    let reply: string | null = null;
    await act(async () => {
      reply = await speechApi!.replyToUserMessage("Halo Juro");
    });

    expect(reply).toBe("Balasan untuk: Halo Juro");
    expect(speechApi!.speechBubble.visible).toBe(true);
    expect(speechApi!.speechBubble.isLoading).toBe(false);
    expect(speechApi!.speechBubble.text).toBe("Balasan untuk: Halo Juro");
    expect(usePetStore.getState().currentState).toBe("happy");
  });

  it("wakes Juro via onWakePet when told 'bangun' while sleeping", async () => {
    usePetStore.setState({ currentState: "sleep" });
    const onWakePet = vi.fn();
    let speechApi: ReturnType<typeof usePetSpeech> | null = null;

    const Harness: React.FC = () => {
      const isDizzyRef = useRef(false);
      const bathStateRef = useRef({ soapLevel: 0, isScrubbing: false, isRinsing: false });
      speechApi = usePetSpeech({
        weather: "auto",
        isDraggingPet: false,
        isSittingOnBench: false,
        isBouncingOnTrampoline: false,
        isDizzyRef,
        bathStateRef,
        isChatOpen: false,
        isMenuOpen: false,
        onCloseChatAndMenu: () => {},
        onDismissBenchMenu: () => {},
        onWakePet,
      });
      return null;
    };

    render(<Harness />);

    await act(async () => {
      await speechApi!.replyToUserMessage("bangun");
    });

    expect(onWakePet).toHaveBeenCalledTimes(1);
    expect(speechApi!.speechBubble.visible).toBe(true);
    expect(speechApi!.speechBubble.text).toBe("Balasan untuk: bangun");
  });

  it("does not render JuroChatModal in Solo mode (when activeRoomCode is null)", () => {
    const { container } = render(
      <JuroChatModal isOpen={true} onClose={() => {}} />
    );
    expect(container.firstChild).toBeNull();
  });

  it("defaults pairing chat to Perawat so Juro stays quiet unless called by name", async () => {
    const recordActionSpy = vi.fn(async () => {});
    useCaregiverStore.setState({
      activeRoomCode: "JURO-1234",
      myProfile: { id: "cg-1", name: "Dhavi", roleTitle: "Perawat 1" },
      recordAction: recordActionSpy as never,
    });

    const { getByPlaceholderText, getByRole } = render(
      <JuroChatModal isOpen={true} onClose={() => {}} />
    );

    const input = getByPlaceholderText("Mulai Mengobrol...");
    await act(async () => {
      fireEvent.change(input, { target: { value: "Halo sudah makan?" } });
    });
    await act(async () => {
      fireEvent.submit(input.closest("form")!);
    });

    // Hanya pesan perawat yang tercatat, Juro tidak ikut menyela
    expect(recordActionSpy).toHaveBeenCalledTimes(1);
    expect(recordActionSpy).toHaveBeenCalledWith("message", "Halo sudah makan?");
    expect(getByRole("button", { name: "Perawat" })).toBeTruthy();
  });
});
