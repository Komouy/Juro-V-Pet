import React from "react";
import * as THREE from "three";
import type { PangsitCookMethod } from "../../data/recipeCatalog";
import {
  createLatheVesselGeometry,
  createSoftBoxGeometry,
  createTaperedLimbGeometry,
  getSharedContactShadowAssets,
  getSharedSoftClayMaterial,
  mergeDioramaParts,
  type DioramaPartSpec,
} from "../../engine/world/softDioramaKit";
import { NOOP_RAYCAST } from "../pet/environment/worldBuilderTypes";
import { SoftClayGltfModel } from "../three/SoftClayGltfModel";

const _ingredientGeoCache = new Map<string, THREE.BufferGeometry>();
const _choppedIngredientGeoCache = new Map<string, THREE.BufferGeometry>();
const _pangsitGeoCache = new Map<string, THREE.BufferGeometry>();
const _dishGeoCache = new Map<PangsitCookMethod, THREE.BufferGeometry>();
const _wrapStageGeoCache = new Map<string, THREE.BufferGeometry>();
let _heldFillingSpoonGeoCache: THREE.BufferGeometry | null = null;

function createPorcelainBowlParts(
  outerColor = "#FAF3E3",
  innerColor = "#EFE4CE",
  scaleR = 1
): DioramaPartSpec[] {
  const vessel = createLatheVesselGeometry(
    [
      [0.001, 0.004],
      [0.105 * scaleR, 0.004],
      [0.132 * scaleR, 0.02],
      [0.162 * scaleR, 0.048],
      [0.156 * scaleR, 0.056],
      [0.138 * scaleR, 0.046],
      [0.105 * scaleR, 0.022],
      [0.001, 0.02],
    ],
    18
  );
  const innerWell = new THREE.CylinderGeometry(0.118 * scaleR, 0.095 * scaleR, 0.012, 16);
  return [
    { geometry: vessel, color: outerColor, aoStrength: 0.2 },
    { geometry: innerWell, color: innerColor, position: [0, 0.021, 0], aoStrength: 0.12 },
  ];
}

