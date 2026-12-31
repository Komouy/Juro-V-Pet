import * as THREE from "three";
import { disableRaycast, type WorldBuildContext } from "../worldBuilderTypes";

export interface LandmarkLightingHelpers {
  createGroundLightPool: (
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    baseOpacity?: number,
    isCafe?: boolean
  ) => void;
  createBulbHalo: (
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    scale?: number
  ) => void;
  createLantern: (
    x: number,
    y: number,
    z: number,
    withLight?: boolean,
    lightPriority?: number
  ) => THREE.Group;
  attachPrioritizedPointLights: () => void;
}

/**
 * Shared warm ground light pools, bulb halos, street lanterns, and GPU point-light
 * budget prioritization used across all valley landmark builders.
 */
export function createLandmarkLightingHelpers(ctx: WorldBuildContext): LandmarkLightingHelpers {
  const {
    rootGroup,
    maxPointLights,
    trackGeo,
    trackMat,
    trackTex,
    woodMat,
    darkIronMat,
    bulbMat,
    lanternLights,
    lanternBulbs,
    lanternGlows,
    lightCandidates,
    registerPointLight,
  } = ctx;

  const createRadialGlowTexture = (inner: string, mid: string): THREE.CanvasTexture | null => {
    if (typeof document === "undefined") return null;
    const size = 128;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const gCtx = canvas.getContext("2d");
    if (!gCtx) return null;
    const half = size / 2;
    const grad = gCtx.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0.0, inner);
    grad.addColorStop(0.35, mid);
    grad.addColorStop(1.0, "rgba(255, 178, 72, 0)");
    gCtx.fillStyle = grad;
    gCtx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return trackTex(tex);
  };

  const groundPoolTex = createRadialGlowTexture(
    "rgba(255, 224, 148, 0.92)",
    "rgba(255, 186, 82, 0.44)"
  );
  const bulbHaloTex = createRadialGlowTexture(
    "rgba(255, 245, 204, 1.0)",
    "rgba(255, 198, 92, 0.52)"
  );
  const sharedGroundPoolGeo = trackGeo(new THREE.CircleGeometry(4.8, 24));
  const sharedCafePoolGeo = trackGeo(new THREE.CircleGeometry(6.2, 24));
  const groundPoolMatCache = new Map<string, THREE.MeshBasicMaterial>();
  let sharedBulbHaloMat: THREE.SpriteMaterial | null = null;

  const createGroundLightPool = (
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    baseOpacity = 0.36,
    isCafe = false
  ) => {
    if (!groundPoolTex) return;
    const matKey = `${baseOpacity.toFixed(2)}|${isCafe ? 1 : 0}`;
    let mat = groundPoolMatCache.get(matKey);
    if (!mat) {
      mat = trackMat(
        new THREE.MeshBasicMaterial({
          map: groundPoolTex,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -1,
        })
      );
      groundPoolMatCache.set(matKey, mat);
    }
    const pool = new THREE.Mesh(isCafe ? sharedCafePoolGeo : sharedGroundPoolGeo, mat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(x, y, z);
    pool.userData = { baseOpacity };
    pool.visible = false;
    disableRaycast(pool);
    parent.add(pool);
    lanternGlows.push(pool);
  };

  const createBulbHalo = (parent: THREE.Object3D, x: number, y: number, z: number, scale = 1.65) => {
    if (!bulbHaloTex) return;
    if (!sharedBulbHaloMat) {
      sharedBulbHaloMat = trackMat(
        new THREE.SpriteMaterial({
          map: bulbHaloTex,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
    }
    const sprite = new THREE.Sprite(sharedBulbHaloMat);
    sprite.position.set(x, y, z);
    sprite.scale.set(scale, scale, 1);
    sprite.userData = { baseOpacity: 0.72 };
    sprite.visible = false;
    disableRaycast(sprite);
    parent.add(sprite);
    lanternGlows.push(sprite);
  };

  const lanternPostGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 2.2, 7));
  const lanternArmGeo = trackGeo(new THREE.BoxGeometry(0.5, 0.1, 0.1));
  const lanternCapGeo = trackGeo(new THREE.ConeGeometry(0.22, 0.18, 6));
  const lanternBulbGeo = trackGeo(new THREE.SphereGeometry(0.15, 8, 6));

  const createLantern = (
    x: number,
    y: number,
    z: number,
    withLight = true,
    lightPriority = 5
  ): THREE.Group => {
    const g = new THREE.Group();
    g.position.set(x, y, z);

    const post = new THREE.Mesh(lanternPostGeo, woodMat);
    post.position.y = 1.1;
    g.add(post);

    const arm = new THREE.Mesh(lanternArmGeo, darkIronMat);
    arm.position.set(0.22, 2.12, 0);
    g.add(arm);

    const cap = new THREE.Mesh(lanternCapGeo, darkIronMat);
    cap.position.set(0.44, 2.02, 0);
    g.add(cap);

    const bulb = new THREE.Mesh(lanternBulbGeo, bulbMat);
    bulb.position.set(0.44, 1.82, 0);
    g.add(bulb);
    lanternBulbs.push(bulb);

    createBulbHalo(g, 0.44, 1.82, 0, 1.85);
    createGroundLightPool(g, 0.44, 0.08, 0, 0.4);

    if (withLight) {
      registerPointLight(lightPriority, g, "#ffc86e", 1.35, 20, 1.25, 0.44, 1.8, 0);
    }

    disableRaycast(g);
    rootGroup.add(g);
    return g;
  };

  const attachPrioritizedPointLights = () => {
    lightCandidates.sort((a, b) => a.priority - b.priority);
    for (let i = 0; i < Math.min(maxPointLights, lightCandidates.length); i++) {
      const { parent, light } = lightCandidates[i];
      parent.add(light);
      lanternLights.push(light);
    }
  };

  return {
    createGroundLightPool,
    createBulbHalo,
    createLantern,
    attachPrioritizedPointLights,
  };
}
