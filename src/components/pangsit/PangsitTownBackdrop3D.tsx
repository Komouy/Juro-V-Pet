import React, { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { GraphicsTier } from "../../engine/world/graphicsProfile";
import {
  createLatheVesselGeometry,
  createSoftBoxGeometry,
  createTaperedLimbGeometry,
  getSharedContactShadowAssets,
  getSharedSoftClayMaterial,
  mergeDioramaParts,
  type DioramaPartSpec,
} from "../../engine/world/softDioramaKit";
import { NOOP_RAYCAST } from "../pet/environment/worldBuilderTypes";

const PEDESTRIAN_OUTFITS = [
  "#3B82F6",
  "#E0822B",
  "#10B981",
  "#8B5CF6",
  "#E14D43",
  "#14B8A6",
  "#EA6C20",
  "#6366F1",
];

const PEDESTRIAN_HAIR = ["#2B211A", "#4A2C1D", "#1E1B18", "#5C2D16", "#3F3F46"];
const PEDESTRIAN_SKIN = ["#F2C9AE", "#E8BA9E", "#DBA785", "#F0C8AA"];

interface PedestrianSharedGeo {
  headGeo: THREE.SphereGeometry;
  hairGeo: THREE.SphereGeometry;
  torsoGeo: THREE.BufferGeometry;
  legGeo: THREE.BufferGeometry;
  armGeo: THREE.BufferGeometry;
  handGeo: THREE.SphereGeometry;
}

/**
 * Instanced soft-capsule human crowd strolling along the roadside & plaza,
 * complete with naturally swinging arms and hands + soft contact-AO shadow disc.
 */
let _sharedPedestrianGeos: PedestrianSharedGeo | null = null;
function getSharedPedestrianGeos(): PedestrianSharedGeo {
  if (!_sharedPedestrianGeos) {
    _sharedPedestrianGeos = {
      headGeo: new THREE.SphereGeometry(0.225, 12, 10),
      hairGeo: new THREE.SphereGeometry(0.24, 12, 9, 0, Math.PI * 2, 0, Math.PI * 0.58),
      torsoGeo: createTaperedLimbGeometry(0.185, 0.245, 0.56, 12),
      legGeo: createTaperedLimbGeometry(0.068, 0.058, 0.44, 8),
      armGeo: createTaperedLimbGeometry(0.048, 0.042, 0.34, 8),
      handGeo: new THREE.SphereGeometry(0.048, 8, 6),
    };
  }
  return _sharedPedestrianGeos;
}

const PlazaPedestrianPool: React.FC<{ tier: GraphicsTier }> = React.memo(({ tier }) => {
  const count = tier === "low" ? 2 : tier === "balanced" ? 4 : 8;
  const showHands = tier === "high";

  const shadowRef = useRef<THREE.InstancedMesh>(null);
  const leftLegRef = useRef<THREE.InstancedMesh>(null);
  const rightLegRef = useRef<THREE.InstancedMesh>(null);
  const leftArmRef = useRef<THREE.InstancedMesh>(null);
  const rightArmRef = useRef<THREE.InstancedMesh>(null);
  const leftHandRef = useRef<THREE.InstancedMesh>(null);
  const rightHandRef = useRef<THREE.InstancedMesh>(null);
  const torsoRef = useRef<THREE.InstancedMesh>(null);
  const headRef = useRef<THREE.InstancedMesh>(null);
  const hairRef = useRef<THREE.InstancedMesh>(null);

  const shadowAssets = useMemo(() => getSharedContactShadowAssets(), []);
  const geos = getSharedPedestrianGeos();

  const agents = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        laneZ: -3.3 - (i % 3) * 2.25,
        dir: i % 2 === 0 ? 1 : -1,
        speed: 0.9 + (i % 4) * 0.24,
        phase: (i / count) * 28 - 14,
        outfitColor: new THREE.Color(PEDESTRIAN_OUTFITS[i % PEDESTRIAN_OUTFITS.length]),
        hairColor: new THREE.Color(PEDESTRIAN_HAIR[i % PEDESTRIAN_HAIR.length]),
        skinColor: new THREE.Color(PEDESTRIAN_SKIN[i % PEDESTRIAN_SKIN.length]),
      })),
    [count]
  );

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const frameAccumRef = useRef(0);
  const lambertMat = useMemo(() => new THREE.MeshLambertMaterial({ color: "#FFFFFF" }), []);
  const pantsMat = useMemo(() => new THREE.MeshLambertMaterial({ color: "#443A32" }), []);

  useEffect(() => {
    return () => {
      lambertMat.dispose();
      pantsMat.dispose();
    };
  }, [lambertMat, pantsMat]);

  useEffect(() => {
    if (torsoRef.current) {
      agents.forEach((a, i) => torsoRef.current!.setColorAt(i, a.outfitColor));
      if (torsoRef.current.instanceColor) torsoRef.current.instanceColor.needsUpdate = true;
    }
    if (leftArmRef.current) {
      agents.forEach((a, i) => leftArmRef.current!.setColorAt(i, a.outfitColor));
      if (leftArmRef.current.instanceColor) leftArmRef.current.instanceColor.needsUpdate = true;
    }
    if (rightArmRef.current) {
      agents.forEach((a, i) => rightArmRef.current!.setColorAt(i, a.outfitColor));
      if (rightArmRef.current.instanceColor) rightArmRef.current.instanceColor.needsUpdate = true;
    }
    if (headRef.current) {
      agents.forEach((a, i) => headRef.current!.setColorAt(i, a.skinColor));
      if (headRef.current.instanceColor) headRef.current.instanceColor.needsUpdate = true;
    }
    if (leftHandRef.current) {
      agents.forEach((a, i) => leftHandRef.current!.setColorAt(i, a.skinColor));
      if (leftHandRef.current.instanceColor) leftHandRef.current.instanceColor.needsUpdate = true;
    }
    if (rightHandRef.current) {
      agents.forEach((a, i) => rightHandRef.current!.setColorAt(i, a.skinColor));
      if (rightHandRef.current.instanceColor) rightHandRef.current.instanceColor.needsUpdate = true;
    }
    if (hairRef.current) {
      agents.forEach((a, i) => hairRef.current!.setColorAt(i, a.hairColor));
      if (hairRef.current.instanceColor) hairRef.current.instanceColor.needsUpdate = true;
    }
  }, [agents]);

  useFrame((state, delta) => {
    // Throttle distant background crowd animation to 20Hz on mobile tiers to save CPU/GPU uploads
    frameAccumRef.current += Math.min(delta, 0.05);
    const minStep = tier === "high" ? 0.016 : 0.05;
    if (frameAccumRef.current < minStep) return;
    frameAccumRef.current = 0;

    const t = state.clock.elapsedTime;
    const sh = shadowRef.current;
    const ll = leftLegRef.current;
    const rl = rightLegRef.current;
    const la = leftArmRef.current;
    const ra = rightArmRef.current;
    const lh = leftHandRef.current;
    const rh = rightHandRef.current;
    const tr = torsoRef.current;
    const hd = headRef.current;
    const hr = hairRef.current;
    if (!sh || !ll || !rl || !la || !ra || !tr || !hd || !hr) return;

    for (let i = 0; i < agents.length; i += 1) {
      const a = agents[i];
      const rawX = (((a.phase + t * a.speed * a.dir + 15) % 30) + 30) % 30 - 15;
      const stride = Math.sin(t * 6.0 + i * 1.4);
      const bob = Math.abs(stride) * 0.036;
      const yaw = a.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      const armSwing = stride * 0.36;

      // Ground contact shadow
      dummy.position.set(rawX, 0.025, a.laneZ);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.34, 1, 0.28);
      dummy.updateMatrix();
      sh.setMatrixAt(i, dummy.matrix);

      // Left leg
      dummy.position.set(rawX + stride * 0.07 * a.dir, 0.27, a.laneZ - 0.085);
      dummy.rotation.set(0, yaw, stride * 0.22);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      ll.setMatrixAt(i, dummy.matrix);

      // Right leg
      dummy.position.set(rawX - stride * 0.07 * a.dir, 0.27, a.laneZ + 0.085);
      dummy.rotation.set(0, yaw, -stride * 0.22);
      dummy.updateMatrix();
      rl.setMatrixAt(i, dummy.matrix);

      // Soft capsule torso
      dummy.position.set(rawX, 0.88 + bob, a.laneZ);
      dummy.rotation.set(0, yaw, 0);
      dummy.updateMatrix();
      tr.setMatrixAt(i, dummy.matrix);

      // Swinging Left & Right Arms + Hands (opposite to leg stride, tucked neatly at shoulders)
      const shoulderY = 1.07 + bob;
      const armMidLen = 0.16;
      const handLen = 0.33;

      const leftSwingX = -Math.sin(armSwing) * a.dir;
      const leftSwingY = -Math.cos(armSwing);
      dummy.position.set(rawX + leftSwingX * armMidLen, shoulderY + leftSwingY * armMidLen, a.laneZ - 0.215);
      dummy.rotation.set(0, 0, armSwing * a.dir);
      dummy.updateMatrix();
      la.setMatrixAt(i, dummy.matrix);

      if (lh) {
        dummy.position.set(rawX + leftSwingX * handLen, shoulderY + leftSwingY * handLen, a.laneZ - 0.215);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        lh.setMatrixAt(i, dummy.matrix);
      }

      const rightSwingX = Math.sin(armSwing) * a.dir;
      const rightSwingY = -Math.cos(armSwing);
      dummy.position.set(rawX + rightSwingX * armMidLen, shoulderY + rightSwingY * armMidLen, a.laneZ + 0.215);
      dummy.rotation.set(0, 0, -armSwing * a.dir);
      dummy.updateMatrix();
      ra.setMatrixAt(i, dummy.matrix);

      if (rh) {
        dummy.position.set(rawX + rightSwingX * handLen, shoulderY + rightSwingY * handLen, a.laneZ + 0.215);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        rh.setMatrixAt(i, dummy.matrix);
      }

      // Head
      dummy.position.set(rawX, 1.41 + bob, a.laneZ);
      dummy.rotation.set(0, yaw, 0);
      dummy.updateMatrix();
      hd.setMatrixAt(i, dummy.matrix);

      // Soft rounded hair cap
      dummy.position.set(rawX - 0.02 * a.dir, 1.46 + bob, a.laneZ);
      dummy.rotation.set(0, yaw, 0.15);
      dummy.updateMatrix();
      hr.setMatrixAt(i, dummy.matrix);
    }

    sh.instanceMatrix.needsUpdate = true;
    ll.instanceMatrix.needsUpdate = true;
    rl.instanceMatrix.needsUpdate = true;
    la.instanceMatrix.needsUpdate = true;
    ra.instanceMatrix.needsUpdate = true;
    if (lh) lh.instanceMatrix.needsUpdate = true;
    if (rh) rh.instanceMatrix.needsUpdate = true;
    tr.instanceMatrix.needsUpdate = true;
    hd.instanceMatrix.needsUpdate = true;
    hr.instanceMatrix.needsUpdate = true;
  });

  return (
    <group>
      <instancedMesh
        ref={shadowRef}
        args={[shadowAssets.geometry, shadowAssets.material, count]}
        dispose={null}
        frustumCulled={false}
        raycast={NOOP_RAYCAST}
      />
      <instancedMesh
        ref={leftLegRef}
        dispose={null}
        args={[geos.legGeo, pantsMat, count]}
        frustumCulled={false}
        raycast={NOOP_RAYCAST}
      />
      <instancedMesh
        ref={rightLegRef}
        dispose={null}
        args={[geos.legGeo, pantsMat, count]}
        frustumCulled={false}
        raycast={NOOP_RAYCAST}
      />
      <instancedMesh
        ref={leftArmRef}
        dispose={null}
        args={[geos.armGeo, lambertMat, count]}
        frustumCulled={false}
        raycast={NOOP_RAYCAST}
      />
      <instancedMesh
        ref={rightArmRef}
        dispose={null}
        args={[geos.armGeo, lambertMat, count]}
        frustumCulled={false}
        raycast={NOOP_RAYCAST}
      />
      {showHands && (
        <>
          <instancedMesh
            ref={leftHandRef}
            dispose={null}
            args={[geos.handGeo, lambertMat, count]}
            frustumCulled={false}
            raycast={NOOP_RAYCAST}
          />
          <instancedMesh
            ref={rightHandRef}
            dispose={null}
            args={[geos.handGeo, lambertMat, count]}
            frustumCulled={false}
            raycast={NOOP_RAYCAST}
          />
        </>
      )}
      <instancedMesh
        ref={torsoRef}
        dispose={null}
        args={[geos.torsoGeo, lambertMat, count]}
        frustumCulled={false}
        raycast={NOOP_RAYCAST}
      />
      <instancedMesh
        ref={headRef}
        dispose={null}
        args={[geos.headGeo, lambertMat, count]}
        frustumCulled={false}
        raycast={NOOP_RAYCAST}
      />
      <instancedMesh
        ref={hairRef}
        dispose={null}
        args={[geos.hairGeo, lambertMat, count]}
        frustumCulled={false}
        raycast={NOOP_RAYCAST}
      />
    </group>
  );
});
PlazaPedestrianPool.displayName = "PlazaPedestrianPool";