function buildMergedIngredientGeometry(key: string): THREE.BufferGeometry {
  const parts: DioramaPartSpec[] = [];
  const tempGeos: THREE.BufferGeometry[] = [];
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    tempGeos.push(g);
    return g;
  };

  switch (key) {
    case "pantry:chicken": {
      const bowlParts = createPorcelainBowlParts("#FAF3E3", "#EFE4CE", 1.0);
      bowlParts.forEach((p) => {
        track(p.geometry);
        parts.push(p);
      });
      const morsel = track(createSoftBoxGeometry(0.068, 0.05, 0.062, 0.02, 2));
      const herb = track(new THREE.SphereGeometry(0.015, 7, 6));
      const chunks: Array<[number, number, number, number, string]> = [
        [-0.046, 0.056, 0.028, 0.22, "#F3A380"],
        [0.042, 0.058, 0.036, -0.28, "#E98E68"],
        [0.0, 0.072, -0.018, 0.45, "#F6B090"],
        [-0.038, 0.055, -0.044, -0.35, "#E98E68"],
        [0.052, 0.054, -0.026, 0.3, "#F3A380"],
        [0.008, 0.092, 0.012, 0.12, "#F7B99C"],
      ];
      for (const [x, y, z, r, col] of chunks) {
        parts.push({
          geometry: morsel,
          color: col,
          position: [x, y, z],
          rotation: [r * 0.5, r * 1.4, r * 0.3],
          aoStrength: 0.2,
        });
      }
      parts.push(
        { geometry: herb, color: "#22C55E", position: [-0.018, 0.118, 0.018], scale: [1.2, 0.5, 1.0] },
        { geometry: herb, color: "#16A34A", position: [0.026, 0.11, -0.01], scale: [1.1, 0.5, 1.1] }
      );
      break;
    }

    case "pantry:egg": {
      const nest = track(
        createLatheVesselGeometry(
          [
            [0.001, 0.004],
            [0.118, 0.004],
            [0.156, 0.032],
            [0.165, 0.068],
            [0.148, 0.074],
            [0.132, 0.046],
            [0.095, 0.026],
            [0.001, 0.024],
          ],
          16
        )
      );
      const eggGeo = track(
        createLatheVesselGeometry(
          [
            [0.001, -0.068],
            [0.036, -0.058],
            [0.054, -0.022],
            [0.05, 0.02],
            [0.034, 0.054],
            [0.014, 0.07],
            [0.001, 0.074],
          ],
          14
        )
      );
      parts.push({ geometry: nest, color: "#A46738", aoStrength: 0.24 });
      const eggs: Array<[number, number, number, number, string]> = [
        [-0.052, 0.092, 0.034, 0.22, "#FFF4E2"],
        [0.052, 0.092, 0.034, -0.22, "#FFEAD0"],
        [0.0, 0.098, -0.048, 0.14, "#FFF8EC"],
      ];
      for (const [x, y, z, tilt, col] of eggs) {
        parts.push({
          geometry: eggGeo,
          color: col,
          position: [x, y, z],
          rotation: [tilt, 0, tilt * 0.65],
          aoStrength: 0.16,
          topHighlight: 0.1,
        });
      }
      break;
    }

    case "pantry:tapioca": {
      const jar = track(
        createLatheVesselGeometry(
          [
            [0.001, 0.004],
            [0.112, 0.004],
            [0.138, 0.045],
            [0.142, 0.115],
            [0.128, 0.158],
            [0.136, 0.172],
            [0.118, 0.174],
            [0.106, 0.145],
            [0.001, 0.14],
          ],
          16
        )
      );
      const band = track(new THREE.CylinderGeometry(0.144, 0.143, 0.054, 16, 1, true));
      const flour = track(new THREE.SphereGeometry(0.112, 12, 9));
      const scoopHandle = track(createTaperedLimbGeometry(0.014, 0.018, 0.13, 8));
      const scoopBowl = track(new THREE.SphereGeometry(0.028, 8, 6));
      parts.push(
        { geometry: jar, color: "#D29E6A", aoStrength: 0.22 },
        { geometry: band, color: "#FAF3E3", position: [0, 0.088, 0], aoStrength: 0.1 },
        {
          geometry: flour,
          color: "#FFFDF9",
          position: [0, 0.156, 0],
          scale: [1.0, 0.52, 1.0],
          aoStrength: 0.1,
        },
        {
          geometry: scoopHandle,
          color: "#9A5B2F",
          position: [0.062, 0.215, 0.02],
          rotation: [0.15, 0, -0.48],
        },
        {
          geometry: scoopBowl,
          color: "#B06D3C",
          position: [0.024, 0.175, 0.01],
          scale: [1.1, 0.65, 0.9],
        }
      );
      break;
    }

    case "pantry:seasoning": {
      const tray = track(createSoftBoxGeometry(0.28, 0.034, 0.19, 0.014, 2));
      const soyBottle = track(
        createLatheVesselGeometry(
          [
            [0.001, 0.0],
            [0.048, 0.0],
            [0.056, 0.035],
            [0.052, 0.105],
            [0.024, 0.148],
            [0.021, 0.182],
            [0.026, 0.188],
            [0.001, 0.188],
          ],
          14
        )
      );
      const soyCap = track(createTaperedLimbGeometry(0.022, 0.025, 0.026, 10));
      const soyLabel = track(new THREE.CylinderGeometry(0.055, 0.057, 0.046, 14, 1, true));
      const spiceJar = track(
        createLatheVesselGeometry(
          [
            [0.001, 0.0],
            [0.042, 0.0],
            [0.049, 0.028],
            [0.047, 0.098],
            [0.038, 0.116],
            [0.001, 0.116],
          ],
          14
        )
      );
      const spiceLid = track(createTaperedLimbGeometry(0.039, 0.041, 0.026, 12));
      parts.push(
        { geometry: tray, color: "#8A4B24", position: [0, 0.018, 0], aoStrength: 0.22 },
        { geometry: soyBottle, color: "#3F1705", position: [-0.066, 0.034, 0], aoStrength: 0.15 },
        { geometry: soyLabel, color: "#FAF3E3", position: [-0.066, 0.092, 0], aoStrength: 0.08 },
        { geometry: soyCap, color: "#DC2626", position: [-0.066, 0.228, 0], aoStrength: 0.14 },
        { geometry: spiceJar, color: "#EFA024", position: [0.066, 0.034, 0], aoStrength: 0.18 },
        { geometry: spiceLid, color: "#C8925A", position: [0.066, 0.162, 0], aoStrength: 0.16 }
      );
      break;
    }

    case "crop:garlic": {
      const dishParts = createPorcelainBowlParts("#CCA072", "#B98B5D", 0.95);
      dishParts.forEach((p) => {
        track(p.geometry);
        parts.push(p);
      });
      const clove = track(new THREE.SphereGeometry(0.056, 10, 8));
      const stemTip = track(
        createLatheVesselGeometry(
          [
            [0.042, 0],
            [0.024, 0.042],
            [0.011, 0.082],
            [0.003, 0.105],
          ],
          10
        )
      );
      for (let i = 0; i < 6; i += 1) {
        const ang = (i / 6) * Math.PI * 2;
        parts.push({
          geometry: clove,
          color: i % 2 === 0 ? "#F7F1E8" : "#EFE5D6",
          position: [Math.cos(ang) * 0.038, 0.082, Math.sin(ang) * 0.038],
          scale: [0.86, 1.08, 0.86],
          aoStrength: 0.18,
        });
      }
      parts.push(
        { geometry: stemTip, color: "#E6D6C1", position: [0, 0.118, 0], aoStrength: 0.12 },
        {
          geometry: track(createTaperedLimbGeometry(0.008, 0.013, 0.036, 7)),
          color: "#22C55E",
          position: [0, 0.225, 0],
        }
      );
      break;
    }

    case "crop:scallion": {
      const platter = track(createSoftBoxGeometry(0.28, 0.032, 0.185, 0.015, 2));
      const whiteRoot = track(createTaperedLimbGeometry(0.019, 0.023, 0.095, 9));
      const greenShoot = track(createTaperedLimbGeometry(0.013, 0.019, 0.15, 9));
      const tieBand = track(createSoftBoxGeometry(0.026, 0.052, 0.132, 0.01, 2));
      parts.push({ geometry: platter, color: "#FAF3E3", position: [0, 0.017, 0], aoStrength: 0.18 });
      [-0.04, 0, 0.04].forEach((zOff, idx) => {
        const yaw = 0.07 * (idx - 1);
        parts.push(
          {
            geometry: whiteRoot,
            color: "#F8FAFC",
            position: [-0.072, 0.056, zOff],
            rotation: [0, yaw, Math.PI / 2],
            aoStrength: 0.14,
          },
          {
            geometry: greenShoot,
            color: idx === 1 ? "#16A34A" : "#22C55E",
            position: [0.042, 0.058, zOff],
            rotation: [0, yaw, Math.PI / 2],
            aoStrength: 0.18,
          }
        );
      });
      parts.push({ geometry: tieBand, color: "#D97706", position: [-0.02, 0.058, 0] });
      break;
    }

    case "crop:carrot": {
      const platter = track(createSoftBoxGeometry(0.28, 0.032, 0.19, 0.015, 2));
      const carrotBody = track(
        createLatheVesselGeometry(
          [
            [0.002, -0.095],
            [0.014, -0.06],
            [0.028, 0.0],
            [0.038, 0.065],
            [0.032, 0.088],
            [0.001, 0.094],
          ],
          11
        )
      );
      const leafPuff = track(new THREE.SphereGeometry(0.028, 8, 7));
      parts.push({ geometry: platter, color: "#FAF3E3", position: [0, 0.017, 0], aoStrength: 0.18 });
      [
        [-0.036, 0.14],
        [0.038, -0.16],
      ].forEach(([zOff, yaw]) => {
        parts.push(
          {
            geometry: carrotBody,
            color: "#F97316",
            position: [0.015, 0.062, zOff],
            rotation: [0, yaw, Math.PI / 2],
            aoStrength: 0.2,
          },
          {
            geometry: leafPuff,
            color: "#22C55E",
            position: [-0.092, 0.066, zOff - yaw * 0.08],
            scale: [1.25, 0.85, 1.0],
          }
        );
      });
      break;
    }

    case "fish:any": {
      const leafTray = track(createSoftBoxGeometry(0.3, 0.028, 0.2, 0.014, 2));
      const body = track(new THREE.SphereGeometry(0.072, 12, 9));
      const tail = track(createSoftBoxGeometry(0.055, 0.014, 0.078, 0.006, 2));
      const dorsal = track(createSoftBoxGeometry(0.048, 0.024, 0.012, 0.005, 1));
      const eye = track(new THREE.SphereGeometry(0.013, 7, 6));
      parts.push(
        { geometry: leafTray, color: "#15803D", position: [0, 0.015, 0], aoStrength: 0.22 },
        {
          geometry: body,
          color: "#38BDF8",
          position: [0.01, 0.066, 0],
          scale: [1.65, 0.56, 0.88],
          aoStrength: 0.2,
          topHighlight: 0.12,
        },
        {
          geometry: tail,
          color: "#0284C7",
          position: [-0.118, 0.066, 0],
          rotation: [Math.PI / 2, 0, 0.1],
        },
        { geometry: dorsal, color: "#7DD3FC", position: [0.0, 0.105, 0] },
        { geometry: eye, color: "#18181B", position: [0.088, 0.078, 0.042], aoStrength: 0 }
      );
      break;
    }

    case "crop:cabbage": {
      const dishParts = createPorcelainBowlParts("#FAF3E3", "#EFE4CE", 0.96);
      dishParts.forEach((p) => {
        track(p.geometry);
        parts.push(p);
      });
      const outerLeaf = track(new THREE.SphereGeometry(0.082, 11, 9));
      const core = track(new THREE.SphereGeometry(0.068, 10, 8));
      parts.push(
        {
          geometry: outerLeaf,
          color: "#4ADE80",
          position: [-0.018, 0.088, -0.01],
          scale: [1.18, 0.9, 1.02],
          aoStrength: 0.2,
        },
        {
          geometry: outerLeaf,
          color: "#86EFAC",
          position: [0.018, 0.09, 0.008],
          scale: [1.1, 0.88, 0.98],
          aoStrength: 0.18,
        },
        {
          geometry: core,
          color: "#FEFCE8",
          position: [0, 0.086, 0.042],
          scale: [0.85, 0.75, 0.65],
          aoStrength: 0.12,
        }
      );
      break;
    }

    case "crop:ginger": {
      const dishParts = createPorcelainBowlParts("#CCA072", "#B98B5D", 0.95);
      dishParts.forEach((p) => {
        track(p.geometry);
        parts.push(p);
      });
      const lobe = track(new THREE.SphereGeometry(0.056, 10, 8));
      [
        [0, 0.074, 0, 1.25, 0.72, 0.9, "#D99B52"],
        [-0.062, 0.07, 0.022, 0.95, 0.66, 0.8, "#E3AA65"],
        [0.064, 0.076, -0.018, 0.98, 0.7, 0.82, "#CE8E45"],
        [0.018, 0.102, 0.024, 0.68, 0.62, 0.68, "#EAC088"],
      ].forEach(([gx, gy, gz, sx, sy, sz, col]) => {
        parts.push({
          geometry: lobe,
          color: col as string,
          position: [gx as number, gy as number, gz as number],
          scale: [sx as number, sy as number, sz as number],
          aoStrength: 0.22,
        });
      });
      break;
    }

    case "crop:chili": {
      const platter = track(createSoftBoxGeometry(0.26, 0.03, 0.18, 0.014, 2));
      const chiliBody = track(
        createLatheVesselGeometry(
          [
            [0.002, -0.095],
            [0.012, -0.055],
            [0.024, 0.01],
            [0.029, 0.065],
            [0.022, 0.088],
            [0.001, 0.093],
          ],
          10
        )
      );
      const stem = track(createTaperedLimbGeometry(0.007, 0.013, 0.034, 7));
      parts.push({ geometry: platter, color: "#FAF3E3", position: [0, 0.016, 0], aoStrength: 0.18 });
      [
        [-0.038, 0.16],
        [0.038, -0.18],
      ].forEach(([cz, yaw]) => {
        parts.push(
          {
            geometry: chiliBody,
            color: "#DC2626",
            position: [0.012, 0.054, cz],
            rotation: [0, yaw, Math.PI / 2],
            aoStrength: 0.18,
            topHighlight: 0.14,
          },
          {
            geometry: stem,
            color: "#16A34A",
            position: [-0.092, 0.058, cz - yaw * 0.08],
            rotation: [0, yaw, Math.PI / 2],
          }
        );
      });
      break;
    }

    default: {
      const dishParts = createPorcelainBowlParts("#FAF3E3", "#EFE4CE", 0.95);
      dishParts.forEach((p) => {
        track(p.geometry);
        parts.push(p);
      });
      const stalk = track(createTaperedLimbGeometry(0.034, 0.046, 0.075, 10));
      const cap = track(
        createLatheVesselGeometry(
          [
            [0.001, 0.052],
            [0.055, 0.046],
            [0.088, 0.022],
            [0.092, 0.004],
            [0.075, -0.008],
            [0.001, -0.006],
          ],
          14
        )
      );
      const spot = track(new THREE.SphereGeometry(0.014, 7, 6));
      parts.push(
        { geometry: stalk, color: "#FEF3C7", position: [0, 0.066, 0], aoStrength: 0.16 },
        { geometry: cap, color: "#A855F7", position: [0, 0.102, 0], aoStrength: 0.18, topHighlight: 0.1 },
        { geometry: spot, color: "#FBCFE8", position: [-0.036, 0.136, 0.028], scale: [1, 0.5, 1] },
        { geometry: spot, color: "#FDE68A", position: [0.038, 0.134, -0.02], scale: [1, 0.5, 1] }
      );
      break;
    }
  }

  const merged = mergeDioramaParts(parts);
  tempGeos.forEach((g) => g.dispose());
  return merged;
}

