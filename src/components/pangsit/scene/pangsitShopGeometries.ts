import * as THREE from "three";
import type { PangsitShopLevel } from "../../../data/pangsitUpgradeCatalog";
import {
  createLatheVesselGeometry,
  createSoftBoxGeometry,
  createTaperedLimbGeometry,
  mergeDioramaParts,
  type DioramaPartSpec,
} from "../../../engine/world/softDioramaKit";
import type { SharedHumanAssets } from "./pangsitSceneTypes";

export function createSharedHumanAssets(): SharedHumanAssets {
  return {
    headGeo: new THREE.SphereGeometry(0.245, 16, 13),
    hairCrownGeo: new THREE.SphereGeometry(0.258, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
    hairBangGeo: createSoftBoxGeometry(0.32, 0.09, 0.12, 0.042, 2),
    hairBunGeo: new THREE.SphereGeometry(0.115, 12, 10),
    hairBackGeo: createSoftBoxGeometry(0.42, 0.34, 0.21, 0.08, 2),
    chefToqueRimGeo: new THREE.CylinderGeometry(0.2, 0.19, 0.09, 14),
    chefToquePuffGeo: new THREE.SphereGeometry(0.23, 14, 10),
    torsoGeo: createTaperedLimbGeometry(0.185, 0.26, 0.58, 14),
    collarGeo: new THREE.TorusGeometry(0.165, 0.042, 8, 14),
    armGeo: createTaperedLimbGeometry(0.056, 0.048, 0.22, 10),
    forearmGeo: createTaperedLimbGeometry(0.048, 0.042, 0.19, 10),
    handGeo: new THREE.SphereGeometry(0.052, 10, 8),
    legGeo: createTaperedLimbGeometry(0.072, 0.064, 0.48, 10),
    eyeGeo: new THREE.SphereGeometry(0.029, 9, 7),
    eyeHighlightGeo: new THREE.SphereGeometry(0.011, 6, 6),
    happyEyeGeo: new THREE.TorusGeometry(0.028, 0.0085, 6, 12, Math.PI),
    browGeo: createSoftBoxGeometry(0.068, 0.018, 0.016, 0.007, 1),
    smileMouthGeo: new THREE.TorusGeometry(0.036, 0.0085, 6, 12, Math.PI),
    frownMouthGeo: new THREE.TorusGeometry(0.034, 0.0095, 6, 12, Math.PI),
    flatMouthGeo: createSoftBoxGeometry(0.058, 0.015, 0.014, 0.006, 1),
    blushGeo: new THREE.SphereGeometry(0.038, 8, 6),
    eyeMat: new THREE.MeshBasicMaterial({ color: "#1F1612" }),
    browMat: new THREE.MeshBasicMaterial({ color: "#3B2314" }),
    mouthMat: new THREE.MeshBasicMaterial({ color: "#5C281B" }),
    whiteMat: new THREE.MeshBasicMaterial({ color: "#FFFFFF" }),
    blushMat: new THREE.MeshBasicMaterial({ color: "#F48A8A", transparent: true, opacity: 0.55 }),
    angryBlushMat: new THREE.MeshBasicMaterial({
      color: "#DC2626",
      transparent: true,
      opacity: 0.62,
    }),
    toqueMat: new THREE.MeshStandardMaterial({ color: "#FFFDF9", roughness: 0.65 }),
  };
}

let _sharedHumanAssetsSingleton: SharedHumanAssets | null = null;

export function getSharedHumanAssets(): SharedHumanAssets {
  if (!_sharedHumanAssetsSingleton) {
    _sharedHumanAssetsSingleton = createSharedHumanAssets();
  }
  return _sharedHumanAssetsSingleton;
}

export function disposeSharedHumanAssets(assets: SharedHumanAssets): void {
  assets.headGeo.dispose();
  assets.hairCrownGeo.dispose();
  assets.hairBangGeo.dispose();
  assets.hairBunGeo.dispose();
  assets.hairBackGeo.dispose();
  assets.chefToqueRimGeo.dispose();
  assets.chefToquePuffGeo.dispose();
  assets.torsoGeo.dispose();
  assets.collarGeo.dispose();
  assets.armGeo.dispose();
  assets.forearmGeo.dispose();
  assets.handGeo.dispose();
  assets.legGeo.dispose();
  assets.eyeGeo.dispose();
  assets.eyeHighlightGeo.dispose();
  assets.happyEyeGeo.dispose();
  assets.browGeo.dispose();
  assets.smileMouthGeo.dispose();
  assets.frownMouthGeo.dispose();
  assets.flatMouthGeo.dispose();
  assets.blushGeo.dispose();
  assets.eyeMat.dispose();
  assets.browMat.dispose();
  assets.mouthMat.dispose();
  assets.whiteMat.dispose();
  assets.blushMat.dispose();
  assets.angryBlushMat.dispose();
  assets.toqueMat.dispose();
}

const _shopInteriorCache = new Map<PangsitShopLevel, THREE.BufferGeometry>();
let _recipeBookGeoCache: THREE.BufferGeometry | null = null;
let _mixingBowlVesselCache: THREE.BufferGeometry | null = null;
let _stoveBodyGeoCache: THREE.BufferGeometry | null = null;
let _wokGeoCache: THREE.BufferGeometry | null = null;
const _potGeoCache = new Map<string, THREE.BufferGeometry>();
let _boardStaticGeoCache: THREE.BufferGeometry | null = null;
const _juroSleeveGeoCache: Partial<Record<"left" | "right", THREE.BufferGeometry>> = {};
let _juroChefBodyGeoCache: THREE.BufferGeometry | null = null;
let _chefKnifeGeoCache: THREE.BufferGeometry | null = null;
let _trashBinGeoCache: THREE.BufferGeometry | null = null;
let _invisibleHitboxMatCache: THREE.MeshBasicMaterial | null = null;

/**
 * Merged 1-draw-call soft-clay kitchen trash bin (Tong Sampah) grounded at local y = 0.
 * Replaces the floating 2D cancel button with a tactile diegetic 3D prop on the left side.
 */
export function getCachedTrashBinGeo(): THREE.BufferGeometry {
  if (_trashBinGeoCache) return _trashBinGeoCache;
  const body = createLatheVesselGeometry(
    [
      [0.001, 0.0],
      [0.24, 0.0],
      [0.27, 0.08],
      [0.3, 0.68],
      [0.32, 0.72],
      [0.295, 0.75],
      [0.001, 0.74],
    ],
    16
  );
  const lid = createLatheVesselGeometry(
    [
      [0.001, 0.75],
      [0.315, 0.75],
      [0.315, 0.79],
      [0.26, 0.85],
      [0.12, 0.875],
      [0.001, 0.88],
    ],
    16
  );
  const handle = createSoftBoxGeometry(0.14, 0.042, 0.048, 0.014, 1);
  const pedal = createSoftBoxGeometry(0.14, 0.036, 0.1, 0.01, 1);
  const band = new THREE.TorusGeometry(0.285, 0.016, 6, 16);

  _trashBinGeoCache = mergeDioramaParts([
    { geometry: body, color: "#9E8468", aoStrength: 0.24 },
    { geometry: band, color: "#6B5239", position: [0, 0.14, 0], rotation: [Math.PI / 2, 0, 0], aoStrength: 0.16 },
    { geometry: band, color: "#6B5239", position: [0, 0.66, 0], rotation: [Math.PI / 2, 0, 0], aoStrength: 0.12 },
    { geometry: lid, color: "#7C5F44", aoStrength: 0.18, topHighlight: 0.1 },
    { geometry: handle, color: "#3B2314", position: [0, 0.89, 0], aoStrength: 0.12 },
    { geometry: pedal, color: "#475569", position: [0, 0.03, 0.27], aoStrength: 0.18 },
  ]);
  body.dispose();
  lid.dispose();
  handle.dispose();
  pedal.dispose();
  band.dispose();
  return _trashBinGeoCache;
}
let _customerCarryBowlGeoCache: THREE.BufferGeometry | null = null;
let _tipCoinStackGeoCache: THREE.BufferGeometry | null = null;
const _customerClayMatCache = new Map<string, THREE.MeshLambertMaterial>();

/**
 * Merged 1-draw-call stack of golden Juro coins left on the counter when a customer leaves happy.
 */
export function getCachedTipCoinStackGeo(): THREE.BufferGeometry {
  if (_tipCoinStackGeoCache) return _tipCoinStackGeoCache;
  const coin = new THREE.CylinderGeometry(0.068, 0.068, 0.022, 14);
  const rim = new THREE.TorusGeometry(0.062, 0.008, 6, 14);
  _tipCoinStackGeoCache = mergeDioramaParts([
    { geometry: coin, color: "#F59E0B", position: [0, 0.011, 0], aoStrength: 0.14 },
    { geometry: rim, color: "#FDE047", position: [0, 0.022, 0], rotation: [Math.PI / 2, 0, 0], aoStrength: 0.04 },
    { geometry: coin, color: "#FBBF24", position: [0.008, 0.036, -0.004], aoStrength: 0.1 },
    { geometry: coin, color: "#F59E0B", position: [-0.075, 0.011, 0.055], aoStrength: 0.14 },
    { geometry: coin, color: "#FDE047", position: [0.082, 0.011, 0.038], aoStrength: 0.1 },
  ]);
  coin.dispose();
  rim.dispose();
  return _tipCoinStackGeoCache;
}

/**
 * Merged 1-draw-call soft-clay chef knife (pisau dapur) used for the chopping board animation.
 */
export function getCachedChefKnifeGeo(): THREE.BufferGeometry {
  if (_chefKnifeGeoCache) return _chefKnifeGeoCache;
  const handle = createSoftBoxGeometry(0.18, 0.042, 0.036, 0.015, 2);
  const bolster = createSoftBoxGeometry(0.025, 0.056, 0.04, 0.008, 1);
  const blade = createSoftBoxGeometry(0.28, 0.092, 0.014, 0.005, 1);
  const edge = createSoftBoxGeometry(0.275, 0.016, 0.01, 0.003, 1);
  _chefKnifeGeoCache = mergeDioramaParts([
    { geometry: handle, color: "#7C4520", position: [-0.19, 0.012, 0], aoStrength: 0.22 },
    { geometry: bolster, color: "#94A3B8", position: [-0.092, 0.01, 0], aoStrength: 0.14 },
    { geometry: blade, color: "#E2E8F0", position: [0.055, 0, 0], aoStrength: 0.12, topHighlight: 0.16 },
    { geometry: edge, color: "#F8FAFC", position: [0.055, -0.046, 0], aoStrength: 0.04 },
  ]);
  handle.dispose();
  bolster.dispose();
  blade.dispose();
  edge.dispose();
  return _chefKnifeGeoCache;
}

/** Shared zero-allocation invisible material for all 3D crosshair hitboxes. */
export function getSharedInvisibleHitboxMaterial(): THREE.MeshBasicMaterial {
  if (!_invisibleHitboxMatCache) {
    _invisibleHitboxMatCache = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
  }
  return _invisibleHitboxMatCache;
}

/**
 * Shared Lambert clay material cache for Toko Pangsit customers so spawning or cycling
 * customers never allocates or recompiles PBR shaders on mobile GPUs.
 */
export function getSharedCustomerClayMaterial(color: string): THREE.MeshLambertMaterial {
  let mat = _customerClayMatCache.get(color);
  if (!mat) {
    mat = new THREE.MeshLambertMaterial({ color });
    _customerClayMatCache.set(color, mat);
  }
  return mat;
}

/**
 * Merged 1-draw-call pangsit bowl carried home by happy customers after receiving their order.
 */
export function getCachedCustomerCarryBowlGeo(): THREE.BufferGeometry {
  if (_customerCarryBowlGeoCache) return _customerCarryBowlGeoCache;
  const bowl = new THREE.CylinderGeometry(0.12, 0.075, 0.085, 14);
  const broth = new THREE.CylinderGeometry(0.106, 0.106, 0.015, 14);
  const pangsit = new THREE.SphereGeometry(0.032, 10, 8);
  _customerCarryBowlGeoCache = mergeDioramaParts([
    { geometry: bowl, color: "#FAF3E3", aoStrength: 0.2 },
    { geometry: broth, color: "#D97706", position: [0, 0.036, 0], aoStrength: 0.08 },
    { geometry: pangsit, color: "#FDE68A", position: [-0.035, 0.056, 0.018], scale: [1.15, 0.72, 0.9] },
    { geometry: pangsit, color: "#FEF3C7", position: [0.034, 0.058, 0.01], scale: [1.15, 0.72, 0.9] },
    { geometry: pangsit, color: "#FDE68A", position: [0, 0.06, -0.028], scale: [1.15, 0.72, 0.9] },
  ]);
  bowl.dispose();
  broth.dispose();
  pangsit.dispose();
  return _customerCarryBowlGeoCache;
}

/**
 * Soft-clay humanoid chef body wearing Juro's signature orange apron, dumpling head (no eyebrows),
 * and puffy white chef toque — merged into 1 BufferGeometry (1 draw call).
 */
export function getCachedJuroChefBodyGeo(): THREE.BufferGeometry {
  if (_juroChefBodyGeoCache) return _juroChefBodyGeoCache;
  const temps: THREE.BufferGeometry[] = [];
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    temps.push(g);
    return g;
  };

  const shoe = track(createSoftBoxGeometry(0.16, 0.08, 0.25, 0.03, 2));
  const leg = track(createTaperedLimbGeometry(0.082, 0.072, 0.62, 12));
  const pelvis = track(createSoftBoxGeometry(0.36, 0.16, 0.24, 0.055, 2));
  const torso = track(createTaperedLimbGeometry(0.21, 0.27, 0.68, 14));
  const apronFront = track(createSoftBoxGeometry(0.32, 0.56, 0.05, 0.02, 2));
  const apronStrap = track(createSoftBoxGeometry(0.38, 0.06, 0.26, 0.02, 1));
  const collar = track(new THREE.TorusGeometry(0.175, 0.042, 8, 16));
  const dumplingHead = track(new THREE.SphereGeometry(0.27, 16, 14));
  const dumplingCrest = track(createSoftBoxGeometry(0.24, 0.08, 0.07, 0.032, 2));
  const toqueRim = track(new THREE.CylinderGeometry(0.2, 0.19, 0.11, 16));
  const toquePuff = track(new THREE.SphereGeometry(0.24, 14, 12));

  const built = mergeDioramaParts([
    // Sepatu & celana manusia chef (menapak lantai y = 0)
    { geometry: shoe, color: "#4A2C1D", position: [-0.12, 0.04, -0.04], aoStrength: 0.22 },
    { geometry: shoe, color: "#4A2C1D", position: [0.12, 0.04, -0.04], aoStrength: 0.22 },
    { geometry: leg, color: "#5C3A24", position: [-0.12, 0.38, 0], aoStrength: 0.2 },
    { geometry: leg, color: "#5C3A24", position: [0.12, 0.38, 0], aoStrength: 0.2 },
    { geometry: pelvis, color: "#5C3A24", position: [0, 0.72, 0], aoStrength: 0.18 },
    // Jaket chef putih krem & celemek oranye Juro
    { geometry: torso, color: "#FAF3E3", position: [0, 1.12, 0], aoStrength: 0.15, topHighlight: 0.08 },
    { geometry: apronFront, color: "#E86A17", position: [0, 0.96, -0.15], aoStrength: 0.18 },
    { geometry: apronStrap, color: "#C2410C", position: [0, 1.24, 0], aoStrength: 0.18 },
    { geometry: collar, color: "#E86A17", position: [0, 1.46, 0], rotation: [Math.PI / 2, 0, 0], aoStrength: 0.16 },
    // Kepala pangsit lembut (tanpa alis) + lipatan puncak pangsit
    { geometry: dumplingHead, color: "#FFF3D6", position: [0, 1.72, 0], scale: [1.08, 0.92, 1.02], aoStrength: 0.12, topHighlight: 0.1 },
    { geometry: dumplingCrest, color: "#FCE7B8", position: [0, 1.96, 0], aoStrength: 0.12 },
    // Topi chef putih mengembang
    { geometry: toqueRim, color: "#FFFDF9", position: [0, 2.02, 0], aoStrength: 0.12 },
    { geometry: toquePuff, color: "#FFFFFF", position: [0, 2.2, 0], scale: [1.14, 0.88, 1.08], aoStrength: 0.08, topHighlight: 0.1 },
  ]);

  temps.forEach((g) => g.dispose());
  _juroChefBodyGeoCache = built;
  return built;
}

