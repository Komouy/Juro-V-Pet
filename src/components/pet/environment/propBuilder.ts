import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  ISLAND_RADIUS,
  JURO_FARM_POS,
  JURO_SEED_NPC_POS,
  RIVER_SAMPLES,
  TREE_RING_MAX_RADIUS,
  distanceToTrail,
  generateWorldProps,
  groundHeightAt,
  isInCanalOrPond,
  mulberry32,
  type RockSpec,
  type TreeSpec,
} from "../../../engine/world/mapTerrain";
import { createLatheVesselGeometry } from "../../../engine/world/softDioramaKit";
import { disableRaycast, type RainSystem, type WorldBuildContext } from "./worldBuilderTypes";

function mergeNormalizedParts(
  parts: THREE.BufferGeometry[],
  keepUv: boolean
): THREE.BufferGeometry {
  const prepared = parts.map((raw) => {
    const g = raw.index ? raw.toNonIndexed() : raw.clone();
    if (!g.getAttribute("normal")) {
      g.computeVertexNormals();
    }
    for (const key of Object.keys(g.attributes)) {
      if (key === "position" || key === "normal") continue;
      if (keepUv && key === "uv") continue;
      g.deleteAttribute(key);
    }
    raw.dispose();
    return g;
  });
  const merged = mergeGeometries(prepared, false);
  for (const g of prepared) g.dispose();
  if (!merged) return new THREE.BufferGeometry();
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Soft-clay pine canopy: 3 gently flared, bevel-bottomed tiers merged into 1 geometry
 * so all pine trees share a single canopy InstancedMesh (saving 2 draw calls vs 3 cones).
 */
function createSoftPineCanopyGeometry(): THREE.BufferGeometry {
  const tiers: Array<{ y: number; rBot: number; rMid: number; h: number }> = [
    { y: 1.05, rBot: 1.46, rMid: 0.92, h: 1.95 },
    { y: 2.25, rBot: 1.14, rMid: 0.7, h: 1.78 },
    { y: 3.35, rBot: 0.78, rMid: 0.44, h: 1.5 },
  ];
  const parts: THREE.BufferGeometry[] = tiers.map((t) => {
    const profile: Array<[number, number]> = [
      [0.01, t.y - 0.08],
      [t.rBot * 0.86, t.y - 0.04],
      [t.rBot, t.y + 0.14],
      [t.rBot * 0.94, t.y + 0.36],
      [t.rMid, t.y + t.h * 0.56],
      [t.rMid * 0.42, t.y + t.h * 0.86],
      [0.06, t.y + t.h * 0.97],
      [0.005, t.y + t.h],
    ];
    return createLatheVesselGeometry(profile, 10);
  });
  return mergeNormalizedParts(parts, true);
}

/**
 * Soft-clay multi-lobe broadleaf canopy merged into 1 geometry (saving 1 draw call vs 2 spheres).
 */
function createSoftRoundCanopyGeometry(): THREE.BufferGeometry {
  const lobes: Array<{ pos: [number, number, number]; scale: [number, number, number]; r: number }> = [
    { pos: [0, 2.25, 0], scale: [1.18, 0.88, 1.14], r: 1.28 },
    { pos: [0.58, 2.78, 0.22], scale: [1.04, 0.86, 1.0], r: 0.88 },
    { pos: [-0.56, 2.58, -0.26], scale: [0.98, 0.84, 0.96], r: 0.84 },
    { pos: [0.06, 3.05, -0.22], scale: [0.92, 0.82, 0.92], r: 0.72 },
  ];
  const parts = lobes.map((l) => {
    const g = new THREE.SphereGeometry(l.r, 11, 8);
    g.scale(l.scale[0], l.scale[1], l.scale[2]);
    g.translate(l.pos[0], l.pos[1], l.pos[2]);
    return g;
  });
  return mergeNormalizedParts(parts, true);
}

/**
 * Organic flared tree trunk replacing rigid straight cylinders.
 */
function createSoftTrunkGeometry(height: number, baseR: number, topR: number): THREE.BufferGeometry {
  const profile: Array<[number, number]> = [
    [baseR * 1.38, 0],
    [baseR * 1.12, height * 0.16],
    [baseR * 0.92, height * 0.45],
    [topR * 1.05, height * 0.82],
    [topR, height],
  ];
  return createLatheVesselGeometry(profile, 8);
}

/**
 * 3-blade curved grass tuft merged into 1 geometry (1 draw call for all meadow tufts).
 */
function createSoftGrassTuftGeometry(): THREE.BufferGeometry {
  const blades: Array<{ x: number; z: number; h: number; rx: number; rz: number; ry: number }> = [
    { x: 0, z: 0, h: 0.44, rx: 0.14, rz: 0.06, ry: 0.1 },
    { x: -0.1, z: 0.05, h: 0.34, rx: -0.2, rz: 0.28, ry: 1.9 },
    { x: 0.1, z: -0.04, h: 0.36, rx: 0.22, rz: -0.26, ry: 4.1 },
  ];
  const parts = blades.map((b) => {
    const g = new THREE.ConeGeometry(0.11, b.h, 5);
    g.scale(1.0, 1.0, 0.42);
    g.translate(0, b.h * 0.46, 0);
    g.rotateX(b.rx);
    g.rotateZ(b.rz);
    g.rotateY(b.ry);
    g.translate(b.x, 0, b.z);
    return g;
  });
  return mergeNormalizedParts(parts, false);
}

/**
 * 5-petal cozy wildflower bloom with stem merged into 1 geometry (1 draw call for all flowers).
 */
function createSoftWildflowerGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const stem = new THREE.CylinderGeometry(0.022, 0.03, 0.16, 5);
  stem.translate(0, 0.07, 0);
  parts.push(stem);

  const center = new THREE.SphereGeometry(0.062, 6, 5);
  center.scale(1, 0.65, 1);
  center.translate(0, 0.16, 0);
  parts.push(center);

  for (let i = 0; i < 5; i += 1) {
    const angle = (i / 5) * Math.PI * 2;
    const petal = new THREE.SphereGeometry(0.068, 6, 5);
    petal.scale(1.15, 0.38, 0.85);
    petal.rotateY(-angle);
    petal.translate(Math.cos(angle) * 0.092, 0.155, Math.sin(angle) * 0.092);
    parts.push(petal);
  }
  return mergeNormalizedParts(parts, false);
}

