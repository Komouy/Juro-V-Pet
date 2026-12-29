import * as THREE from "three";
import type { WaterfallSystem, WorldBuildContext } from "./worldBuilderTypes";

/**
 * Waterfall and flanking boulders at the river end have been removed so the river
 * terminates cleanly into natural ground inside the island.
 */
export function buildWaterfall(_ctx: WorldBuildContext): WaterfallSystem {
  const wfGroup = new THREE.Group();
  wfGroup.name = "island-waterfall-disabled";
  return { group: wfGroup, mistPuffs: [] };
}