export function getCachedJuroSleeveGeo(side: "left" | "right"): THREE.BufferGeometry {
  const hit = _juroSleeveGeoCache[side];
  if (hit) return hit;
  const thumbX = side === "left" ? 0.052 : -0.052;
  const paw = new THREE.SphereGeometry(0.068, 16, 13);
  const thumb = new THREE.SphereGeometry(0.032, 11, 9);
  const cuff = new THREE.TorusGeometry(0.058, 0.017, 10, 18);
  const sleeve = createTaperedLimbGeometry(0.056, 0.086, 0.68, 14);
  const built = mergeDioramaParts([
    {
      geometry: paw,
      color: "#F7B267",
      position: [0, -0.012, -0.038],
      scale: [1.08, 0.72, 1.18],
      aoStrength: 0.14,
      topHighlight: 0.08,
    },
    {
      geometry: thumb,
      color: "#F5A855",
      position: [thumbX, 0.004, -0.028],
      scale: [0.95, 0.85, 1.25],
      aoStrength: 0.16,
    },
    {
      geometry: cuff,
      color: "#E86A17",
      position: [0, -0.006, 0.034],
      aoStrength: 0.16,
    },
    {
      geometry: sleeve,
      color: "#FAF3E3",
      position: [0, -0.006, 0.39],
      rotation: [Math.PI / 2, 0, 0],
      aoStrength: 0.14,
    },
  ]);
  paw.dispose();
  thumb.dispose();
  cuff.dispose();
  sleeve.dispose();
  _juroSleeveGeoCache[side] = built;
  return built;
}

