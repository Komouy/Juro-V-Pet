import * as THREE from "three";
import { WATER_SURFACE_Y, WATERFALL_MOUTH } from "../../../engine/world/mapTerrain";
import type { WaterfallMistPuff, WaterfallSystem, WorldBuildContext } from "./worldBuilderTypes";

/**
 * Builds the 3D cascading waterfall at the southern-east island cliff edge,
 * including a sculpted parabolic cascade ribbon, frothy crest foam, flanking boulders,
 * and animated mist puffs descending into the clouds.
 */
export function buildWaterfall(ctx: WorldBuildContext): WaterfallSystem {
  const { rootGroup, textures, shadowsEnabled, trackGeo, trackMat } = ctx;

  const wfGroup = new THREE.Group();
  wfGroup.name = "island-waterfall";
  wfGroup.position.set(WATERFALL_MOUTH.x, WATER_SURFACE_Y, WATERFALL_MOUTH.z);
  wfGroup.rotation.y = WATERFALL_MOUTH.rotY;

  // 1. Parabolic Waterfall Cascade Ribbon (+Z is outward over cliff edge)
  const buildCascadeGeometry = (
    width: number,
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
        const x = (u - 0.5) * width * flare;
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
  const mainCascade = new THREE.Mesh(buildCascadeGeometry(4.3, -0.35, 8.8, 10, 14), mainCascadeMat);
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
  const foamVeil = new THREE.Mesh(buildCascadeGeometry(3.8, -0.22, 8.6, 8, 12), foamVeilMat);
  wfGroup.add(foamVeil);

  // 2. Stony Sill & Flanking Gorge Boulders framing the waterfall mouth
  const gorgeRockMat = trackMat(
    new THREE.MeshStandardMaterial({ color: "#8c96a4", roughness: 0.9, flatShading: true })
  );
  const mossyRockMat = trackMat(
    new THREE.MeshStandardMaterial({ color: "#688c66", roughness: 0.88, flatShading: true })
  );
  const boulderGeo = trackGeo(new THREE.DodecahedronGeometry(1.0, 1));

  const boulderSpecs: Array<[number, number, number, number, number, number, boolean]> = [
    [-2.55, 0.22, -0.55, 1.15, 0.9, 1.2, true],
    [-2.85, -0.35, -1.55, 0.95, 0.78, 0.95, false],
    [-2.35, -0.95, 0.15, 0.88, 1.35, 0.92, false],
    [2.55, 0.22, -0.55, 1.15, 0.9, 1.2, true],
    [2.85, -0.35, -1.55, 0.95, 0.78, 0.95, false],
    [2.35, -0.95, 0.15, 0.88, 1.35, 0.92, false],
    // Submerged sill ledge under the lip so the transition looks rocky
    [0, -0.45, -0.35, 2.2, 0.32, 0.75, false],
  ];

  for (const [bx, by, bz, sx, sy, sz, mossy] of boulderSpecs) {
    const rock = new THREE.Mesh(boulderGeo, mossy ? mossyRockMat : gorgeRockMat);
    rock.position.set(bx, by, bz);
    rock.scale.set(sx, sy, sz);
    rock.rotation.set(bx * 0.25, bz * 0.35, 0.12);
    rock.castShadow = shadowsEnabled;
    rock.receiveShadow = shadowsEnabled;
    wfGroup.add(rock);
  }

  // 3. Frothy Crest Foam Bar & Animated Mist Puffs (lip + bottom plume)
  const mistMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: "#f4fbff",
      transparent: true,
      opacity: 0.74,
      depthWrite: false,
    })
  );
  const mistGeo = trackGeo(new THREE.SphereGeometry(0.42, 8, 6));
  const mistPuffs: WaterfallMistPuff[] = [];

  // Crest foam puffs bubbling along the waterfall spill lip
  for (let i = 0; i < 6; i++) {
    const px = -1.7 + (i / 5) * 3.4;
    const py = 0.02;
    const pz = 0.08 + ((i % 2) * 0.16);
    const puff = new THREE.Mesh(mistGeo, mistMat);
    puff.position.set(px, py, pz);
    const scale = 0.65 + (i % 3) * 0.18;
    puff.scale.set(scale * 1.25, scale * 0.68, scale * 0.9);
    wfGroup.add(puff);
    mistPuffs.push({
      mesh: puff,
      baseX: px,
      baseY: py,
      baseZ: pz,
      baseScale: scale,
      phase: i * 1.05,
      speed: 2.6 + (i % 2) * 0.5,
      isBase: false,
    });
  }

  // Lower plume mist puffs swirling near the base of the island cliff
  for (let i = 0; i < 6; i++) {
    const px = -1.9 + (i / 5) * 3.8;
    const py = -7.85 + (i % 2) * 0.35;
    const pz = 1.28 + ((i % 3) - 1) * 0.22;
    const puff = new THREE.Mesh(mistGeo, mistMat);
    puff.position.set(px, py, pz);
    const scale = 1.1 + (i % 3) * 0.28;
    puff.scale.set(scale * 1.35, scale * 0.85, scale * 1.15);
    wfGroup.add(puff);
    mistPuffs.push({
      mesh: puff,
      baseX: px,
      baseY: py,
      baseZ: pz,
      baseScale: scale,
      phase: i * 0.95 + 0.4,
      speed: 1.7 + (i % 3) * 0.35,
      isBase: true,
    });
  }

  rootGroup.add(wfGroup);
  return { group: wfGroup, mistPuffs };
}
