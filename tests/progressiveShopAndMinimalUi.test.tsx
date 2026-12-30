// @vitest-environment jsdom
import "fake-indexeddb/auto";
import React from "react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { useGameStore } from "../src/stores/gameStore";
import { useFarmStore } from "../src/stores/farmStore";
import { useValleyOrderStore } from "../src/stores/valleyOrderStore";
import { upgradeBibiFloraKiosk } from "../src/application/useCases/floraUpgradeUseCases";
import { DEFAULT_CRYSTALS } from "../src/data/economyCatalog";
import { CampfireCookingModal } from "../src/components/cooking/CampfireCookingModal";
import { FishingModal } from "../src/components/fishing/FishingModal";
import { SeedShopModal } from "../src/components/farm/SeedShopModal";
import { ShopPage } from "../src/pages/ShopPage";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import * as THREE from "three";
import { BibiFloraTierOrnaments } from "../src/components/pet/environment/BibiFloraNPC";
import { NOOP_RAYCAST } from "../src/components/pet/environment/worldBuilderTypes";
import type { FloraKioskLevel } from "../src/data/farmCatalog";

vi.mock("../src/engine/audio/soundEffects", () => ({
  soundEffects: new Proxy(
    {},
    {
      get: () => vi.fn(),
    }
  ),
}));