export function getCachedRecipeBookGeo(): THREE.BufferGeometry {
  if (_recipeBookGeoCache) return _recipeBookGeoCache;
  const temps: THREE.BufferGeometry[] = [];
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    temps.push(g);
    return g;
  };

  const parts: DioramaPartSpec[] = [
    { geometry: track(createSoftBoxGeometry(0.48, 0.042, 0.28, 0.016, 2)), color: "#7C4A27", position: [0, 0.021, 0.04], aoStrength: 0.22 },
    { geometry: track(createSoftBoxGeometry(0.5, 0.05, 0.04, 0.016, 2)), color: "#5C2D14", position: [0, 0.062, 0.165], aoStrength: 0.2 },
    { geometry: track(createSoftBoxGeometry(0.32, 0.24, 0.036, 0.014, 2)), color: "#6B3418", position: [0, 0.13, -0.095], rotation: [0.22, 0, 0], aoStrength: 0.22 },
  ];

  const tilt = -0.58;
  const cos = Math.cos(tilt);
  const sin = Math.sin(tilt);
  const addTilted = (
    geo: THREE.BufferGeometry,
    color: string,
    lx: number,
    ly: number,
    lz: number,
    extraRotY = 0,
    aoStrength = 0.14
  ) => {
    const wy = 0.245 + ly * cos - lz * sin;
    const wz = 0.045 + ly * sin + lz * cos;
    parts.push({
      geometry: geo,
      color,
      position: [lx, wy, wz],
      rotation: [tilt, extraRotY, 0],
      aoStrength,
    });
  };

  addTilted(track(createSoftBoxGeometry(0.46, 0.34, 0.024, 0.01, 2)), "#6B3418", 0, -0.02, -0.042, 0, 0.2);
  addTilted(track(createSoftBoxGeometry(0.57, 0.39, 0.032, 0.014, 2)), "#7C2D12", 0, 0, -0.015, 0, 0.2);
  addTilted(track(createSoftBoxGeometry(0.044, 0.395, 0.03, 0.012, 2)), "#D98B2B", 0, 0, 0.004, 0, 0.12);

  const pageGeo = track(createSoftBoxGeometry(0.245, 0.345, 0.024, 0.009, 2));
  addTilted(pageGeo, "#FAF3E3", -0.136, 0, 0.016, 0.11, 0.08);
  addTilted(pageGeo, "#FFFDF7", 0.136, 0, 0.016, -0.11, 0.08);

  const titleBar = track(createSoftBoxGeometry(0.16, 0.022, 0.006, 0.002, 1));
  const inkLine = track(createSoftBoxGeometry(0.165, 0.012, 0.006, 0.002, 1));
  const bowlIllus = track(createSoftBoxGeometry(0.12, 0.072, 0.006, 0.003, 1));
  addTilted(titleBar, "#B45309", -0.136, 0.1, 0.03, 0.11, 0.05);
  [0.03, -0.02, -0.07, -0.115].forEach((ly) => {
    addTilted(inkLine, "#6B4B32", -0.136, ly, 0.03, 0.11, 0.05);
  });
  addTilted(bowlIllus, "#F59E0B", 0.136, 0.06, 0.03, -0.11, 0.05);
  [-0.03, -0.075, -0.12].forEach((ly) => {
    addTilted(inkLine, "#6B4B32", 0.136, ly, 0.03, -0.11, 0.05);
  });
  addTilted(track(createSoftBoxGeometry(0.028, 0.11, 0.01, 0.004, 1)), "#DC2626", 0.02, -0.21, 0.024, 0, 0.1);

  _recipeBookGeoCache = mergeDioramaParts(parts);
  temps.forEach((g) => g.dispose());
  return _recipeBookGeoCache;
}