function getCachedIngredientGeometry(key: string): THREE.BufferGeometry {
  const hit = _ingredientGeoCache.get(key);
  if (hit) return hit;
  const built = buildMergedIngredientGeometry(key);
  _ingredientGeoCache.set(key, built);
  return built;
}

/**
 * Sculpts a pure miniature Juro-silhouette dumpling (bao/pangsit) geometry with
 * plump rounded belly, flat resting bottom (exact y = 0), 11 smooth radial pleats
 * tapering to a pinched top knot, and soft warm crease shading — ZERO face/eyes/mouth.
 */
function createSculptedJuroPangsitGeometry(
  baseColor: string,
  crestColor: string,
  radius = 0.098,
  segmentsW = 28,
  segmentsH = 18
): THREE.BufferGeometry {
  const sphere = new THREE.SphereGeometry(1.0, segmentsW, segmentsH);
  const geo = sphere.toNonIndexed();
  sphere.dispose();

  // Strip UVs so mergeGeometries compatibility is guaranteed
  for (const attr of Object.keys(geo.attributes)) {
    if (attr !== "position" && attr !== "normal") {
      geo.deleteAttribute(attr);
    }
  }

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const v = new THREE.Vector3();

  const cBase = new THREE.Color(baseColor);
  const cMid = new THREE.Color(baseColor).lerp(new THREE.Color(crestColor), 0.42);
  const cCrease = new THREE.Color(crestColor).multiplyScalar(0.84);
  const cHighlight = new THREE.Color(baseColor).lerp(new THREE.Color("#FFFFFF"), 0.14);
  const tempColor = new THREE.Color();
  const pleatCount = 11;

  let minY = Infinity;
  const deformedY = new Float32Array(pos.count);
  const creaseShades = new Float32Array(pos.count);

  for (let i = 0; i < pos.count; i += 1) {
    v.fromBufferAttribute(pos, i);
    const angle = Math.atan2(v.z, v.x);

    // 1. Iconic plump Juro dumpling belly proportions
    v.x *= 1.14;
    v.y *= 0.88;
    v.z *= 1.06;

    // 2. Smoothly flatten bottom base so pangsit rests flush on palms, boards, and dishes
    if (v.y < -0.44) {
      const flat = (-v.y - 0.44) / 0.44;
      v.y += flat * 0.18;
      v.x *= 1 + flat * 0.05;
      v.z *= 1 + flat * 0.05;
    }

    // 3. Pinched crown & 11 smooth radial dumpling pleats (matching Juro's signature silhouette)
    let creaseShade = 0;
    if (v.y > 0.14) {
      const upperT = THREE.MathUtils.clamp((v.y - 0.14) / 0.74, 0, 1);
      const pinchT = Math.pow(upperT, 1.5);

      const radialPinch = 1.0 - pinchT * 0.64;
      v.x *= radialPinch;
      v.z *= radialPinch;

      const crownRim = Math.exp(-Math.pow((upperT - 0.86) / 0.13, 2)) * 0.19;
      const crownDip = upperT > 0.88 ? (upperT - 0.88) / 0.12 : 0;
      v.y += crownRim - crownDip * 0.1;

      const pleatWave = Math.sin(angle * pleatCount);
      const pleatEnv = Math.sin(upperT * Math.PI) * 0.85 + pinchT * 0.18;
      const pleatDisplace = pleatWave * 0.082 * pleatEnv;
      const r = Math.hypot(v.x, v.z);
      if (r > 0.001) {
        v.x += (v.x / r) * pleatDisplace;
        v.z += (v.z / r) * pleatDisplace;
      }

      if (pleatWave < 0) {
        creaseShade = -pleatWave * pleatEnv * 0.48;
      }
    }

    v.multiplyScalar(radius);
    if (v.y < minY) minY = v.y;
    deformedY[i] = v.y;
    creaseShades[i] = creaseShade;
    pos.setXYZ(i, v.x, v.y, v.z);
  }

  // Shift so resting bottom sits at exact local y = 0
  const yShift = -minY;
  const maxSpan = Math.max(0.001, radius * 1.9);
  for (let i = 0; i < pos.count; i += 1) {
    const ny = deformedY[i] + yShift;
    pos.setY(i, ny);

    const hT = THREE.MathUtils.clamp(ny / maxSpan, 0, 1);
    if (hT < 0.35) {
      tempColor.lerpColors(cMid, cBase, hT / 0.35);
    } else if (hT < 0.72) {
      tempColor.lerpColors(cBase, cHighlight, (hT - 0.35) / 0.37);
    } else {
      tempColor.lerpColors(cHighlight, cMid, (hT - 0.72) / 0.28);
    }

    const cs = creaseShades[i];
    if (cs > 0) {
      tempColor.lerp(cCrease, THREE.MathUtils.clamp(cs, 0, 0.85));
    }

    colors[i * 3] = tempColor.r;
    colors[i * 3 + 1] = tempColor.g;
    colors[i * 3 + 2] = tempColor.b;
  }

  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

function getCachedPangsitGeometry(color: string, crestColor: string): THREE.BufferGeometry {
  const cacheKey = `${color}|${crestColor}`;
  const hit = _pangsitGeoCache.get(cacheKey);
  if (hit) return hit;
  const sculpted = createSculptedJuroPangsitGeometry(color, crestColor, 0.096, 28, 18);
  _pangsitGeoCache.set(cacheKey, sculpted);
  return sculpted;
}

/**
 * Builds sculpted soft-clay wrapping progression on the oak board:
 * - step 0: thin circular dumpling wrapper skin (+ savory minced filling mound with diced herbs if filled)
 * - step 1: wrapper edges curving smoothly upward into a half-cupped pouch around the filling
 * - step 2: pleated pouch gathered 80% closed with soft wavy crown rim forming
 */
function getCachedWrapStageGeo(hasFilling: boolean, foldStep: 0 | 1 | 2): THREE.BufferGeometry {
  const key = `${hasFilling ? 1 : 0}|${foldStep}`;
  const hit = _wrapStageGeoCache.get(key);
  if (hit) return hit;

  const parts: DioramaPartSpec[] = [];
  const temps: THREE.BufferGeometry[] = [];
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    temps.push(g);
    return g;
  };

  if (foldStep === 0) {
    const skin = track(
      createLatheVesselGeometry(
        [
          [0.001, 0.0],
          [0.132, 0.0],
          [0.148, 0.005],
          [0.144, 0.013],
          [0.118, 0.01],
          [0.001, 0.009],
        ],
        22
      )
    );
    parts.push({ geometry: skin, color: "#FEF6D6", aoStrength: 0.1, topHighlight: 0.08 });
  } else if (foldStep === 1) {
    // Half-cupped soft dumpling wrapper rising organically around the filling
    const cup = track(
      createLatheVesselGeometry(
        [
          [0.001, 0.0],
          [0.092, 0.0],
          [0.126, 0.024],
          [0.134, 0.068],
          [0.122, 0.096],
          [0.106, 0.094],
          [0.112, 0.056],
          [0.082, 0.016],
          [0.001, 0.014],
        ],
        22
      )
    );
    parts.push({ geometry: cup, color: "#FEF3C7", aoStrength: 0.16, topHighlight: 0.08 });
  } else {
    // Nearly sealed pleated pouch before the final pinch into Juro-silhouette pangsit
    const pouch = track(
      createLatheVesselGeometry(
        [
          [0.001, 0.0],
          [0.088, 0.0],
          [0.118, 0.032],
          [0.114, 0.082],
          [0.072, 0.128],
          [0.052, 0.142],
          [0.042, 0.134],
          [0.058, 0.112],
          [0.092, 0.068],
          [0.076, 0.018],
          [0.001, 0.016],
        ],
        22
      )
    );
    const rimFold = track(new THREE.SphereGeometry(0.02, 8, 6));
    parts.push({ geometry: pouch, color: "#FEF3C7", aoStrength: 0.18, topHighlight: 0.08 });
    for (let i = 0; i < 9; i += 1) {
      const ang = (i / 9) * Math.PI * 2;
      parts.push({
        geometry: rimFold,
        color: i % 2 === 0 ? "#FDE68A" : "#FEF3C7",
        position: [Math.cos(ang) * 0.048, 0.138, Math.sin(ang) * 0.048],
        scale: [0.85, 1.15, 0.85],
        aoStrength: 0.14,
      });
    }
  }

  if (hasFilling) {
    const moundGeo = track(new THREE.SphereGeometry(0.056, 12, 9));
    const chunkGeo = track(new THREE.SphereGeometry(0.028, 8, 7));
    const speckGeo = track(new THREE.SphereGeometry(0.011, 6, 5));
    const baseY = foldStep === 0 ? 0.036 : foldStep === 1 ? 0.048 : 0.058;
    const scaleF = foldStep === 2 ? 0.82 : 1.0;

    parts.push(
      {
        geometry: moundGeo,
        color: "#E48552",
        position: [0, baseY, 0],
        scale: [1.22 * scaleF, 0.78 * scaleF, 1.16 * scaleF],
        aoStrength: 0.2,
      },
      {
        geometry: chunkGeo,
        color: "#D97441",
        position: [-0.032 * scaleF, baseY + 0.016, 0.022 * scaleF],
        scale: [1.1, 0.75, 0.95],
      },
      {
        geometry: chunkGeo,
        color: "#EE9868",
        position: [0.03 * scaleF, baseY + 0.018, -0.02 * scaleF],
        scale: [1.0, 0.8, 1.1],
      },
      // Minced scallion, garlic, & carrot flecks for authentic artisan filling look
      { geometry: speckGeo, color: "#22C55E", position: [0.022 * scaleF, baseY + 0.042, 0.014 * scaleF], scale: [1.3, 0.55, 0.9] },
      { geometry: speckGeo, color: "#16A34A", position: [-0.026 * scaleF, baseY + 0.038, -0.018 * scaleF], scale: [1.1, 0.55, 1.2] },
      { geometry: speckGeo, color: "#F97316", position: [0.004, baseY + 0.045, -0.024 * scaleF], scale: [1.0, 0.65, 1.0] },
      { geometry: speckGeo, color: "#FEF3C7", position: [-0.008, baseY + 0.044, 0.028 * scaleF], scale: [0.9, 0.6, 0.9] }
    );
  }

  const merged = mergeDioramaParts(parts);
  temps.forEach((g) => g.dispose());
  _wrapStageGeoCache.set(key, merged);
  return merged;
}