/**
 * Builds instanced soft-clay pine trees, round trees, rocks, grass tufts, wildflowers,
 * and rain particles + pond water ripples.
 */
export function buildPropsAndRain(
  ctx: WorldBuildContext,
  rainCount: number,
  isSnowWorld = false
): RainSystem {
  const { rootGroup, textures, shadowsEnabled, trackGeo, trackMat } = ctx;

  // 1. Trees & Rocks
  const { trees, rocks } = generateWorldProps();
  const pineTrees = trees.filter((t: TreeSpec) => t.kind === "pine");
  const roundTrees = trees.filter((t: TreeSpec) => t.kind === "round");

  const trunkMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.bark, roughness: 0.92 }));
  const pineMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: isSnowWorld ? null : textures.foliagePine,
      color: isSnowWorld ? "#e2ecf5" : "#f7faf2",
      roughness: 0.88,
    })
  );
  const roundMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: isSnowWorld ? null : textures.foliageRound,
      color: isSnowWorld ? "#eaf1f8" : "#f7faf2",
      roughness: 0.86,
    })
  );

  const dummy = new THREE.Object3D();
  const foliagePalette = isSnowWorld
    ? [
        new THREE.Color("#f1f5f9"),
        new THREE.Color("#e2ecf5"),
        new THREE.Color("#d0e0ee"),
        new THREE.Color("#f8fafc"),
      ]
    : [
        new THREE.Color("#f7faf2"),
        new THREE.Color("#e9f4df"),
        new THREE.Color("#f3f6df"),
        new THREE.Color("#e2efe4"),
      ];

  if (pineTrees.length > 0) {
    const pTrunk = new THREE.InstancedMesh(
      trackGeo(createSoftTrunkGeometry(1.5, 0.34, 0.2)),
      trunkMat,
      pineTrees.length
    );
    const pCanopy = new THREE.InstancedMesh(
      trackGeo(createSoftPineCanopyGeometry()),
      pineMat,
      pineTrees.length
    );

    pTrunk.receiveShadow = shadowsEnabled;
    pCanopy.castShadow = shadowsEnabled;
    pCanopy.receiveShadow = shadowsEnabled;

    pineTrees.forEach((t: TreeSpec, idx: number) => {
      const gy = groundHeightAt(t.x, t.z);
      const s = t.scale;

      dummy.position.set(t.x, gy - 0.05 * s, t.z);
      dummy.rotation.set(0, t.rotation, 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      pTrunk.setMatrixAt(idx, dummy.matrix);
      pCanopy.setMatrixAt(idx, dummy.matrix);
      pCanopy.setColorAt(idx, foliagePalette[t.tintIndex]);
    });

    [pTrunk, pCanopy].forEach((im) => {
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();
      disableRaycast(im);
      rootGroup.add(im);
    });
  }

  if (roundTrees.length > 0) {
    const rTrunk = new THREE.InstancedMesh(
      trackGeo(createSoftTrunkGeometry(1.75, 0.34, 0.2)),
      trunkMat,
      roundTrees.length
    );
    const rCanopy = new THREE.InstancedMesh(
      trackGeo(createSoftRoundCanopyGeometry()),
      roundMat,
      roundTrees.length
    );

    rTrunk.receiveShadow = shadowsEnabled;
    rCanopy.castShadow = shadowsEnabled;
    rCanopy.receiveShadow = shadowsEnabled;

    roundTrees.forEach((t: TreeSpec, idx: number) => {
      const gy = groundHeightAt(t.x, t.z);
      const s = t.scale;

      dummy.position.set(t.x, gy - 0.05 * s, t.z);
      dummy.rotation.set(0, t.rotation, 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      rTrunk.setMatrixAt(idx, dummy.matrix);
      rCanopy.setMatrixAt(idx, dummy.matrix);
      rCanopy.setColorAt(idx, foliagePalette[t.tintIndex]);
    });

    [rTrunk, rCanopy].forEach((im) => {
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();
      disableRaycast(im);
      rootGroup.add(im);
    });
  }

  if (rocks.length > 0) {
    const rockGeo = trackGeo(new THREE.DodecahedronGeometry(0.75, 1));
    const rockMatInst = trackMat(
      new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.88, flatShading: true })
    );
    const rockPalette = isSnowWorld
      ? [
          new THREE.Color("#cbd5e1"),
          new THREE.Color("#b8c7d8"),
          new THREE.Color("#d6e2ee"),
          new THREE.Color("#9fb0c4"),
        ]
      : [
          new THREE.Color("#a8a29e"),
          new THREE.Color("#9ca3af"),
          new THREE.Color("#b6ab9f"),
          new THREE.Color("#8f99a4"),
        ];
    const rockInst = new THREE.InstancedMesh(rockGeo, rockMatInst, rocks.length);
    rockInst.receiveShadow = shadowsEnabled;
    rocks.forEach((r: RockSpec, idx: number) => {
      const gy = groundHeightAt(r.x, r.z);
      dummy.position.set(r.x, gy + 0.22 * r.scale, r.z);
      dummy.rotation.set(r.rotation * 0.2, r.rotation, 0);
      dummy.scale.set(r.scale * 1.15, r.scale * 0.72, r.scale);
      dummy.updateMatrix();
      rockInst.setMatrixAt(idx, dummy.matrix);
      rockInst.setColorAt(idx, rockPalette[idx % rockPalette.length]);
    });
    rockInst.instanceMatrix.needsUpdate = true;
    if (rockInst.instanceColor) rockInst.instanceColor.needsUpdate = true;
    rockInst.computeBoundingSphere();
    disableRaycast(rockInst);
    rootGroup.add(rockInst);
  }

  // 2. Grass Tufts & Wildflowers
  const randProps = mulberry32(99123);
  const tuftPositions: Array<[number, number, number, number]> = [];
  const flowerPositions: Array<[number, number, number, number]> = [];

  for (let i = 0; i < 240; i++) {
    const angle = randProps() * Math.PI * 2;
    const radius = Math.sqrt(randProps()) * (TREE_RING_MAX_RADIUS - 0.8);
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    if (isInCanalOrPond(x, z)) continue;
    if (Math.hypot(x - JURO_FARM_POS.x, z - JURO_FARM_POS.z) < 6.6) continue;
    if (Math.hypot(x - JURO_SEED_NPC_POS.x, z - JURO_SEED_NPC_POS.z) < 3.2) continue;
    const td = distanceToTrail(x, z);
    if (td < 1.5) continue;

    if (td < 4.5 || randProps() > 0.6) {
      const scale = 0.85 + randProps() * 0.35;
      if (tuftPositions.length < 76) {
        tuftPositions.push([x, z, randProps() * Math.PI * 2, scale]);
      } else if (flowerPositions.length < 68) {
        flowerPositions.push([x, z, randProps() * Math.PI * 2, scale]);
      }
    }
  }

  if (tuftPositions.length > 0) {
    const tuftGeo = trackGeo(createSoftGrassTuftGeometry());
    const tuftMat = trackMat(new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.82 }));
    const tuftPalette = isSnowWorld
      ? [
          new THREE.Color("#dbeafe"),
          new THREE.Color("#cbd5e1"),
          new THREE.Color("#e2e8f0"),
        ]
      : [
          new THREE.Color("#7ec850"),
          new THREE.Color("#8fd45a"),
          new THREE.Color("#6db847"),
        ];
    const tuftInst = new THREE.InstancedMesh(tuftGeo, tuftMat, tuftPositions.length);
    tuftPositions.forEach(([x, z, rot, sc], idx) => {
      dummy.position.set(x, groundHeightAt(x, z) - 0.02, z);
      dummy.rotation.set(0, rot, 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      tuftInst.setMatrixAt(idx, dummy.matrix);
      tuftInst.setColorAt(idx, tuftPalette[idx % tuftPalette.length]);
    });
    tuftInst.instanceMatrix.needsUpdate = true;
    if (tuftInst.instanceColor) tuftInst.instanceColor.needsUpdate = true;
    tuftInst.computeBoundingSphere();
    disableRaycast(tuftInst);
    rootGroup.add(tuftInst);
  }

  if (!isSnowWorld && flowerPositions.length > 0) {
    const flGeo = trackGeo(createSoftWildflowerGeometry());
    const flMat = trackMat(new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.68 }));
    const flowerPalette = [
      new THREE.Color("#f9a8d4"),
      new THREE.Color("#fde047"),
      new THREE.Color("#fef3c7"),
      new THREE.Color("#93c5fd"),
      new THREE.Color("#fdba74"),
    ];
    const flInst = new THREE.InstancedMesh(flGeo, flMat, flowerPositions.length);
    flowerPositions.forEach(([x, z, rot, sc], idx) => {
      dummy.position.set(x, groundHeightAt(x, z) - 0.01, z);
      dummy.rotation.set(0, rot, 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      flInst.setMatrixAt(idx, dummy.matrix);
      flInst.setColorAt(idx, flowerPalette[idx % flowerPalette.length]);
    });
    flInst.instanceMatrix.needsUpdate = true;
    if (flInst.instanceColor) flInst.instanceColor.needsUpdate = true;
    flInst.computeBoundingSphere();
    disableRaycast(flInst);
    rootGroup.add(flInst);
  }

  // 3. Rain Particles & Water Ripples
  const rainGeo = trackGeo(new THREE.BoxGeometry(0.035, 0.72, 0.035));
  const rainMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: "#d4f0ff",
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    })
  );
  const mesh = new THREE.InstancedMesh(rainGeo, rainMat, rainCount);
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.raycast = () => {};

  const randRain = mulberry32(88421);
  const positions = new Float32Array(rainCount * 3);
  const speeds = new Float32Array(rainCount);
  const rainDummy = new THREE.Object3D();
  for (let i = 0; i < rainCount; i++) {
    const rAngle = randRain() * Math.PI * 2;
    const rDist = Math.sqrt(randRain()) * ISLAND_RADIUS;
    const rx = Math.cos(rAngle) * rDist;
    const ry = randRain() * 18 + 1;
    const rz = Math.sin(rAngle) * rDist;
    positions[i * 3] = rx;
    positions[i * 3 + 1] = ry;
    positions[i * 3 + 2] = rz;
    speeds[i] = 17 + randRain() * 8;

    rainDummy.position.set(rx, ry, rz);
    rainDummy.updateMatrix();
    mesh.setMatrixAt(i, rainDummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  rootGroup.add(mesh);

  const rippleCount = 5;
  const ripples: THREE.Mesh[] = [];
  const ripplePhases = new Float32Array(rippleCount);
  const rippleGeo = trackGeo(new THREE.RingGeometry(0.3, 0.42, 10));
  for (let r = 0; r < rippleCount; r++) {
    const rMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: "#e0f6ff",
        transparent: true,
        opacity: 0.48,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const rm = new THREE.Mesh(rippleGeo, rMat);
    rm.rotation.x = -Math.PI / 2;
    const sampleIdx = Math.min(
      RIVER_SAMPLES.length - 1,
      Math.max(1, Math.floor(((r + 0.5) / rippleCount) * (RIVER_SAMPLES.length - 1)))
    );
    const [baseRx, baseRz] = RIVER_SAMPLES[sampleIdx];
    let rx = baseRx + (randRain() - 0.5) * 1.6;
    let rz = baseRz + (randRain() - 0.5) * 1.6;
    if (!isInCanalOrPond(rx, rz)) {
      rx = baseRx;
      rz = baseRz;
    }
    rm.position.set(rx, -0.27, rz);
    rm.visible = false;
    disableRaycast(rm);
    ripplePhases[r] = randRain();
    rootGroup.add(rm);
    ripples.push(rm);
  }

  return { mesh, count: rainCount, positions, speeds, ripples, ripplePhases };
}