export function getCachedShopInteriorGeo(pangsitLevel: PangsitShopLevel): THREE.BufferGeometry {
  const hit = _shopInteriorCache.get(pangsitLevel);
  if (hit) return hit;

  const counterWood =
    pangsitLevel >= 4 ? "#733A1D" : pangsitLevel >= 3 ? "#8F4F27" : "#A36334";
  const parts: DioramaPartSpec[] = [];
  const temps: THREE.BufferGeometry[] = [];
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    temps.push(g);
    return g;
  };

  parts.push(
    // Lantai kayu hangat, plafon lembut dengan balok kayu soft-clay, & dinding belakang
    { geometry: track(createSoftBoxGeometry(8.4, 0.14, 6.8, 0.04, 1)), color: "#7D4C2A", position: [0, -0.04, 2.2], aoStrength: 0.12 },
    { geometry: track(createSoftBoxGeometry(8.6, 0.24, 6.8, 0.05, 1)), color: "#5A301A", position: [0, 4.02, 2.2], aoStrength: 0.14 },
    { geometry: track(createSoftBoxGeometry(8.2, 0.18, 0.22, 0.045, 2)), color: "#6E3E22", position: [0, 3.84, 0.6], aoStrength: 0.18 },
    { geometry: track(createSoftBoxGeometry(8.2, 0.18, 0.22, 0.045, 2)), color: "#6E3E22", position: [0, 3.84, 2.6], aoStrength: 0.18 },
    { geometry: track(createSoftBoxGeometry(8.2, 0.18, 0.22, 0.045, 2)), color: "#6E3E22", position: [0, 3.84, 4.6], aoStrength: 0.18 },
    { geometry: track(createSoftBoxGeometry(8.4, 4.2, 0.26, 0.04, 1)), color: "#F1E3CE", position: [0, 2.0, 5.55], aoStrength: 0.16 },
    // Wainscoting & rel kayu dinding belakang (menyambung dengan dinding kiri-kanan)
    { geometry: track(createSoftBoxGeometry(8.2, 1.35, 0.14, 0.04, 2)), color: "#7C4A27", position: [0, 0.675, 5.42], aoStrength: 0.2 },
    { geometry: track(createSoftBoxGeometry(8.2, 0.1, 0.16, 0.035, 2)), color: "#5C2D14", position: [0, 1.36, 5.4], aoStrength: 0.18 },
    // Kusen & pintu portal kayu menuju Lembah Juro di tengah dinding belakang
    { geometry: track(createSoftBoxGeometry(0.18, 2.65, 0.22, 0.04, 2)), color: "#5C2D14", position: [-0.88, 1.32, 5.36], aoStrength: 0.22 },
    { geometry: track(createSoftBoxGeometry(0.18, 2.65, 0.22, 0.04, 2)), color: "#5C2D14", position: [0.88, 1.32, 5.36], aoStrength: 0.22 },
    { geometry: track(createSoftBoxGeometry(2.14, 0.22, 0.26, 0.05, 2)), color: "#5C2D14", position: [0, 2.66, 5.35], aoStrength: 0.2 },
    { geometry: track(createSoftBoxGeometry(2.34, 0.14, 0.34, 0.045, 2)), color: "#B84D0D", position: [0, 2.82, 5.32], aoStrength: 0.16, topHighlight: 0.1 },
    // Daun pintu portal kayu dengan gagang kuningan
    { geometry: track(createSoftBoxGeometry(1.56, 2.48, 0.1, 0.03, 2)), color: "#8C522B", position: [0, 1.26, 5.38], aoStrength: 0.18 },
    { geometry: track(createSoftBoxGeometry(1.26, 0.88, 0.12, 0.024, 2)), color: "#73401F", position: [0, 0.66, 5.37], aoStrength: 0.18 },
    { geometry: track(new THREE.SphereGeometry(0.062, 10, 8)), color: "#F5B951", position: [-0.56, 1.22, 5.29], aoStrength: 0.12 },
    // Papan rak bumbu 2 tingkat di sebelah kiri pintu
    { geometry: track(createSoftBoxGeometry(1.85, 0.08, 0.36, 0.03, 2)), color: "#6B3418", position: [-2.45, 1.95, 5.26], aoStrength: 0.2 },
    { geometry: track(createSoftBoxGeometry(1.85, 0.08, 0.36, 0.03, 2)), color: "#6B3418", position: [-2.45, 2.62, 5.26], aoStrength: 0.2 },
    // Bingkai hiasan dinding di sebelah kanan pintu
    { geometry: track(createSoftBoxGeometry(1.18, 0.86, 0.07, 0.025, 2)), color: "#6B3418", position: [2.42, 2.38, 5.39], aoStrength: 0.18 },
    { geometry: track(createSoftBoxGeometry(0.98, 0.66, 0.08, 0.015, 1)), color: "#A7D97C", position: [2.42, 2.38, 5.37], aoStrength: 0.08 },
    { geometry: track(createSoftBoxGeometry(0.98, 0.26, 0.085, 0.012, 1)), color: "#95D5FA", position: [2.42, 2.57, 5.365], aoStrength: 0.04 },
    // Rak gantung kayu & pot tanaman hias sudut kanan belakang
    { geometry: track(createSoftBoxGeometry(1.55, 0.09, 0.1, 0.025, 2)), color: "#5C2D14", position: [2.42, 1.66, 5.36], aoStrength: 0.18 },
    { geometry: track(createTaperedLimbGeometry(0.24, 0.18, 0.42, 12)), color: "#B85A34", position: [3.25, 0.22, 4.98], aoStrength: 0.22 },
    { geometry: track(new THREE.SphereGeometry(0.32, 12, 10)), color: "#4D9A3D", position: [3.25, 0.66, 4.98], scale: [1.05, 1.15, 1.05], aoStrength: 0.16 },
    { geometry: track(new THREE.SphereGeometry(0.22, 10, 8)), color: "#65B74C", position: [3.08, 0.86, 4.94], aoStrength: 0.12 },
    // Kap lampu dinding kiri-kanan kusen pintu portal
    { geometry: track(createTaperedLimbGeometry(0.11, 0.14, 0.08, 10)), color: "#3B2314", position: [-1.22, 2.48, 5.32], aoStrength: 0.15 },
    { geometry: track(createTaperedLimbGeometry(0.11, 0.14, 0.08, 10)), color: "#3B2314", position: [1.22, 2.48, 5.32], aoStrength: 0.15 }
  );

  // Toples bumbu & mangkuk keramik di rak dinding belakang kiri
  const backJar = track(
    createLatheVesselGeometry(
      [
        [0.001, 0],
        [0.095, 0],
        [0.125, 0.06],
        [0.115, 0.2],
        [0.13, 0.23],
        [0.095, 0.24],
        [0.001, 0.22],
      ],
      12
    )
  );
  [
    { x: -3.02, y: 1.99, c: "#E86A17" },
    { x: -2.62, y: 1.99, c: "#F5C242" },
    { x: -2.22, y: 1.99, c: "#FAF3E3" },
    { x: -1.86, y: 1.99, c: "#3B82F6" },
    { x: -2.86, y: 2.66, c: "#D97706" },
    { x: -2.4, y: 2.66, c: "#16A34A" },
    { x: -1.96, y: 2.66, c: "#E14D43" },
  ].forEach((jar) => {
    parts.push({
      geometry: backJar,
      color: jar.c,
      position: [jar.x, jar.y, 5.24],
      aoStrength: 0.16,
    });
  });

  const upperWall = track(createSoftBoxGeometry(0.24, 2.8, 6.8, 0.04, 1));
  const wainscot = track(createSoftBoxGeometry(0.3, 1.35, 6.8, 0.05, 2));
  const rail = track(createSoftBoxGeometry(0.1, 0.1, 6.6, 0.035, 2));
  const shelf = track(createSoftBoxGeometry(0.44, 0.09, 2.6, 0.035, 2));
  const shelfJar = track(
    createLatheVesselGeometry(
      [
        [0.001, 0],
        [0.095, 0],
        [0.135, 0.06],
        [0.125, 0.18],
        [0.14, 0.21],
        [0.11, 0.22],
        [0.001, 0.2],
      ],
      12
    )
  );

  [-4.05, 4.05].forEach((wx) => {
    const inward = wx < 0 ? 1 : -1;
    parts.push(
      { geometry: upperWall, color: "#F1E5D1", position: [wx, 2.65, 2.2], aoStrength: 0.16 },
      { geometry: wainscot, color: "#804D29", position: [wx, 0.65, 2.2], aoStrength: 0.22 },
      { geometry: rail, color: "#5F3016", position: [wx + inward * 0.14, 1.32, 2.2], aoStrength: 0.18 },
      { geometry: shelf, color: "#8E4F27", position: [wx + inward * 0.34, 2.18, 1.6], aoStrength: 0.2 }
    );
    [-1.3, -0.6, 0.1].forEach((sz, sIdx) => {
      parts.push({
        geometry: shelfJar,
        color: sIdx === 1 ? "#FAF3E3" : sIdx === 0 ? "#B45309" : "#D97706",
        position: [wx + inward * 0.32, 2.23, 2.2 + sz],
        aoStrength: 0.2,
      });
    });
  });

  const pillar = track(createSoftBoxGeometry(0.48, 4.1, 0.58, 0.08, 2));
  const lintel = track(createSoftBoxGeometry(8.2, 0.52, 0.74, 0.09, 2));
  const awningPlank = track(createSoftBoxGeometry(1.42, 0.16, 1.44, 0.06, 2));
  [-3.85, 3.85].forEach((px) => {
    parts.push({ geometry: pillar, color: "#5F3016", position: [px, 2.0, -0.45], aoStrength: 0.22 });
  });
  parts.push({ geometry: lintel, color: "#4E2613", position: [0, 3.68, -0.45], aoStrength: 0.18 });
  [-2.8, -1.4, 0, 1.4, 2.8].forEach((ax, idx) => {
    parts.push({
      geometry: awningPlank,
      color: idx % 2 === 0 ? "#DD6416" : "#FAF3E3",
      position: [ax, 3.38, -1.22],
      rotation: [0.28, 0, 0],
      aoStrength: 0.15,
      topHighlight: 0.1,
    });
  });

  if (pangsitLevel >= 2) {
    const norenCloth = track(createSoftBoxGeometry(1.18, 0.56, 0.06, 0.025, 2));
    const norenTrim = track(createSoftBoxGeometry(1.18, 0.065, 0.068, 0.02, 1));
    [-2.05, -0.68, 0.68, 2.05].forEach((nx) => {
      parts.push(
        {
          geometry: norenCloth,
          color: pangsitLevel >= 3 ? "#BC2222" : "#DC7D0E",
          position: [nx, 3.08, -0.58],
          aoStrength: 0.16,
        },
        { geometry: norenTrim, color: "#FAF3E3", position: [nx, 2.83, -0.57], aoStrength: 0.1 }
      );
    });
  }

  const cord = track(new THREE.CylinderGeometry(0.02, 0.02, 0.44, 6));
  const capTop = track(createTaperedLimbGeometry(0.1, 0.125, 0.07, 10));
  [-3.28, 3.28].forEach((lx) => {
    parts.push(
      { geometry: cord, color: "#27272A", position: [lx, 3.23, -0.82], aoStrength: 0 },
      { geometry: capTop, color: "#3B2314", position: [lx, 3.11, -0.82], aoStrength: 0.15 },
      { geometry: capTop, color: "#3B2314", position: [lx, 2.67, -0.82], aoStrength: 0.15 }
    );
  });

  parts.push(
    { geometry: track(createSoftBoxGeometry(7.6, 1.04, 0.84, 0.06, 2)), color: counterWood, position: [0, 0.52, -0.45], aoStrength: 0.24 },
    { geometry: track(createSoftBoxGeometry(7.82, 0.11, 1.0, 0.045, 2)), color: "#EAD0A8", position: [0, 1.06, -0.45], aoStrength: 0.14, topHighlight: 0.08 },
    { geometry: track(createSoftBoxGeometry(5.2, 1.0, 1.25, 0.06, 2)), color: counterWood, position: [0, 0.5, 1.48], aoStrength: 0.24 },
    { geometry: track(createSoftBoxGeometry(1.34, 0.026, 0.88, 0.012, 2)), color: "#7E4C28", position: [-1.58, 1.032, 1.5], aoStrength: 0.18 },

    // Tikar anyaman hangat di belakang meja racik & garis papan lantai
    { geometry: track(createSoftBoxGeometry(3.4, 0.028, 1.78, 0.012, 2)), color: "#C9A16B", position: [0, 0.036, 3.05], aoStrength: 0.14 },
    { geometry: track(createSoftBoxGeometry(3.52, 0.022, 1.9, 0.01, 2)), color: "#8C4A22", position: [0, 0.031, 3.05], aoStrength: 0.18 },
    { geometry: track(createSoftBoxGeometry(7.9, 0.012, 0.05, 0.004, 1)), color: "#5E351A", position: [0, 0.028, 0.55], aoStrength: 0.1 },
    { geometry: track(createSoftBoxGeometry(7.9, 0.012, 0.05, 0.004, 1)), color: "#5E351A", position: [0, 0.028, 4.35], aoStrength: 0.1 },

    // Karung tepung soft-clay & peti kayu bumbu di pojok kiri belakang
    {
      geometry: track(
        createLatheVesselGeometry(
          [
            [0.001, 0],
            [0.24, 0],
            [0.28, 0.18],
            [0.24, 0.42],
            [0.11, 0.52],
            [0.16, 0.6],
            [0.001, 0.62],
          ],
          12
        )
      ),
      color: "#EFE2CB",
      position: [-3.32, 0.02, 4.82],
      aoStrength: 0.24,
    },
    {
      geometry: track(
        createLatheVesselGeometry(
          [
            [0.001, 0],
            [0.21, 0],
            [0.25, 0.15],
            [0.21, 0.36],
            [0.09, 0.45],
            [0.14, 0.52],
            [0.001, 0.54],
          ],
          12
        )
      ),
      color: "#E4D3B5",
      position: [-2.82, 0.02, 4.94],
      aoStrength: 0.24,
    },
    { geometry: track(createSoftBoxGeometry(0.68, 0.42, 0.56, 0.04, 2)), color: "#8C522B", position: [-3.38, 0.23, 4.18], aoStrength: 0.24 },
    {
      geometry: track(
        createLatheVesselGeometry(
          [
            [0.001, 0],
            [0.11, 0],
            [0.15, 0.12],
            [0.12, 0.24],
            [0.06, 0.3],
            [0.08, 0.34],
            [0.001, 0.34],
          ],
          12
        )
      ),
      color: "#B45309",
      position: [-3.38, 0.44, 4.18],
      aoStrength: 0.18,
    },

    // Klakat bambu pangsit 3 susun di ujung kiri meja depan
    {
      geometry: track(
        createLatheVesselGeometry(
          [
            [0.001, 0],
            [0.25, 0],
            [0.26, 0.34],
            [0.24, 0.37],
            [0.18, 0.43],
            [0.001, 0.45],
          ],
          16
        )
      ),
      color: "#D9A96C",
      position: [-3.2, 1.115, -0.45],
      aoStrength: 0.2,
    },
    {
      geometry: track(new THREE.TorusGeometry(0.262, 0.016, 7, 16)),
      color: "#9E6B38",
      position: [-3.2, 1.23, -0.45],
      rotation: [Math.PI / 2, 0, 0],
      aoStrength: 0.14,
    },
    {
      geometry: track(new THREE.TorusGeometry(0.262, 0.016, 7, 16)),
      color: "#9E6B38",
      position: [-3.2, 1.35, -0.45],
      rotation: [Math.PI / 2, 0, 0],
      aoStrength: 0.14,
    },
    {
      geometry: track(new THREE.SphereGeometry(0.042, 8, 6)),
      color: "#7C4A27",
      position: [-3.2, 1.58, -0.45],
      aoStrength: 0.12,
    },

    // Tumpukan mangkuk keramik & tempat sumpit di ujung kanan meja depan
    {
      geometry: track(
        createLatheVesselGeometry(
          [
            [0.001, 0],
            [0.1, 0],
            [0.16, 0.08],
            [0.15, 0.1],
            [0.16, 0.17],
            [0.15, 0.19],
            [0.16, 0.26],
            [0.001, 0.24],
          ],
          14
        )
      ),
      color: "#FAF3E3",
      position: [3.12, 1.115, -0.42],
      aoStrength: 0.18,
    },
    {
      geometry: track(createTaperedLimbGeometry(0.072, 0.065, 0.18, 12)),
      color: "#7C4A27",
      position: [3.46, 1.205, -0.46],
      aoStrength: 0.2,
    },
    {
      geometry: track(createTaperedLimbGeometry(0.011, 0.008, 0.22, 6)),
      color: "#E8C38E",
      position: [3.44, 1.29, -0.46],
      rotation: [0.08, 0, 0.12],
      aoStrength: 0.1,
    },
    {
      geometry: track(createTaperedLimbGeometry(0.011, 0.008, 0.22, 6)),
      color: "#E8C38E",
      position: [3.48, 1.29, -0.45],
      rotation: [-0.06, 0, -0.14],
      aoStrength: 0.1,
    },

    // Centong & spatula kayu tergantung di rak dinding belakang kanan
    {
      geometry: track(createTaperedLimbGeometry(0.018, 0.014, 0.34, 8)),
      color: "#9A5B2F",
      position: [2.12, 1.44, 5.34],
      aoStrength: 0.16,
    },
    {
      geometry: track(new THREE.SphereGeometry(0.055, 8, 6)),
      color: "#7C4A27",
      position: [2.12, 1.25, 5.34],
      scale: [1, 0.55, 1],
      aoStrength: 0.18,
    },
    {
      geometry: track(createTaperedLimbGeometry(0.018, 0.014, 0.3, 8)),
      color: "#9A5B2F",
      position: [2.62, 1.46, 5.34],
      aoStrength: 0.16,
    },
    {
      geometry: track(createSoftBoxGeometry(0.09, 0.12, 0.02, 0.008, 1)),
      color: "#7C4A27",
      position: [2.62, 1.27, 5.34],
      aoStrength: 0.18,
    },

    // Bangku kayu kecil di sisi kanan dinding dapur
    {
      geometry: track(createTaperedLimbGeometry(0.22, 0.18, 0.42, 12)),
      color: "#8E4F27",
      position: [3.48, 0.22, 2.55],
      aoStrength: 0.24,
    },
    {
      geometry: track(createLatheVesselGeometry([[0.001, 0], [0.27, 0], [0.27, 0.06], [0.001, 0.06]], 14)),
      color: "#A36334",
      position: [3.48, 0.42, 2.55],
      aoStrength: 0.18,
    }
  );

  const merged = mergeDioramaParts(parts);
  temps.forEach((g) => g.dispose());
  _shopInteriorCache.set(pangsitLevel, merged);
  return merged;
}