/**
 * Merged 1-draw-call carved wooden spoon holding a textured scoop of savory pangsit filling.
 */
function getCachedHeldFillingSpoonGeo(): THREE.BufferGeometry {
  if (_heldFillingSpoonGeoCache) return _heldFillingSpoonGeoCache;
  const temps: THREE.BufferGeometry[] = [];
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    temps.push(g);
    return g;
  };

  const handle = track(createTaperedLimbGeometry(0.013, 0.017, 0.19, 10));
  const neck = track(createTaperedLimbGeometry(0.011, 0.014, 0.045, 8));
  const bowl = track(
    createLatheVesselGeometry(
      [
        [0.001, 0.0],
        [0.036, 0.004],
        [0.056, 0.018],
        [0.058, 0.032],
        [0.048, 0.032],
        [0.034, 0.015],
        [0.001, 0.012],
      ],
      14
    )
  );
  const filling = track(new THREE.SphereGeometry(0.044, 10, 8));
  const speck = track(new THREE.SphereGeometry(0.01, 6, 5));

  _heldFillingSpoonGeoCache = mergeDioramaParts([
    // Handle nestled snugly inside Juro's palm along Z
    {
      geometry: handle,
      color: "#B98554",
      position: [0, 0.004, 0.035],
      rotation: [Math.PI / 2 - 0.08, 0, 0],
      aoStrength: 0.2,
    },
    {
      geometry: neck,
      color: "#A97546",
      position: [0, 0.008, -0.068],
      rotation: [Math.PI / 2 - 0.12, 0, 0],
      aoStrength: 0.2,
    },
    // Carved concave spoon scoop slightly forward of the palm
    {
      geometry: bowl,
      color: "#9E6B3D",
      position: [0, 0.004, -0.128],
      scale: [0.95, 0.85, 1.2],
      aoStrength: 0.22,
    },
    // Savory minced filling scoop resting inside the spoon bowl
    {
      geometry: filling,
      color: "#E48552",
      position: [0, 0.032, -0.128],
      scale: [1.05, 0.72, 1.15],
      aoStrength: 0.18,
    },
    { geometry: speck, color: "#22C55E", position: [-0.015, 0.06, -0.122], scale: [1.2, 0.55, 0.9] },
    { geometry: speck, color: "#16A34A", position: [0.018, 0.058, -0.138], scale: [1.1, 0.55, 1.1] },
    { geometry: speck, color: "#FEF3C7", position: [0.004, 0.062, -0.11], scale: [0.9, 0.6, 0.9] },
  ]);
  temps.forEach((g) => g.dispose());
  return _heldFillingSpoonGeoCache;
}

