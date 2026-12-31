// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import * as THREE from "three";
import {
  evaluateWarungUpgrade,
  getEffectiveConsumablePrice,
  getEffectiveCrystalSellPrice,
  sanitizeWarungLevel,
} from "../src/domain/economy/warungUpgrades";
import { upgradeWarungPakKoko } from "../src/application/useCases/warungUseCases";
import { DEFAULT_CRYSTALS, POTION_CATALOG, SHOP_FOODS, getCrystalById } from "../src/data/economyCatalog";
import { WARUNG_UPGRADE_TIERS } from "../src/data/warungUpgradeCatalog";
import { useGameStore } from "../src/stores/gameStore";
import { useValleyOrderStore } from "../src/stores/valleyOrderStore";
import { usePetStore } from "../src/stores/petStore";
import { persistenceService } from "../src/services/persistenceService";
import type { PixelTextureSet } from "../src/components/pet/environment/pixelTextures";
import { buildRetroWorld } from "../src/components/pet/environment/mapWorldBuilder";
import { ShopPage } from "../src/pages/ShopPage";

function createStubTextureSet(): PixelTextureSet {
  const tex = () => new THREE.Texture() as unknown as THREE.CanvasTexture;
  const set = {
    grass: tex(),
    cobble: tex(),
    woodPlank: tex(),
    bark: tex(),
    foliagePine: tex(),
    foliageRound: tex(),
    terracottaRoof: tex(),
    cafeWall: tex(),
    awningStripe: tex(),
    stoneBrick: tex(),
    sandstoneTile: tex(),
    mushroomCap: tex(),
    waterPixel: tex(),
    waterfallPixel: tex(),
    signTunnel: tex(),
    signCafe: tex(),
    signPost: tex(),
    contactShadow: tex(),
    applyAnisotropy: () => {},
    dispose: () => {
      for (const value of Object.values(set)) {
        if (value instanceof THREE.Texture) value.dispose();
      }
    },
  };
  return set;
}

vi.mock("../src/engine/audio/soundEffects", () => ({
  soundEffects: new Proxy(
    {},
    {
      get: () => vi.fn(),
    }
  ),
}));

