import * as THREE from "three";
import { WATER_SURFACE_Y, WATERFALL_MOUTH } from "../../../engine/world/mapTerrain";
import type { WaterfallMistPuff, WaterfallSystem, WorldBuildContext } from "./worldBuilderTypes";

/**
 * Builds the 3D cascading waterfall at the southern-east island cliff edge,
 * including a sculpted parabolic cascade ribbon, frothy crest foam, flanking boulders,
 * and animated mist puffs descending into the clouds.
 */
export function buildWaterfall(ctx: WorldBuildContext): WaterfallSystem {
  const { rootGroup, textures, trackGeo, trackMat, shadowsEnabled } = ctx;

  const wfGroup = new THREE.Group();
  wfGroup.name = "island-waterfall";
  wfGroup.position.set(WATERFALL_MOUTH.x, WATER_SURFACE_Y, WATERFALL_MOUTH.z);
  wfGroup.rotation.y = WATERFALL_MOUTH.rotY;

  // Lateral offset along local +X (to the right) to align cascade seamlessly with river mouth
  const X_OFFSET = 0.48;

  // 1. Parabolic Waterfall Cascade Ribbon (+Z is outward over cliff edge)
  const buildCascadeGeometry = (
    width: number,
    xOffset: number,
    zOffset: number,
    dropDepth: number,
    widthSegs: number,
    dropSegs: number
  ): THREE.BufferGeometry => {
    const cols = widthSegs + 1;
    const rows = dropSegs + 1;
    const positions = new Float32Array(cols * rows * 3);
    const uvs = new Float32Array(cols * rows * 2);
    const indices: number[] = [];

    for (let r = 0; r <= dropSegs; r++) {
      const v = r / dropSegs;
      // Smooth spill arc outward over cliff lip, then vertical plunge downward
      const arcOut = Math.sin(Math.min(1, v * 2.2) * (Math.PI / 2)) * 1.15 + v * 0.25;
      const y = -Math.pow(v, 1.35) * dropDepth;
      // Slight widening spray as water falls
      const flare = 1 + v * 0.14;

      for (let c = 0; c <= widthSegs; c++) {
        const u = c / widthSegs;
        const x = xOffset + (u - 0.5) * width * flare;
        const idx = r * cols + c;
        positions[idx * 3] = x;
        positions[idx * 3 + 1] = y;
        positions[idx * 3 + 2] = zOffset + arcOut - Math.abs(u - 0.5) * 0.18;

        uvs[idx * 2] = u;
        uvs[idx * 2 + 1] = v * 2.2;
      }
    }

    for (let r = 0; r < dropSegs; r++) {
      for (let c = 0; c < widthSegs; c++) {
        const a = r * cols + c;
        const b = a + 1;
        const d = (r + 1) * cols + c;
        const e = d + 1;
        indices.push(a, d, b);
        indices.push(b, d, e);
      }
    }

    const geo = trackGeo(new THREE.BufferGeometry());
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  };

  // Main cascade body
  const mainCascadeMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.waterfallPixel,
      color: "#7dd3fc",
      emissive: "#0ea5e9",
      emissiveIntensity: 0.14,
      roughness: 0.2,
      metalness: 0.05,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
    })
  );
  const mainCascade = new THREE.Mesh(buildCascadeGeometry(4.7, X_OFFSET, -0.35, 8.8, 10, 14), mainCascadeMat);
  wfGroup.add(mainCascade);

  // Secondary frothy highlight veil slightly in front for depth & crisp white water streaks
  const foamVeilMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: textures.waterfallPixel,
      color: "#f0f9ff",
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  const foamVeil = new THREE.Mesh(buildCascadeGeometry(4.2, X_OFFSET, -0.22, 8.6, 8, 12), foamVeilMat);
  wfGroup.add(foamVeil);

  // 2. Flanking Boulders at Waterfall Lip (1 rock on left, 1 rock on right)
  const mistPuffs: WaterfallMistPuff[] = [];
  const boulderGeo = trackGeo(new THREE.DodecahedronGeometry(0.95, 1));
  const boulderMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: "#9aa3af",
      roughness: 0.88,
      metalness: 0.04,
      flatShading: true,
    })
  );

  // Left rock flanking the waterfall lip
  const leftRock = new THREE.Mesh(boulderGeo, boulderMat);
  leftRock.name = "waterfall-left-boulder";
  leftRock.position.set(-2.05, 0.28, 0.02);
  leftRock.scale.set(1.08, 0.95, 1.12);
  leftRock.rotation.set(0.18, 0.65, -0.12);
  leftRock.castShadow = shadowsEnabled;
  leftRock.receiveShadow = shadowsEnabled;
  wfGroup.add(leftRock);

  // Right rock flanking the waterfall lip
  const rightRock = new THREE.Mesh(boulderGeo, boulderMat);
  rightRock.name = "waterfall-right-boulder";
  rightRock.position.set(2.88, 0.32, 0.02);
  rightRock.scale.set(1.15, 1.02, 1.08);
  rightRock.rotation.set(-0.14, -0.48, 0.22);
  rightRock.castShadow = shadowsEnabled;
  rightRock.receiveShadow = shadowsEnabled;
  wfGroup.add(rightRock);

  rootGroup.add(wfGroup);
  return { group: wfGroup, mistPuffs };
}
