import * as THREE from "three";
import { VALLEY_LANTERN_POSTS, groundHeightAt } from "../../../../engine/world/mapTerrain";
import {
  createLatheVesselGeometry,
  createSoftBoxGeometry,
} from "../../../../engine/world/softDioramaKit";
import { disableRaycast, type WorldBuildContext } from "../worldBuilderTypes";
import type { LandmarkLightingHelpers } from "./landmarkLightingHelpers";

/**
 * Builds the path/canal street lanterns, Mine Tunnel gate with crystal ledges,
 * and Bukit Santai sofa bed lounge with bedside lamp and stone stairs.
 */
export function buildTunnelAndLoungeLandmarks(
  ctx: WorldBuildContext,
  helpers: LandmarkLightingHelpers
): void {
  const {
    rootGroup,
    textures,
    shadowsEnabled,
    trackGeo,
    trackMat,
    stoneMat,
    bulbMat,
    lanternBulbs,
    registerPointLight,
  } = ctx;

  // --- A. LAMPU TEPI JALUR & KANAL ---
  const westCanal = VALLEY_LANTERN_POSTS.westCanal;
  const northFarmPath = VALLEY_LANTERN_POSTS.northFarmPath;
  helpers.createLantern(westCanal.x, groundHeightAt(westCanal.x, westCanal.z), westCanal.z, true, 4);
  helpers.createLantern(
    northFarmPath.x,
    groundHeightAt(northFarmPath.x, northFarmPath.z),
    northFarmPath.z,
    true,
    3
  );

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

    const voidMat = trackMat(new THREE.MeshBasicMaterial({ color: "#141821" }));
    const caveVoid = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.5, 3.1, 2.2)), voidMat);
    caveVoid.position.set(0, 1.15, -1.85);
    tunnel.add(caveVoid);

    // Structured inner stone walls & ceiling lining so terrain never pokes into the tunnel
    const innerStoneMat = trackMat(
      new THREE.MeshStandardMaterial({ color: "#4b5563", roughness: 0.92, flatShading: true })
    );
    const innerTimberMat = trackMat(
      new THREE.MeshStandardMaterial({ color: "#78492a", roughness: 0.86 })
    );
    for (const sx of [-1.72, 1.72]) {
      const innerWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 3.1, 2.2)), innerStoneMat);
      innerWall.position.set(sx, 1.15, -0.95);
      tunnel.add(innerWall);
    }
    const innerCeiling = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.6, 0.35, 2.2)), innerStoneMat);
    innerCeiling.position.set(0, 2.72, -0.95);
    tunnel.add(innerCeiling);

    // Inner wooden mine support frame (soft-bevel timbers)
    const supportPostGeo = trackGeo(createSoftBoxGeometry(0.19, 2.85, 0.19, 0.03, 2));
    const supportBeamGeo = trackGeo(createSoftBoxGeometry(3.15, 0.21, 0.21, 0.03, 2));
    for (const bz of [-0.65, -1.35]) {
      for (const sx of [-1.46, 1.46]) {
        const post = new THREE.Mesh(supportPostGeo, innerTimberMat);
        post.position.set(sx, 1.1, bz);
        tunnel.add(post);
      }
      const beam = new THREE.Mesh(supportBeamGeo, innerTimberMat);
      beam.position.set(0, 2.52, bz);
      tunnel.add(beam);
    }

    // Mini mine cart rail tracks leading into the cave mouth
    const railIronMat = trackMat(
      new THREE.MeshStandardMaterial({ color: "#64748b", metalness: 0.52, roughness: 0.42 })
    );
    const sleeperGeo = trackGeo(createSoftBoxGeometry(1.55, 0.07, 0.16, 0.02, 1));
    for (const tz of [1.25, 0.55, -0.15, -0.85]) {
      const sleeper = new THREE.Mesh(sleeperGeo, innerTimberMat);
      sleeper.position.set(0, -0.36, tz);
      tunnel.add(sleeper);
    }
    const railGeo = trackGeo(createSoftBoxGeometry(0.08, 0.08, 2.75, 0.015, 1));
    for (const rx of [-0.52, 0.52]) {
      const rail = new THREE.Mesh(railGeo, railIronMat);
      rail.position.set(rx, -0.3, 0.2);
      tunnel.add(rail);
    }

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

    const cageCapGeo = trackGeo(createSoftBoxGeometry(0.32, 0.08, 0.32, 0.02, 1));
    const cageBarGeo = trackGeo(createSoftBoxGeometry(0.04, 0.36, 0.04, 0.01, 1));
    const cageBracketGeo = trackGeo(createSoftBoxGeometry(0.12, 0.1, 0.34, 0.02, 1));
    const cageIronMat = trackMat(
      new THREE.MeshStandardMaterial({ color: "#334155", metalness: 0.45, roughness: 0.48 })
    );
    for (const sx of [-2.1, 2.1]) {
      const bracket = new THREE.Mesh(cageBracketGeo, cageIronMat);
      bracket.position.set(sx, 2.38, 0.78);
      tunnel.add(bracket);
      const capTop = new THREE.Mesh(cageCapGeo, cageIronMat);
      capTop.position.set(sx, 2.35, 0.94);
      tunnel.add(capTop);
      const capBot = new THREE.Mesh(cageCapGeo, cageIronMat);
      capBot.position.set(sx, 1.95, 0.94);
      tunnel.add(capBot);
      for (const [bx, bz] of [
        [-0.12, -0.12],
        [0.12, -0.12],
        [-0.12, 0.12],
        [0.12, 0.12],
      ]) {
        const bar = new THREE.Mesh(cageBarGeo, cageIronMat);
        bar.position.set(sx + bx, 2.15, 0.94 + bz);
        tunnel.add(bar);
      }
      const bulb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.14, 8, 8)), bulbMat);
      bulb.position.set(sx, 2.15, 0.94);
      tunnel.add(bulb);
      lanternBulbs.push(bulb);
    }

    // Small wooden crystal crate resting cleanly clear of the left stone pillar
    const crateMat = trackMat(new THREE.MeshStandardMaterial({ color: "#9a6338", roughness: 0.84 }));
    const crateBody = new THREE.Mesh(
      trackGeo(createSoftBoxGeometry(0.72, 0.46, 0.64, 0.04, 2)),
      crateMat
    );
    crateBody.position.set(-2.55, -0.14, 1.18);
    crateBody.rotation.y = 0.24;
    crateBody.castShadow = shadowsEnabled;
    crateBody.receiveShadow = shadowsEnabled;
    tunnel.add(crateBody);

    // Stone ledges + Crystal Clusters anchored cleanly on tunnel walls
    const ledgeGeo = trackGeo(createSoftBoxGeometry(0.54, 0.56, 0.56, 0.05, 2));
    const ledgeOffsets: Array<[number, number, number]> = [
      [-1.36, -0.35, -0.22],
      [1.36, -0.35, -0.22],
      [-1.34, -0.35, -0.98],
      [1.34, -0.35, -0.98],
    ];
    for (const [lx, ly, lz] of ledgeOffsets) {
      const ledge = new THREE.Mesh(ledgeGeo, innerStoneMat);
      ledge.position.set(lx, ly, lz);
      tunnel.add(ledge);
    }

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
      { x: -1.34, y: 0.1, z: -0.22, rx: 0.1, rz: -0.24, s: 0.48, color: "#10b981", emissive: "#059669" },
      { x: -1.24, y: 0.02, z: -0.08, rx: -0.08, rz: -0.38, s: 0.34, color: "#a855f7", emissive: "#7e22ce" },
      { x: 1.34, y: 0.1, z: -0.22, rx: 0.1, rz: 0.24, s: 0.5, color: "#f59e0b", emissive: "#d97706" },
      { x: 1.24, y: 0.02, z: -0.08, rx: -0.08, rz: 0.38, s: 0.34, color: "#e2e8f0", emissive: "#94a3b8" },
      { x: -1.32, y: 0.1, z: -0.98, rx: 0.06, rz: -0.22, s: 0.42, color: "#c084fc", emissive: "#9333ea" },
      { x: 1.32, y: 0.1, z: -0.98, rx: -0.06, rz: 0.22, s: 0.44, color: "#34d399", emissive: "#059669" },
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
    const rugMat = trackMat(new THREE.MeshStandardMaterial({ color: "#e9d5b5", roughness: 0.9 }));
    const rugRimMat = trackMat(new THREE.MeshStandardMaterial({ color: "#d98b2b", roughness: 0.86 }));

    // Cozy oval woven rug resting flush on the hilltop beneath the lounge
    const rugOuter = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.35, 2.4, 0.035, 20)), rugRimMat);
    rugOuter.position.set(0.25, 0.018, 0);
    rugOuter.scale.set(0.86, 1, 1.18);
    rugOuter.receiveShadow = shadowsEnabled;
    disableRaycast(rugOuter);
    lounge.add(rugOuter);

    const rugInner = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.1, 2.12, 0.04, 20)), rugMat);
    rugInner.position.set(0.25, 0.022, 0);
    rugInner.scale.set(0.86, 1, 1.18);
    rugInner.receiveShadow = shadowsEnabled;
    disableRaycast(rugInner);
    lounge.add(rugInner);

    const baseFrame = new THREE.Mesh(
      trackGeo(createSoftBoxGeometry(2.35, 0.24, 4.4, 0.06, 2)),
      sofaFrameMat
    );
    baseFrame.position.set(-0.35, 0.12, 0);
    baseFrame.receiveShadow = shadowsEnabled;
    baseFrame.castShadow = shadowsEnabled;
    baseFrame.userData = { landmarkId: "bed" };
    lounge.add(baseFrame);

    const backWall = new THREE.Mesh(
      trackGeo(createSoftBoxGeometry(0.4, 0.62, 4.4, 0.12, 2)),
      sofaFrameMat
    );
    backWall.position.set(-1.42, 0.42, 0);
    backWall.castShadow = shadowsEnabled;
    backWall.userData = { landmarkId: "bed" };
    lounge.add(backWall);

    const armrestGeo = trackGeo(createSoftBoxGeometry(2.0, 0.46, 0.34, 0.1, 2));
    for (const sz of [-2.08, 2.08]) {
      const armrest = new THREE.Mesh(armrestGeo, sofaFrameMat);
      armrest.position.set(-0.32, 0.35, sz);
      armrest.castShadow = shadowsEnabled;
      armrest.userData = { landmarkId: "bed" };
      lounge.add(armrest);
    }

    const mattress = new THREE.Mesh(
      trackGeo(createSoftBoxGeometry(1.94, 0.3, 3.92, 0.1, 2)),
      cushionMat
    );
    mattress.position.set(-0.35, 0.3, 0);
    mattress.receiveShadow = shadowsEnabled;
    mattress.userData = { landmarkId: "bed" };
    lounge.add(mattress);

    // Three plush rounded pillows resting cleanly atop the mattress (top y=0.45) and against backWall (x=-1.22)
    const pillowGeo = trackGeo(new THREE.SphereGeometry(0.35, 12, 9));
    for (const [pz, rotY] of [
      [-1.18, 0.1],
      [0, -0.04],
      [1.18, -0.1],
    ] as const) {
      const pillow = new THREE.Mesh(pillowGeo, pillowMat);
      pillow.position.set(-0.98, 0.56, pz);
      pillow.scale.set(0.52, 0.52, 1.02);
      pillow.rotation.set(0, rotY, 0.22);
      lounge.add(pillow);
    }

    const tableMat = trackMat(new THREE.MeshStandardMaterial({ color: "#7c4f34", roughness: 0.7 }));
    const table = new THREE.Mesh(
      trackGeo(createSoftBoxGeometry(0.74, 0.42, 0.7, 0.06, 2)),
      tableMat
    );
    table.position.set(-0.35, 0.21, -2.65);
    table.castShadow = shadowsEnabled;
    table.receiveShadow = shadowsEnabled;
    lounge.add(table);

    const drawerFront = new THREE.Mesh(
      trackGeo(createSoftBoxGeometry(0.06, 0.18, 0.52, 0.02, 1)),
      sofaFrameMat
    );
    drawerFront.position.set(0.01, 0.22, -2.65);
    disableRaycast(drawerFront);
    lounge.add(drawerFront);

    const knobMat = trackMat(new THREE.MeshStandardMaterial({ color: "#f59e0b", metalness: 0.8, roughness: 0.2 }));
    const knob = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.045, 8, 8)), knobMat);
    knob.position.set(0.05, 0.22, -2.65);
    disableRaycast(knob);
    lounge.add(knob);

    const lampBase = new THREE.Mesh(
      trackGeo(
        createLatheVesselGeometry(
          [
            [0.01, 0],
            [0.16, 0],
            [0.15, 0.05],
            [0.09, 0.1],
            [0.04, 0.14],
          ],
          12
        )
      ),
      tableMat
    );
    lampBase.position.set(-0.35, 0.42, -2.65);
    disableRaycast(lampBase);
    lounge.add(lampBase);

    const lampStem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.32, 8)), knobMat);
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
    const shade = new THREE.Mesh(
      trackGeo(
        createLatheVesselGeometry(
          [
            [0.31, -0.14],
            [0.32, -0.1],
            [0.24, 0.08],
            [0.19, 0.14],
          ],
          14
        )
      ),
      shadeMat
    );
    shade.position.set(-0.35, 0.82, -2.65);
    disableRaycast(shade);
    lounge.add(shade);

    const bedBulb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.08, 8, 8)), bulbMat);
    bedBulb.position.set(-0.35, 0.8, -2.65);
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

    const stairStepGeo = trackGeo(createSoftBoxGeometry(0.82, 0.22, 1.92, 0.05, 2));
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
}
