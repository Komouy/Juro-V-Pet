import type * as THREE from "three";
import type { PixelTextureSet } from "./pixelTextures";
import { buildTerrainAndWater } from "./terrainBuilder";
import { buildLandmarks } from "./landmarkBuilder";
import { buildPropsAndRain } from "./propBuilder";
import { mergeStaticDecorMeshes } from "./mergeStaticDecorMeshes";
import { sanitizeWarungLevel } from "../../../domain/economy/warungUpgrades";
import {
  createWorldBuildContext,
  type BuiltWorld,
  type WorldBuildOptions,
} from "./worldBuilderTypes";

export type { AnimatedKoi, RainSystem, BuiltWorld, WorldBuildOptions } from "./worldBuilderTypes";

/**
 * Orchestrates the 3D Storybook valley world assembly from terrain, landmarks,
 * instanced nature props, and weather particle systems.
 */
export function buildRetroWorld(
  scene: THREE.Group,
  textures: PixelTextureSet,
  options: boolean | WorldBuildOptions = false
): BuiltWorld {
  const opts: WorldBuildOptions =
    typeof options === "boolean" ? { isSoftwareGl: options } : options;
  const isSoftwareGl = Boolean(opts.isSoftwareGl);
  const shadowsEnabled = opts.shadowsEnabled ?? !isSoftwareGl;
  const maxPointLights = Math.max(0, opts.maxPointLights ?? (shadowsEnabled ? 5 : 1));
  const rainCount = Math.max(40, opts.rainCount ?? 260);
  const terrainSegments = opts.terrainSegments ?? 96;
  const isSnowWorld = Boolean(opts.isSnowWorld);
  const warungLevel = sanitizeWarungLevel(opts.warungLevel);

  const ctx = createWorldBuildContext(scene, textures, shadowsEnabled, maxPointLights, warungLevel);
  const { terrainMesh, waterMesh, waterfall, kois } = buildTerrainAndWater(
    ctx,
    terrainSegments,
    isSnowWorld
  );
  const landmarkHitboxes = buildLandmarks(ctx);
  const rain = buildPropsAndRain(ctx, rainCount, isSnowWorld);
  mergeStaticDecorMeshes({
    ctx,
    terrainMesh,
    waterMesh,
    waterfall,
    kois,
    rain,
    landmarkHitboxes,
  });

  return {
    rootGroup: ctx.rootGroup,
    terrainMesh,
    waterMesh,
    waterfall,
    kois,
    lanternLights: ctx.lanternLights,
    lanternBulbs: ctx.lanternBulbs,
    lanternGlows: ctx.lanternGlows,
    rain,
    landmarkHitboxes,
    dispose: ctx.disposeAll,
  };
}
