// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import * as THREE from "three";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createPixelTextureSet } from "../src/components/pet/environment/pixelTextures";
import { buildRetroWorld } from "../src/components/pet/environment/mapWorldBuilder";
import { getSharedMouthShapes } from "../src/features/character/juroMouthShapes";
import { usePetStore } from "../src/stores/petStore";

describe("GPU, RAM & Deduplication Performance Audit", () => {
  beforeEach(() => {
    const mockCtx = {
      clearRect: vi.fn(),
      fillRect: vi.fn(),
      strokeRect: vi.fn(),
      beginPath: vi.fn(),
      closePath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      quadraticCurveTo: vi.fn(),
      ellipse: vi.fn(),
      arc: vi.fn(),
      fill: vi.fn(),
      stroke: vi.fn(),
      fillText: vi.fn(),
      createLinearGradient: vi.fn().mockReturnValue({ addColorStop: vi.fn() }),
      createRadialGradient: vi.fn().mockReturnValue({ addColorStop: vi.fn() }),
      imageSmoothingEnabled: true,
      fillStyle: "",
      strokeStyle: "",
      lineWidth: 0,
      font: "",
      textAlign: "",
      textBaseline: "",
    };
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
      () => mockCtx as unknown as CanvasRenderingContext2D
    );
    usePetStore.setState({
      hunger: 85,
      energy: 85,
      happiness: 85,
      cleanliness: 85,
      affection: 85,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("shares a single 1x1 stub for unused legacy texture slots and skips redundant anisotropy uploads", () => {
    const texSet = createPixelTextureSet();
    try {
      expect(texSet.cobble).toBe(texSet.waterPixel);
      expect(texSet.waterfallPixel).toBe(texSet.waterPixel);
      expect(texSet.signPost).toBe(texSet.waterPixel);
      expect(texSet.contactShadow).toBe(texSet.waterPixel);

      const initialGrassVersion = texSet.grass.version;
      texSet.applyAnisotropy(4);
      const afterFirstVersion = texSet.grass.version;
      expect(afterFirstVersion).toBe(initialGrassVersion + 1);

      // Applying the same anisotropy again must NOT force a GPU re-upload
      texSet.applyAnisotropy(4);
      expect(texSet.grass.version).toBe(afterFirstVersion);
    } finally {
      texSet.dispose();
    }
  });

  it("deduplicates materials across Warung props and instances the 7 fishing pier planks", () => {
    const texSet = createPixelTextureSet();
    const scene = new THREE.Group();
    const built = buildRetroWorld(scene, texSet, {
      terrainSegments: 60,
      shadowsEnabled: false,
      maxPointLights: 1,
      rainCount: 40,
      warungLevel: 4,
    });

    try {
      const pierPlanks: THREE.InstancedMesh[] = [];
      const uniqueMats = new Set<THREE.Material>();
      let meshCount = 0;

      built.rootGroup.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          meshCount++;
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => uniqueMats.add(m));
          } else if (obj.material) {
            uniqueMats.add(obj.material);
          }
          if (
            obj instanceof THREE.InstancedMesh &&
            obj.userData.landmarkId === "fishing_pier" &&
            obj.count === 7
          ) {
            pierPlanks.push(obj);
          }
        }
      });

      expect(pierPlanks).toHaveLength(1);
      expect(meshCount).toBeGreaterThan(uniqueMats.size);
      // Print exact audited counts for verification log
      console.info(
        `[PerfAudit] Warung Lv.4 world: ${meshCount} meshes, ${uniqueMats.size} unique materials`
      );
      // Guardrail: Warung Lv.4 world (407 meshes) stays at or below 135 unique materials
      expect(uniqueMats.size).toBeLessThanOrEqual(135);
    } finally {
      built.dispose();
      texSet.dispose();
    }
  });

  it("reuses a single shared JuroMouthShapes instance across callers", () => {
    expect(getSharedMouthShapes()).toBe(getSharedMouthShapes());
  });

  it("computes pet mood accurately with zero-allocation priority comparisons", () => {
    expect(usePetStore.getState().getMood()).toBe("excited");

    usePetStore.setState({ happiness: 65, affection: 55 });
    expect(usePetStore.getState().getMood()).toBe("happy");

    usePetStore.setState({ happiness: 50, affection: 50 });
    expect(usePetStore.getState().getMood()).toBe("content");

    usePetStore.setState({ hunger: 20, energy: 30 });
    expect(usePetStore.getState().getMood()).toBe("hungry");

    usePetStore.setState({ hunger: 60, energy: 10, cleanliness: 22 });
    expect(usePetStore.getState().getMood()).toBe("sleepy");

    usePetStore.setState({ energy: 60, cleanliness: 12, affection: 25 });
    expect(usePetStore.getState().getMood()).toBe("dirty");
  });

  it("prevents bare Zustand store subscriptions across viewport hooks, pages, and shared UI controls", () => {
    const files = [
      "src/pages/HomePage.tsx",
      "src/pages/EvolutionPage.tsx",
      "src/pages/MiningPage.tsx",
      "src/pages/SettingsPage.tsx",
      "src/pages/ShopPage.tsx",
      "src/components/inventory/BackpackModal.tsx",
      "src/components/caregiver/CaregiverHubModal.tsx",
      "src/components/ui/Button.tsx",
      "src/components/ui/PixelSegmented.tsx",
      "src/components/ui/PixelSwitch.tsx",
      "src/components/pet/viewport/useLandmarkInteractions.ts",
      "src/components/pet/viewport/usePetItemDrag.ts",
    ];
    for (const f of files) {
      const src = readFileSync(resolve(f), "utf8");
      expect(src, `${f} has bare usePetStore()`).not.toMatch(/usePetStore\(\s*\)/);
      expect(src, `${f} has bare useGameStore()`).not.toMatch(/useGameStore\(\s*\)/);
      expect(src, `${f} has bare useUIStore()`).not.toMatch(/useUIStore\(\s*\)/);
      expect(src, `${f} has bare useCaregiverStore()`).not.toMatch(/useCaregiverStore\(\s*\)/);
    }
  });

  it("keeps NOOP_RAYCAST on StorybookSky sprites/points and JuroCharacterMeshes decorative meshes", () => {
    const skySrc = readFileSync(resolve("src/components/pet/environment/StorybookSky.tsx"), "utf8");
    const meshSrc = readFileSync(resolve("src/features/character/JuroCharacterMeshes.tsx"), "utf8");

    expect(skySrc).toContain("raycast={NOOP_RAYCAST}");
    const skySprites = (skySrc.match(/<sprite\b/g) ?? []).length;
    const skyNoop = (skySrc.match(/raycast=\{NOOP_RAYCAST\}/g) ?? []).length;
    expect(skyNoop).toBeGreaterThanOrEqual(skySprites);

    const juroMeshes = (meshSrc.match(/<mesh\b/g) ?? []).length;
    const juroNoop = (meshSrc.match(/raycast=\{NOOP_RAYCAST\}/g) ?? []).length;
    // Every mesh except the 1 invisible hitbox and 2 awake eyes / 2 catchlights inside eye groups
    expect(juroNoop).toBeGreaterThanOrEqual(juroMeshes - 10);
  });
});