interface BuildingSpec {
  x: number;
  z: number;
  w: number;
  h: number;
  wallColor: string;
  roofColor: string;
  awningColor: string;
}

const TOWN_BUILDINGS: readonly BuildingSpec[] = [
  { x: -11.4, z: -19.2, w: 5.4, h: 4.8, wallColor: "#F5E7D4", roofColor: "#BD533C", awningColor: "#15803D" },
  { x: -4.2, z: -19.8, w: 5.0, h: 5.4, wallColor: "#EFE1CB", roofColor: "#A44E26", awningColor: "#D97706" },
  { x: 4.2, z: -19.8, w: 5.2, h: 5.0, wallColor: "#F8ECDB", roofColor: "#BA5A12", awningColor: "#2563EB" },
  { x: 11.4, z: -19.2, w: 5.4, h: 4.6, wallColor: "#ECD8C1", roofColor: "#AE4536", awningColor: "#C2410C" },
];

interface CachedAlunAlunMeshes {
  opaqueGeo: THREE.BufferGeometry;
  glowGeo: THREE.BufferGeometry;
  waterGeo: THREE.BufferGeometry;
}

let _cachedAlunAlun: CachedAlunAlunMeshes | null = null;
let _sharedSkyTexture: THREE.Texture | null = null;

function getSharedPangsitSkyTexture(): THREE.Texture | null {
  if (typeof window === "undefined" || typeof Image === "undefined") return null;
  if (!_sharedSkyTexture) {
    const loader = new THREE.TextureLoader();
    const tex = loader.load("/assets/sky/pangsit-blue-sky.png");
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.MirroredRepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.repeat.set(3, 1);
    tex.needsUpdate = true;
    _sharedSkyTexture = tex;
  }
  return _sharedSkyTexture;
}

