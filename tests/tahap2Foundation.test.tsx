// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, afterEach, vi } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import * as THREE from "three";
import { domainEvents } from "../src/core/events/domainEvents";
import { useGameStore } from "../src/stores/gameStore";
import { useUIStore } from "../src/stores/uiStore";
import { ViewportHUD } from "../src/components/pet/viewport/ViewportHUD";
import { BackpackModal } from "../src/components/inventory/BackpackModal";
import { TopUpPage } from "../src/pages/TopUpPage";
import { ShopPage } from "../src/pages/ShopPage";
import { soundEffects } from "../src/engine/audio/soundEffects";

describe("Tahap 2 Foundation & Architecture", () => {
  afterEach(() => {
    cleanup();
    domainEvents.clear();
    vi.restoreAllMocks();
  });

  it("emits domain events and notifies subscribers when coins are earned", () => {
    const received: number[] = [];
    const unsubscribe = domainEvents.on("coin:earned", ({ amount }) => {
      received.push(amount);
    });

    useGameStore.setState({ coins: 100 });
    useGameStore.getState().addCoins(45, true);
    expect(received).toEqual([45]);

    unsubscribe();
    useGameStore.getState().addCoins(20, true);
    expect(received).toEqual([45]);
  });

  it("renders HUD controls for Settings, Sound, Journal, and Wallet without Navbar", () => {
    useGameStore.setState((s) => ({
      coins: 320,
      crystals: { ...s.crystals, diamond: 5 },
    }));
    useUIStore.setState({ soundEnabled: true });

    const openJournal = vi.fn();
    const posRef = { current: new THREE.Vector3() };
    const yawRef = { current: 0 };

    render(
      <MemoryRouter initialEntries={["/"]}>
        <Routes>
          <Route
            path="/"
            element={
              <ViewportHUD
                name="Juro"
                level={3}
                hunger={80}
                energy={80}
                happiness={80}
                cleanliness={80}
                affection={80}
                currentState="idle"
                showStatDetails={false}
                onToggleStatDetails={vi.fn()}
                onOpenTray={vi.fn()}
                isScenePaused={false}
                juroWorldPosRef={posRef}
                juroYawRef={yawRef}
                openJournal={openJournal}
                pendingQuestsCount={2}
                partnerPet={null}
              />
            }
          />
          <Route path="/settings" element={<div>Halaman Pengaturan</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByLabelText("Saldo: 320 Koin dan 5 Berlian")).toBeTruthy();

    // Buka mini sidebar tipis di tengah kiri
    fireEvent.click(screen.getByRole("button", { name: "Buka menu samping" }));

    fireEvent.click(screen.getByRole("button", { name: "Buka Misi Harian" }));
    expect(openJournal).toHaveBeenCalledTimes(1);

    // Buka kembali sidebar untuk cek tombol Notifikasi dan Pengaturan
    fireEvent.click(screen.getByRole("button", { name: "Buka menu samping" }));

    expect(
      screen.getByRole("button", { name: /(Aktifkan|Matikan) Notifikasi/ })
    ).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Buka Pengaturan" }));
    expect(screen.getByText("Halaman Pengaturan")).toBeTruthy();
  });

  it("has no cameraResetNonce or triggerCameraReset remnants on uiStore", () => {
    const state = useUIStore.getState() as unknown as Record<string, unknown>;
    expect("cameraResetNonce" in state).toBe(false);
    expect("triggerCameraReset" in state).toBe(false);
  });

  it("renders Evolusi link inside expanded StatBars without downward caret, and removes it from BackpackModal", () => {
    const posRef = { current: new THREE.Vector3() };
    const yawRef = { current: 0 };

    const { container } = render(
      <MemoryRouter initialEntries={["/"]}>
        <Routes>
          <Route
            path="/"
            element={
              <>
                <ViewportHUD
                  name="Juro"
                  level={3}
                  hunger={80}
                  energy={80}
                  happiness={80}
                  cleanliness={80}
                  affection={80}
                  currentState="idle"
                  showStatDetails={true}
                  onToggleStatDetails={vi.fn()}
                  onOpenTray={vi.fn()}
                  isScenePaused={false}
                  juroWorldPosRef={posRef}
                  juroYawRef={yawRef}
                  openJournal={vi.fn()}
                  pendingQuestsCount={0}
                  partnerPet={null}
                />
                <BackpackModal
                  isOpen={true}
                  onClose={vi.fn()}
                  onFeedFood={vi.fn()}
                  onPlayToy={vi.fn()}
                  onFeedFish={vi.fn()}
                />
              </>
            }
          />
          <Route path="/evolution" element={<div>Halaman Evolusi</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(container.querySelector(".rotate-45")).toBeNull();
    const evoLinks = screen.getAllByRole("link", { name: /Evolusi/i });
    expect(evoLinks).toHaveLength(1);
    expect(evoLinks[0].getAttribute("href")).toBe("/evolution");

    fireEvent.click(evoLinks[0]);
    expect(screen.getByText("Halaman Evolusi")).toBeTruthy();
  });

  it("displays Diamonds alongside Coins in BackpackModal header and keeps Kristal pocket free of Diamond currency", () => {
    useGameStore.setState((s) => ({
      coins: 2408,
      crystals: { ...s.crystals, diamond: 6, quartz: 0, amber: 0, emerald: 0, amethyst: 0 },
    }));

    render(
      <MemoryRouter>
        <BackpackModal
          isOpen={true}
          onClose={vi.fn()}
          onFeedFood={vi.fn()}
          onPlayToy={vi.fn()}
          onFeedFish={vi.fn()}
        />
      </MemoryRouter>
    );

    expect(screen.getByLabelText("6 Berlian")).toBeTruthy();
    expect(screen.getByLabelText("2408 Koin")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Kristal" }));
    expect(screen.getByText("Belum ada kristal")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Kristal Berlian" })).toBeNull();
  });

  it("opens TopUpPage (Coming Soon) instead of redirecting to Warung when clicking the HUD wallet button", () => {
    useGameStore.setState((s) => ({
      coins: 320,
      crystals: { ...s.crystals, diamond: 5 },
    }));

    const posRef = { current: new THREE.Vector3() };
    const yawRef = { current: 0 };

    render(
      <MemoryRouter initialEntries={["/"]}>
        <Routes>
          <Route
            path="/"
            element={
              <ViewportHUD
                name="Juro"
                level={3}
                hunger={80}
                energy={80}
                happiness={80}
                cleanliness={80}
                affection={80}
                currentState="idle"
                showStatDetails={false}
                onToggleStatDetails={vi.fn()}
                onOpenTray={vi.fn()}
                isScenePaused={false}
                juroWorldPosRef={posRef}
                juroYawRef={yawRef}
                openJournal={vi.fn()}
                pendingQuestsCount={0}
                partnerPet={null}
              />
            }
          />
          <Route path="/topup" element={<TopUpPage />} />
          <Route path="/shop" element={<div>Halaman Warung</div>} />
        </Routes>
      </MemoryRouter>
    );

    fireEvent.click(screen.getByLabelText("Saldo: 320 Koin dan 5 Berlian"));

    expect(screen.getByText("Top Up Berlian")).toBeTruthy();
    expect(screen.getByText("Top Up Segera Hadir")).toBeTruthy();
    expect(screen.getByText("Kantung Berlian")).toBeTruthy();
    expect(screen.getByText("Peti Berlian")).toBeTruthy();
    expect(screen.getByText("Brankas Lembah")).toBeTruthy();
    expect(screen.queryByText("Halaman Warung")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Tutup dan kembali ke Home" }));
    expect(screen.getByLabelText("Saldo: 320 Koin dan 5 Berlian")).toBeTruthy();
  });

  it("converts diamonds to coins on TopUpPage and plays cash sound without throwing", () => {
    useGameStore.setState((s) => ({
      coins: 100,
      crystals: { ...s.crystals, diamond: 5 },
    }));
    const playCashSpy = vi.spyOn(soundEffects, "playCash").mockImplementation(() => {});

    render(
      <MemoryRouter initialEntries={["/topup"]}>
        <Routes>
          <Route path="/topup" element={<TopUpPage />} />
        </Routes>
      </MemoryRouter>
    );

    const convertButtons = screen.getAllByRole("button", { name: "Tukar" });
    fireEvent.click(convertButtons[0]);

    expect(playCashSpy).toHaveBeenCalledTimes(1);
    expect(useGameStore.getState().crystals.diamond).toBe(4);
    expect(useGameStore.getState().coins).toBe(900);
    playCashSpy.mockRestore();
  });

  it("navigates to TopUpPage when clicking the combined Coin & Diamond wallet button in BackpackModal and ShopPage", () => {
    useGameStore.setState((s) => ({
      coins: 161,
      crystals: { ...s.crystals, diamond: 1 },
    }));

    const onClose = vi.fn();
    const { unmount } = render(
      <MemoryRouter initialEntries={["/"]}>
        <Routes>
          <Route
            path="/"
            element={
              <BackpackModal
                isOpen={true}
                onClose={onClose}
                onFeedFood={vi.fn()}
                onPlayToy={vi.fn()}
                onFeedFish={vi.fn()}
              />
            }
          />
          <Route path="/topup" element={<TopUpPage />} />
        </Routes>
      </MemoryRouter>
    );

    const bagWalletBtn = screen.getByRole("button", { name: "Saldo: 161 Koin dan 1 Berlian" });
    fireEvent.click(bagWalletBtn);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Top Up Berlian")).toBeTruthy();
    unmount();

    render(
      <MemoryRouter initialEntries={["/shop"]}>
        <Routes>
          <Route path="/shop" element={<ShopPage />} />
          <Route path="/topup" element={<TopUpPage />} />
        </Routes>
      </MemoryRouter>
    );

    const shopWalletBtn = screen.getByRole("button", { name: "Saldo: 161 Koin dan 1 Berlian" });
    fireEvent.click(shopWalletBtn);
    expect(screen.getByText("Top Up Berlian")).toBeTruthy();
  });
});