describe("Fase 3: Upgrade Warung Pak Koko (Tanpa Dekorasi Lembah)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useGameStore.setState({
      coins: 50,
      warungLevel: 1,
      crystals: { ...DEFAULT_CRYSTALS },
      foodInventory: {},
      potionInventory: {},
      logs: [],
    });
    useValleyOrderStore.getState().resetOrders("2026-12-29");
    usePetStore.setState({ xp: 0, level: 1 });
  });

  afterEach(() => {
    cleanup();
  });

  it("applies progressive consumable discounts and mine crystal bonuses while keeping diamond untouched", () => {
    expect(sanitizeWarungLevel(undefined)).toBe(1);
    expect(sanitizeWarungLevel(99)).toBe(4);
    expect(sanitizeWarungLevel(-2)).toBe(1);

    const biscuit = SHOP_FOODS.find((f) => f.id === "biscuit")!;
    const potion = POTION_CATALOG[0];

    // Level 1 keeps exact base prices
    expect(getEffectiveConsumablePrice(biscuit.price, 1)).toBe(biscuit.price);
    expect(getEffectiveConsumablePrice(potion.price, 1)).toBe(potion.price);
    expect(getEffectiveCrystalSellPrice("quartz", 10, 1)).toBe(10);
    expect(getEffectiveCrystalSellPrice("diamond", 1000, 4)).toBe(1000);

    // Higher levels discount consumables and boost mine crystal sell prices
    expect(getEffectiveConsumablePrice(biscuit.price, 4)).toBeLessThan(biscuit.price);
    expect(getEffectiveCrystalSellPrice("amethyst", 110, 2)).toBeGreaterThan(110);
    expect(getEffectiveCrystalSellPrice("amethyst", 110, 4)).toBeGreaterThan(
      getEffectiveCrystalSellPrice("amethyst", 110, 2)
    );

    // Verify store buyFood and sellCrystal use warungLevel perks
    useGameStore.setState({ coins: 200, warungLevel: 4, crystals: { ...DEFAULT_CRYSTALS, amethyst: 1 } });
    const discountedBiscuit = getEffectiveConsumablePrice(biscuit.price, 4);
    expect(useGameStore.getState().buyFood(biscuit.id, 1)).toBe(true);
    expect(useGameStore.getState().coins).toBe(200 - discountedBiscuit);

    const amethystBase = getCrystalById("amethyst").sellPrice;
    const boostedAmethyst = getEffectiveCrystalSellPrice("amethyst", amethystBase, 4);
    expect(useGameStore.getState().sellCrystal("amethyst", 1)).toBe(boostedAmethyst);
  });

  it("requires both valley points and coins to renovate Warung Pak Koko", () => {
    const tier2 = WARUNG_UPGRADE_TIERS[1];

    // Enough coins, not enough valley points
    useGameStore.setState({ coins: tier2.coinCost + 100, warungLevel: 1 });
    useValleyOrderStore.setState({ valleyPoints: tier2.requiredValleyPoints - 10 });
    expect(upgradeWarungPakKoko()).toEqual({ ok: false, reason: "insufficient-points" });
    expect(useGameStore.getState().warungLevel).toBe(1);

    // Enough valley points, not enough coins
    useGameStore.setState({ coins: tier2.coinCost - 50, warungLevel: 1 });
    useValleyOrderStore.setState({ valleyPoints: tier2.requiredValleyPoints });
    expect(upgradeWarungPakKoko()).toEqual({ ok: false, reason: "insufficient-coins" });

    // Both met -> upgrade succeeds
    useGameStore.setState({ coins: tier2.coinCost + 50, warungLevel: 1 });
    const res = upgradeWarungPakKoko();
    expect(res.ok).toBe(true);
    expect(useGameStore.getState().warungLevel).toBe(2);
    expect(useGameStore.getState().coins).toBe(50);
    expect(usePetStore.getState().xp).toBeGreaterThanOrEqual(30);

    const nextEval = evaluateWarungUpgrade(2, 1000, 120);
    expect(nextEval.nextTier?.level).toBe(3);
    expect(nextEval.missingValleyPoints).toBe(80);
  });

  it("progressively adds 3D visual upgrade tiers to Warung Pak Koko without changing hitbox", () => {
    const textures = createStubTextureSet();
    try {
      for (const level of [1, 2, 3, 4] as const) {
        const sceneGroup = new THREE.Group();
        const built = buildRetroWorld(sceneGroup, textures, {
          terrainSegments: 16,
          shadowsEnabled: false,
          maxPointLights: 2,
          rainCount: 40,
          warungLevel: level,
        });

        const warung = built.rootGroup.getObjectByName("warung-pak-koko");
        expect(warung).toBeDefined();
        expect(Boolean(warung?.getObjectByName("warung-tier-2"))).toBe(level >= 2);
        expect(Boolean(warung?.getObjectByName("warung-tier-3"))).toBe(level >= 3);
        expect(Boolean(warung?.getObjectByName("warung-tier-4"))).toBe(level >= 4);

        built.dispose();
      }
    } finally {
      textures.dispose();
    }
  });

  it("renders Renovasi tab inside ShopPage, unlocks after earning Valley Points, and persists warungLevel", async () => {
    render(
      <MemoryRouter initialEntries={["/shop?tab=upgrade"]}>
        <ShopPage />
      </MemoryRouter>
    );

    expect(screen.getAllByText(/-80 Poin/i).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("button", { name: /Renovasi/i }).length).toBeGreaterThan(0);
    expect(screen.queryByText(/\b\d+\/\d+\b/)).toBeNull();
    cleanup();

    // Now fulfill requirements and trigger renovation via UI
    useGameStore.setState({ coins: 900, warungLevel: 1 });
    useValleyOrderStore.setState({ valleyPoints: 100 });

    render(
      <MemoryRouter initialEntries={["/shop?tab=upgrade"]}>
        <ShopPage />
      </MemoryRouter>
    );

    const renovateButtons = screen
      .getAllByRole("button", { name: /Renovasi/i })
      .filter((btn) => btn.textContent?.includes("750"));
    expect(renovateButtons.length).toBe(1);
    fireEvent.click(renovateButtons[0]);

    expect(useGameStore.getState().warungLevel).toBe(2);
    expect(useGameStore.getState().coins).toBe(150);

    // Export and import save should preserve warungLevel
    const exported = await persistenceService.exportSaveFile();
    useGameStore.setState({ warungLevel: 1 });
    const imported = await persistenceService.importSaveFile(exported);
    expect(imported).toBe(true);
    expect(useGameStore.getState().warungLevel).toBe(2);
  });

  it("prevents overspending or skipping levels on Warung and Toko Pangsit upgrades", () => {
    // Insufficient points / coins guard on Warung
    useGameStore.setState({ coins: 5000, warungLevel: 1 });
    useValleyOrderStore.setState({ valleyPoints: 10 });
    expect(upgradeWarungPakKoko()).toEqual({ ok: false, reason: "insufficient-points" });
    expect(useGameStore.getState().warungLevel).toBe(1);
    expect(useGameStore.getState().coins).toBe(5000);

    // Upgrade to max level (4) and ensure further calls fail cleanly without deducting coins (total cost = 750 + 2000 + 4500 = 7250)
    useGameStore.setState({ coins: 10000, warungLevel: 1 });
    useValleyOrderStore.setState({ valleyPoints: 1000 });
    for (let target = 2; target <= 4; target++) {
      const res = upgradeWarungPakKoko();
      expect(res.ok).toBe(true);
      expect(useGameStore.getState().warungLevel).toBe(target);
    }
    const coinsAtMax = useGameStore.getState().coins;
    expect(upgradeWarungPakKoko()).toEqual({ ok: false, reason: "max-level" });
    expect(useGameStore.getState().coins).toBe(coinsAtMax);

    // Toko Pangsit upgrade guards
    useGameStore.setState({ coins: 100, pangsitLevel: 1 });
    expect(useGameStore.getState().upgradePangsitShop()).toEqual({ ok: false, reason: "coins" });
    expect(useGameStore.getState().coins).toBe(100);

    useGameStore.setState({ coins: 5000, pangsitLevel: 1 });
    expect(useGameStore.getState().upgradePangsitShop().ok).toBe(true);
    expect(useGameStore.getState().pangsitLevel).toBe(2);
    expect(useGameStore.getState().upgradePangsitShop().ok).toBe(true);
    expect(useGameStore.getState().pangsitLevel).toBe(3);
    expect(useGameStore.getState().upgradePangsitShop().ok).toBe(true);
    expect(useGameStore.getState().pangsitLevel).toBe(4);
    expect(useGameStore.getState().upgradePangsitShop()).toEqual({ ok: false, reason: "max" });
  });
});