/**
 * Builds and caches the entire static Alun-Alun town square, beveled curbs, rounded park benches,
 * sculpted lathe fountain, multi-puff trees, and 4 storybook buildings into 3 merged geometries.
 */
function getCachedAlunAlunMeshes(): CachedAlunAlunMeshes {
  if (_cachedAlunAlun) return _cachedAlunAlun;

  const opaqueParts: DioramaPartSpec[] = [];
  const glowParts: DioramaPartSpec[] = [];
  const waterParts: DioramaPartSpec[] = [];
  const temps: THREE.BufferGeometry[] = [];
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    temps.push(g);
    return g;
  };

  // 1. Sidewalk, beveled stone curbs, warm cobblestone avenue, rounded crosswalk stones, & park lawn
  opaqueParts.push(
    {
      geometry: track(createSoftBoxGeometry(68, 0.14, 3.8, 0.04, 1)),
      color: "#E5D3BA",
      position: [0, -0.05, -2.5],
      aoStrength: 0.06,
    },
    {
      geometry: track(createSoftBoxGeometry(68, 0.15, 0.22, 0.055, 2)),
      color: "#C4B6A2",
      position: [0, 0.015, -4.46],
      aoStrength: 0.14,
    },
    {
      geometry: track(createSoftBoxGeometry(68, 0.12, 4.8, 0.03, 1)),
      color: "#8E96A0",
      position: [0, -0.09, -6.95],
      aoStrength: 0.06,
    },
    {
      geometry: track(createSoftBoxGeometry(68, 0.15, 0.22, 0.055, 2)),
      color: "#C4B6A2",
      position: [0, 0.015, -9.44],
      aoStrength: 0.14,
    },
    {
      geometry: track(createSoftBoxGeometry(74, 0.16, 14.0, 0.05, 1)),
      color: "#7BBE63",
      position: [0, -0.04, -16.54],
      aoStrength: 0.05,
    },
    {
      geometry: track(createSoftBoxGeometry(3.3, 0.05, 2.25, 0.02, 2)),
      color: "#DCD0BC",
      position: [0, 0.05, -10.7],
      aoStrength: 0.1,
    }
  );

  const crosswalkStone = track(createSoftBoxGeometry(0.48, 0.026, 3.35, 0.012, 2));
  [-1.5, -0.5, 0.5, 1.5].forEach((cx) => {
    opaqueParts.push({
      geometry: crosswalkStone,
      color: "#EBE4D8",
      position: [cx, -0.012, -6.95],
      aoStrength: 0.08,
    });
  });

  // 3. Sculpted Lathe Fountain at (0, 0, -13.6)
  const fz = -13.6;
  const fountainTerrace = track(new THREE.CylinderGeometry(3.32, 3.45, 0.07, 28));
  const fountainBasin = track(
    createLatheVesselGeometry(
      [
        [0.01, 0.05],
        [2.52, 0.05],
        [2.44, 0.35],
        [2.34, 0.64],
        [2.48, 0.72],
        [2.46, 0.79],
        [2.26, 0.78],
        [2.16, 0.54],
        [0.01, 0.54],
      ],
      26
    )
  );
  const fountainPedestal = track(
    createLatheVesselGeometry(
      [
        [0.01, 0.54],
        [0.58, 0.54],
        [0.44, 0.92],
        [0.36, 1.48],
        [0.92, 1.72],
        [0.96, 1.84],
        [0.82, 1.86],
        [0.24, 1.84],
        [0.16, 2.16],
        [0.01, 2.22],
      ],
      20
    )
  );
  opaqueParts.push(
    { geometry: fountainTerrace, color: "#D9CBB6", position: [0, 0.06, fz], aoStrength: 0.14 },
    { geometry: fountainBasin, color: "#E6ECF2", position: [0, 0, fz], aoStrength: 0.2 },
    { geometry: fountainPedestal, color: "#DCE4EC", position: [0, 0, fz], aoStrength: 0.2 }
  );
  waterParts.push(
    {
      geometry: track(new THREE.CylinderGeometry(2.2, 2.16, 0.04, 20)),
      color: "#4CC3FA",
      position: [0, 0.63, fz],
      aoStrength: 0.05,
      topHighlight: 0.14,
    },
    {
      geometry: track(new THREE.CylinderGeometry(0.8, 0.76, 0.03, 14)),
      color: "#7DD3FC",
      position: [0, 1.84, fz],
      aoStrength: 0.05,
      topHighlight: 0.14,
    }
  );

  // 4. Sculpted Wrought-Iron Streetlamps
  const lampPost = track(
    createLatheVesselGeometry(
      [
        [0.16, 0],
        [0.14, 0.28],
        [0.09, 0.55],
        [0.065, 3.15],
        [0.12, 3.22],
      ],
      10
    )
  );
  const lampCap = track(
    createLatheVesselGeometry(
      [
        [0.28, 0],
        [0.14, 0.14],
        [0.03, 0.24],
        [0.001, 0.27],
      ],
      10
    )
  );
  const lampBulb = track(new THREE.SphereGeometry(0.23, 12, 10));
  [-6.2, 6.2].forEach((lx) => {
    opaqueParts.push(
      { geometry: lampPost, color: "#2D3036", position: [lx, 0.04, -9.6], aoStrength: 0.18 },
      { geometry: lampCap, color: "#1E2024", position: [lx, 3.55, -9.6], aoStrength: 0.15 }
    );
    glowParts.push({
      geometry: lampBulb,
      color: "#FEF3C7",
      position: [lx, 3.36, -9.6],
      aoStrength: 0.04,
      topHighlight: 0.16,
    });
  });

  // 5. Soft Bevelled Oak Park Benches
  const benchSeat = track(createSoftBoxGeometry(1.68, 0.1, 0.5, 0.04, 2));
  const benchBack = track(createSoftBoxGeometry(1.68, 0.3, 0.09, 0.04, 2));
  const benchLeg = track(createSoftBoxGeometry(0.11, 0.42, 0.44, 0.035, 2));
  [-4.2, 4.2].forEach((bx) => {
    opaqueParts.push(
      { geometry: benchSeat, color: "#A36235", position: [bx, 0.42, -10.5], aoStrength: 0.2 },
      { geometry: benchBack, color: "#915329", position: [bx, 0.72, -10.71], rotation: [-0.1, 0, 0], aoStrength: 0.18 },
      { geometry: benchLeg, color: "#3A3D45", position: [bx - 0.65, 0.21, -10.5], aoStrength: 0.22 },
      { geometry: benchLeg, color: "#3A3D45", position: [bx + 0.65, 0.21, -10.5], aoStrength: 0.22 }
    );
  });

  // 6. Organic Multi-Puff Soft Trees & Cozy Shrubs
  const treeTrunk = track(
    createLatheVesselGeometry(
      [
        [0.36, 0],
        [0.27, 0.45],
        [0.21, 1.45],
        [0.18, 2.25],
      ],
      12
    )
  );
  const foliagePuff = track(new THREE.SphereGeometry(1.0, 14, 12));
  const shrubFlower = track(new THREE.SphereGeometry(0.11, 8, 6));
  [-2.65, 2.65].forEach((sx, sIdx) => {
    opaqueParts.push(
      {
        geometry: foliagePuff,
        color: "#5BAE54",
        position: [sx, 0.32, -10.55],
        scale: [0.58, 0.46, 0.54],
        aoStrength: 0.2,
        topHighlight: 0.1,
      },
      {
        geometry: shrubFlower,
        color: sIdx === 0 ? "#FDE047" : "#FB7185",
        position: [sx - 0.18, 0.56, -10.42],
        aoStrength: 0.08,
      },
      {
        geometry: shrubFlower,
        color: sIdx === 0 ? "#FB7185" : "#FDE047",
        position: [sx + 0.2, 0.54, -10.48],
        aoStrength: 0.08,
      }
    );
  });
  [
    [-8.8, -11.4, 1.05],
    [-5.2, -13.4, 0.92],
    [5.2, -13.4, 0.96],
    [8.8, -11.4, 1.08],
  ].forEach(([tx, tz, sc], idx) => {
    opaqueParts.push(
      { geometry: treeTrunk, color: "#734121", position: [tx, 0, tz], scale: [sc, sc, sc], aoStrength: 0.26 },
      {
        geometry: foliagePuff,
        color: idx % 2 === 0 ? "#52A44C" : "#5EB053",
        position: [tx, 2.58 * sc, tz],
        scale: [1.22 * sc, 1.12 * sc, 1.18 * sc],
        aoStrength: 0.24,
        topHighlight: 0.12,
      },
      {
        geometry: foliagePuff,
        color: "#69BD5A",
        position: [tx - 0.72 * sc, 2.24 * sc, tz + 0.34 * sc],
        scale: [0.82 * sc, 0.78 * sc, 0.82 * sc],
        aoStrength: 0.24,
        topHighlight: 0.1,
      },
      {
        geometry: foliagePuff,
        color: "#438E3F",
        position: [tx + 0.74 * sc, 2.28 * sc, tz - 0.22 * sc],
        scale: [0.85 * sc, 0.8 * sc, 0.85 * sc],
        aoStrength: 0.26,
        topHighlight: 0.08,
      }
    );
  });

  // 7. Soft-Bevelled Storybook Town Facades (bevelSegs=1 for distant buildings cuts ~65% triangles)
  for (const b of TOWN_BUILDINGS) {
    const basePlinth = track(createSoftBoxGeometry(b.w + 0.2, 0.72, 3.84, 0.08, 1));
    const wall = track(createSoftBoxGeometry(b.w, b.h, 3.62, 0.14, 1));
    const pillar = track(createSoftBoxGeometry(0.28, b.h - 0.1, 0.24, 0.06, 1));
    const roofSlope = track(createSoftBoxGeometry(b.w + 0.76, 0.26, 2.65, 0.08, 1));
    const roofRidge = track(createSoftBoxGeometry(b.w + 0.86, 0.22, 0.34, 0.09, 1));
    const chimney = track(createSoftBoxGeometry(0.64, 1.12, 0.64, 0.08, 1));
    const door = track(createSoftBoxGeometry(1.16, 1.78, 0.14, 0.06, 1));
    const awning = track(createSoftBoxGeometry(b.w - 0.55, 0.15, 0.96, 0.06, 1));
    const winFrame = track(createSoftBoxGeometry(1.14, 1.14, 0.12, 0.05, 1));
    const winGlass = track(createSoftBoxGeometry(0.88, 0.88, 0.06, 0.03, 1));
    const mullionH = track(createSoftBoxGeometry(0.9, 0.08, 0.05, 0.02, 1));
    const mullionV = track(createSoftBoxGeometry(0.08, 0.9, 0.05, 0.02, 1));

    opaqueParts.push(
      { geometry: basePlinth, color: "#BEB3A6", position: [b.x, 0.35, b.z], aoStrength: 0.22 },
      { geometry: wall, color: b.wallColor, position: [b.x, b.h / 2 + 0.2, b.z], aoStrength: 0.18 },
      { geometry: pillar, color: "#6F4021", position: [b.x - b.w / 2, b.h / 2 + 0.2, b.z + 1.88], aoStrength: 0.22 },
      { geometry: pillar, color: "#6F4021", position: [b.x + b.w / 2, b.h / 2 + 0.2, b.z + 1.88], aoStrength: 0.22 },
      { geometry: roofSlope, color: b.roofColor, position: [b.x, b.h + 0.65, b.z + 0.75], rotation: [0.45, 0, 0], aoStrength: 0.16, topHighlight: 0.1 },
      { geometry: roofSlope, color: b.roofColor, position: [b.x, b.h + 0.65, b.z - 0.75], rotation: [-0.45, 0, 0], aoStrength: 0.16, topHighlight: 0.1 },
      { geometry: roofRidge, color: "#5C2D14", position: [b.x, b.h + 1.18, b.z], aoStrength: 0.14 },
      { geometry: chimney, color: "#9E4B25", position: [b.x + b.w * 0.28, b.h + 1.35, b.z - 0.4], aoStrength: 0.2 },
      { geometry: door, color: "#5F3017", position: [b.x, 1.12, b.z + 1.94], aoStrength: 0.2 },
      { geometry: awning, color: b.awningColor, position: [b.x, 2.2, b.z + 2.24], rotation: [0.32, 0, 0], aoStrength: 0.16 }
    );

    [-1.35, 1.35].forEach((wx) => {
      const wy = b.h - 1.15;
      const wz = b.z + 1.88;
      opaqueParts.push(
        { geometry: winFrame, color: "#5F3017", position: [b.x + wx, wy, wz], aoStrength: 0.18 },
        { geometry: mullionH, color: "#5F3017", position: [b.x + wx, wy, wz + 0.1], aoStrength: 0.12 },
        { geometry: mullionV, color: "#5F3017", position: [b.x + wx, wy, wz + 0.1], aoStrength: 0.12 }
      );
      glowParts.push({
        geometry: winGlass,
        color: "#FEF3C7",
        position: [b.x + wx, wy, wz + 0.06],
        aoStrength: 0.04,
      });
    });
  }

  _cachedAlunAlun = {
    opaqueGeo: mergeDioramaParts(opaqueParts),
    glowGeo: mergeDioramaParts(glowParts),
    waterGeo: mergeDioramaParts(waterParts),
  };

  temps.forEach((g) => g.dispose());
  return _cachedAlunAlun;
}

