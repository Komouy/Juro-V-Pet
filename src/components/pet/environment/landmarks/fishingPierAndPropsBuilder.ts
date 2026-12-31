import * as THREE from "three";
import {
  FENCE_SPECS,
  JURO_FISHING_PIER_POS,
  JURO_PIER_LANTERN_POS,
  STUMP_SPECS,
  groundHeightAt,
} from "../../../../engine/world/mapTerrain";
import { createSoftBoxGeometry } from "../../../../engine/world/softDioramaKit";
import { disableRaycast, type WorldBuildContext } from "../worldBuilderTypes";
import type { LandmarkLightingHelpers } from "./landmarkLightingHelpers";

/**
 * Builds the Fishing Pier (instanced beveled planks, pilings, crate, rod)
 * and instanced valley tree stumps & rustic fences.
 */
export function buildFishingPierAndWoodProps(
  ctx: WorldBuildContext,
  helpers: LandmarkLightingHelpers
): void {
  const {
    rootGroup,
    shadowsEnabled,
    trackGeo,
    trackMat,
    getCachedStdMat,
    woodMat,
    darkIronMat,
  } = ctx;

  // --- DERMAGA SUNGAI (FISHING PIER) ---
  {
    const pierGroup = new THREE.Group();
    pierGroup.position.set(JURO_FISHING_PIER_POS.x, 0, JURO_FISHING_PIER_POS.z);
    pierGroup.rotation.y = JURO_FISHING_PIER_POS.rotY;

    const plankMat = woodMat;
    const ropeMat = getCachedStdMat("#d6b88d", 0.9, 0);
    const crateMat = getCachedStdMat("#b57d47", 0.8, 0);
    const bambooMat = getCachedStdMat("#caa24e", 0.58, 0);

    const pilingGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.13, 1.85, 8));
    for (const px of [-2.82, 0, 2.82]) {
      for (const pz of [-1.06, 1.06]) {
        const piling = new THREE.Mesh(pilingGeo, woodMat);
        piling.position.set(px, -0.38, pz);
        piling.castShadow = shadowsEnabled;
        piling.userData.landmarkId = "fishing_pier";
        pierGroup.add(piling);
      }
    }

    const plankGeo = trackGeo(createSoftBoxGeometry(6.0, 0.12, 0.34, 0.025, 1));
    const plankInst = new THREE.InstancedMesh(plankGeo, plankMat, 7);
    const plankDummy = new THREE.Object3D();
    for (let i = 0; i < 7; i++) {
      plankDummy.position.set(0, JURO_FISHING_PIER_POS.deckY - 0.04, -1.08 + i * 0.36);
      plankDummy.updateMatrix();
      plankInst.setMatrixAt(i, plankDummy.matrix);
    }
    plankInst.instanceMatrix.needsUpdate = true;
    plankInst.castShadow = shadowsEnabled;
    plankInst.receiveShadow = shadowsEnabled;
    plankInst.computeBoundingSphere();
    plankInst.userData.landmarkId = "fishing_pier";
    pierGroup.add(plankInst);

    const beamGeo = trackGeo(createSoftBoxGeometry(0.14, 0.14, 2.55, 0.02, 1));
    for (const bx of [-2.58, -0.86, 0.86, 2.58]) {
      const beam = new THREE.Mesh(beamGeo, woodMat);
      beam.position.set(bx, JURO_FISHING_PIER_POS.deckY - 0.14, 0);
      pierGroup.add(beam);
    }

    const bollardGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.12, 0.62, 8));
    for (const bx of [-2.82, 2.82]) {
      const bollard = new THREE.Mesh(bollardGeo, woodMat);
      bollard.position.set(bx, JURO_FISHING_PIER_POS.deckY + 0.25, 1.08);
      bollard.castShadow = shadowsEnabled;
      bollard.userData.landmarkId = "fishing_pier";
      pierGroup.add(bollard);
    }

    const sidePost = new THREE.Mesh(bollardGeo, woodMat);
    sidePost.position.set(-2.82, JURO_FISHING_PIER_POS.deckY + 0.25, -1.06);
    sidePost.castShadow = shadowsEnabled;
    pierGroup.add(sidePost);

    const railRope = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.035, 0.035, 2.14, 6)),
      ropeMat
    );
    railRope.rotation.x = Math.PI / 2;
    railRope.position.set(-2.82, JURO_FISHING_PIER_POS.deckY + 0.45, 0);
    pierGroup.add(railRope);

    const crate = new THREE.Mesh(
      trackGeo(createSoftBoxGeometry(0.42, 0.3, 0.34, 0.035, 2)),
      crateMat
    );
    crate.position.set(2.46, JURO_FISHING_PIER_POS.deckY + 0.17, 0.56);
    crate.rotation.y = 0.3;
    crate.castShadow = shadowsEnabled;
    crate.userData.landmarkId = "fishing_pier";
    pierGroup.add(crate);

    const rodGroup = new THREE.Group();
    rodGroup.position.set(2.74, JURO_FISHING_PIER_POS.deckY + 0.38, 1.02);
    rodGroup.rotation.set(0.45, 0.12, -0.14);
    const rodPole = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.014, 0.032, 1.65, 6)),
      bambooMat
    );
    rodPole.position.y = 0.62;
    rodPole.castShadow = shadowsEnabled;
    rodPole.userData.landmarkId = "fishing_pier";
    rodGroup.add(rodPole);
    const rodReel = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 8)),
      darkIronMat
    );
    rodReel.rotation.z = Math.PI / 2;
    rodReel.position.set(0.04, 0.1, 0.02);
    rodGroup.add(rodReel);
    pierGroup.add(rodGroup);

    rootGroup.add(pierGroup);
    helpers.createLantern(
      JURO_PIER_LANTERN_POS.x,
      groundHeightAt(JURO_PIER_LANTERN_POS.x, JURO_PIER_LANTERN_POS.z),
      JURO_PIER_LANTERN_POS.z,
      true,
      5
    );
  }

  // --- TREE STUMPS & FENCES (Instanced for minimal Android draw calls) ---
  const propDummy = new THREE.Object3D();
  if (STUMP_SPECS.length > 0) {
    const stumpTopMat = trackMat(new THREE.MeshStandardMaterial({ color: "#efd19c", roughness: 0.82 }));
    const stumpBaseGeo = trackGeo(new THREE.CylinderGeometry(0.32, 0.52, 0.58, 8));
    const stumpRingGeo = trackGeo(new THREE.CylinderGeometry(0.29, 0.29, 0.06, 8));
    const stumpBaseInst = new THREE.InstancedMesh(stumpBaseGeo, woodMat, STUMP_SPECS.length);
    const stumpRingInst = new THREE.InstancedMesh(stumpRingGeo, stumpTopMat, STUMP_SPECS.length);

    for (let i = 0; i < STUMP_SPECS.length; i++) {
      const st = STUMP_SPECS[i];
      const sy = groundHeightAt(st.x, st.z);

      propDummy.position.set(st.x, sy + 0.28 * st.scale, st.z);
      propDummy.rotation.set(0, st.rotation, 0);
      propDummy.scale.setScalar(st.scale);
      propDummy.updateMatrix();
      stumpBaseInst.setMatrixAt(i, propDummy.matrix);

      propDummy.position.set(st.x, sy + 0.57 * st.scale, st.z);
      propDummy.updateMatrix();
      stumpRingInst.setMatrixAt(i, propDummy.matrix);
    }

    stumpBaseInst.instanceMatrix.needsUpdate = true;
    stumpBaseInst.computeBoundingSphere();
    disableRaycast(stumpBaseInst);
    rootGroup.add(stumpBaseInst);

    stumpRingInst.instanceMatrix.needsUpdate = true;
    stumpRingInst.computeBoundingSphere();
    disableRaycast(stumpRingInst);
    rootGroup.add(stumpRingInst);
  }

  if (FENCE_SPECS.length > 0) {
    const fencePostGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 1.05, 6));
    const fenceRailGeo = trackGeo(createSoftBoxGeometry(1, 0.1, 0.08, 0.02, 1));
    let totalPosts = 0;
    for (let i = 0; i < FENCE_SPECS.length; i++) {
      totalPosts += FENCE_SPECS[i].panels + 1;
    }
    const totalRails = FENCE_SPECS.length * 2;
    const fencePostInst = new THREE.InstancedMesh(fencePostGeo, woodMat, totalPosts);
    const fenceRailInst = new THREE.InstancedMesh(fenceRailGeo, woodMat, totalRails);

    let postIdx = 0;
    let railIdx = 0;
    const parentQuat = new THREE.Quaternion();
    const localQuat = new THREE.Quaternion();
    const postAxisY = new THREE.Vector3(0, 1, 0);
    const postAxisZ = new THREE.Vector3(0, 0, 1);

    for (let i = 0; i < FENCE_SPECS.length; i++) {
      const f = FENCE_SPECS[i];
      const fy = groundHeightAt(f.x, f.z);
      const cosR = Math.cos(f.rotation);
      const sinR = Math.sin(f.rotation);
      parentQuat.setFromAxisAngle(postAxisY, f.rotation);

      for (let p = 0; p <= f.panels; p++) {
        const lx = (p - f.panels * 0.5) * 1.15;
        const wx = f.x + lx * cosR;
        const wz = f.z - lx * sinR;
        propDummy.position.set(wx, fy + 0.48, wz);
        localQuat.setFromAxisAngle(postAxisZ, (p % 2 === 0 ? 1 : -1) * 0.05);
        propDummy.quaternion.copy(parentQuat).multiply(localQuat);
        propDummy.scale.set(1, 1, 1);
        propDummy.updateMatrix();
        fencePostInst.setMatrixAt(postIdx++, propDummy.matrix);
      }

      const railLen = f.panels * 1.15 + 0.3;
      const rwx = f.x + 0.06 * sinR;
      const rwz = f.z + 0.06 * cosR;
      propDummy.quaternion.copy(parentQuat);
      propDummy.scale.set(railLen, 1, 1);
      for (const ry of [0.36, 0.72]) {
        propDummy.position.set(rwx, fy + ry, rwz);
        propDummy.updateMatrix();
        fenceRailInst.setMatrixAt(railIdx++, propDummy.matrix);
      }
    }

    fencePostInst.instanceMatrix.needsUpdate = true;
    fencePostInst.computeBoundingSphere();
    disableRaycast(fencePostInst);
    rootGroup.add(fencePostInst);

    fenceRailInst.instanceMatrix.needsUpdate = true;
    fenceRailInst.computeBoundingSphere();
    disableRaycast(fenceRailInst);
    rootGroup.add(fenceRailInst);
  }
}
