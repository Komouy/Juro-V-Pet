// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from "vitest";
import {
  resolveGraphicsProfile,
  resolveGraphicsTier,
  stepDownGraphicsTier,
} from "../src/engine/world/graphicsProfile";
import { useUIStore } from "../src/stores/uiStore";

describe("Adaptive Graphics Profile & Mobile Sharpness", () => {
  beforeEach(() => {
    window.localStorage.clear();
    useUIStore.setState({ graphicsQuality: "auto" });
  });

  it("keeps HiDPI mobile DPR sharp (>= 1.5) even on low-end phones to prevent blurry 144p rendering", () => {
    const profile = resolveGraphicsProfile("auto", {
      nativeDpr: 3,
      deviceMemoryGb: 2,
      hardwareConcurrency: 4,
      viewportWidth: 390,
      isTouchDevice: true,
      isSoftwareRenderer: false,
    });

    expect(profile.tier).toBe("low");
    expect(profile.dpr).toBe(1.5);
    expect(profile.shadowsEnabled).toBe(false);
    expect(profile.usePhysicalJuroBody).toBe(false);
    expect(profile.terrainSegments).toBe(60);
    expect(profile.maxPointLights).toBe(1);
    expect(profile.rainCount).toBe(60);
  });

  it("selects balanced crisp profile on typical mid/high mobile devices without heavy physical shader", () => {
    const profile = resolveGraphicsProfile("auto", {
      nativeDpr: 2.75,
      deviceMemoryGb: 6,
      hardwareConcurrency: 8,
      viewportWidth: 412,
      isTouchDevice: true,
      isSoftwareRenderer: false,
    });

    expect(profile.tier).toBe("balanced");
    expect(profile.dpr).toBe(1.85);
    expect(profile.shadowsEnabled).toBe(true);
    expect(profile.shadowMapSize).toBe(512);
    expect(profile.juroSphereSegs).toEqual([36, 26]);
    expect(profile.anisotropy).toBe(4);
    expect(profile.usePhysicalJuroBody).toBe(false);
  });

  it("falls back safely on software WebGL renderers without crashing or oversampling", () => {
    const profile = resolveGraphicsProfile("high", {
      nativeDpr: 2,
      deviceMemoryGb: 8,
      hardwareConcurrency: 8,
      viewportWidth: 1280,
      isTouchDevice: false,
      isSoftwareRenderer: true,
    });

    expect(profile.tier).toBe("high");
    expect(profile.dpr).toBe(1.25);
    expect(profile.shadowsEnabled).toBe(false);
    expect(profile.usePhysicalJuroBody).toBe(false);
  });

  it("respects desktop high-tier budgets while keeping native 1x monitors at 1 and capping Retina DPR at 1.75", () => {
    const tier = resolveGraphicsTier("auto", {
      nativeDpr: 1,
      deviceMemoryGb: 8,
      hardwareConcurrency: 8,
      viewportWidth: 1440,
      isTouchDevice: false,
    });
    const profile = resolveGraphicsProfile("auto", {
      nativeDpr: 1,
      deviceMemoryGb: 8,
      hardwareConcurrency: 8,
      viewportWidth: 1440,
      isTouchDevice: false,
    });
    const retinaProfile = resolveGraphicsProfile("high", {
      nativeDpr: 3,
      deviceMemoryGb: 16,
      hardwareConcurrency: 12,
      viewportWidth: 1440,
      isTouchDevice: false,
    });

    expect(tier).toBe("high");
    expect(profile.dpr).toBe(1);
    expect(profile.shadowMapSize).toBe(1024);
    expect(profile.terrainSegments).toBe(96);
    expect(profile.maxPointLights).toBe(3);
    expect(retinaProfile.dpr).toBe(1.75);
  });

  it("steps down graphics tiers progressively from high to balanced to low", () => {
    expect(stepDownGraphicsTier("high")).toBe("balanced");
    expect(stepDownGraphicsTier("balanced")).toBe("low");
    expect(stepDownGraphicsTier("low")).toBe("low");
  });

  it("persists graphicsQuality updates in uiStore", () => {
    useUIStore.getState().setGraphicsQuality("balanced");
    expect(useUIStore.getState().graphicsQuality).toBe("balanced");
    expect(window.localStorage.getItem("juro_graphics_quality")).toBe("balanced");
  });

  it("classifies 4GB entry-level octa-core phones as low tier while keeping UI/3D crisp", () => {
    const profile = resolveGraphicsProfile("auto", {
      nativeDpr: 2,
      deviceMemoryGb: 4,
      hardwareConcurrency: 8,
      viewportWidth: 390,
      isTouchDevice: true,
      isSoftwareRenderer: false,
    });

    expect(profile.tier).toBe("low");
    expect(profile.antialias).toBe(false);
    expect(profile.shadowsEnabled).toBe(false);
    expect(profile.usePhysicalJuroBody).toBe(false);
    expect(profile.cloudSegments).toEqual([8, 6]);
    expect(profile.dpr).toBe(1.5);
  });
});