let _sharedFountainDropletAssets: {
  dropletGeo: THREE.SphereGeometry;
  dropletMat: THREE.MeshBasicMaterial;
} | null = null;
function getSharedFountainDropletAssets() {
  if (!_sharedFountainDropletAssets) {
    _sharedFountainDropletAssets = {
      dropletGeo: new THREE.SphereGeometry(0.105, 7, 6),
      dropletMat: new THREE.MeshBasicMaterial({
        color: "#E0F2FE",
        transparent: true,
        opacity: 0.82,
      }),
    };
  }
  return _sharedFountainDropletAssets;
}

const FountainDroplets3D: React.FC<{ tier: GraphicsTier }> = React.memo(({ tier }) => {
  const dropletsRef = useRef<THREE.Group>(null);
  const accumRef = useRef(0);
  const { dropletGeo, dropletMat } = getSharedFountainDropletAssets();
  const count = tier === "high" ? 6 : 4;

  useFrame((state, delta) => {
    if (!dropletsRef.current) return;
    if (tier !== "high") {
      accumRef.current += Math.min(delta, 0.05);
      if (accumRef.current < 0.05) return;
      accumRef.current = 0;
    }
    const t = state.clock.elapsedTime;
    dropletsRef.current.children.forEach((child, idx) => {
      const cycle = (t * 1.45 + idx * (1 / count)) % 1;
      const angle = (idx / count) * Math.PI * 2;
      const r = 0.14 + cycle * 0.95;
      const y = 2.08 + Math.sin(cycle * Math.PI) * 0.65 - cycle * 1.32;
      child.position.set(Math.cos(angle) * r, Math.max(0.68, y), Math.sin(angle) * r);
      child.scale.setScalar(0.85 - cycle * 0.35);
    });
  });

  if (tier === "low") return null;

  return (
    <group ref={dropletsRef} position={[0, 0, -13.6]}>
      {Array.from({ length: count }, (_, i) => (
        <mesh dispose={null} key={i} geometry={dropletGeo} material={dropletMat} raycast={NOOP_RAYCAST} />
      ))}
    </group>
  );
});
FountainDroplets3D.displayName = "FountainDroplets3D";