function getCachedCookedDishGeometry(method: PangsitCookMethod): THREE.BufferGeometry {
  const hit = _dishGeoCache.get(method);
  if (hit) return hit;

  const parts: DioramaPartSpec[] = [];
  const temps: THREE.BufferGeometry[] = [];
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    temps.push(g);
    return g;
  };

  if (method === "boil") {
    const bowl = track(
      createLatheVesselGeometry(
        [
          [0.001, 0.004],
          [0.125, 0.004],
          [0.165, 0.036],
          [0.212, 0.098],
          [0.22, 0.116],
          [0.202, 0.12],
          [0.186, 0.094],
          [0.001, 0.09],
        ],
        20
      )
    );
    const rimBand = track(new THREE.TorusGeometry(0.211, 0.011, 8, 20));
    const broth = track(new THREE.CylinderGeometry(0.194, 0.185, 0.014, 18));
    const garnish = track(new THREE.CylinderGeometry(0.015, 0.015, 0.008, 8));
    parts.push(
      { geometry: bowl, color: "#A94A17", aoStrength: 0.24 },
      { geometry: rimBand, color: "#FAF3E3", position: [0, 0.118, 0], rotation: [Math.PI / 2, 0, 0] },
      { geometry: broth, color: "#FBBF24", position: [0, 0.096, 0], aoStrength: 0.06, topHighlight: 0.12 }
    );
    // 3 sculpted Juro-silhouette dumplings floating snugly in warm broth
    const dumplingGeo = track(createSculptedJuroPangsitGeometry("#FFFBEB", "#FDE68A", 0.062, 18, 12));
    for (const [dx, dz, rotY] of [
      [-0.066, 0.028, 0.38],
      [0.068, -0.014, -0.45],
      [-0.004, -0.064, 0.12],
    ] as const) {
      parts.push({
        geometry: dumplingGeo,
        color: "#FFFBEB",
        position: [dx, 0.072, dz],
        rotation: [0.06, rotY, -0.04],
        aoStrength: 0.14,
      });
    }
    parts.push(
      { geometry: garnish, color: "#22C55E", position: [0.012, 0.106, 0.064] },
      { geometry: garnish, color: "#16A34A", position: [-0.032, 0.106, -0.015] },
      { geometry: garnish, color: "#22C55E", position: [0.048, 0.106, 0.052] }
    );
  } else {
    const plate = track(
      createLatheVesselGeometry(
        [
          [0.001, 0.004],
          [0.155, 0.004],
          [0.215, 0.028],
          [0.228, 0.038],
          [0.212, 0.041],
          [0.16, 0.02],
          [0.001, 0.018],
        ],
        20
      )
    );
    const ramekin = track(
      createLatheVesselGeometry(
        [
          [0.001, 0.0],
          [0.034, 0.0],
          [0.045, 0.034],
          [0.039, 0.036],
          [0.001, 0.026],
        ],
        12
      )
    );
    const sauce = track(new THREE.CylinderGeometry(0.037, 0.034, 0.008, 12));
    parts.push(
      { geometry: plate, color: "#FAF3E3", aoStrength: 0.18 },
      { geometry: ramekin, color: "#EFE4CE", position: [0, 0.022, 0.112], aoStrength: 0.18 },
      { geometry: sauce, color: "#DC2626", position: [0, 0.052, 0.112], aoStrength: 0.05 }
    );
    // 3 crispy golden sculpted Juro-silhouette dumplings arranged on plate
    const friedGeo = track(createSculptedJuroPangsitGeometry("#F59E0B", "#B45309", 0.066, 18, 12));
    for (const [dx, dz, rotY] of [
      [-0.074, -0.01, 0.34],
      [0.074, -0.01, -0.38],
      [0.0, -0.076, 0.05],
    ] as const) {
      parts.push({
        geometry: friedGeo,
        color: "#F59E0B",
        position: [dx, 0.022, dz],
        rotation: [0, rotY, 0],
        aoStrength: 0.18,
      });
    }
  }

  const merged = mergeDioramaParts(parts);
  temps.forEach((g) => g.dispose());
  _dishGeoCache.set(method, merged);
  return merged;
}