describe("Progressive Catalogs, Minimal Help Popover, Streak Removal & Juro Shading", () => {
  beforeEach(() => {
    localStorage.clear();
    useGameStore.setState({
      coins: 2000,
      warungLevel: 1,
      crystals: { ...DEFAULT_CRYSTALS },
      foodInventory: {},
      potionInventory: {},
      ownedToys: ["bounce-ball"],
      unlockedHats: ["hat-none"],
      activeHat: "hat-none",
    });
    useFarmStore.getState().resetFarm();
    useValleyOrderStore.getState().resetOrders("2026-12-29");
  });

  afterEach(() => {
    cleanup();
  });

  it("gates higher-tier Warung items by warungLevel and unlocks them after upgrading", () => {
    // At Warung Lv.1, higher-tier items are blocked
    expect(useGameStore.getState().buyFood("melon-cubes", 1)).toBe(false);
    expect(useGameStore.getState().buyToy("music-box")).toBe(false);
    expect(useGameStore.getState().unlockHat("hat-chef")).toBe(false);

    // Starter items and base pangsit ingredients remain purchasable at Lv.1
    expect(useGameStore.getState().buyFood("biscuit", 1)).toBe(true);
    expect(useGameStore.getState().buyPantryItem("chicken", 1)).toBe(true);

    // Upgrading Warung unlocks corresponding tiers
    useGameStore.setState({ warungLevel: 3 });
    expect(useGameStore.getState().buyToy("music-box")).toBe(true);
    expect(useGameStore.getState().unlockHat("hat-chef")).toBe(true);
    expect(useGameStore.getState().buyFood("melon-cubes", 1)).toBe(false);

    useGameStore.setState({ warungLevel: 4 });
    expect(useGameStore.getState().buyFood("melon-cubes", 1)).toBe(true);
  });

  it("gates Bibi Flora seeds by floraLevel and supports renovating her kiosk with coins and valley points", () => {
    const now = 5_000_000;
    expect(useFarmStore.getState().floraLevel).toBe(1);
    expect(useFarmStore.getState().buySeed("chili", 1, now)).toBe(false);
    expect(useFarmStore.getState().buySeed("garlic", 1, now)).toBe(true);

    // Needs valley points first
    useValleyOrderStore.setState({ valleyPoints: 20 });
    expect(upgradeBibiFloraKiosk()).toEqual({ ok: false, reason: "insufficient-points" });

    // Upgrade Lv.1 -> Lv.2 succeeds once coins and valley points are met
    useValleyOrderStore.setState({ valleyPoints: 60 });
    const res = upgradeBibiFloraKiosk();
    expect(res.ok).toBe(true);
    expect(useFarmStore.getState().floraLevel).toBe(2);

    render(<SeedShopModal isOpen={true} onClose={vi.fn()} />);
    expect(screen.getByText("Kios Lv.2")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Renovasi" }));
    expect(screen.getAllByText("Kios Tunas").length).toBeGreaterThanOrEqual(1);
  });

  it("removes Warung Perintis badge, removes Rentetan text from cooking/fishing, and hides long copy inside ?", () => {
    const { unmount: unmountShop } = render(
      <MemoryRouter initialEntries={["/shop"]}>
        <ShopPage />
      </MemoryRouter>
    );
    expect(screen.queryByText(/LV\.1\s*·\s*WARUNG PERINTIS/i)).toBeNull();
    expect(screen.getByRole("button", { name: "Catatan Pak Koko" })).toBeTruthy();
    // Tab Ramuan di Warung telah diganti menjadi tab Bahan (bahan pangsit)
    expect(screen.queryByRole("button", { name: /Ramuan/i })).toBeNull();
    expect(screen.getByRole("button", { name: /Bahan/i })).toBeTruthy();
    unmountShop();

    const { unmount: unmountCook } = render(<CampfireCookingModal isOpen={true} onClose={vi.fn()} />);
    expect(screen.queryByText(/Rentetan/i)).toBeNull();
    unmountCook();

    render(<FishingModal isOpen={true} onClose={vi.fn()} />);
    expect(screen.queryByText(/Rentetan/i)).toBeNull();
  });

  it("disables self-shadow receiving on Juro body mesh and cake buns to stabilize colors", () => {
    const meshSrc = readFileSync(
      resolve("src/features/character/JuroCharacterMeshes.tsx"),
      "utf8"
    );
    const cakeSrc = readFileSync(
      resolve("src/features/character/CatCreamCakeAccessory.tsx"),
      "utf8"
    );
    expect(meshSrc).toContain("receiveShadow={false}");
    expect(meshSrc).not.toContain("receiveShadow={shadowsEnabled}");
    expect(cakeSrc).not.toContain("receiveShadow={shadowsEnabled}");
  });

  it("renders progressive 3D ornament groups for Bibi Flora Lv.1-4 with NOOP_RAYCAST on every mesh", () => {
    const bulbGeo = new THREE.SphereGeometry(0.09, 8, 6);
    const bulbMat = new THREE.MeshBasicMaterial({ color: "#fde047" });

    const collectTierGroupsAndMeshes = (level: FloraKioskLevel) => {
      const renderFn = (BibiFloraTierOrnaments as unknown as { type: (p: unknown) => React.ReactElement }).type;
      const root = renderFn({
        floraLevel: level,
        stallBulbGeo: bulbGeo,
        stallBulbMat: bulbMat,
        shadowsEnabled: false,
      });
      const groups: string[] = [];
      const meshes: React.ReactElement<{ raycast?: unknown }>[] = [];

      const visit = (node: React.ReactNode) => {
        if (!node) return;
        if (Array.isArray(node)) {
          node.forEach(visit);
          return;
        }
        if (React.isValidElement<{ name?: string; raycast?: unknown; children?: React.ReactNode }>(node)) {
          if (node.type === "group" && typeof node.props.name === "string" && node.props.name.startsWith("flora-tier-")) {
            groups.push(node.props.name);
          }
          if (node.type === "mesh") {
            meshes.push(node as React.ReactElement<{ raycast?: unknown }>);
          }
          if (node.props.children) {
            visit(node.props.children);
          }
        }
      };

      visit(root);
      return { groups, meshes };
    };

    try {
      expect(collectTierGroupsAndMeshes(1).groups).toEqual([]);
      expect(collectTierGroupsAndMeshes(2).groups).toEqual(["flora-tier-2"]);
      expect(collectTierGroupsAndMeshes(3).groups).toEqual(["flora-tier-2", "flora-tier-3"]);
      const tier4 = collectTierGroupsAndMeshes(4);
      expect(tier4.groups).toEqual(["flora-tier-2", "flora-tier-3", "flora-tier-4"]);
      expect(tier4.meshes.length).toBeGreaterThan(20);
      for (const mesh of tier4.meshes) {
        expect(mesh.props.raycast).toBe(NOOP_RAYCAST);
      }
    } finally {
      bulbGeo.dispose();
      bulbMat.dispose();
    }
  });
});