let _sharedBackdropLambertMat: THREE.MeshLambertMaterial | null = null;
function getSharedBackdropLambertMat(): THREE.MeshLambertMaterial {
  if (!_sharedBackdropLambertMat) {
    _sharedBackdropLambertMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  }
  return _sharedBackdropLambertMat;
}

/**
 * Merged Soft-Clay Alun-Alun & Roadside Backdrop viewed from Juro's Pangsit Shop window,
 * backed by a lightweight painted PNG blue sky & clouds (no 3D clouds).
 */
export const PangsitTownBackdrop3D: React.FC<{
  tier: GraphicsTier;
  shadowsEnabled?: boolean;
}> = React.memo(({ tier }) => {
  const meshes = useMemo(() => getCachedAlunAlunMeshes(), []);
  // Use fast Lambert shader for distant Alun-Alun on mobile/balanced tiers (~50% lower fragment cost)
  const opaqueMat = useMemo(
    () => (tier === "high" ? getSharedSoftClayMaterial("matte") : getSharedBackdropLambertMat()),
    [tier]
  );
  const glowMat = useMemo(() => getSharedSoftClayMaterial("emissiveWarm"), []);
  const waterMat = useMemo(() => getSharedSoftClayMaterial("ceramic"), []);
  const skyTexture = useMemo(() => getSharedPangsitSkyTexture(), []);

  return (
    <>
      <color attach="background" args={["#95D5FA"]} />
      <fog attach="fog" args={["#CBEBFC", 24, 58]} />

      {/* Kubah silinder penuh 360° langit biru & awan PNG agar tidak pernah terlihat tepi kosong dari sudut mana pun */}
      <mesh position={[0, 16, 0]} raycast={NOOP_RAYCAST}>
        <cylinderGeometry args={[44, 44, 48, 28, 1, true]} />
        <meshBasicMaterial
          map={skyTexture ?? undefined}
          color={skyTexture ? "#FFFFFF" : "#95D5FA"}
          side={THREE.BackSide}
          fog={false}
          toneMapped={false}
          depthWrite={false}
        />
      </mesh>

      <group>
        <mesh geometry={meshes.opaqueGeo} material={opaqueMat} dispose={null} raycast={NOOP_RAYCAST} />
        <mesh geometry={meshes.glowGeo} material={glowMat} dispose={null} raycast={NOOP_RAYCAST} />
        <mesh geometry={meshes.waterGeo} material={waterMat} dispose={null} raycast={NOOP_RAYCAST} />

        <FountainDroplets3D tier={tier} />
        <PlazaPedestrianPool tier={tier} />
      </group>
    </>
  );
});
PangsitTownBackdrop3D.displayName = "PangsitTownBackdrop3D";