/**
 * Merged 1-draw-call soft-clay 3D model for each pangsit ingredient with soft contact-AO shadow.
 */
export const IngredientModel3D: React.FC<{
  ingredientKey: string;
  scale?: number;
  showShadow?: boolean;
}> = React.memo(({ ingredientKey, scale = 1, showShadow = true }) => {
  const geo = getCachedIngredientGeometry(ingredientKey);
  const mat = getSharedSoftClayMaterial("matte");
  const shadow = getSharedContactShadowAssets();

  return (
    <group scale={scale}>
      {showShadow && (
        <mesh
          position={[0, 0.002, 0]}
          scale={[0.175, 1, 0.145]}
          geometry={shadow.geometry}
          material={shadow.material}
          dispose={null}
          raycast={NOOP_RAYCAST}
        />
      )}
      <mesh geometry={geo} material={mat} dispose={null} raycast={NOOP_RAYCAST} />
    </group>
  );
});
IngredientModel3D.displayName = "IngredientModel3D";

function buildMergedChoppedIngredientGeometry(key: string): THREE.BufferGeometry {
  const parts: DioramaPartSpec[] = [];
  const tempGeos: THREE.BufferGeometry[] = [];
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    tempGeos.push(g);
    return g;
  };

  // Shallow prep saucer holding the freshly chopped pieces
  const saucer = track(createSoftBoxGeometry(0.24, 0.024, 0.19, 0.01, 2));
  parts.push({ geometry: saucer, color: "#FAF3E3", position: [0, 0.012, 0], aoStrength: 0.16 });

  switch (key) {
    case "crop:scallion": {
      const ring = track(new THREE.TorusGeometry(0.024, 0.009, 6, 12));
      const slots: Array<[number, number, number, number, string]> = [
        [-0.055, 0.032, 0.028, 0.2, "#22C55E"],
        [-0.01, 0.032, 0.036, -0.15, "#16A34A"],
        [0.042, 0.032, 0.024, 0.35, "#22C55E"],
        [-0.042, 0.034, -0.028, -0.25, "#ECFDF5"],
        [0.008, 0.034, -0.032, 0.18, "#4ADE80"],
        [0.052, 0.032, -0.024, -0.3, "#16A34A"],
        [-0.02, 0.052, 0.004, 0.4, "#4ADE80"],
        [0.024, 0.054, -0.004, -0.35, "#22C55E"],
        [0.0, 0.068, 0.01, 0.12, "#86EFAC"],
      ];
      for (const [x, y, z, r, col] of slots) {
        parts.push({
          geometry: ring,
          color: col,
          position: [x, y, z],
          rotation: [Math.PI * 0.5 + r * 0.4, r, r * 0.3],
          aoStrength: 0.14,
        });
      }
      break;
    }

    case "crop:carrot": {
      const coin = track(new THREE.CylinderGeometry(0.032, 0.032, 0.018, 12));
      const core = track(new THREE.CylinderGeometry(0.015, 0.015, 0.02, 10));
      const slots: Array<[number, number, number, number]> = [
        [-0.056, 0.034, 0.026, 0.18],
        [-0.004, 0.034, 0.034, -0.12],
        [0.048, 0.034, 0.022, 0.25],
        [-0.036, 0.034, -0.03, -0.22],
        [0.024, 0.034, -0.032, 0.15],
        [-0.014, 0.052, 0.002, 0.28],
        [0.028, 0.052, 0.008, -0.24],
      ];
      for (const [x, y, z, tilt] of slots) {
        parts.push(
          {
            geometry: coin,
            color: "#F97316",
            position: [x, y, z],
            rotation: [tilt, tilt * 1.4, tilt * 0.5],
            aoStrength: 0.16,
          },
          {
            geometry: core,
            color: "#FDBA74",
            position: [x, y + 0.001, z],
            rotation: [tilt, tilt * 1.4, tilt * 0.5],
            aoStrength: 0.06,
          }
        );
      }
      break;
    }

    case "crop:garlic": {
      const mince = track(createSoftBoxGeometry(0.032, 0.022, 0.028, 0.008, 1));
      const slice = track(new THREE.CylinderGeometry(0.028, 0.028, 0.012, 10));
      const slots: Array<[number, number, number, number, string]> = [
        [-0.056, 0.034, 0.026, 0.3, "#FFFBEB"],
        [-0.012, 0.034, 0.032, -0.2, "#F5EFE6"],
        [0.042, 0.034, 0.022, 0.4, "#FEF3C7"],
        [-0.038, 0.034, -0.028, -0.35, "#FFFBEB"],
        [0.018, 0.034, -0.03, 0.25, "#F5EFE6"],
        [-0.018, 0.054, 0.004, 0.5, "#FFFDF7"],
        [0.024, 0.052, -0.006, -0.4, "#FEF3C7"],
      ];
      for (const [x, y, z, r, col] of slots) {
        parts.push({
          geometry: Math.abs(r) > 0.32 ? slice : mince,
          color: col,
          position: [x, y, z],
          rotation: [r * 0.3, r * 1.6, r * 0.2],
          aoStrength: 0.14,
        });
      }
      break;
    }

    case "crop:cabbage": {
      const strip = track(createSoftBoxGeometry(0.088, 0.016, 0.028, 0.006, 1));
      const slots: Array<[number, number, number, number, string]> = [
        [-0.038, 0.032, 0.03, 0.25, "#86EFAC"],
        [0.034, 0.032, 0.028, -0.3, "#ECFDF5"],
        [-0.042, 0.032, -0.026, -0.2, "#BBF7D0"],
        [0.036, 0.032, -0.028, 0.32, "#4ADE80"],
        [-0.012, 0.048, 0.006, 0.55, "#DCFCE7"],
        [0.022, 0.05, -0.004, -0.48, "#86EFAC"],
        [0.0, 0.064, 0.002, 0.12, "#BBF7D0"],
      ];
      for (const [x, y, z, r, col] of slots) {
        parts.push({
          geometry: strip,
          color: col,
          position: [x, y, z],
          rotation: [r * 0.15, r, r * 0.2],
          aoStrength: 0.14,
        });
      }
      break;
    }

    case "crop:ginger": {
      const coin = track(new THREE.CylinderGeometry(0.031, 0.033, 0.015, 11));
      const slots: Array<[number, number, number, number, string]> = [
        [-0.052, 0.033, 0.024, 0.2, "#FDE68A"],
        [-0.002, 0.033, 0.032, -0.18, "#E5B869"],
        [0.05, 0.033, 0.02, 0.26, "#FDE68A"],
        [-0.032, 0.033, -0.03, -0.22, "#D99B52"],
        [0.028, 0.033, -0.028, 0.16, "#E5B869"],
        [-0.008, 0.05, 0.004, 0.32, "#FEF3C7"],
        [0.026, 0.05, -0.002, -0.28, "#E5B869"],
      ];
      for (const [x, y, z, r, col] of slots) {
        parts.push({
          geometry: coin,
          color: col,
          position: [x, y, z],
          rotation: [r * 0.35, r * 1.2, r * 0.3],
          aoStrength: 0.16,
        });
      }
      break;
    }

    case "crop:chili": {
      const ring = track(new THREE.TorusGeometry(0.022, 0.0085, 6, 12));
      const seed = track(new THREE.SphereGeometry(0.006, 5, 4));
      const slots: Array<[number, number, number, number, string]> = [
        [-0.054, 0.032, 0.024, 0.22, "#DC2626"],
        [-0.006, 0.032, 0.032, -0.16, "#EF4444"],
        [0.046, 0.032, 0.022, 0.3, "#B91C1C"],
        [-0.036, 0.032, -0.028, -0.28, "#DC2626"],
        [0.022, 0.032, -0.03, 0.2, "#EF4444"],
        [-0.012, 0.05, 0.004, 0.36, "#DC2626"],
        [0.026, 0.05, -0.004, -0.32, "#EF4444"],
      ];
      for (const [x, y, z, r, col] of slots) {
        parts.push(
          {
            geometry: ring,
            color: col,
            position: [x, y, z],
            rotation: [Math.PI * 0.5 + r * 0.35, r, r * 0.2],
            aoStrength: 0.15,
          },
          {
            geometry: seed,
            color: "#FEF08A",
            position: [x, y + 0.004, z],
            aoStrength: 0.04,
          }
        );
      }
      break;
    }

    case "fish:any": {
      const filletCube = track(createSoftBoxGeometry(0.056, 0.032, 0.042, 0.012, 2));
      const skinStrip = track(createSoftBoxGeometry(0.054, 0.008, 0.04, 0.004, 1));
      const slots: Array<[number, number, number, number, string]> = [
        [-0.054, 0.038, 0.026, 0.2, "#FDE8E8"],
        [0.004, 0.038, 0.03, -0.15, "#FCE7F3"],
        [0.054, 0.038, 0.022, 0.28, "#FDE8E8"],
        [-0.034, 0.038, -0.03, -0.25, "#FFF1F2"],
        [0.028, 0.038, -0.028, 0.18, "#FDE8E8"],
        [-0.01, 0.064, 0.002, 0.35, "#FFF1F2"],
        [0.024, 0.062, -0.004, -0.28, "#FDE8E8"],
      ];
      for (const [x, y, z, r, col] of slots) {
        parts.push(
          {
            geometry: filletCube,
            color: col,
            position: [x, y, z],
            rotation: [0, r, 0],
            aoStrength: 0.15,
          },
          {
            geometry: skinStrip,
            color: "#38BDF8",
            position: [x, y - 0.016, z],
            rotation: [0, r, 0],
            aoStrength: 0.12,
          }
        );
      }
      break;
    }

    default: {
      const cube = track(createSoftBoxGeometry(0.04, 0.028, 0.04, 0.01, 1));
      for (const [x, y, z] of [
        [-0.04, 0.036, 0.02],
        [0.03, 0.036, 0.02],
        [0, 0.036, -0.03],
        [0, 0.058, 0],
      ] as const) {
        parts.push({ geometry: cube, color: "#E2E8F0", position: [x, y, z], aoStrength: 0.16 });
      }
      break;
    }
  }

  const merged = mergeDioramaParts(parts);
  tempGeos.forEach((g) => g.dispose());
  return merged;
}

