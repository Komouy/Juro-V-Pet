import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export interface DioramaPartSpec {
  geometry: THREE.BufferGeometry;
  color: string;
  /** Vertical bottom-up ambient occlusion darkening factor (0..0.45). Default 0.17. */
  aoStrength?: number;
  /** Subtle warm top-light lift factor (0..0.2). Default 0.06. */
  topHighlight?: number;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: [number, number, number];
}

const _tmpColor = new THREE.Color();
const _warmShadowTint = new THREE.Color("#2A1508");
const _warmSunTint = new THREE.Color("#FFFDF5");
const _partColor = new THREE.Color();
const _mat4 = new THREE.Matrix4();
const _posVec = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scaleVec = new THREE.Vector3();

/**
 * Soft bevelled box replacing razor-sharp 90-degree BoxGeometry primitives.
 * Uses 2 bevel segments by default to stay ultra-lightweight on mobile GPUs.
 */
export function createSoftBoxGeometry(
  width: number,
  height: number,
  depth: number,
  radius?: number,
  segments = 2
): THREE.BufferGeometry {
  const minDim = Math.min(width, height, depth);
  const safeRadius = Math.min(radius ?? minDim * 0.22, minDim * 0.46);
  return new RoundedBoxGeometry(width, height, depth, Math.max(1, segments), safeRadius);
}

/**
 * Smooth lathed ceramic/metal/wood vessel from 2D [radius, y] profile points.
 * Replaces stacked cylinders + torus rims with a single continuous organic mesh.
 */
export function createLatheVesselGeometry(
  profile: ReadonlyArray<readonly [number, number]>,
   radialSegments = 16
): THREE.BufferGeometry {
  const pts = profile.map(([r, y]) => new THREE.Vector2(Math.max(0.0001, r), y));
  const geo = new THREE.LatheGeometry(pts, radialSegments);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Tapered organic capsule/sleeve geometry with soft rounded end-caps.
 * Eliminates stiff straight-pipe limbs on Juro's chef sleeves and human characters.
 */
export function createTaperedLimbGeometry(
  topRadius: number,
  bottomRadius: number,
  length: number,
  radialSegments = 14
): THREE.BufferGeometry {
  const half = length * 0.5;
  const profile: Array<[number, number]> = [
    [0.0001, -half - bottomRadius * 0.55],
    [bottomRadius * 0.68, -half - bottomRadius * 0.36],
    [bottomRadius, -half],
    [(bottomRadius + topRadius) * 0.52, 0],
    [topRadius, half],
    [topRadius * 0.68, half + topRadius * 0.36],
    [0.0001, half + topRadius * 0.55],
  ];
  return createLatheVesselGeometry(profile, radialSegments);
}

/**
 * Bakes smooth vertical warm ambient-occlusion & top-light gradient into vertex colors,
 * stripping UV/extra attributes so geometries of different primitive types merge cleanly.
 */
export function prepareColoredPartGeometry(spec: DioramaPartSpec): THREE.BufferGeometry {
  const nonIndexed = spec.geometry.index
    ? spec.geometry.toNonIndexed()
    : spec.geometry.clone();

  if (spec.position || spec.rotation || spec.scale) {
    _posVec.set(...(spec.position ?? [0, 0, 0]));
    _euler.set(...(spec.rotation ?? [0, 0, 0]));
    _quat.setFromEuler(_euler);
    _scaleVec.set(...(spec.scale ?? [1, 1, 1]));
    _mat4.compose(_posVec, _quat, _scaleVec);
    nonIndexed.applyMatrix4(_mat4);
  }

  if (!nonIndexed.getAttribute("normal")) {
    nonIndexed.computeVertexNormals();
  }

  // Keep only position + normal before adding color so mergeGeometries never mismatches attributes
  for (const attrName of Object.keys(nonIndexed.attributes)) {
    if (attrName !== "position" && attrName !== "normal") {
      nonIndexed.deleteAttribute(attrName);
    }
  }

  const pos = nonIndexed.getAttribute("position");
  nonIndexed.computeBoundingBox();
  const bbox = nonIndexed.boundingBox;
  const minY = bbox ? bbox.min.y : 0;
  const spanY = Math.max(0.001, (bbox ? bbox.max.y : 1) - minY);

  const ao = spec.aoStrength ?? 0.17;
  const highlight = spec.topHighlight ?? 0.06;
  _partColor.set(spec.color);

  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i += 1) {
    const y = pos.getY(i);
    const t = Math.max(0, Math.min(1, (y - minY) / spanY));
    _tmpColor.copy(_partColor);
    if (t < 0.45 && ao > 0) {
      const shadowFactor = ((0.45 - t) / 0.45) * ao;
      _tmpColor.lerp(_warmShadowTint, shadowFactor);
    } else if (t > 0.6 && highlight > 0) {
      const sunFactor = ((t - 0.6) / 0.4) * highlight;
      _tmpColor.lerp(_warmSunTint, sunFactor);
    }
    colors[i * 3] = _tmpColor.r;
    colors[i * 3 + 1] = _tmpColor.g;
    colors[i * 3 + 2] = _tmpColor.b;
  }

  nonIndexed.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return nonIndexed;
}

