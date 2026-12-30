import * as THREE from "three";
import type { PixelTextureSet } from "./pixelTextures";

export interface AnimatedKoi {
  group: THREE.Group;
  tail: THREE.Object3D;
  body?: THREE.Object3D;
  leftFin?: THREE.Object3D;
  rightFin?: THREE.Object3D;
  centerX: number;
  centerZ: number;
  radiusX: number;
  radiusZ: number;
  /** Optional diagonal axis rotation (radians) for elongated river/canal patrol loops. */
  pathRotation?: number;
  /** Optional lateral sinusoidal meander amplitude perpendicular to path. */
  meanderAmp?: number;
  baseY: number;
  speed: number;
  phase: number;
  scale?: number;
  isDuck?: boolean;
}

export interface RainSystem {
  mesh: THREE.InstancedMesh;
  count: number;
  positions: Float32Array;
  speeds: Float32Array;
  ripples: THREE.Mesh[];
  ripplePhases: Float32Array;
}

export const NOOP_RAYCAST = (): void => {};

export function disableRaycast(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    child.raycast = NOOP_RAYCAST;
  });
}

export interface WaterfallMistPuff {
  baseX: number;
  baseY: number;
  baseZ: number;
  baseScale: number;
  phase: number;
  speed: number;
  isBase: boolean;
}

export interface WaterfallSystem {
  group: THREE.Group;
  mistPuffs: WaterfallMistPuff[];
}

export interface BuiltWorld {
  rootGroup: THREE.Group;
  terrainMesh: THREE.Mesh;
  waterMesh: THREE.Mesh;
  waterfall: WaterfallSystem;
  kois: AnimatedKoi[];
  lanternLights: THREE.PointLight[];
  lanternBulbs: THREE.Mesh[];
  lanternGlows: THREE.Object3D[];
  rain: RainSystem;
  landmarkHitboxes: THREE.Mesh[];
  dispose: () => void;
}

export interface WorldBuildOptions {
  isSoftwareGl?: boolean;
  terrainSegments?: number;
  shadowsEnabled?: boolean;
  maxPointLights?: number;
  rainCount?: number;
  isSnowWorld?: boolean;
  warungLevel?: number;
}

export interface PointLightCandidate {
  priority: number;
  parent: THREE.Object3D;
  light: THREE.PointLight;
}

export interface WorldBuildContext {
  rootGroup: THREE.Group;
  textures: PixelTextureSet;
  shadowsEnabled: boolean;
  maxPointLights: number;
  warungLevel: number;
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  trackMat: <T extends THREE.Material>(m: T) => T;
  trackTex: <T extends THREE.Texture>(t: T) => T;
  getCachedStdMat: (
    color: string,
    roughness?: number,
    metalness?: number,
    emissive?: string,
    emissiveIntensity?: number
  ) => THREE.MeshStandardMaterial;
  getCachedBasicMat: (
    color: string,
    transparent?: boolean,
    opacity?: number
  ) => THREE.MeshBasicMaterial;
  disposeAll: () => void;
  woodMat: THREE.MeshStandardMaterial;
  stoneMat: THREE.MeshStandardMaterial;
  darkIronMat: THREE.MeshStandardMaterial;
  bulbMat: THREE.MeshStandardMaterial;
  curbMat: THREE.MeshStandardMaterial;
  lanternLights: THREE.PointLight[];
  lanternBulbs: THREE.Mesh[];
  lanternGlows: THREE.Object3D[];
  lightCandidates: PointLightCandidate[];
  registerPointLight: (
    priority: number,
    parent: THREE.Object3D,
    color: string,
    intensity: number,
    distance: number,
    decay: number,
    x: number,
    y: number,
    z: number,
    isBedLamp?: boolean
  ) => void;
}

export function createWorldBuildContext(
  scene: THREE.Group,
  textures: PixelTextureSet,
  shadowsEnabled: boolean,
  maxPointLights: number,
  warungLevel = 1
): WorldBuildContext {
  const disposables: Array<{ dispose: () => void }> = [];
  const stdMatCache = new Map<string, THREE.MeshStandardMaterial>();
  const basicMatCache = new Map<string, THREE.MeshBasicMaterial>();
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    disposables.push(t);
    return t;
  };
  const getCachedStdMat = (
    color: string,
    roughness = 0.8,
    metalness = 0,
    emissive?: string,
    emissiveIntensity = 0
  ): THREE.MeshStandardMaterial => {
    const key = `${color}|${roughness}|${metalness}|${emissive ?? ""}|${emissiveIntensity}`;
    const existing = stdMatCache.get(key);
    if (existing) return existing;
    const mat = trackMat(
      new THREE.MeshStandardMaterial({
        color,
        roughness,
        metalness,
        ...(emissive ? { emissive, emissiveIntensity } : {}),
      })
    );
    stdMatCache.set(key, mat);
    return mat;
  };
  const getCachedBasicMat = (
    color: string,
    transparent = false,
    opacity = 1
  ): THREE.MeshBasicMaterial => {
    const key = `${color}|${transparent ? 1 : 0}|${opacity}`;
    const existing = basicMatCache.get(key);
    if (existing) return existing;
    const mat = trackMat(
      new THREE.MeshBasicMaterial({
        color,
        transparent,
        opacity,
      })
    );
    basicMatCache.set(key, mat);
    return mat;
  };

  const rootGroup = new THREE.Group();
  scene.add(rootGroup);

  const woodMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.woodPlank,
      roughness: 0.82,
      metalness: 0.02,
    })
  );
  const stoneMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.sandstoneTile,
      color: "#f2e3c2",
      roughness: 0.85,
    })
  );
  const darkIronMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: "#4c5866",
      roughness: 0.48,
      metalness: 0.55,
    })
  );
  const bulbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: "#ffebb3",
      emissive: "#ffb84d",
      emissiveIntensity: 1.1,
      roughness: 0.25,
    })
  );
  const curbMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.stoneBrick,
      color: "#b8a084",
      roughness: 0.88,
    })
  );

  const lanternLights: THREE.PointLight[] = [];
  const lanternBulbs: THREE.Mesh[] = [];
  const lanternGlows: THREE.Object3D[] = [];
  const lightCandidates: PointLightCandidate[] = [];

  const registerPointLight = (
    priority: number,
    parent: THREE.Object3D,
    color: string,
    intensity: number,
    distance: number,
    decay: number,
    x: number,
    y: number,
    z: number,
    isBedLamp = false
  ) => {
    const pt = new THREE.PointLight(color, intensity, distance, decay);
    pt.position.set(x, y, z);
    pt.userData = { isBedLamp };
    lightCandidates.push({ priority, parent, light: pt });
  };

  return {
    rootGroup,
    textures,
    shadowsEnabled,
    maxPointLights,
    warungLevel,
    trackGeo,
    trackMat,
    trackTex,
    getCachedStdMat,
    getCachedBasicMat,
    disposeAll: () => {
      rootGroup.traverse((obj) => {
        if (obj instanceof THREE.InstancedMesh) {
          obj.dispose();
        }
      });
      for (const d of disposables) {
        d.dispose();
      }
      disposables.length = 0;
      stdMatCache.clear();
      basicMatCache.clear();
      rootGroup.clear();
    },
    woodMat,
    stoneMat,
    darkIronMat,
    bulbMat,
    curbMat,
    lanternLights,
    lanternBulbs,
    lanternGlows,
    lightCandidates,
    registerPointLight,
  };
}
