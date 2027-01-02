// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { RobloxChatOverlay } from "../src/components/chat/RobloxChatOverlay";
import { useCaregiverStore } from "../src/stores/caregiverStore";
import { usePetStore } from "../src/stores/petStore";
import { generateJuroMonologue } from "../src/services/geminiService";

vi.mock("../src/services/geminiService", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../src/services/geminiService")>();
  return {
    ...actual,
    generateJuroMonologue: vi.fn(async () => "Halo juga, aku di sini."),
  };
});

describe("RobloxChatOverlay", () => {
  beforeEach(() => {
    localStorage.clear();
    useCaregiverStore.getState().resetProfile();
    usePetStore.setState({ name: "Juro", currentState: "idle" });
  });

  afterEach(() => {
    cleanup();
  });

  it("can open and close cleanly and sends messages in solo mode", async () => {
    const onJuroReply = vi.fn();
    render(<RobloxChatOverlay defaultOpen={false} onJuroReply={onJuroReply} />);

    // Starts collapsed with toggle button
    const openBtn = screen.getByRole("button", { name: "Buka Obrolan" });
    fireEvent.click(openBtn);

    const input = screen.getByPlaceholderText("Tulis pesan...");
    fireEvent.change(input, { target: { value: "Halo Juro!" } });
    await act(async () => {
      fireEvent.submit(input.closest("form")!);
    });

    expect(screen.getByText("Halo Juro!")).toBeTruthy();
    expect(screen.getByText("Halo juga, aku di sini.")).toBeTruthy();
    expect(onJuroReply).toHaveBeenCalledWith("Halo juga, aku di sini.");

    // Collapse back
    fireEvent.click(screen.getByRole("button", { name: "Tutup Obrolan" }));
    expect(screen.getByRole("button", { name: "Buka Obrolan" })).toBeTruthy();
  });

  it("stays quiet when general pairing chat does not call Juro before cooldown", async () => {
    const recordActionSpy = vi.fn(async () => {});
    useCaregiverStore.setState({
      activeRoomCode: "JURO-8888",
      myProfile: { id: "cg-1", name: "Dhavi", roleTitle: "Perawat 1", joinedAt: Date.now() },
      recordAction: recordActionSpy as never,
    });

    render(<RobloxChatOverlay defaultOpen={true} />);

    const input = screen.getByPlaceholderText("Tulis pesan...");
    fireEvent.change(input, { target: { value: "Aku masak pangsit ayam ya" } });
    await act(async () => {
      fireEvent.submit(input.closest("form")!);
    });

    expect(recordActionSpy).toHaveBeenCalledTimes(1);
    expect(recordActionSpy).toHaveBeenCalledWith("message", "Aku masak pangsit ayam ya");
  });

  it("keeps chat input unlocked while Juro is thinking and prevents overlapping AI calls", async () => {
    vi.useFakeTimers();
    let resolveReply!: (val: string) => void;
    vi.mocked(generateJuroMonologue).mockImplementationOnce(
      () =>
        new Promise<string>((resolve) => {
          resolveReply = resolve;
        })
    );
    vi.mocked(generateJuroMonologue).mockClear();

    render(<RobloxChatOverlay defaultOpen={true} />);
    const input = screen.getByPlaceholderText("Tulis pesan...") as HTMLInputElement;

    // First message triggers Juro thinking
    fireEvent.change(input, { target: { value: "Halo Juro!" } });
    fireEvent.submit(input.closest("form")!);

    expect(screen.getByTestId("roblox-chat-juro-thinking")).toBeTruthy();
    expect(input.disabled).toBe(false);

    // Advance past 350ms anti-spam interval and send a second message while Juro is still thinking
    act(() => {
      vi.advanceTimersByTime(400);
    });
    fireEvent.change(input, { target: { value: "Aku lanjut ngobrol nih" } });
    fireEvent.submit(input.closest("form")!);

    // Both player messages appear immediately, and Juro AI was only invoked once
    expect(screen.getByText("Halo Juro!")).toBeTruthy();
    expect(screen.getByText("Aku lanjut ngobrol nih")).toBeTruthy();
    expect(generateJuroMonologue).toHaveBeenCalledTimes(1);

    // Rapid double-submit inside 350ms shows anti-spam notice
    fireEvent.change(input, { target: { value: "Terlalu cepat" } });
    fireEvent.submit(input.closest("form")!);
    expect(screen.getByTestId("roblox-chat-rate-notice")).toBeTruthy();

    // Resolve Juro's pending reply cleanly
    await act(async () => {
      resolveReply("Aku sudah siap balas.");
      await Promise.resolve();
    });

    expect(screen.queryByTestId("roblox-chat-juro-thinking")).toBeNull();
    expect(screen.getByText("Aku sudah siap balas.")).toBeTruthy();
    vi.useRealTimers();
  });
});