export function getCachedMixingBowlVesselGeo(): THREE.BufferGeometry {
  if (_mixingBowlVesselCache) return _mixingBowlVesselCache;
  const bowl = createLatheVesselGeometry(
    [
      [0.001, 0.004],
      [0.185, 0.004],
      [0.245, 0.075],
      [0.298, 0.215],
      [0.312, 0.268],
      [0.302, 0.286],
      [0.276, 0.274],
      [0.232, 0.155],
      [0.175, 0.078],
      [0.001, 0.074],
    ],
    22
  );
  const rim = new THREE.TorusGeometry(0.294, 0.024, 10, 22);
  const innerWell = new THREE.CylinderGeometry(0.23, 0.172, 0.02, 18);
  _mixingBowlVesselCache = mergeDioramaParts([
    { geometry: bowl, color: "#A64F21", aoStrength: 0.24 },
    { geometry: rim, color: "#FAF3E3", position: [0, 0.278, 0], rotation: [Math.PI / 2, 0, 0], aoStrength: 0.1 },
    { geometry: innerWell, color: "#E9DEC8", position: [0, 0.08, 0], aoStrength: 0.16 },
  ]);
  bowl.dispose();
  rim.dispose();
  innerWell.dispose();
  return _mixingBowlVesselCache;
}

