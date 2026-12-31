import * as THREE from "three";
import {
  JURO_CAMPFIRE_POS,
  JURO_NOTICE_BOARD_POS,
  groundHeightAt,
} from "../../../../engine/world/mapTerrain";
import {
  createLatheVesselGeometry,
  createSoftBoxGeometry,
} from "../../../../engine/world/softDioramaKit";
import { disableRaycast, type WorldBuildContext } from "../worldBuilderTypes";
import type { LandmarkLightingHelpers } from "./landmarkLightingHelpers";

/**
 * Builds the Campfire & Lathe Cauldron cooking station and Wooden Notice Board ("PESANAN").
 */
export function buildCampfireAndNoticeBoard(
  ctx: WorldBuildContext,
  helpers: LandmarkLightingHelpers
): void {
  const {
    rootGroup,
    shadowsEnabled,
    trackGeo,
    trackMat,
    trackTex,
    getCachedStdMat,
    getCachedBasicMat,
    woodMat,
    stoneMat,
    darkIronMat,
    bulbMat,
    lanternBulbs,
    registerPointLight,
  } = ctx;

  // --- API UNGGUN & TEMPAT DUDUK ---
  {
    const cfX = JURO_CAMPFIRE_POS.x;
    const cfZ = JURO_CAMPFIRE_POS.z;
    const cfY = groundHeightAt(cfX, cfZ);
    const campfire = new THREE.Group();
    campfire.position.set(cfX, cfY, cfZ);
    campfire.rotation.y = JURO_CAMPFIRE_POS.rotationY;

    const stoneRingGeo = trackGeo(new THREE.DodecahedronGeometry(0.2, 0));
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      const stone = new THREE.Mesh(stoneRingGeo, stoneMat);
      stone.position.set(Math.cos(angle) * 0.68, 0.1, Math.sin(angle) * 0.68);
      stone.scale.set(1.15, 0.72, 1.0);
      stone.castShadow = shadowsEnabled;
      campfire.add(stone);
    }

    const ashMesh = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.55, 0.62, 0.08, 12)),
      getCachedStdMat("#3f3a36", 0.96, 0)
    );
    ashMesh.position.y = 0.04;
    campfire.add(ashMesh);

    const logGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.09, 0.95, 7));
    for (let i = 0; i < 3; i++) {
      const log = new THREE.Mesh(logGeo, woodMat);
      log.position.y = 0.14;
      log.rotation.z = Math.PI / 2 - 0.15;
      log.rotation.y = (i * Math.PI) / 3;
      campfire.add(log);
    }

    const outerFlame = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(0.28, 0.62, 7)),
      getCachedBasicMat("#f97316")
    );
    outerFlame.position.y = 0.42;
    campfire.add(outerFlame);

    const innerFlame = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(0.16, 0.42, 6)),
      getCachedBasicMat("#fde047")
    );
    innerFlame.position.y = 0.36;
    campfire.add(innerFlame);

    const postGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.068, 1.72, 6));
    for (const px of [-0.95, 0.95]) {
      const postA = new THREE.Mesh(postGeo, woodMat);
      postA.position.set(px, 0.78, -0.26);
      postA.rotation.x = 0.22;
      postA.castShadow = shadowsEnabled;
      campfire.add(postA);

      const postB = new THREE.Mesh(postGeo, woodMat);
      postB.position.set(px, 0.78, 0.26);
      postB.rotation.x = -0.22;
      postB.castShadow = shadowsEnabled;
      campfire.add(postB);
    }

    const crossbar = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.058, 0.058, 2.15, 7)),
      woodMat
    );
    crossbar.position.set(0, 1.54, 0);
    crossbar.rotation.z = Math.PI / 2;
    crossbar.castShadow = shadowsEnabled;
    campfire.add(crossbar);

    const hookRod = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.42, 6)),
      darkIronMat
    );
    hookRod.position.set(0, 1.32, 0);
    campfire.add(hookRod);

    const potGroup = new THREE.Group();
    potGroup.position.set(0, 0.92, 0);

    const potBody = new THREE.Mesh(
      trackGeo(
        createLatheVesselGeometry(
          [
            [0.01, -0.34],
            [0.24, -0.32],
            [0.37, -0.18],
            [0.39, -0.02],
            [0.34, 0.14],
            [0.31, 0.2],
            [0.35, 0.23],
            [0.3, 0.24],
            [0.27, 0.17],
          ],
          16
        )
      ),
      darkIronMat
    );
    potBody.castShadow = shadowsEnabled;
    potGroup.add(potBody);

    const stewMat = trackMat(new THREE.MeshBasicMaterial({ color: "#fb923c" }));
    const stewSurface = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.285, 14)), stewMat);
    stewSurface.position.y = 0.19;
    stewSurface.rotation.x = -Math.PI / 2;
    potGroup.add(stewSurface);

    const ladleHandle = new THREE.Mesh(
      trackGeo(createSoftBoxGeometry(0.055, 0.42, 0.04, 0.015, 1)),
      woodMat
    );
    ladleHandle.position.set(0.14, 0.28, -0.06);
    ladleHandle.rotation.z = -0.45;
    ladleHandle.rotation.x = 0.18;
    potGroup.add(ladleHandle);

    const bailHandle = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.34, 0.024, 6, 16, Math.PI)),
      darkIronMat
    );
    bailHandle.position.y = 0.21;
    potGroup.add(bailHandle);

    campfire.add(potGroup);

    const seatGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.26, 1.7, 8));
    for (const sx of [-1.75, 1.75]) {
      const seat = new THREE.Mesh(seatGeo, woodMat);
      seat.position.set(sx, 0.24, 0);
      seat.rotation.x = Math.PI / 2;
      seat.castShadow = shadowsEnabled;
      seat.receiveShadow = shadowsEnabled;
      campfire.add(seat);
    }

    registerPointLight(4, campfire, "#ff9d42", 1.5, 14, 1.4, 0, 0.9, 0);
    helpers.createGroundLightPool(campfire, 0, 0.05, 2.2, 0.35, true);
    disableRaycast(campfire);
    rootGroup.add(campfire);
  }

  // --- PAPAN PENGUMUMAN KAYU ---
  {
    const nbX = JURO_NOTICE_BOARD_POS.x;
    const nbZ = JURO_NOTICE_BOARD_POS.z;
    const nbY = groundHeightAt(nbX, nbZ);
    const noticeBoard = new THREE.Group();
    noticeBoard.position.set(nbX, nbY, nbZ);
    noticeBoard.rotation.y = JURO_NOTICE_BOARD_POS.rotationY;

    const corkMat = trackMat(new THREE.MeshStandardMaterial({ color: "#b67c4c", roughness: 0.9 }));
    const shingleMat = trackMat(
      new THREE.MeshStandardMaterial({ color: "#7c3f28", roughness: 0.78 })
    );
    const postGeo = trackGeo(createSoftBoxGeometry(0.16, 2.02, 0.16, 0.03, 2));
    const plinthGeo = trackGeo(createSoftBoxGeometry(0.32, 0.12, 0.32, 0.035, 2));

    for (const px of [-0.74, 0.74]) {
      const plinth = new THREE.Mesh(plinthGeo, stoneMat);
      plinth.position.set(px, 0.06, 0);
      plinth.receiveShadow = shadowsEnabled;
      noticeBoard.add(plinth);

      const post = new THREE.Mesh(postGeo, woodMat);
      post.position.set(px, 1.01, 0);
      post.castShadow = shadowsEnabled;
      post.receiveShadow = shadowsEnabled;
      noticeBoard.add(post);
    }

    const backingBoard = new THREE.Mesh(
      trackGeo(createSoftBoxGeometry(1.42, 0.96, 0.09, 0.025, 2)),
      corkMat
    );
    backingBoard.position.set(0, 1.24, 0);
    backingBoard.castShadow = shadowsEnabled;
    backingBoard.receiveShadow = shadowsEnabled;
    noticeBoard.add(backingBoard);

    const railGeo = trackGeo(createSoftBoxGeometry(1.6, 0.11, 0.15, 0.03, 2));
    for (const ry of [0.74, 1.74]) {
      const rail = new THREE.Mesh(railGeo, woodMat);
      rail.position.set(0, ry, 0);
      rail.castShadow = shadowsEnabled;
      noticeBoard.add(rail);
    }

    const slopeGeo = trackGeo(createSoftBoxGeometry(1.86, 0.1, 0.5, 0.03, 2));
    for (const side of [-1, 1] as const) {
      const slope = new THREE.Mesh(slopeGeo, shingleMat);
      slope.position.set(0, 2.08, side * 0.17);
      slope.rotation.x = side * 0.42;
      slope.castShadow = shadowsEnabled;
      noticeBoard.add(slope);
    }
    const ridgeCap = new THREE.Mesh(
      trackGeo(createSoftBoxGeometry(1.9, 0.09, 0.14, 0.03, 2)),
      woodMat
    );
    ridgeCap.position.set(0, 2.18, 0);
    ridgeCap.castShadow = shadowsEnabled;
    noticeBoard.add(ridgeCap);

    let headerMat: THREE.MeshStandardMaterial | null = null;
    if (typeof document !== "undefined") {
      const pCanvas = document.createElement("canvas");
      pCanvas.width = 128;
      pCanvas.height = 32;
      const pCtx = pCanvas.getContext("2d");
      if (pCtx) {
        pCtx.fillStyle = "#3f2616";
        pCtx.fillRect(0, 0, 128, 32);
        pCtx.strokeStyle = "#d97706";
        pCtx.lineWidth = 3;
        pCtx.strokeRect(2, 2, 124, 28);
        pCtx.fillStyle = "#fef3c7";
        pCtx.font = "bold 17px monospace";
        pCtx.textAlign = "center";
        pCtx.textBaseline = "middle";
        pCtx.fillText("PESANAN", 64, 17);
        const pTex = trackTex(new THREE.CanvasTexture(pCanvas));
        pTex.colorSpace = THREE.SRGBColorSpace;
        pTex.magFilter = THREE.NearestFilter;
        headerMat = trackMat(new THREE.MeshStandardMaterial({ map: pTex, roughness: 0.7 }));
      }
    }
    const headerPlaque = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.92, 0.22, 0.07)),
      headerMat ?? woodMat
    );
    headerPlaque.position.set(0, 1.88, 0.08);
    noticeBoard.add(headerPlaque);

    const inkMat = trackMat(new THREE.MeshBasicMaterial({ color: "#52525b" }));
    const sheetSpecs = [
      { x: -0.4, y: 1.32, w: 0.34, h: 0.42, rot: -0.06, paper: "#fbf5e6", pin: "#dc2626" },
      { x: 0.02, y: 1.24, w: 0.36, h: 0.48, rot: 0.02, paper: "#fef3c7", pin: "#ea580c" },
      { x: 0.42, y: 1.3, w: 0.32, h: 0.38, rot: 0.07, paper: "#f5f5f4", pin: "#16a34a" },
    ] as const;

    for (const s of sheetSpecs) {
      const sheetGroup = new THREE.Group();
      sheetGroup.position.set(s.x, s.y, 0.055);
      sheetGroup.rotation.z = s.rot;

      const sheetMat = getCachedStdMat(s.paper, 0.85, 0);
      const sheet = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(s.w, s.h, 0.02)), sheetMat);
      sheetGroup.add(sheet);

      const pinMat = getCachedBasicMat(s.pin);
      const pin = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 8)), pinMat);
      pin.rotation.x = Math.PI / 2;
      pin.position.set(0, s.h * 0.36, 0.015);
      sheetGroup.add(pin);

      for (const ly of [0.06, -0.04, -0.12]) {
        const line = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(s.w * 0.68, 0.022, 0.008)),
          inkMat
        );
        line.position.set(0, ly, 0.014);
        sheetGroup.add(line);
      }

      noticeBoard.add(sheetGroup);
    }

    const peg = new THREE.Mesh(trackGeo(createSoftBoxGeometry(0.24, 0.06, 0.06, 0.015, 1)), woodMat);
    peg.position.set(0.88, 1.72, 0.05);
    noticeBoard.add(peg);

    const miniLampHousing = new THREE.Mesh(
      trackGeo(createSoftBoxGeometry(0.14, 0.18, 0.14, 0.02, 1)),
      darkIronMat
    );
    miniLampHousing.position.set(0.96, 1.56, 0.05);
    noticeBoard.add(miniLampHousing);

    const miniBulb = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.09, 0.11, 0.09)), bulbMat);
    miniBulb.position.set(0.96, 1.55, 0.05);
    lanternBulbs.push(miniBulb);
    noticeBoard.add(miniBulb);

    helpers.createGroundLightPool(noticeBoard, 0.4, 0.04, 1.35, 0.25, true);
    disableRaycast(noticeBoard);
    rootGroup.add(noticeBoard);
  }
}
