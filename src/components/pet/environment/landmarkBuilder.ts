import * as THREE from "three";
import {
  FENCE_SPECS,
  JURO_CAMPFIRE_POS,
  JURO_FISHING_PIER_POS,
  JURO_TRAMPOLINE_POS,
  LANDMARKS,
  STUMP_SPECS,
  groundHeightAt,
  walkableHeightAt,
} from "../../../engine/world/mapTerrain";
import { disableRaycast, type WorldBuildContext } from "./worldBuilderTypes";

/**
 * Builds composite landmarks (canal footbridge, mine tunnel, sofa bed lounge,
 * cafe shop, south overlook bench, mushroom trampoline, stumps, fences),
 * interactive hitboxes, ground rings, and prioritizes GPU point lights.
 */
export function buildLandmarks(ctx: WorldBuildContext): THREE.Mesh[] {
  const {
    rootGroup,
    textures,
    shadowsEnabled,
    maxPointLights,
    trackGeo,
    trackMat,
    trackTex,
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
  } = ctx;

  // Procedural radial glow textures for spreading warm ground light pools & bulb halos
  // (works on all graphics tiers without exceeding mobile GPU point-light limits)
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

  const createGroundLightPool = (
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    baseOpacity = 0.36,
    isCafe = false
  ) => {
    if (!groundPoolTex) return;
    const mat = trackMat(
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
    const mat = trackMat(
      new THREE.SpriteMaterial({
        map: bulbHaloTex,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const sprite = new THREE.Sprite(mat);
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

    // Every street lamp gets a warm halo sprite & spreading ground light pool
    createBulbHalo(g, 0.44, 1.82, 0, 1.85);
    createGroundLightPool(g, 0.44, 0.08, 0, 0.40);

    if (withLight) {
      registerPointLight(lightPriority, g, "#ffc86e", 1.35, 20, 1.25, 0.44, 1.8, 0);
    }

    disableRaycast(g);
    rootGroup.add(g);
    return g;
  };

  // --- A. LAMPU TEPI JALUR & KANAL ---
  // Kedua lampu dipindahkan ke tepi jalur setapak agar area kanal terbuka untuk mengambang di air
  createLantern(-7.9, groundHeightAt(-7.9, 2.9), 2.9, true, 4);
  createLantern(2.6, groundHeightAt(2.6, -7.8), -7.8, true, 3);

  // --- B. GERBANG TEROWONGAN (TAMBANG) ---
  {
    const tunnel = new THREE.Group();
    tunnel.position.set(-14.2, 0, -14.2);
    tunnel.rotation.y = Math.PI / 4;

    const rockMat = trackMat(
      new THREE.MeshStandardMaterial({ color: "#88909e", roughness: 0.9, flatShading: true })
    );
    const stoneArchMat = trackMat(
      new THREE.MeshStandardMaterial({ map: textures.stoneBrick, roughness: 0.84 })
    );

    const boulderOffsets: Array<[number, number, number, number]> = [
      [0, 2.6, -5.0, 3.5],
      [-3.0, 1.8, -3.7, 2.4],
      [3.0, 1.8, -3.7, 2.4],
      [-1.9, 3.9, -4.2, 2.2],
      [1.9, 3.9, -4.2, 2.2],
      [0, 4.5, -4.6, 2.3],
    ];
    const sharedTunnelBoulderGeo = trackGeo(new THREE.DodecahedronGeometry(1.0, 1));
    for (const [bx, by, bz, br] of boulderOffsets) {
      const boulder = new THREE.Mesh(sharedTunnelBoulderGeo, rockMat);
      boulder.position.set(bx, by, bz);
      boulder.scale.set(1.1 * br, 0.9 * br, 1.0 * br);
      boulder.castShadow = shadowsEnabled;
      boulder.receiveShadow = shadowsEnabled;
      tunnel.add(boulder);
    }

    const voidMat = trackMat(new THREE.MeshBasicMaterial({ color: "#242b35" }));
    const caveVoid = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.4, 3.1, 1.6)), voidMat);
    caveVoid.position.set(0, 1.2, -2.1);
    tunnel.add(caveVoid);

    const pillarGeo = trackGeo(new THREE.BoxGeometry(0.85, 3.3, 1.2));
    for (const sx of [-2.0, 2.0]) {
      const pillar = new THREE.Mesh(pillarGeo, stoneArchMat);
      pillar.position.set(sx, 1.25, 0.1);
      pillar.castShadow = shadowsEnabled;
      tunnel.add(pillar);
    }
    const lintel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.1, 0.85, 1.35)), stoneArchMat);
    lintel.position.set(0, 3.1, 0.2);
    lintel.castShadow = shadowsEnabled;
    tunnel.add(lintel);

    const signMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.signTunnel,
        emissiveMap: textures.signTunnel,
        emissive: "#ffcf6e",
        emissiveIntensity: 0.45,
        roughness: 0.45,
      })
    );
    const marquee = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.5, 0.85, 0.18)), signMat);
    marquee.position.set(0, 3.1, 0.92);
    tunnel.add(marquee);

    for (const sx of [-2.1, 2.1]) {
      const bulb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.18, 8, 8)), bulbMat);
      bulb.position.set(sx, 2.15, 0.94);
      tunnel.add(bulb);
      lanternBulbs.push(bulb);
    }

    // --- Glowing Crystal Clusters growing from cave walls ---
    const caveCrystalSpecs: Array<{
      x: number;
      y: number;
      z: number;
      rx: number;
      rz: number;
      s: number;
      color: string;
      emissive: string;
    }> = [
      // Left cave wall crystal cluster
      { x: -1.48, y: 0.42, z: -0.1, rx: 0.14, rz: -0.35, s: 0.56, color: "#38bdf8", emissive: "#0284c7" },
      { x: -1.52, y: 0.22, z: 0.14, rx: -0.08, rz: -0.48, s: 0.38, color: "#a855f7", emissive: "#7e22ce" },
      // Right cave wall crystal cluster
      { x: 1.48, y: 0.44, z: -0.12, rx: 0.12, rz: 0.35, s: 0.58, color: "#10b981", emissive: "#059669" },
      { x: 1.52, y: 0.24, z: 0.12, rx: -0.1, rz: 0.48, s: 0.4, color: "#f59e0b", emissive: "#d97706" },
      // Deeper cave crystal clusters
      { x: -1.38, y: 0.35, z: -0.78, rx: 0.08, rz: -0.3, s: 0.46, color: "#38bdf8", emissive: "#0ea5e9" },
      { x: 1.38, y: 0.38, z: -0.78, rx: -0.06, rz: 0.3, s: 0.48, color: "#c084fc", emissive: "#9333ea" },
    ];
    const sharedCrystalGeo = trackGeo(new THREE.OctahedronGeometry(0.42, 0));
    for (const cs of caveCrystalSpecs) {
      const crystalMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: cs.color,
          emissive: cs.emissive,
          emissiveIntensity: 0.78,
          roughness: 0.22,
          metalness: 0.15,
        })
      );
      const crystal = new THREE.Mesh(sharedCrystalGeo, crystalMat);
      crystal.position.set(cs.x, cs.y, cs.z);
      crystal.rotation.set(cs.rx, 0.4, cs.rz);
      crystal.scale.set(cs.s * 0.82, cs.s * 1.65, cs.s * 0.82);
      tunnel.add(crystal);
    }
    registerPointLight(3, tunnel, "#ffbb5c", 1.2, 15, 1.5, 0, 2.4, 1.4);

    disableRaycast(tunnel);
    rootGroup.add(tunnel);
  }

  // --- C. BUKIT SANTAI (KASUR SOFA TIDUR) ---
  {
    const baseY = groundHeightAt(-15, 4);
    const lounge = new THREE.Group();
    lounge.position.set(-15.0, baseY, 4.0);
    lounge.userData = { landmarkId: "bed" };

    const sofaFrameMat = trackMat(new THREE.MeshStandardMaterial({ color: "#df7643", roughness: 0.65 }));
    const cushionMat = trackMat(new THREE.MeshStandardMaterial({ color: "#fad16b", roughness: 0.82 }));
    const pillowMat = trackMat(new THREE.MeshStandardMaterial({ color: "#eb6c42", roughness: 0.75 }));

    const baseFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.35, 0.24, 4.4)), sofaFrameMat);
    baseFrame.position.set(-0.35, 0.12, 0);
    baseFrame.receiveShadow = shadowsEnabled;
    baseFrame.castShadow = shadowsEnabled;
    baseFrame.userData = { landmarkId: "bed" };
    lounge.add(baseFrame);

    const backWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.38, 0.56, 4.4)), sofaFrameMat);
    backWall.position.set(-1.42, 0.40, 0);
    backWall.castShadow = shadowsEnabled;
    backWall.userData = { landmarkId: "bed" };
    lounge.add(backWall);

    for (const sz of [-2.08, 2.08]) {
      const armrest = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.0, 0.44, 0.32)), sofaFrameMat);
      armrest.position.set(-0.32, 0.34, sz);
      armrest.castShadow = shadowsEnabled;
      armrest.userData = { landmarkId: "bed" };
      lounge.add(armrest);
    }

    const mattress = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.92, 0.28, 3.92)), cushionMat);
    mattress.position.set(-0.35, 0.29, 0);
    mattress.receiveShadow = shadowsEnabled;
    mattress.userData = { landmarkId: "bed" };
    lounge.add(mattress);

    for (const pz of [-1.2, 0, 1.2]) {
      const pillow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.32, 0.65)), pillowMat);
      pillow.position.set(-1.12, 0.44, pz);
      pillow.rotation.z = 0.18;
      lounge.add(pillow);
    }

    const tableMat = trackMat(new THREE.MeshStandardMaterial({ color: "#7c4f34", roughness: 0.7 }));
    const table = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.72, 0.42, 0.68)), tableMat);
    table.position.set(-0.35, 0.21, -2.65);
    table.castShadow = shadowsEnabled;
    table.receiveShadow = shadowsEnabled;
    lounge.add(table);

    const knobMat = trackMat(new THREE.MeshStandardMaterial({ color: "#f59e0b", metalness: 0.8, roughness: 0.2 }));
    const knob = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.04, 8, 8)), knobMat);
    knob.position.set(0.02, 0.21, -2.65);
    disableRaycast(knob);
    lounge.add(knob);

    const lampBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.12, 0.16, 0.08, 10)), tableMat);
    lampBase.position.set(-0.35, 0.46, -2.65);
    disableRaycast(lampBase);
    lounge.add(lampBase);

    const lampStem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.35, 8)), knobMat);
    lampStem.position.set(-0.35, 0.64, -2.65);
    disableRaycast(lampStem);
    lounge.add(lampStem);

    const shadeMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: "#fef08a",
        emissive: "#f59e0b",
        emissiveIntensity: 1.35,
        roughness: 0.4,
      })
    );
    const shade = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.20, 0.32, 0.28, 12, 1, true)), shadeMat);
    shade.position.set(-0.35, 0.82, -2.65);
    disableRaycast(shade);
    lounge.add(shade);

    const bedBulbMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: "#ffebb3",
        emissive: "#ffb84d",
        emissiveIntensity: 1.1,
        roughness: 0.25,
      })
    );
    const bedBulb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.08, 8, 8)), bedBulbMat);
    bedBulb.position.set(-0.35, 0.80, -2.65);
    bedBulb.userData = { isBedLamp: true };
    disableRaycast(bedBulb);
    lounge.add(bedBulb);
    lanternBulbs.push(bedBulb);

    registerPointLight(1, lounge, "#ffba66", 1.5, 12, 1.3, -0.35, 0.85, -2.65, true);

    const glowMat = trackMat(
      new THREE.MeshBasicMaterial({ color: "#fde047", transparent: true, opacity: 0.18, depthWrite: false })
    );
    const bedGlow = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.48, 10, 8)), glowMat);
    bedGlow.position.set(-0.35, 0.82, -2.65);
    disableRaycast(bedGlow);
    lounge.add(bedGlow);

    const stairStepGeo = trackGeo(new THREE.BoxGeometry(0.8, 0.22, 1.9));
    for (let s = 1; s <= 4; s++) {
      const sx = -15.0 + 2.6 + s * 0.95;
      const sy = groundHeightAt(sx, 4.0) + 0.05;
      const step = new THREE.Mesh(stairStepGeo, stoneMat);
      step.position.set(sx, sy, 4.0);
      step.receiveShadow = shadowsEnabled;
      disableRaycast(step);
      rootGroup.add(step);
    }

    rootGroup.add(lounge);
  }

  // --- D. WARUNG (TOKO) ---
  {
    const plazaY = groundHeightAt(14.2, 1.7);
    const cafe = new THREE.Group();
    cafe.position.set(16.5, plazaY, 0.7);
    // Rotate 90 deg left from -PI/6 so storefront faces straight toward the mine tunnel & path
    cafe.rotation.y = (-Math.PI / 6) - (Math.PI / 2);

    const wallMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.cafeWall, roughness: 0.84 }));
    const roofMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.terracottaRoof, roughness: 0.68 }));
    const awningMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.awningStripe, roughness: 0.78 }));

    const plinth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.6, 0.35, 5.2)), stoneMat);
    plinth.position.y = 0.17;
    plinth.receiveShadow = shadowsEnabled;
    cafe.add(plinth);

    const mainBody = new THREE.Group();
    cafe.add(mainBody);

    // Warm cozy interior lining so the hollowed-out Warung reads clearly from outside
    const interiorWallMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: "#8f5b38",
        emissive: "#f59e0b",
        emissiveIntensity: 0.16,
        roughness: 0.88,
      })
    );
    const interiorFloorMat = trackMat(
      new THREE.MeshStandardMaterial({ color: "#5c361e", roughness: 0.9 })
    );

    // Back, left, right walls & ceiling enclosing a true hollow interior room
    const backWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.8, 2.8, 0.22)), wallMat);
    backWall.position.set(0, 1.75, -2.09);
    backWall.castShadow = shadowsEnabled;
    backWall.receiveShadow = shadowsEnabled;
    mainBody.add(backWall);

    const backInterior = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(4.36, 2.6, 0.06)),
      interiorWallMat
    );
    backInterior.position.set(0, 1.75, -1.95);
    mainBody.add(backInterior);

    for (const side of [-1, 1] as const) {
      const sideWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 2.8, 4.4)), wallMat);
      sideWall.position.set(side * 2.29, 1.75, 0);
      sideWall.castShadow = shadowsEnabled;
      sideWall.receiveShadow = shadowsEnabled;
      mainBody.add(sideWall);

      const sideInterior = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.06, 2.6, 4.0)),
        interiorWallMat
      );
      sideInterior.position.set(side * 2.15, 1.75, 0);
      mainBody.add(sideInterior);
    }

    const ceilingSlab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.8, 0.2, 4.4)), wallMat);
    ceilingSlab.position.set(0, 3.05, 0);
    ceilingSlab.castShadow = shadowsEnabled;
    mainBody.add(ceilingSlab);

    const interiorFloor = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(4.4, 0.1, 4.0)),
      interiorFloorMat
    );
    interiorFloor.position.set(0, 0.4, 0);
    mainBody.add(interiorFloor);

    // Front wall with open serving window (x: -1.5..+1.5, y: 1.28..2.52)
    const frontLower = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.8, 0.93, 0.22)), wallMat);
    frontLower.position.set(0, 0.815, 2.09);
    frontLower.castShadow = shadowsEnabled;
    frontLower.receiveShadow = shadowsEnabled;
    mainBody.add(frontLower);

    const frontUpper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.8, 0.63, 0.22)), wallMat);
    frontUpper.position.set(0, 2.835, 2.09);
    frontUpper.castShadow = shadowsEnabled;
    frontUpper.receiveShadow = shadowsEnabled;
    mainBody.add(frontUpper);

    for (const side of [-1, 1] as const) {
      const frontSide = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.9, 1.24, 0.22)), wallMat);
      frontSide.position.set(side * 1.95, 1.9, 2.09);
      frontSide.castShadow = shadowsEnabled;
      frontSide.receiveShadow = shadowsEnabled;
      mainBody.add(frontSide);

      const frameVert = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 1.24, 0.28)), woodMat);
      frameVert.position.set(side * 1.54, 1.9, 2.09);
      mainBody.add(frameVert);
    }

    const frameTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 0.12, 0.28)), woodMat);
    frameTop.position.set(0, 2.54, 2.09);
    mainBody.add(frameTop);

    const cornerGeo = trackGeo(new THREE.BoxGeometry(0.28, 2.85, 0.28));
    for (const cx of [-2.4, 2.4]) {
      for (const cz of [-2.2, 2.2]) {
        const col = new THREE.Mesh(cornerGeo, woodMat);
        col.position.set(cx, 1.75, cz);
        col.castShadow = shadowsEnabled;
        cafe.add(col);
      }
    }

    // Hanging warm lantern inside the ceiling
    const lanternCord = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 0.34, 6)),
      woodMat
    );
    lanternCord.position.set(0, 2.78, 1.05);
    cafe.add(lanternCord);

    const lanternBulbMat = trackMat(
      new THREE.MeshBasicMaterial({ color: "#fde68a" })
    );
    const interiorLantern = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.13, 10, 8)),
      lanternBulbMat
    );
    interiorLantern.position.set(0, 2.58, 1.05);
    cafe.add(interiorLantern);

    // Interior wooden display rack behind Pak Koko with bottles, jars & snack boxes
    const shelfMat = trackMat(new THREE.MeshStandardMaterial({ color: "#6e4023", roughness: 0.84 }));
    for (const postX of [-1.25, 1.25]) {
      const rackPost = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 1.85, 0.12)), shelfMat);
      rackPost.position.set(postX, 1.38, 0.45);
      cafe.add(rackPost);
    }
    for (const shelfY of [1.45, 2.02]) {
      const backShelf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 0.08, 0.34)), shelfMat);
      backShelf.position.set(0, shelfY, 0.48);
      cafe.add(backShelf);
    }

    // Side interior shelves inside the room
    for (const sx of [-1.68, 1.68]) {
      const sideShelf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.45, 0.07, 0.72)), shelfMat);
      sideShelf.position.set(sx, 1.65, 1.25);
      cafe.add(sideShelf);
    }

    const propSpecs: Array<{
      x: number;
      y: number;
      z: number;
      kind: "bottle" | "jar" | "box";
      color: string;
    }> = [
      // Upper back rack items (inside Warung)
      { x: -0.92, y: 2.17, z: 0.48, kind: "bottle", color: "#38bdf8" },
      { x: -0.58, y: 2.14, z: 0.48, kind: "jar", color: "#fbbf24" },
      { x: -0.22, y: 2.13, z: 0.48, kind: "box", color: "#fb7185" },
      { x: 0.22, y: 2.17, z: 0.48, kind: "bottle", color: "#34d399" },
      { x: 0.58, y: 2.14, z: 0.48, kind: "jar", color: "#c084fc" },
      { x: 0.92, y: 2.13, z: 0.48, kind: "box", color: "#f97316" },
      // Lower back rack items (inside Warung)
      { x: -0.88, y: 1.57, z: 0.48, kind: "box", color: "#4ade80" },
      { x: -0.5, y: 1.6, z: 0.48, kind: "bottle", color: "#f43f5e" },
      { x: 0.5, y: 1.57, z: 0.48, kind: "jar", color: "#fde047" },
      { x: 0.88, y: 1.6, z: 0.48, kind: "bottle", color: "#60a5fa" },
      // Side interior shelf items
      { x: -1.68, y: 1.78, z: 1.15, kind: "jar", color: "#fbbf24" },
      { x: -1.68, y: 1.8, z: 1.4, kind: "bottle", color: "#fb7185" },
      { x: 1.68, y: 1.77, z: 1.15, kind: "box", color: "#38bdf8" },
      { x: 1.68, y: 1.8, z: 1.4, kind: "bottle", color: "#4ade80" },
      // Countertop items beside Pak Koko (at window edges)
      { x: -1.24, y: 1.38, z: 2.26, kind: "jar", color: "#fde047" },
      { x: -0.96, y: 1.36, z: 2.26, kind: "box", color: "#f43f5e" },
      { x: 0.98, y: 1.36, z: 2.26, kind: "box", color: "#38bdf8" },
      { x: 1.24, y: 1.4, z: 2.26, kind: "bottle", color: "#34d399" },
    ];
    const bottleGeo = trackGeo(new THREE.CylinderGeometry(0.06, 0.08, 0.22, 8));
    const jarGeo = trackGeo(new THREE.CylinderGeometry(0.085, 0.085, 0.16, 8));
    const boxGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.14, 0.16));
    const corkGeo = trackGeo(new THREE.CylinderGeometry(0.038, 0.042, 0.05, 6));
    const corkMat = trackMat(new THREE.MeshStandardMaterial({ color: "#d6b88d", roughness: 0.85 }));

    for (const p of propSpecs) {
      const mat = trackMat(new THREE.MeshStandardMaterial({ color: p.color, roughness: 0.38 }));
      const geo = p.kind === "bottle" ? bottleGeo : p.kind === "jar" ? jarGeo : boxGeo;
      const item = new THREE.Mesh(geo, mat);
      item.position.set(p.x, p.y, p.z);
      cafe.add(item);
      if (p.kind === "bottle") {
        const cork = new THREE.Mesh(corkGeo, corkMat);
        cork.position.set(p.x, p.y + 0.13, p.z);
        cafe.add(cork);
      }
    }

    const serviceShelf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 0.2, 0.82)), woodMat);
    serviceShelf.position.set(0, 1.18, 2.2);
    cafe.add(serviceShelf);

    // --- Shopkeeper NPC ("Pak Koko") standing INSIDE behind the counter ---
    {
      const keeper = new THREE.Group();
      keeper.position.set(0, 1.22, 1.45);

      const keeperBodyMat = trackMat(
        new THREE.MeshStandardMaterial({ color: "#fb923c", roughness: 0.32 })
      );
      const apronMat = trackMat(
        new THREE.MeshStandardMaterial({ color: "#fef3c7", roughness: 0.78 })
      );
      const capMat = trackMat(
        new THREE.MeshStandardMaterial({ color: "#15803d", roughness: 0.7 })
      );
      const eyeMat = trackMat(
        new THREE.MeshBasicMaterial({ color: "#18181b" })
      );
      const shineMat = trackMat(
        new THREE.MeshBasicMaterial({ color: "#ffffff" })
      );
      const blushMat = trackMat(
        new THREE.MeshBasicMaterial({ color: "#fb7185", transparent: true, opacity: 0.68 })
      );

      // Grounded torso/apron behind the counter
      const torso = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.28, 0.34, 0.26, 12)), apronMat);
      torso.position.set(0, 0.13, 0);
      keeper.add(torso);

      const body = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.36, 16, 12)), keeperBodyMat);
      body.scale.set(1.08, 0.9, 1.0);
      body.position.set(0, 0.36, 0);
      keeper.add(body);

      const smile = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.052, 0.013, 6, 10, Math.PI)),
        eyeMat
      );
      smile.position.set(0, 0.33, 0.352);
      smile.rotation.z = Math.PI;
      keeper.add(smile);

      const capCrown = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.28, 0.15, 14)), capMat);
      capCrown.position.set(0, 0.66, 0);
      keeper.add(capCrown);

      const capVisor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.38, 0.045, 0.2)), capMat);
      capVisor.position.set(0, 0.6, 0.18);
      keeper.add(capVisor);

      for (const ex of [-0.125, 0.125]) {
        const eye = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.042, 8, 6)), eyeMat);
        eye.position.set(ex, 0.41, 0.33);
        keeper.add(eye);

        const shine = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.015, 6, 6)), shineMat);
        shine.position.set(ex + 0.012, 0.425, 0.368);
        keeper.add(shine);

        const blush = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.05, 8, 6)), blushMat);
        blush.scale.set(1.2, 0.7, 0.4);
        blush.position.set(ex * 1.65, 0.33, 0.31);
        keeper.add(blush);
      }

      cafe.add(keeper);
    }

    const awning = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.6, 0.18, 1.35)), awningMat);
    awning.position.set(0, 2.42, 2.70);
    awning.rotation.x = 0.25;
    awning.castShadow = shadowsEnabled;
    cafe.add(awning);

    const roof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(4.15, 2.45, 4)), roofMat);
    roof.position.y = 4.48;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = shadowsEnabled;
    cafe.add(roof);

    const finial = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.26, 8, 8)), woodMat);
    finial.position.y = 5.71;
    cafe.add(finial);

    const chimney = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.65, 1.4, 0.65)), curbMat);
    chimney.position.set(-1.35, 4.88, -1.1);
    chimney.castShadow = shadowsEnabled;
    cafe.add(chimney);

    const fascia = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.6, 0.65, 0.24)), woodMat);
    fascia.position.set(0, 2.92, 2.42);
    fascia.castShadow = shadowsEnabled;
    cafe.add(fascia);

    const cafeSignMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.signCafe,
        emissiveMap: textures.signCafe,
        emissive: "#ffd280",
        emissiveIntensity: 0.35,
        roughness: 0.5,
      })
    );
    const cafeSign = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.1, 0.62, 0.16)), cafeSignMat);
    cafeSign.position.set(0, 2.92, 2.56);
    cafe.add(cafeSign);

    registerPointLight(2, cafe, "#ffc46e", 1.6, 22, 1.25, 0, 2.6, 3.6);
    createGroundLightPool(cafe, 0, 0.14, 4.1, 0.34, true);

    disableRaycast(cafe);
    rootGroup.add(cafe);
    createLantern(13.0, groundHeightAt(13.0, 3.4), 3.4, true, 6);
  }

  // --- E. POS PANDANG SELATAN (BENCH) ---
  {
    const ovY = groundHeightAt(6.0, 20.0);
    const overlook = new THREE.Group();
    overlook.position.set(6.0, ovY, 20.0);

    const bench = new THREE.Group();
    bench.position.set(0, 0, 0.6);
    const seat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.0, 0.16, 0.74)), woodMat);
    seat.position.y = 0.52;
    seat.castShadow = shadowsEnabled;
    seat.userData.landmarkId = "overlook";
    bench.add(seat);
    const back = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.0, 0.55, 0.14)), woodMat);
    back.position.set(0, 0.85, 0.3);
    back.rotation.x = 0.15;
    back.castShadow = shadowsEnabled;
    back.userData.landmarkId = "overlook";
    bench.add(back);
    for (const lx of [-1.75, 1.75]) {
      const leg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.52, 0.62)), darkIronMat);
      leg.position.set(lx, 0.26, 0);
      leg.userData.landmarkId = "overlook";
      bench.add(leg);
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

    // 3 splayed wooden tripod legs meeting at the brass mount collar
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

    // Brass tripod hub & swivel yoke
    const hub = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.09, 0.1, 0.1, 8)), brassMat);
    hub.position.y = 1.04;
    hub.userData.landmarkId = "overlook";
    scopeGroup.add(hub);

    const neck = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.045, 0.05, 0.16, 8)), brassMat);
    neck.position.y = 1.15;
    neck.userData.landmarkId = "overlook";
    scopeGroup.add(neck);

    // Multi-part brass telescope barrel angled upward over the valley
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
    createLantern(9.4, groundHeightAt(9.4, 20.2), 20.2, true, 5);
  }

  // --- F. TRAMPOLIN JAMUR ---
  {
    const trampY = groundHeightAt(JURO_TRAMPOLINE_POS.x, JURO_TRAMPOLINE_POS.z);
    const trampGroup = new THREE.Group();
    trampGroup.position.set(JURO_TRAMPOLINE_POS.x, trampY, JURO_TRAMPOLINE_POS.z);
    trampGroup.scale.setScalar(JURO_TRAMPOLINE_POS.scale);

    const stemMat = trackMat(new THREE.MeshStandardMaterial({ color: "#fbf1dc", roughness: 0.82 }));
    const capMat = trackMat(
      new THREE.MeshStandardMaterial({ map: textures.mushroomCap, roughness: 0.48 })
    );

    const stem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.32, 0.42, 0.48, 14)), stemMat);
    stem.position.y = 0.24;
    stem.castShadow = shadowsEnabled;
    trampGroup.add(stem);

    const counterRing = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.68, 0.62, 0.10, 16)), woodMat);
    counterRing.position.y = 0.38;
    counterRing.castShadow = shadowsEnabled;
    trampGroup.add(counterRing);

    const cap = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.96, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.55)),
      capMat
    );
    cap.position.y = 0.42;
    cap.scale.set(1, 0.68, 1);
    cap.userData.landmarkId = "trampoline";
    cap.castShadow = shadowsEnabled;
    cap.receiveShadow = shadowsEnabled;
    trampGroup.add(cap);

    rootGroup.add(trampGroup);
  }

  // --- F2. DERMAGA SUNGAI (FISHING PIER) ---
  {
    const pierGroup = new THREE.Group();
    pierGroup.position.set(JURO_FISHING_PIER_POS.x, 0, JURO_FISHING_PIER_POS.z);
    pierGroup.rotation.y = JURO_FISHING_PIER_POS.rotY;

    const plankMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.woodPlank, roughness: 0.78 }));
    const ropeMat = trackMat(new THREE.MeshStandardMaterial({ color: "#d6b88d", roughness: 0.9 }));
    const crateMat = trackMat(new THREE.MeshStandardMaterial({ color: "#b57d47", roughness: 0.8 }));
    const bambooMat = trackMat(new THREE.MeshStandardMaterial({ color: "#caa24e", roughness: 0.58 }));

    // 6 Support pilings anchored into riverbed/shore (widened 3.8m deck for dual-Juro fishing)
    const pilingGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.13, 1.85, 8));
    for (const px of [-1.78, 0, 1.78]) {
      for (const pz of [-0.95, 0.95]) {
        const piling = new THREE.Mesh(pilingGeo, woodMat);
        piling.position.set(px, -0.38, pz);
        piling.castShadow = shadowsEnabled;
        piling.userData.landmarkId = "fishing_pier";
        pierGroup.add(piling);
      }
    }

    // Wooden plank deck (length 2.4m along local Z pointing out over river, width 3.85m)
    const plankGeo = trackGeo(new THREE.BoxGeometry(3.85, 0.12, 0.34));
    for (let i = 0; i < 6; i++) {
      const plank = new THREE.Mesh(plankGeo, plankMat);
      plank.position.set(0, JURO_FISHING_PIER_POS.deckY - 0.04, -0.95 + i * 0.38);
      plank.castShadow = shadowsEnabled;
      plank.receiveShadow = shadowsEnabled;
      plank.userData.landmarkId = "fishing_pier";
      pierGroup.add(plank);
    }

    // Stringer beams under widened deck
    const beamGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.14, 2.35));
    for (const bx of [-1.62, 0, 1.62]) {
      const beam = new THREE.Mesh(beamGeo, woodMat);
      beam.position.set(bx, JURO_FISHING_PIER_POS.deckY - 0.14, 0);
      pierGroup.add(beam);
    }

    // Mooring bollards on tip corners + side safety rope post
    const bollardGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.12, 0.62, 8));
    for (const bx of [-1.78, 1.78]) {
      const bollard = new THREE.Mesh(bollardGeo, woodMat);
      bollard.position.set(bx, JURO_FISHING_PIER_POS.deckY + 0.25, 0.96);
      bollard.castShadow = shadowsEnabled;
      bollard.userData.landmarkId = "fishing_pier";
      pierGroup.add(bollard);
    }

    // Side rope railing on left edge
    const sidePost = new THREE.Mesh(bollardGeo, woodMat);
    sidePost.position.set(-1.78, JURO_FISHING_PIER_POS.deckY + 0.25, -0.95);
    sidePost.castShadow = shadowsEnabled;
    pierGroup.add(sidePost);

    const railRope = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.035, 0.035, 1.92, 6)), ropeMat);
    railRope.rotation.x = Math.PI / 2;
    railRope.position.set(-1.78, JURO_FISHING_PIER_POS.deckY + 0.45, 0);
    pierGroup.add(railRope);

    // Tackle crate + bamboo fishing rod propped on right front corner
    const crate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.3, 0.34)), crateMat);
    crate.position.set(1.52, JURO_FISHING_PIER_POS.deckY + 0.15, 0.42);
    crate.rotation.y = 0.3;
    crate.castShadow = shadowsEnabled;
    crate.userData.landmarkId = "fishing_pier";
    pierGroup.add(crate);

    const rodGroup = new THREE.Group();
    rodGroup.position.set(1.72, JURO_FISHING_PIER_POS.deckY + 0.38, 0.92);
    rodGroup.rotation.set(0.45, 0.12, -0.14);
    const rodPole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.014, 0.032, 1.65, 6)), bambooMat);
    rodPole.position.y = 0.62;
    rodPole.castShadow = shadowsEnabled;
    rodPole.userData.landmarkId = "fishing_pier";
    rodGroup.add(rodPole);
    const rodReel = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 8)), darkIronMat);
    rodReel.rotation.z = Math.PI / 2;
    rodReel.position.set(0.04, 0.1, 0.02);
    rodGroup.add(rodReel);
    pierGroup.add(rodGroup);

    rootGroup.add(pierGroup);

    // Warm pier lantern placed on the grassy bank to the side of the pier entrance
    createLantern(14.9, groundHeightAt(14.9, 18.9), 18.9, true, 5);
  }

  // Attach prioritized point lights within GPU budget
  lightCandidates.sort((a, b) => a.priority - b.priority);
  for (let i = 0; i < Math.min(maxPointLights, lightCandidates.length); i++) {
    const { parent, light } = lightCandidates[i];
    parent.add(light);
    lanternLights.push(light);
  }

  // --- G. TREE STUMPS & FENCES (Instanced for minimal Android draw calls) ---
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
    const fenceRailGeo = trackGeo(new THREE.BoxGeometry(1, 0.1, 0.08));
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

  // --- H. API UNGGUN & TEMPAT DUDUK (Midpoint between Telescope Bench & Sofa Bed) ---
  {
    const cfX = JURO_CAMPFIRE_POS.x;
    const cfZ = JURO_CAMPFIRE_POS.z;
    const cfY = groundHeightAt(cfX, cfZ);
    const campfire = new THREE.Group();
    campfire.position.set(cfX, cfY, cfZ);
    campfire.rotation.y = JURO_CAMPFIRE_POS.rotationY;

    // Ring of 8 cozy rounded river stones
    const stoneRingGeo = trackGeo(new THREE.DodecahedronGeometry(0.2, 0));
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      const stone = new THREE.Mesh(stoneRingGeo, stoneMat);
      stone.position.set(Math.cos(angle) * 0.68, 0.1, Math.sin(angle) * 0.68);
      stone.scale.set(1.15, 0.72, 1.0);
      stone.castShadow = shadowsEnabled;
      campfire.add(stone);
    }

    // Dark ash base pad
    const ashMesh = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.62, 0.66, 0.05, 10)),
      darkIronMat
    );
    ashMesh.position.y = 0.025;
    campfire.add(ashMesh);

    // Crossed firewood logs
    const logGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.09, 0.92, 6));
    const logA = new THREE.Mesh(logGeo, woodMat);
    logA.position.y = 0.16;
    logA.rotation.set(0.22, 0.3, Math.PI / 2);
    campfire.add(logA);
    const logB = new THREE.Mesh(logGeo, woodMat);
    logB.position.y = 0.18;
    logB.rotation.set(-0.22, -0.9, Math.PI / 2);
    campfire.add(logB);

    // Stylized glowing low-poly flame cones (zero extra shadow maps)
    const outerFlameMat = trackMat(
      new THREE.MeshBasicMaterial({ color: "#f97316" })
    );
    const innerFlameMat = trackMat(
      new THREE.MeshBasicMaterial({ color: "#fde047" })
    );
    const outerFlame = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(0.32, 0.72, 7)),
      outerFlameMat
    );
    outerFlame.position.y = 0.48;
    campfire.add(outerFlame);
    const innerFlame = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(0.18, 0.48, 6)),
      innerFlameMat
    );
    innerFlame.position.y = 0.4;
    campfire.add(innerFlame);

    // Rustic wooden A-frame/crossbar support stand over the campfire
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

    // Iron hook rod hanging down from the crossbar
    const hookRod = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.42, 6)),
      darkIronMat
    );
    hookRod.position.set(0, 1.32, 0);
    campfire.add(hookRod);

    // Hanging cast-iron cooking cauldron pot
    const potGroup = new THREE.Group();
    potGroup.position.set(0, 0.92, 0);

    const potBody = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.38, 14, 10, 0, Math.PI * 2, Math.PI * 0.28, Math.PI * 0.72)),
      darkIronMat
    );
    potBody.scale.set(1.0, 0.88, 1.0);
    potBody.castShadow = shadowsEnabled;
    potGroup.add(potBody);

    const potRim = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.31, 0.042, 8, 16)),
      darkIronMat
    );
    potRim.position.y = 0.21;
    potRim.rotation.x = Math.PI / 2;
    potGroup.add(potRim);

    const stewMat = trackMat(
      new THREE.MeshBasicMaterial({ color: "#fb923c" })
    );
    const stewSurface = new THREE.Mesh(
      trackGeo(new THREE.CircleGeometry(0.285, 14)),
      stewMat
    );
    stewSurface.position.y = 0.19;
    stewSurface.rotation.x = -Math.PI / 2;
    potGroup.add(stewSurface);

    const bailHandle = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.34, 0.024, 6, 16, Math.PI)),
      darkIronMat
    );
    bailHandle.position.y = 0.21;
    potGroup.add(bailHandle);

    campfire.add(potGroup);

    // Two flanking rustic log benches facing the fire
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
    createGroundLightPool(campfire, 0, 0.05, 2.2, 0.35, true);
    disableRaycast(campfire);
    rootGroup.add(campfire);
  }

  // --- I. INTERACTIVE HITBOXES ---
  const landmarkHitboxes: THREE.Mesh[] = [];
  const hitboxMat = trackMat(new THREE.MeshBasicMaterial({ visible: false }));
  for (const lm of LANDMARKS) {
    if (lm.id === "cafe" || lm.id === "tunnel" || lm.id === "campfire") {
      const gy = walkableHeightAt(lm.position.x, lm.position.z);
      const hb = new THREE.Mesh(
        trackGeo(
          new THREE.CylinderGeometry(
            lm.id === "campfire" ? 2.2 : 2.6,
            lm.id === "campfire" ? 2.2 : 2.6,
            lm.id === "campfire" ? 2.4 : 4.2,
            8
          )
        ),
        hitboxMat
      );
      hb.position.set(lm.position.x, gy + (lm.id === "campfire" ? 1.1 : 2.0), lm.position.z);
      hb.userData.landmarkId = lm.id;
      rootGroup.add(hb);
      landmarkHitboxes.push(hb);
    }
  }

  const trampGy = groundHeightAt(JURO_TRAMPOLINE_POS.x, JURO_TRAMPOLINE_POS.z);
  const trampHb = new THREE.Mesh(
    trackGeo(
      new THREE.CylinderGeometry(
        1.05 * JURO_TRAMPOLINE_POS.scale,
        1.05 * JURO_TRAMPOLINE_POS.scale,
        0.58 * JURO_TRAMPOLINE_POS.scale,
        10
      )
    ),
    hitboxMat
  );
  trampHb.position.set(
    JURO_TRAMPOLINE_POS.x,
    trampGy + 0.36 * JURO_TRAMPOLINE_POS.scale,
    JURO_TRAMPOLINE_POS.z
  );
  trampHb.userData.landmarkId = "trampoline";
  rootGroup.add(trampHb);
  landmarkHitboxes.push(trampHb);

  const pierHb = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(4.2, 1.5, 2.7)),
    hitboxMat
  );
  pierHb.position.set(
    JURO_FISHING_PIER_POS.x,
    JURO_FISHING_PIER_POS.deckY + 0.45,
    JURO_FISHING_PIER_POS.z
  );
  pierHb.rotation.y = JURO_FISHING_PIER_POS.rotY;
  pierHb.userData.landmarkId = "fishing_pier";
  rootGroup.add(pierHb);
  landmarkHitboxes.push(pierHb);

  return landmarkHitboxes;
}
