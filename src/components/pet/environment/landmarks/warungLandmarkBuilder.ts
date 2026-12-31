import * as THREE from "three";
import { VALLEY_LANTERN_POSTS, groundHeightAt } from "../../../../engine/world/mapTerrain";
import {
  createLatheVesselGeometry,
  createSoftBoxGeometry,
} from "../../../../engine/world/softDioramaKit";
import { disableRaycast, type WorldBuildContext } from "../worldBuilderTypes";
import type { LandmarkLightingHelpers } from "./landmarkLightingHelpers";

/**
 * Builds Warung Pak Koko ("warung-pak-koko") with its hollow interior,
 * shelves, 18 countertop/rack props, Pak Koko shopkeeper NPC, roof/sign,
 * progressive upgrade tiers ("warung-tier-2", "warung-tier-3", "warung-tier-4"),
 * and front plaza lantern.
 */
export function buildWarungLandmark(
  ctx: WorldBuildContext,
  helpers: LandmarkLightingHelpers
): void {
  const {
    rootGroup,
    textures,
    shadowsEnabled,
    trackGeo,
    trackMat,
    getCachedStdMat,
    woodMat,
    stoneMat,
    darkIronMat,
    bulbMat,
    curbMat,
    lanternBulbs,
    registerPointLight,
  } = ctx;

  const warungLevel = ctx.warungLevel ?? 1;
  const plazaY = groundHeightAt(14.2, 1.7);
  const cafe = new THREE.Group();
  cafe.name = "warung-pak-koko";
  cafe.userData = { landmarkId: "cafe", warungLevel };
  cafe.position.set(16.5, plazaY, 0.7);
  // Rotate 90 deg left from -PI/6 so storefront faces straight toward the mine tunnel & path
  cafe.rotation.y = -Math.PI / 6 - Math.PI / 2;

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
    // Depth inset to 3.96 so side walls butt cleanly between front/back walls (zero corner Z-fighting)
    const sideWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 2.8, 3.96)), wallMat);
    sideWall.position.set(side * 2.29, 1.75, 0);
    sideWall.castShadow = shadowsEnabled;
    sideWall.receiveShadow = shadowsEnabled;
    mainBody.add(sideWall);

    const sideInterior = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.06, 2.6, 3.92)),
      interiorWallMat
    );
    sideInterior.position.set(side * 2.15, 1.75, 0);
    mainBody.add(sideInterior);
  }

  // Inset ceiling slab inside wall envelope to prevent coplanar Z-fighting on outer walls
  const ceilingSlab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.36, 0.2, 3.96)), wallMat);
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

  const lanternBulbMat = trackMat(new THREE.MeshBasicMaterial({ color: "#fde68a" }));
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
    // Countertop items beside Pak Koko (resting cleanly on raised counter top y=1.305)
    { x: -1.24, y: 1.405, z: 2.26, kind: "jar", color: "#fde047" },
    { x: -0.96, y: 1.385, z: 2.26, kind: "box", color: "#f43f5e" },
    { x: 0.98, y: 1.385, z: 2.26, kind: "box", color: "#38bdf8" },
    { x: 1.24, y: 1.425, z: 2.26, kind: "bottle", color: "#34d399" },
  ];
  const bottleGeo = trackGeo(
    createLatheVesselGeometry(
      [
        [0.01, -0.11],
        [0.078, -0.11],
        [0.082, 0.0],
        [0.044, 0.055],
        [0.036, 0.1],
        [0.045, 0.11],
        [0.03, 0.11],
      ],
      10
    )
  );
  const jarGeo = trackGeo(
    createLatheVesselGeometry(
      [
        [0.01, -0.08],
        [0.082, -0.08],
        [0.092, -0.02],
        [0.086, 0.055],
        [0.068, 0.078],
        [0.076, 0.088],
        [0.058, 0.088],
      ],
      10
    )
  );
  const boxGeo = trackGeo(createSoftBoxGeometry(0.18, 0.14, 0.16, 0.025, 2));
  const corkGeo = trackGeo(new THREE.CylinderGeometry(0.036, 0.04, 0.05, 8));
  const corkMat = trackMat(new THREE.MeshStandardMaterial({ color: "#d6b88d", roughness: 0.85 }));

  for (const p of propSpecs) {
    const mat = getCachedStdMat(p.color, 0.38, 0);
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

  // Raised 0.025 above frontLower (top y=1.28) so counter ledge never Z-fights
  const serviceShelf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 0.2, 0.82)), woodMat);
  serviceShelf.position.set(0, 1.205, 2.2);
  cafe.add(serviceShelf);

  // Shopkeeper NPC ("Pak Koko") standing INSIDE behind the counter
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
    const eyeMat = trackMat(new THREE.MeshBasicMaterial({ color: "#18181b" }));
    const shineMat = trackMat(new THREE.MeshBasicMaterial({ color: "#ffffff" }));
    const blushMat = trackMat(
      new THREE.MeshBasicMaterial({ color: "#fb7185", transparent: true, opacity: 0.68 })
    );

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
  awning.position.set(0, 2.42, 2.7);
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

  // Progressive 3D Warung Upgrades (staying strictly inside the plinth footprint)
  if (warungLevel >= 2) {
    const tier2Group = new THREE.Group();
    tier2Group.name = "warung-tier-2";

    const soilMat = trackMat(new THREE.MeshStandardMaterial({ color: "#4e342e", roughness: 0.92 }));
    const leafMat = trackMat(new THREE.MeshStandardMaterial({ color: "#16a34a", roughness: 0.78 }));
    const flowerColors = ["#f97316", "#facc15", "#fb7185"];
    const planterBoxGeo = trackGeo(new THREE.BoxGeometry(0.84, 0.3, 0.38));
    const soilGeo = trackGeo(new THREE.BoxGeometry(0.74, 0.08, 0.28));
    const bushGeo = trackGeo(new THREE.SphereGeometry(0.14, 8, 6));
    const blossomGeo = trackGeo(new THREE.SphereGeometry(0.065, 8, 6));

    for (const px of [-2.05, 2.05]) {
      const planter = new THREE.Group();
      planter.position.set(px, 0.5, 2.34);

      const box = new THREE.Mesh(planterBoxGeo, woodMat);
      box.castShadow = shadowsEnabled;
      planter.add(box);

      const soil = new THREE.Mesh(soilGeo, soilMat);
      soil.position.y = 0.14;
      planter.add(soil);

      [-0.22, 0, 0.22].forEach((bx, idx) => {
        const bush = new THREE.Mesh(bushGeo, leafMat);
        bush.position.set(bx, 0.22, 0);
        bush.scale.set(1.0, 0.85, 0.9);
        planter.add(bush);

        const bloomMat = getCachedStdMat(flowerColors[idx % flowerColors.length], 0.6, 0);
        const bloom = new THREE.Mesh(blossomGeo, bloomMat);
        bloom.position.set(bx, 0.34, 0.03);
        planter.add(bloom);
      });

      tier2Group.add(planter);
    }

    const brassCapMat = trackMat(
      new THREE.MeshStandardMaterial({ color: "#eab308", metalness: 0.65, roughness: 0.3 })
    );
    const bracketGeo = trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 0.24, 6));
    const capGeo = trackGeo(new THREE.ConeGeometry(0.13, 0.1, 8));
    const hangingBulbGeo = trackGeo(new THREE.SphereGeometry(0.09, 8, 8));

    for (const lx of [-1.62, 1.62]) {
      const bracket = new THREE.Mesh(bracketGeo, darkIronMat);
      bracket.position.set(lx, 2.32, 2.64);
      tier2Group.add(bracket);

      const cap = new THREE.Mesh(capGeo, brassCapMat);
      cap.position.set(lx, 2.24, 2.64);
      tier2Group.add(cap);

      const hangingBulb = new THREE.Mesh(hangingBulbGeo, bulbMat);
      hangingBulb.position.set(lx, 2.13, 2.64);
      lanternBulbs.push(hangingBulb);
      tier2Group.add(hangingBulb);
    }

    cafe.add(tier2Group);
  }

  if (warungLevel >= 3) {
    const tier3Group = new THREE.Group();
    tier3Group.name = "warung-tier-3";

    // Standing wooden chalkboard menu on left terrace (within plinth |x|<=2.6)
    const menuGroup = new THREE.Group();
    menuGroup.position.set(-2.42, 0.35, 1.78);
    menuGroup.rotation.y = Math.PI / 8;

    const boardFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.92, 0.56)), woodMat);
    boardFrame.position.y = 0.46;
    boardFrame.castShadow = shadowsEnabled;
    menuGroup.add(boardFrame);

    const slateMat = trackMat(new THREE.MeshStandardMaterial({ color: "#1e293b", roughness: 0.9 }));
    const slateFace = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.03, 0.72, 0.44)), slateMat);
    slateFace.position.set(0.055, 0.48, 0);
    menuGroup.add(slateFace);

    const chalkMat = trackMat(new THREE.MeshBasicMaterial({ color: "#fef3c7" }));
    for (const cy of [0.64, 0.49, 0.34]) {
      const line = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.015, 0.045, 0.28)), chalkMat);
      line.position.set(0.072, cy, 0);
      menuGroup.add(line);
    }
    tier3Group.add(menuGroup);

    // Oak merchant barrel & citrus crate on right terrace
    const barrelGroup = new THREE.Group();
    barrelGroup.position.set(2.4, 0.35, 1.78);

    const barrel = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.24, 0.22, 0.58, 10)),
      woodMat
    );
    barrel.position.y = 0.29;
    barrel.castShadow = shadowsEnabled;
    barrelGroup.add(barrel);

    for (const hy of [0.14, 0.44]) {
      const hoop = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.246, 0.246, 0.05, 10)),
        darkIronMat
      );
      hoop.position.y = hy;
      barrelGroup.add(hoop);
    }

    const citrusMat = trackMat(new THREE.MeshStandardMaterial({ color: "#f97316", roughness: 0.42 }));
    const citrusGeo = trackGeo(new THREE.SphereGeometry(0.085, 8, 6));
    for (const [cx, cy, cz] of [
      [-0.08, 0.64, -0.04],
      [0.08, 0.64, -0.04],
      [0, 0.64, 0.08],
      [0, 0.74, 0.01],
    ] as const) {
      const orange = new THREE.Mesh(citrusGeo, citrusMat);
      orange.position.set(cx, cy, cz);
      barrelGroup.add(orange);
    }
    tier3Group.add(barrelGroup);

    // Awning pennant bunting along front edge
    const flagColors = ["#ea580c", "#fef3c7", "#15803d"];
    const flagGeo = trackGeo(new THREE.ConeGeometry(0.11, 0.22, 3));
    for (let i = 0; i < 7; i++) {
      const fx = -1.35 + i * 0.45;
      const flagMat = getCachedStdMat(flagColors[i % flagColors.length], 0.65, 0);
      const flag = new THREE.Mesh(flagGeo, flagMat);
      flag.position.set(fx, 2.24, 3.32);
      flag.rotation.z = Math.PI;
      tier3Group.add(flag);
    }

    // Golden brass trim bars framing cafeSign
    const goldTrimMat = trackMat(
      new THREE.MeshStandardMaterial({ color: "#eab308", metalness: 0.7, roughness: 0.25 })
    );
    for (const ty of [3.25, 2.59]) {
      const trimBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.26, 0.06, 0.2)), goldTrimMat);
      trimBar.position.set(0, ty, 2.58);
      tier3Group.add(trimBar);
    }

    cafe.add(tier3Group);
  }

  if (warungLevel >= 4) {
    const tier4Group = new THREE.Group();
    tier4Group.name = "warung-tier-4";

    const goldMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: "#facc15",
        emissive: "#d97706",
        emissiveIntensity: 0.45,
        metalness: 0.75,
        roughness: 0.22,
      })
    );

    // Grand golden spire & diamond crest atop roof finial
    const spireCollar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.28, 0.34, 0.14, 8)), goldMat);
    spireCollar.position.set(0, 5.88, 0);
    tier4Group.add(spireCollar);

    const spireShaft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.05, 0.1, 0.38, 8)), goldMat);
    spireShaft.position.set(0, 6.1, 0);
    tier4Group.add(spireShaft);

    const crest = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.18, 0)), goldMat);
    crest.position.set(0, 6.42, 0);
    crest.scale.set(0.95, 1.35, 0.95);
    tier4Group.add(crest);

    // Terracotta-and-gold welcome mat on front plinth step
    const matBase = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.8, 0.04, 0.34)),
      trackMat(new THREE.MeshStandardMaterial({ color: "#b91c1c", roughness: 0.9 }))
    );
    matBase.position.set(0, 0.36, 2.44);
    tier4Group.add(matBase);

    const matBorder = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.56, 0.046, 0.2)), goldMat);
    matBorder.position.set(0, 0.36, 2.44);
    tier4Group.add(matBorder);

    // Pak Koko Master Merchant gold badge & cap band
    const capBand = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.262, 0.275, 0.045, 14)), goldMat);
    capBand.position.set(0, 1.83, 1.45);
    tier4Group.add(capBand);

    const merchantBadge = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 10)), goldMat);
    merchantBadge.rotation.x = Math.PI / 2;
    merchantBadge.position.set(0.11, 1.44, 1.77);
    tier4Group.add(merchantBadge);

    cafe.add(tier4Group);
  }

  registerPointLight(2, cafe, "#ffc46e", 1.6, 22, 1.25, 0, 2.6, 3.6);
  helpers.createGroundLightPool(cafe, 0, 0.14, 4.1, 0.34, true);

  disableRaycast(cafe);
  rootGroup.add(cafe);
  const warungLantern = VALLEY_LANTERN_POSTS.warungPlaza;
  helpers.createLantern(
    warungLantern.x,
    groundHeightAt(warungLantern.x, warungLantern.z),
    warungLantern.z,
    true,
    6
  );
}