function getCachedChoppedIngredientGeometry(key: string): THREE.BufferGeometry {
  const hit = _choppedIngredientGeoCache.get(key);
  if (hit) return hit;
  const built = buildMergedChoppedIngredientGeometry(key);
  _choppedIngredientGeoCache.set(key, built);
  return built;
}

/**
 * Merged 1-draw-call soft-clay 3D model representing freshly chopped ingredient pieces
 * (slices, rings, dice, or fish fillets) held by Juro after chopping on the board.
 */
export const ChoppedIngredientModel3D: React.FC<{
  ingredientKey: string;
  scale?: number;
}> = React.memo(({ ingredientKey, scale = 1 }) => {
  const geo = getCachedChoppedIngredientGeometry(ingredientKey);
  const mat = getSharedSoftClayMaterial("matte");

  return (
    <group scale={scale}>
      <mesh geometry={geo} material={mat} dispose={null} raycast={NOOP_RAYCAST} />
    </group>
  );
});
ChoppedIngredientModel3D.displayName = "ChoppedIngredientModel3D";

/**
 * Plump crescent soft-clay 3D Pangsit dumpling model (1 single draw call).
 */
export const PleatedPangsit3D: React.FC<{
  color?: string;
  crestColor?: string;
  scale?: number;
  materialRef?: React.RefObject<THREE.MeshStandardMaterial | null>;
}> = React.memo(({ color = "#FEF3C7", crestColor = "#FDE68A", scale = 1, materialRef }) => {
  const geo = getCachedPangsitGeometry(
    materialRef ? "#FFFFFF" : color,
    materialRef ? "#F5EFE6" : crestColor
  );
  const sharedMat = getSharedSoftClayMaterial("matte");
  const fryMat = React.useMemo(
    () =>
      materialRef
        ? new THREE.MeshStandardMaterial({ vertexColors: true, color, roughness: 0.55 })
        : null,
    [materialRef, color]
  );

  React.useEffect(() => {
    if (!materialRef || !fryMat) return;
    materialRef.current = fryMat;
    return () => {
      if (materialRef.current === fryMat) {
        materialRef.current = null;
      }
      fryMat.dispose();
    };
  }, [materialRef, fryMat]);

  if (materialRef && fryMat) {
    return (
      <group scale={scale}>
        <mesh geometry={geo} material={fryMat} dispose={null} raycast={NOOP_RAYCAST} />
      </group>
    );
  }

  return (
    <group scale={scale}>
      <mesh geometry={geo} material={sharedMat} dispose={null} raycast={NOOP_RAYCAST} />
    </group>
  );
});
PleatedPangsit3D.displayName = "PleatedPangsit3D";

