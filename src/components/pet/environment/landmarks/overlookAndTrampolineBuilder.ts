import * as THREE from "three";
import {
  JURO_TRAMPOLINE_POS,
  JURO_TRAMPOLINE_YELLOW_POS,
  VALLEY_LANTERN_POSTS,
  groundHeightAt,
} from "../../../../engine/world/mapTerrain";
import {
  createLatheVesselGeometry,
  createSoftBoxGeometry,
} from "../../../../engine/world/softDioramaKit";
import { type WorldBuildContext } from "../worldBuilderTypes";
import type { LandmarkLightingHelpers } from "./landmarkLightingHelpers";

/**
 * Builds the South Overlook park bench (with connected iron struts & beveled wood slats),
 * brass sightseeing telescope, and Mushroom Trampoline with raised soft-clay spots.
 */
export function buildOverlookAndTrampoline(
  ctx: WorldBuildContext,
  helpers: LandmarkLightingHelpers
): void {
  const { rootGroup, textures, shadowsEnabled, trackGeo, trackMat, woodMat, darkIronMat } = ctx;

  // --- POS PANDANG SELATAN (BENCH & TELESCOPE) ---
  {
    const ovY = groundHeightAt(3.0, 23.5);
    const overlook = new THREE.Group();
    overlook.position.set(3.0, ovY, 23.5);

    const bench = new THREE.Group();
    bench.position.set(0, 0, 0.6);

    const seatSlatGeo = trackGeo(createSoftBoxGeometry(4.0, 0.12, 0.32, 0.03, 2));
    for (const sz of [-0.18, 0.18]) {
      const slat = new THREE.Mesh(seatSlatGeo, woodMat);
      slat.position.set(0, 0.52, sz);
      slat.castShadow = shadowsEnabled;
      slat.receiveShadow = shadowsEnabled;
      slat.userData.landmarkId = "overlook";
      bench.add(slat);
    }

    const backSlatGeo = trackGeo(createSoftBoxGeometry(4.0, 0.22, 0.11, 0.025, 2));
    for (const [by, bz] of [
      [0.78, 0.31],
      [1.05, 0.35],
    ] as const) {
      const back = new THREE.Mesh(backSlatGeo, woodMat);
      back.position.set(0, by, bz);
      back.rotation.x = 0.15;
      back.castShadow = shadowsEnabled;
      back.userData.landmarkId = "overlook";
      bench.add(back);
    }

    const legGeoBench = trackGeo(createSoftBoxGeometry(0.15, 0.52, 0.64, 0.03, 2));
    const backPostGeo = trackGeo(createSoftBoxGeometry(0.1, 0.64, 0.1, 0.02, 1));
    const armStrutGeo = trackGeo(createSoftBoxGeometry(0.09, 0.24, 0.09, 0.02, 1));
    const armBenchGeo = trackGeo(createSoftBoxGeometry(0.14, 0.08, 0.68, 0.025, 2));

    for (const lx of [-1.75, 1.75]) {
      const leg = new THREE.Mesh(legGeoBench, darkIronMat);
      leg.position.set(lx, 0.26, 0);
      leg.userData.landmarkId = "overlook";
      bench.add(leg);

      // Connected backrest support post anchored from leg up behind both back slats
      const backPost = new THREE.Mesh(backPostGeo, darkIronMat);
      backPost.position.set(lx, 0.82, 0.34);
      backPost.rotation.x = 0.15;
      backPost.userData.landmarkId = "overlook";
      bench.add(backPost);

      // Connected front & rear armrest posts joining seat/leg cleanly to armrest rail
      for (const az of [-0.22, 0.22]) {
        const strut = new THREE.Mesh(armStrutGeo, darkIronMat);
        strut.position.set(lx, 0.62, az);
        strut.userData.landmarkId = "overlook";
        bench.add(strut);
      }

      const arm = new THREE.Mesh(armBenchGeo, darkIronMat);
      arm.position.set(lx, 0.74, 0);
      arm.userData.landmarkId = "overlook";
      bench.add(arm);
    }

    overlook.add(bench);

    const brassMat = trackMat(
      new THREE.MeshStandardMaterial({ color: "#e5b34b", metalness: 0.65, roughness: 0.32 })
    );
    const lensMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: "#7dd3fc",
        emissive: "#0284c7",
        emissiveIntensity: 0.3,
        metalness: 0.25,
        roughness: 0.1,
      })
    );
    const scopeGroup = new THREE.Group();
    scopeGroup.position.set(-2.6, 0, -0.2);

    const legGeo = trackGeo(new THREE.CylinderGeometry(0.036, 0.026, 1.12, 6));
    const legFootGeo = trackGeo(new THREE.SphereGeometry(0.034, 6, 6));
    for (let i = 0; i < 3; i++) {
      const yaw = (i * Math.PI * 2) / 3 + 0.25;
      const legHolder = new THREE.Group();
      legHolder.rotation.y = yaw;
      legHolder.position.set(0, 1.04, 0);

      const legPivot = new THREE.Group();
      legPivot.rotation.z = 0.26;
      const leg = new THREE.Mesh(legGeo, woodMat);
      leg.position.y = -0.54;
      leg.castShadow = shadowsEnabled;
      leg.userData.landmarkId = "overlook";
      legPivot.add(leg);

      const foot = new THREE.Mesh(legFootGeo, brassMat);
      foot.position.y = -1.08;
      legPivot.add(foot);

      legHolder.add(legPivot);
      scopeGroup.add(legHolder);
    }

    const hub = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.09, 0.1, 0.1, 8)), brassMat);
    hub.position.y = 1.04;
    hub.userData.landmarkId = "overlook";
    scopeGroup.add(hub);

    const neck = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.045, 0.05, 0.16, 8)), brassMat);
    neck.position.y = 1.15;
    neck.userData.landmarkId = "overlook";
    scopeGroup.add(neck);

    const scopeHead = new THREE.Group();
    scopeHead.position.y = 1.24;
    scopeHead.rotation.x = Math.PI / 2 + 0.22;

    const barrel = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.072, 0.056, 0.62, 12)), brassMat);
    barrel.castShadow = shadowsEnabled;
    barrel.userData.landmarkId = "overlook";
    scopeHead.add(barrel);

    const hood = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.096, 0.08, 0.22, 12)), brassMat);
    hood.position.y = -0.4;
    hood.castShadow = shadowsEnabled;
    hood.userData.landmarkId = "overlook";
    scopeHead.add(hood);

    const lens = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.082, 12)), lensMat);
    lens.position.y = -0.512;
    lens.rotation.x = Math.PI / 2;
    scopeHead.add(lens);

    const eyepiece = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.036, 0.046, 0.22, 10)), darkIronMat);
    eyepiece.position.y = 0.4;
    eyepiece.userData.landmarkId = "overlook";
    scopeHead.add(eyepiece);

    scopeGroup.add(scopeHead);
    overlook.add(scopeGroup);

    rootGroup.add(overlook);
    const overlookLantern = VALLEY_LANTERN_POSTS.overlook;
    helpers.createLantern(
      overlookLantern.x,
      groundHeightAt(overlookLantern.x, overlookLantern.z),
      overlookLantern.z,
      true,
      5
    );
  }

  // --- TRAMPOLIN JAMUR KEMBAR (MERAH & KUNING, SOFT-CLAY MULUS TANPA SISIK) ---
  {
    const stemMat = trackMat(new THREE.MeshStandardMaterial({ color: "#fbf1dc", roughness: 0.82 }));
    const gillMat = trackMat(new THREE.MeshStandardMaterial({ color: "#f3dfb8", roughness: 0.86 }));
    const redCapMat = trackMat(
      new THREE.MeshStandardMaterial({ map: textures.mushroomCap, roughness: 0.46 })
    );
    const yellowCapMat = trackMat(
      new THREE.MeshStandardMaterial({ map: textures.mushroomCapYellow, roughness: 0.46 })
    );

    const sharedStemGeo = trackGeo(
      createLatheVesselGeometry(
        [
          [0.01, 0],
          [0.46, 0],
          [0.48, 0.12],
          [0.38, 0.28],
          [0.32, 0.48],
        ],
        16
      )
    );
    const sharedGillGeo = trackGeo(new THREE.CylinderGeometry(0.86, 0.42, 0.12, 18));
    const sharedCapGeo = trackGeo(
      new THREE.SphereGeometry(0.96, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.56)
    );

    const buildMushroomTrampoline = (
      x: number,
      z: number,
      scale: number,
      capMaterial: THREE.Material,
      landmarkId: "trampoline" | "trampoline_yellow",
      rotY: number
    ) => {
      const trampY = groundHeightAt(x, z);
      const trampGroup = new THREE.Group();
      trampGroup.position.set(x, trampY, z);
      trampGroup.rotation.y = rotY;
      trampGroup.scale.setScalar(scale);

      const stem = new THREE.Mesh(sharedStemGeo, stemMat);
      stem.castShadow = shadowsEnabled;
      stem.userData.landmarkId = landmarkId;
      trampGroup.add(stem);

      const gillRing = new THREE.Mesh(sharedGillGeo, gillMat);
      gillRing.position.y = 0.4;
      gillRing.userData.landmarkId = landmarkId;
      trampGroup.add(gillRing);

      const cap = new THREE.Mesh(sharedCapGeo, capMaterial);
      cap.position.y = 0.42;
      cap.scale.set(1, 0.68, 1);
      cap.userData.landmarkId = landmarkId;
      cap.castShadow = shadowsEnabled;
      cap.receiveShadow = shadowsEnabled;
      trampGroup.add(cap);

      rootGroup.add(trampGroup);
    };

    buildMushroomTrampoline(
      JURO_TRAMPOLINE_POS.x,
      JURO_TRAMPOLINE_POS.z,
      JURO_TRAMPOLINE_POS.scale,
      redCapMat,
      "trampoline",
      0.2
    );
    buildMushroomTrampoline(
      JURO_TRAMPOLINE_YELLOW_POS.x,
      JURO_TRAMPOLINE_YELLOW_POS.z,
      JURO_TRAMPOLINE_YELLOW_POS.scale,
      yellowCapMat,
      "trampoline_yellow",
      -0.75
    );
  }
}