/**
 * Merges multiple colored soft-diorama parts into a SINGLE BufferGeometry (1 draw call!).
 * Disposes temporary transformed part clones automatically.
 */
export function mergeDioramaParts(parts: readonly DioramaPartSpec[]): THREE.BufferGeometry {
  if (parts.length === 0) {
    return new THREE.BufferGeometry();
  }
  const prepared = parts.map((p) => prepareColoredPartGeometry(p));
  const merged = mergeGeometries(prepared, false);
  for (const g of prepared) {
    g.dispose();
  }
  if (!merged) {
    return prepareColoredPartGeometry(parts[0]);
  }
  merged.computeBoundingSphere();
  return merged;
}

export type SoftClayFinish = "matte" | "ceramic" | "metal" | "emissiveWarm";

const _sharedMaterials = new Map<SoftClayFinish, THREE.Material>();
let _sharedClayGrainTex: THREE.CanvasTexture | null | undefined;

/**
 * Generates a subtle 128x128 procedural clay/wood tactile grain bump texture once.
 * Gives soft-clay surfaces a cozy matte hand-sculpted feel with zero network fetch.
 */
export function getSharedClayGrainTexture(): THREE.CanvasTexture | null {
  if (_sharedClayGrainTex !== undefined) return _sharedClayGrainTex;
  if (typeof document === "undefined") {
    _sharedClayGrainTex = null;
    return null;
  }
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (!ctx || typeof ctx.createImageData !== "function") {
    _sharedClayGrainTex = null;
    return null;
  }
  const img = ctx.createImageData(128, 128);
  const data = img.data;
  let seed = 1337;
  for (let i = 0; i < data.length; i += 4) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const n = 114 + ((seed >>> 24) & 31); // subtle 114..145 tactile grain
    data[i] = n;
    data[i + 1] = n;
    data[i + 2] = n;
    data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  _sharedClayGrainTex = tex;
  return tex;
}

/**
 * Global singleton Soft Clay materials using vertex colors.
 * Allows dozens of multi-color props to share a single WebGL material program!
 */
export function getSharedSoftClayMaterial(finish: SoftClayFinish = "matte"): THREE.Material {
  const existing = _sharedMaterials.get(finish);
  if (existing) return existing;

  const grainTex = finish === "matte" ? getSharedClayGrainTexture() : null;

  let mat: THREE.Material;
  if (finish === "ceramic") {
    mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.44,
      metalness: 0.04,
    });
  } else if (finish === "metal") {
    mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.38,
      metalness: 0.36,
    });
  } else if (finish === "emissiveWarm") {
    mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      emissive: new THREE.Color("#F59E0B"),
      emissiveIntensity: 0.38,
      roughness: 0.35,
    });
  } else {
    mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.9,
      metalness: 0.0,
      ...(grainTex ? { bumpMap: grainTex, bumpScale: 0.015 } : {}),
    });
  }

  _sharedMaterials.set(finish, mat);
  return mat;
}

let _contactShadowGeo: THREE.CircleGeometry | null = null;
let _contactShadowMat: THREE.MeshBasicMaterial | null = null;

function createSoftShadowCanvasTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  // In headless test environments where createRadialGradient may be mocked or missing
  if (typeof ctx.createRadialGradient !== "function") return null;

  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 31);
  if (!grad || typeof grad.addColorStop !== "function") return null;
  grad.addColorStop(0.0, "rgba(42, 21, 8, 0.38)");
  grad.addColorStop(0.55, "rgba(42, 21, 8, 0.18)");
  grad.addColorStop(1.0, "rgba(42, 21, 8, 0.0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Zero-cost soft radial contact-AO shadow geometry & material.
 * Grounds 3D props and characters cleanly onto counters/floors without expensive real-time shadow maps.
 */
export function getSharedContactShadowAssets(): {
  geometry: THREE.CircleGeometry;
  material: THREE.MeshBasicMaterial;
} {
  if (!_contactShadowGeo) {
    _contactShadowGeo = new THREE.CircleGeometry(1, 18);
    _contactShadowGeo.rotateX(-Math.PI / 2);
  }
  if (!_contactShadowMat) {
    const tex = createSoftShadowCanvasTexture();
    _contactShadowMat = new THREE.MeshBasicMaterial({
      ...(tex ? { map: tex } : { color: "#2A1508" }),
      transparent: true,
      opacity: tex ? 0.92 : 0.18,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
  }
  return { geometry: _contactShadowGeo, material: _contactShadowMat };
}
