import type * as THREE from "three";
import type { WorldBuildContext } from "./worldBuilderTypes";
import { createLandmarkLightingHelpers } from "./landmarks/landmarkLightingHelpers";
import { buildTunnelAndLoungeLandmarks } from "./landmarks/tunnelAndLoungeBuilder";
import { buildWarungLandmark } from "./landmarks/warungLandmarkBuilder";
import {
  buildLandmarkHitboxes,
  buildValleyActivityLandmarks,
} from "./landmarks/valleyActivitiesBuilder";

/**
 * Orchestrates all composite valley landmarks (path lanterns, mine tunnel,
 * sofa bed lounge, Warung Pak Koko, south overlook bench, mushroom trampoline,
 * fishing pier, stumps, fences, campfire, notice board), prioritizes GPU point
 * lights, and creates interactive raycast hitboxes.
 */
export function buildLandmarks(ctx: WorldBuildContext): THREE.Mesh[] {
  const lighting = createLandmarkLightingHelpers(ctx);

  buildTunnelAndLoungeLandmarks(ctx, lighting);
  buildWarungLandmark(ctx, lighting);
  buildValleyActivityLandmarks(ctx, lighting);
  lighting.attachPrioritizedPointLights();

  return buildLandmarkHitboxes(ctx);
}