export function getCachedBoardStaticGeo(): THREE.BufferGeometry {
  if (_boardStaticGeoCache) return _boardStaticGeoCache;
  const board = createSoftBoxGeometry(0.77, 0.074, 0.57, 0.028, 2);
  const pinBody = createTaperedLimbGeometry(0.029, 0.029, 0.24, 12);
  const pinHandle = createTaperedLimbGeometry(0.014, 0.016, 0.065, 8);
  const sheet = createSoftBoxGeometry(0.2, 0.012, 0.2, 0.005, 1);
  _boardStaticGeoCache = mergeDioramaParts([
    { geometry: board, color: "#D2A273", position: [0, 0.038, 0], aoStrength: 0.2 },
    { geometry: pinBody, color: "#EAD8B8", position: [0.14, 0.104, -0.19], rotation: [0, 0, Math.PI / 2], aoStrength: 0.15 },
    { geometry: pinHandle, color: "#A66B3B", position: [0.3, 0.104, -0.19], rotation: [0, 0, Math.PI / 2], aoStrength: 0.18 },
    { geometry: pinHandle, color: "#A66B3B", position: [-0.02, 0.104, -0.19], rotation: [0, 0, Math.PI / 2], aoStrength: 0.18 },
    { geometry: sheet, color: "#FDE68A", position: [-0.22, 0.08, -0.11], aoStrength: 0.1 },
    { geometry: sheet, color: "#FEF3C7", position: [-0.22, 0.093, -0.11], rotation: [0, 0.08, 0], aoStrength: 0.08 },
    { geometry: sheet, color: "#FFFBEB", position: [-0.22, 0.106, -0.11], rotation: [0, 0.16, 0], aoStrength: 0.06 },
  ]);
  board.dispose();
  pinBody.dispose();
  pinHandle.dispose();
  sheet.dispose();
  return _boardStaticGeoCache;
}

