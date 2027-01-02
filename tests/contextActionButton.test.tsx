// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import * as THREE from "three";
import {
  JURO_BED_POS,
  JURO_CAMPFIRE_POS,
  JURO_SEED_NPC_ENTRY_POS,
  JURO_SHOP_POS,
} from "../src/engine/world/worldLandmarks";
import { resolveNearbyInteractable } from "../src/domain/world/nearbyInteractable";
import { ContextActionButton } from "../src/components/pet/viewport/ContextActionButton";
import { ViewportHUD } from "../src/components/pet/viewport/ViewportHUD";
import { useUIStore } from "../src/stores/uiStore";

vi.mock("../src/engine/audio/soundEffects", () => ({
  soundEffects: {
    playClick: vi.fn(),
    playPop: vi.fn(),
    playDismiss: vi.fn(),
    playSuccess: vi.fn(),
    playWarning: vi.fn(),
  },
}));

describe("Tombol Aksi Kontekstual Jempol Kanan & Proximity Resolver", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useUIStore.setState({ actionMenuStyle: "floating" });
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("mendeteksi landmark terdekat dan menjaga histeresis batas jarak agar tidak berkedip", () => {
    // Jauh di tengah lembah -> null
    expect(resolveNearbyInteractable(0, 0)).toBeNull();

    // Dekat Warung Pak Koko
    const nearShop = resolveNearbyInteractable(JURO_SHOP_POS.x, JURO_SHOP_POS.z);
    expect(nearShop?.kind).toBe("shop");
    expect(nearShop?.label).toBe("Warung");

    // Berdiri tepat di luar radius masuk (3.9 unit), tetapi masih di dalam radius keluar histeresis (4.3)
    const boundaryWithoutPrev = resolveNearbyInteractable(
      JURO_SHOP_POS.x - 3.9,
      JURO_SHOP_POS.z
    );
    expect(boundaryWithoutPrev).toBeNull();

    const boundaryWithPrev = resolveNearbyInteractable(
      JURO_SHOP_POS.x - 3.9,
      JURO_SHOP_POS.z,
      { previousId: "shop" }
    );
    expect(boundaryWithPrev?.id).toBe("shop");

    // Dekat Kios Bibi Flora
    const nearFlora = resolveNearbyInteractable(
      JURO_SEED_NPC_ENTRY_POS.x,
      JURO_SEED_NPC_ENTRY_POS.z
    );
    expect(nearFlora?.kind).toBe("seed_npc");
    expect(nearFlora?.label).toBe("Bibi Flora");

    // Sofa tidak muncul bila Juro sudah tidur
    expect(resolveNearbyInteractable(JURO_BED_POS.x, JURO_BED_POS.z)?.kind).toBe("bed");
    expect(
      resolveNearbyInteractable(JURO_BED_POS.x, JURO_BED_POS.z, { isSleeping: true })
    ).toBeNull();
  });

  it("merender ContextActionButton dengan tuts fisik bebas animasi idle dan posisi aman di mode dock", () => {
    const onActivate = vi.fn();
    const target = resolveNearbyInteractable(JURO_CAMPFIRE_POS.x, JURO_CAMPFIRE_POS.z)!;

    const { container, rerender } = render(
      <ContextActionButton target={target} isDockMode={false} onActivate={onActivate} />
    );

    const btn = screen.getByTestId("context-action-btn");
    expect(btn.textContent).toBe("Masak");
    expect(btn.className).toContain("ui-keycap");
    expect(btn.className).toContain("animate-keycap-settle");
    expect(btn.className).not.toMatch(/animate-(pulse|bounce|ping)/);

    fireEvent.click(btn);
    expect(onActivate).toHaveBeenCalledWith(target);

    // Di mode dock, tombol terangkat di atas ActionDock agar tidak pernah bertabrakan
    rerender(
      <ContextActionButton target={target} isDockMode={true} onActivate={onActivate} />
    );
    const host = container.querySelector('[data-context-action-host="true"]') as HTMLElement;
    expect(host.className).toContain("bottom-[max(4.75rem");
  });

  it("muncul otomatis di ViewportHUD saat Juro dekat objek dan tersembunyi saat dialog atau tray terbuka", () => {
    const onTrigger = vi.fn();
    const posRef = { current: new THREE.Vector3(JURO_SHOP_POS.x, 0, JURO_SHOP_POS.z) };
    const baseProps = {
      name: "Juro",
      level: 3,
      hunger: 80,
      energy: 80,
      happiness: 80,
      cleanliness: 80,
      affection: 80,
      currentState: "idle" as const,
      showStatDetails: false,
      onToggleStatDetails: vi.fn(),
      onOpenTray: vi.fn(),
      isScenePaused: false,
      isFishingOpen: false,
      isActionTrayOpen: false,
      isNpcDialogueOpen: false,
      onTriggerNearbyAction: onTrigger,
      juroWorldPosRef: posRef,
      juroYawRef: { current: 0 },
      openJournal: vi.fn(),
      pendingQuestsCount: 0,
      partnerPet: null,
    };

    const { rerender } = render(
      <MemoryRouter>
        <ViewportHUD {...baseProps} />
      </MemoryRouter>
    );

    act(() => {
      vi.advanceTimersByTime(10);
    });
    expect(screen.getByTestId("context-action-btn").textContent).toBe("Warung");

    fireEvent.click(screen.getByTestId("context-action-btn"));
    expect(onTrigger).toHaveBeenCalledTimes(1);
    expect(onTrigger.mock.calls[0][0].kind).toBe("shop");

    // Saat dialog NPC terbuka -> tombol jempol otomatis sembunyi
    rerender(
      <MemoryRouter>
        <ViewportHUD {...baseProps} isNpcDialogueOpen={true} />
      </MemoryRouter>
    );
    expect(screen.queryByTestId("context-action-btn")).toBeNull();
  });
});