/**
 * Merged 1-draw-call steaming soft-clay Pangsit bowl or crispy golden plate.
 */
export const CookedPangsitDish3D: React.FC<{
  method: PangsitCookMethod;
  scale?: number;
}> = React.memo(({ method, scale = 1 }) => {
  const geo = getCachedCookedDishGeometry(method);
  const mat = getSharedSoftClayMaterial("ceramic");

  return (
    <SoftClayGltfModel
      assetId={method === "boil" ? "pangsit-bowl" : "pangsit-plate"}
      scale={scale}
      normalizeGroundY={false}
      fallback={<mesh geometry={geo} material={mat} dispose={null} raycast={NOOP_RAYCAST} />}
    />
  );
});
CookedPangsitDish3D.displayName = "CookedPangsitDish3D";

/**
 * Merged 1-draw-call soft-clay dumpling wrapper & minced filling progression (steps 0..2).
 */
export const WrappingDoughStage3D: React.FC<{
  hasFilling: boolean;
  foldStep: 0 | 1 | 2;
  scale?: number;
}> = React.memo(({ hasFilling, foldStep, scale = 1 }) => {
  const geo = getCachedWrapStageGeo(hasFilling, foldStep);
  const mat = getSharedSoftClayMaterial("matte");

  return (
    <group scale={scale}>
      <mesh geometry={geo} material={mat} dispose={null} raycast={NOOP_RAYCAST} />
    </group>
  );
});
WrappingDoughStage3D.displayName = "WrappingDoughStage3D";

/**
 * Merged 1-draw-call carved wooden spoon cradling a textured scoop of pangsit filling.
 */
export const HeldFillingSpoon3D: React.FC<{ scale?: number }> = React.memo(({ scale = 1 }) => {
  const geo = getCachedHeldFillingSpoonGeo();
  const mat = getSharedSoftClayMaterial("matte");

  return (
    <group scale={scale}>
      <mesh geometry={geo} material={mat} dispose={null} raycast={NOOP_RAYCAST} />
    </group>
  );
});
HeldFillingSpoon3D.displayName = "HeldFillingSpoon3D";