export function getCachedStoveBodyGeo(): THREE.BufferGeometry {
  if (_stoveBodyGeoCache) return _stoveBodyGeoCache;
  const body = createSoftBoxGeometry(1.38, 0.105, 0.74, 0.035, 2);
  const foot = createTaperedLimbGeometry(0.032, 0.036, 0.04, 8);
  const knob = createTaperedLimbGeometry(0.032, 0.036, 0.036, 10);
  const grate = new THREE.TorusGeometry(0.25, 0.02, 8, 18);
  const parts: DioramaPartSpec[] = [
    { geometry: body, color: "#334155", aoStrength: 0.22 },
    { geometry: knob, color: "#F97316", position: [-0.36, 0, 0.385], rotation: [Math.PI / 2, 0, 0], aoStrength: 0.15 },
    { geometry: knob, color: "#F97316", position: [0.36, 0, 0.385], rotation: [Math.PI / 2, 0, 0], aoStrength: 0.15 },
    { geometry: grate, color: "#1E293B", position: [-0.34, 0.058, 0], rotation: [Math.PI / 2, 0, 0], aoStrength: 0.16 },
    { geometry: grate, color: "#1E293B", position: [0.34, 0.058, 0], rotation: [Math.PI / 2, 0, 0], aoStrength: 0.16 },
  ];
  for (const [fx, fz] of [
    [-0.6, -0.3],
    [0.6, -0.3],
    [-0.6, 0.3],
    [0.6, 0.3],
  ] as const) {
    parts.push({ geometry: foot, color: "#18181B", position: [fx, -0.056, fz], aoStrength: 0.2 });
  }
  _stoveBodyGeoCache = mergeDioramaParts(parts);
  body.dispose();
  foot.dispose();
  knob.dispose();
  grate.dispose();
  return _stoveBodyGeoCache;
}

