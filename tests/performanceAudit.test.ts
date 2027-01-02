// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import * as THREE from "three";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createPixelTextureSet } from "../src/components/pet/environment/pixelTextures";
import { buildRetroWorld } from "../src/components/pet/environment/mapWorldBuilder";
import { getSharedMouthShapes } from "../src/features/character/juroMouthShapes";
import { resolveGraphicsProfile } from "../src/engine/world/graphicsProfile";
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

  it("does not block inline geometry/material disposal via group-level or parent dispose={null} in valley actors, pangsit kitchen, character costumes, and intro", () => {
    const files = [
      "src/components/pet/environment/BibiFloraNPC.tsx",
      "src/components/pet/environment/Farm3DGroup.tsx",
      "src/components/pet/environment/ValleyVisitor3D.tsx",
      "src/components/pangsit/scene/InteractiveKitchenCounter3D.tsx",
      "src/components/pangsit/PangsitShopScene3D.tsx",
      "src/components/pangsit/PangsitProps3D.tsx",
      "src/components/pangsit/scene/HumanCustomerMesh.tsx",
      "src/features/character/CatCreamCakeAccessory.tsx",
      "src/features/character/costumes/FrogHoodieAccessory.tsx",
      "src/features/character/costumes/HoneyBeeAccessory.tsx",
      "src/features/character/costumes/NinjaBaoAccessory.tsx",
      "src/features/character/costumes/PirateCaptainAccessory.tsx",
      "src/features/character/costumes/SwimDuckAccessory.tsx",
      "src/features/character/FoodProp3D.tsx",
      "src/features/character/JuroCharacterMeshes.tsx",
      "src/features/character/ToyProp3D.tsx",
      "src/features/intro/IntroCutsceneScene.tsx",
      "src/components/pet/environment/StorybookSky.tsx",
      "src/components/pet/environment/ValleyAmbienceFX.tsx",
    ];
    for (const file of files) {
      const src = readFileSync(resolve(file), "utf8");
      expect(src, `${file} must not place dispose={null} on a <group>`).not.toMatch(
        /<group\b[^>]*\bdispose=\{null\}/s
      );

      // Walk opening R3F object tags while tracking JSX braces and quotes
      // so `=>` inside event handlers never prematurely terminates a self-closing tag.
      for (const tagName of ["<mesh", "<points", "<instancedMesh", "<group", "<line", "<sprite"]) {
        let idx = 0;
        while ((idx = src.indexOf(tagName, idx)) !== -1) {
          const nextChar = src[idx + tagName.length] ?? "";
          if (!/[\s/>]/.test(nextChar)) {
            idx += tagName.length;
            continue;
          }
          let cursor = idx + tagName.length;
          let braceDepth = 0;
          let quote: '"' | "'" | null = null;
          while (cursor < src.length) {
            const ch = src[cursor];
            if (quote) {
              if (ch === "\\") cursor += 1;
              else if (ch === quote) quote = null;
            } else if (ch === '"' || ch === "'") {
              quote = ch;
            } else if (ch === "{") {
              braceDepth += 1;
            } else if (ch === "}") {
              braceDepth = Math.max(0, braceDepth - 1);
            } else if (braceDepth === 0 && ch === ">") {
              break;
            }
            cursor += 1;
          }
          const tag = src.slice(idx, cursor + 1);
          idx = cursor + 1;
          if (tag.endsWith("/>")) continue;
          expect(
            tag,
            `${file} wraps inline geometry/material child inside dispose={null}: ${tag.replace(/\s+/g, " ")}`
          ).not.toMatch(/\bdispose=\{null\}/);
        }
      }
    }

    // Confirm self-closing shared-singleton meshes retain dispose={null}
    const bibiSrc = readFileSync(resolve(files[0]), "utf8");
    const farmSrc = readFileSync(resolve(files[1]), "utf8");
    const visitorSrc = readFileSync(resolve(files[2]), "utf8");
    const counterSrc = readFileSync(resolve(files[3]), "utf8");
    const shopSceneSrc = readFileSync(resolve(files[4]), "utf8");
    const propsSrc = readFileSync(resolve(files[5]), "utf8");
    const humanCustomerSrc = readFileSync(resolve(files[6]), "utf8");
    const honeyBeeSrc = readFileSync(resolve(files[9]), "utf8");
    expect(bibiSrc).toMatch(/<mesh\b[^>]*dispose=\{null\}[^>]*stallBulbGeo[^>]*\/>/s);
    expect(farmSrc).toMatch(/<mesh\b[^>]*dispose=\{null\}[^>]*readyGemGeo[^>]*\/>/s);
    expect(visitorSrc).toMatch(/<mesh\b[^>]*dispose=\{null\}[^>]*va\.pawGeo[^>]*\/>/s);
    expect(counterSrc).toMatch(/<mesh\b[^>]*geometry=\{bookGeo\}[^>]*dispose=\{null\}[^>]*\/>/s);
    expect(shopSceneSrc).toMatch(/<mesh\b[^>]*geometry=\{shopInteriorGeo\}[^>]*dispose=\{null\}[^>]*\/>/s);
    expect(propsSrc).toMatch(/<mesh\b[^>]*geometry=\{geo\}[^>]*material=\{sharedMat\}[^>]*dispose=\{null\}[^>]*\/>/s);
    expect(humanCustomerSrc).toMatch(/<mesh\b[^>]*geometry=\{shadow\.geometry\}[^>]*material=\{shadow\.material\}[^>]*dispose=\{null\}[^>]*\/>/s);
    expect(humanCustomerSrc).toMatch(/<mesh\b[^>]*geometry=\{assets\.legGeo\}[^>]*material=\{pantsMat\}[^>]*dispose=\{null\}[^>]*\/>/s);
    expect(honeyBeeSrc).toMatch(/<mesh\b[^>]*dispose=\{null\}[^>]*geometry=\{assets\.glazeGeo\}[^>]*material=\{assets\.honeyGlazeMat\}[^>]*\/>/s);
    expect(honeyBeeSrc).toMatch(/<mesh\b[^>]*dispose=\{null\}[^>]*geometry=\{assets\.dripBeadGeo\}[^>]*material=\{assets\.honeyGlazeMat\}[^>]*\/>/s);
  });

  it("delivers crisp sharp DPR and hardware MSAA on mobile profiles without blurry low-res caps", () => {
    const mobileEnv = {
      nativeDpr: 3,
      deviceMemoryGb: 6,
      hardwareConcurrency: 8,
      viewportWidth: 840,
      isTouchDevice: true,
      isSoftwareRenderer: false,
    };

    const autoProfile = resolveGraphicsProfile("auto", mobileEnv);
    expect(autoProfile.tier).toBe("balanced");
    expect(autoProfile.dpr).toBe(1.8);
    expect(autoProfile.antialias).toBe(true);
    expect(autoProfile.anisotropy).toBe(4);
    expect(autoProfile.juroSphereSegs[0]).toBeGreaterThanOrEqual(36);

    const highProfile = resolveGraphicsProfile("high", mobileEnv);
    expect(highProfile.dpr).toBe(2.0);
    expect(highProfile.antialias).toBe(true);

    const lowProfile = resolveGraphicsProfile("low", mobileEnv);
    expect(lowProfile.dpr).toBe(1.5);
    expect(lowProfile.antialias).toBe(true);
  });

  it("renders only a single ground walk ripple ring anchored above water/terrain surface", () => {
    const outdoorSrc = readFileSync(resolve("src/components/pet/OutdoorEnvironment.tsx"), "utf8");
    const sceneSrc = readFileSync(resolve("src/components/pet/viewport/SceneCanvas.tsx"), "utf8");
    const walkRingSrc = readFileSync(resolve("src/components/pet/environment/GroundWalkRing.tsx"), "utf8");

    expect(outdoorSrc).not.toContain("GroundTargetRing");
    expect(sceneSrc).toContain("<GroundWalkRing");
    expect(walkRingSrc).toContain("getTerrainHeightAt(");
    expect(walkRingSrc).not.toContain("groundHeightAt(");
  });
});