export function getCachedPotGeo(potColor: string): THREE.BufferGeometry {
  const hit = _potGeoCache.get(potColor);
  if (hit) return hit;
  const vessel = createLatheVesselGeometry(
    [
      [0.001, 0.004],
      [0.245, 0.004],
      [0.272, 0.06],
      [0.292, 0.265],
      [0.304, 0.292],
      [0.286, 0.302],
      [0.27, 0.26],
      [0.001, 0.255],
    ],
    22
  );
  const rim = new THREE.TorusGeometry(0.29, 0.018, 8, 20);
  const handle = new THREE.TorusGeometry(0.05, 0.015, 7, 12);
  const merged = mergeDioramaParts([
    { geometry: vessel, color: potColor, aoStrength: 0.22 },
    { geometry: rim, color: "#E2E8F0", position: [0, 0.296, 0], rotation: [Math.PI / 2, 0, 0], aoStrength: 0.08 },
    { geometry: handle, color: "#1E293B", position: [-0.308, 0.22, 0], rotation: [Math.PI / 2, 0, 0] },
    { geometry: handle, color: "#1E293B", position: [0.308, 0.22, 0], rotation: [Math.PI / 2, 0, 0] },
  ]);
  vessel.dispose();
  rim.dispose();
  handle.dispose();
  _potGeoCache.set(potColor, merged);
  return merged;
}

export function getCachedWokGeo(wokColor: string): THREE.BufferGeometry {
  if (_wokGeoCache) return _wokGeoCache;
  const wok = createLatheVesselGeometry(
    [
      [0.001, 0.008],
      [0.145, 0.012],
      [0.245, 0.082],
      [0.322, 0.192],
      [0.332, 0.205],
      [0.312, 0.208],
      [0.24, 0.138],
      [0.001, 0.132],
    ],
    22
  );
  const rim = new THREE.TorusGeometry(0.32, 0.016, 8, 20);
  const collar = createTaperedLimbGeometry(0.025, 0.028, 0.085, 9);
  const woodGrip = createTaperedLimbGeometry(0.026, 0.034, 0.26, 11);
  _wokGeoCache = mergeDioramaParts([
    { geometry: wok, color: wokColor, aoStrength: 0.24 },
    { geometry: rim, color: "#CBD5E1", position: [0, 0.202, 0], rotation: [Math.PI / 2, 0, 0], aoStrength: 0.1 },
    { geometry: collar, color: "#D97706", position: [0.34, 0.204, 0], rotation: [0, 0, Math.PI / 2 + 0.22] },
    { geometry: woodGrip, color: "#9A5B2F", position: [0.5, 0.242, 0], rotation: [0, 0, Math.PI / 2 + 0.22], aoStrength: 0.18 },
  ]);
  wok.dispose();
  rim.dispose();
  collar.dispose();
  woodGrip.dispose();
  return _wokGeoCache;
}
