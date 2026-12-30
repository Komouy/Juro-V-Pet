import React, { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { GraphicsTier } from "../../engine/world/graphicsProfile";

const PEDESTRIAN_OUTFITS = [
  "#2563EB",
  "#D97706",
  "#059669",
  "#7C3AED",
  "#DC2626",
  "#0F766E",
  "#EA580C",
  "#4F46E5",
];

const PEDESTRIAN_HAIR = ["#2B211A", "#4A2C1D", "#1E1B18", "#5C2D16", "#3F3F46"];
const PEDESTRIAN_SKIN = ["#F0C7AC", "#E6B89C", "#D9A482", "#EFC6A8"];

interface PedestrianSharedGeo {
  headGeo: THREE.SphereGeometry;
  hairGeo: THREE.SphereGeometry;
  torsoGeo: THREE.CylinderGeometry;
  legGeo: THREE.CylinderGeometry;
}

/**
 * Fase 4b: InstancedMesh human crowd strolling along the roadside & plaza.
 * Uses 5 instanced meshes (5 draw calls total) for left/right animated legs,
 * colored torsos, heads, and hair caps — scaled by GraphicsTier.
 */
const PlazaPedestrianPool: React.FC<{ tier: GraphicsTier }> = React.memo(({ tier }) => {
  const count = tier === "low" ? 4 : tier === "balanced" ? 8 : 12;

  const leftLegRef = useRef<THREE.InstancedMesh>(null);
  const rightLegRef = useRef<THREE.InstancedMesh>(null);
  const torsoRef = useRef<THREE.InstancedMesh>(null);
  const headRef = useRef<THREE.InstancedMesh>(null);
  const hairRef = useRef<THREE.InstancedMesh>(null);

  const geos = useMemo<PedestrianSharedGeo>(
    () => ({
      headGeo: new THREE.SphereGeometry(0.22, 10, 8),
      hairGeo: new THREE.SphereGeometry(0.235, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.56),
      torsoGeo: new THREE.CylinderGeometry(0.22, 0.26, 0.64, 9),
      legGeo: new THREE.CylinderGeometry(0.068, 0.062, 0.54, 6),
    }),
    []
  );

  useEffect(() => {
    return () => {
      geos.headGeo.dispose();
      geos.hairGeo.dispose();
      geos.torsoGeo.dispose();
      geos.legGeo.dispose();
    };
  }, [geos]);

  const agents = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        laneZ: -3.3 - (i % 3) * 2.25,
        dir: i % 2 === 0 ? 1 : -1,
        speed: 0.95 + (i % 4) * 0.26,
        phase: (i / count) * 28 - 14,
        outfitColor: new THREE.Color(PEDESTRIAN_OUTFITS[i % PEDESTRIAN_OUTFITS.length]),
        hairColor: new THREE.Color(PEDESTRIAN_HAIR[i % PEDESTRIAN_HAIR.length]),
        skinColor: new THREE.Color(PEDESTRIAN_SKIN[i % PEDESTRIAN_SKIN.length]),
      })),
    [count]
  );

  const dummy = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => {
    if (torsoRef.current) {
      agents.forEach((a, i) => torsoRef.current!.setColorAt(i, a.outfitColor));
      if (torsoRef.current.instanceColor) torsoRef.current.instanceColor.needsUpdate = true;
    }
    if (headRef.current) {
      agents.forEach((a, i) => headRef.current!.setColorAt(i, a.skinColor));
      if (headRef.current.instanceColor) headRef.current.instanceColor.needsUpdate = true;
    }
    if (hairRef.current) {
      agents.forEach((a, i) => hairRef.current!.setColorAt(i, a.hairColor));
      if (hairRef.current.instanceColor) hairRef.current.instanceColor.needsUpdate = true;
    }
  }, [agents]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const ll = leftLegRef.current;
    const rl = rightLegRef.current;
    const tr = torsoRef.current;
    const hd = headRef.current;
    const hr = hairRef.current;
    if (!ll || !rl || !tr || !hd || !hr) return;

    for (let i = 0; i < agents.length; i += 1) {
      const a = agents[i];
      const rawX = ((a.phase + t * a.speed * a.dir + 15) % 30 + 30) % 30 - 15;
      const stride = Math.sin(t * 6.2 + i * 1.4);
      const bob = Math.abs(stride) * 0.05;
      const yaw = a.dir > 0 ? Math.PI / 2 : -Math.PI / 2;

      // Left leg
      dummy.position.set(rawX + stride * 0.08 * a.dir, 0.27, a.laneZ - 0.09);
      dummy.rotation.set(0, yaw, stride * 0.26);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      ll.setMatrixAt(i, dummy.matrix);

      // Right leg
      dummy.position.set(rawX - stride * 0.08 * a.dir, 0.27, a.laneZ + 0.09);
      dummy.rotation.set(0, yaw, -stride * 0.26);
      dummy.updateMatrix();
      rl.setMatrixAt(i, dummy.matrix);

      // Torso
      dummy.position.set(rawX, 0.88 + bob, a.laneZ);
      dummy.rotation.set(0, yaw, 0);
      dummy.updateMatrix();
      tr.setMatrixAt(i, dummy.matrix);

      // Head
      dummy.position.set(rawX, 1.42 + bob, a.laneZ);
      dummy.updateMatrix();
      hd.setMatrixAt(i, dummy.matrix);

      // Hair cap tilted slightly back so face stays visible
      dummy.position.set(rawX - 0.02 * a.dir, 1.47 + bob, a.laneZ);
      dummy.rotation.set(0, yaw, 0.14);
      dummy.updateMatrix();
      hr.setMatrixAt(i, dummy.matrix);
    }

    ll.instanceMatrix.needsUpdate = true;
    rl.instanceMatrix.needsUpdate = true;
    tr.instanceMatrix.needsUpdate = true;
    hd.instanceMatrix.needsUpdate = true;
    hr.instanceMatrix.needsUpdate = true;
  });

  return (
    <group>
      <instancedMesh ref={leftLegRef} args={[geos.legGeo, undefined, count]} frustumCulled={false}>
        <meshStandardMaterial color="#334155" roughness={0.86} />
      </instancedMesh>
      <instancedMesh ref={rightLegRef} args={[geos.legGeo, undefined, count]} frustumCulled={false}>
        <meshStandardMaterial color="#1E293B" roughness={0.86} />
      </instancedMesh>
      <instancedMesh ref={torsoRef} args={[geos.torsoGeo, undefined, count]} frustumCulled={false}>
        <meshStandardMaterial color="#FFFFFF" roughness={0.78} />
      </instancedMesh>
      <instancedMesh ref={headRef} args={[geos.headGeo, undefined, count]} frustumCulled={false}>
        <meshStandardMaterial color="#FFFFFF" roughness={0.72} />
      </instancedMesh>
      <instancedMesh ref={hairRef} args={[geos.hairGeo, undefined, count]} frustumCulled={false}>
        <meshStandardMaterial color="#FFFFFF" roughness={0.82} />
      </instancedMesh>
    </group>
  );
});
PlazaPedestrianPool.displayName = "PlazaPedestrianPool";

const AnimatedPlazaFountain: React.FC = React.memo(() => {
  const dropletsRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    if (!dropletsRef.current) return;
    const t = state.clock.elapsedTime;
    dropletsRef.current.children.forEach((child, idx) => {
      const cycle = (t * 1.45 + idx * 0.16) % 1;
      const angle = (idx / 6) * Math.PI * 2;
      const r = 0.14 + cycle * 0.95;
      const y = 2.05 + Math.sin(cycle * Math.PI) * 0.65 - cycle * 1.32;
      child.position.set(Math.cos(angle) * r, Math.max(0.68, y), Math.sin(angle) * r);
      child.scale.setScalar(0.85 - cycle * 0.35);
    });
  });

  return (
    <group position={[0, 0, -13.6]}>
      {/* Raised cobblestone circular plaza terrace (radius 3.4 -> z in [-17.0, -10.2], cleanly behind curb at -9.54) */}
      <mesh position={[0, 0.065, 0]}>
        <cylinderGeometry args={[3.3, 3.42, 0.06, 24]} />
        <meshStandardMaterial color="#D6C7B2" roughness={0.92} />
      </mesh>
      {/* Outer sculpted basin */}
      <mesh position={[0, 0.36, 0]}>
        <cylinderGeometry args={[2.35, 2.55, 0.68, 16]} />
        <meshStandardMaterial color="#E2E8F0" roughness={0.82} />
      </mesh>
      {/* Basin lip rim */}
      <mesh position={[0, 0.68, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[2.32, 0.12, 8, 20]} />
        <meshStandardMaterial color="#F1F5F9" roughness={0.76} />
      </mesh>
      {/* Water surface */}
      <mesh position={[0, 0.62, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[2.18, 16]} />
        <meshStandardMaterial
          color="#38BDF8"
          emissive="#0284C7"
          emissiveIntensity={0.18}
          roughness={0.18}
        />
      </mesh>
      {/* Central pedestal + upper bowl */}
      <mesh position={[0, 1.12, 0]}>
        <cylinderGeometry args={[0.38, 0.56, 1.2, 12]} />
        <meshStandardMaterial color="#CBD5E1" roughness={0.8} />
      </mesh>
      <mesh position={[0, 1.72, 0]}>
        <cylinderGeometry args={[0.92, 0.45, 0.28, 14]} />
        <meshStandardMaterial color="#E2E8F0" roughness={0.78} />
      </mesh>
      <mesh position={[0, 1.86, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.78, 12]} />
        <meshStandardMaterial color="#7DD3FC" roughness={0.2} />
      </mesh>
      <mesh position={[0, 2.02, 0]}>
        <cylinderGeometry args={[0.14, 0.22, 0.36, 10]} />
        <meshStandardMaterial color="#F1F5F9" roughness={0.75} />
      </mesh>
      {/* Animated arching water droplets */}
      <group ref={dropletsRef}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <mesh key={i}>
            <sphereGeometry args={[0.11, 7, 6]} />
            <meshBasicMaterial color="#E0F2FE" transparent opacity={0.82} />
          </mesh>
        ))}
      </group>
    </group>
  );
});
AnimatedPlazaFountain.displayName = "AnimatedPlazaFountain";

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
  { x: -11.4, z: -19.2, w: 5.4, h: 4.8, wallColor: "#F5E6D3", roofColor: "#B94A34", awningColor: "#15803D" },
  { x: -4.2, z: -19.8, w: 5.0, h: 5.4, wallColor: "#EFE0C9", roofColor: "#9A4721", awningColor: "#D97706" },
  { x: 4.2, z: -19.8, w: 5.2, h: 5.0, wallColor: "#F7EBDA", roofColor: "#B45309", awningColor: "#2563EB" },
  { x: 11.4, z: -19.2, w: 5.4, h: 4.6, wallColor: "#EAD6BE", roofColor: "#A63D2F", awningColor: "#C2410C" },
];

/**
 * Detailed cozy town square & roadside scenery viewed from Juro's Pangsit Shop window.
 */
export const PangsitTownBackdrop3D: React.FC<{
  tier: GraphicsTier;
  shadowsEnabled: boolean;
}> = React.memo(({ tier, shadowsEnabled }) => {
  return (
    <group>
      {/* Warm sunny sky & soft puffy clouds */}
      <color attach="background" args={["#CDE8FB"]} />
      <fog attach="fog" args={["#DCEFFA", 19, 48]} />

      {[
        [-9, 8.8, -24, 1.3],
        [-1.5, 9.5, -26, 1.6],
        [8.5, 8.6, -24, 1.4],
      ].map(([cx, cy, cz, sc], idx) => (
        <group key={`cloud-${idx}`} position={[cx, cy, cz]} scale={sc}>
          <mesh position={[0, 0, 0]}>
            <sphereGeometry args={[1.1, 9, 7]} />
            <meshBasicMaterial color="#FFFFFF" />
          </mesh>
          <mesh position={[-1.0, -0.2, 0.1]}>
            <sphereGeometry args={[0.82, 8, 6]} />
            <meshBasicMaterial color="#F8FAFC" />
          </mesh>
          <mesh position={[1.05, -0.18, -0.05]}>
            <sphereGeometry args={[0.86, 8, 6]} />
            <meshBasicMaterial color="#F8FAFC" />
          </mesh>
        </group>
      ))}

      {/* === ROADSIDE SIDEWALK, STREET & ALUN-ALUN === */}
      {/* Front shop tiled sidewalk (z in [-4.40, -0.60], top y=0.02) */}
      <mesh position={[0, -0.04, -2.5]} receiveShadow={shadowsEnabled}>
        <boxGeometry args={[68, 0.12, 3.8]} />
        <meshStandardMaterial color="#DFCBB0" roughness={0.92} />
      </mesh>
      {/* Stone curb between sidewalk & street (z in [-4.55, -4.37], top y=0.08) */}
      <mesh position={[0, 0.01, -4.46]}>
        <boxGeometry args={[68, 0.14, 0.18]} />
        <meshStandardMaterial color="#B8A994" roughness={0.9} />
      </mesh>
      {/* Warm cobblestone avenue (z in [-9.35, -4.55], top y=-0.03) */}
      <mesh position={[0, -0.08, -6.95]} receiveShadow={shadowsEnabled}>
        <boxGeometry args={[68, 0.1, 4.8]} />
        <meshStandardMaterial color="#8E96A0" roughness={0.94} />
      </mesh>
      {/* Crosswalk bands strictly inside street (z in [-8.65, -5.25], top y=-0.005) */}
      {[-1.5, -0.5, 0.5, 1.5].map((cx, idx) => (
        <mesh key={`cw-${idx}`} position={[cx, -0.015, -6.95]}>
          <boxGeometry args={[0.45, 0.02, 3.4]} />
          <meshStandardMaterial color="#E7E0D3" roughness={0.9} />
        </mesh>
      ))}
      {/* Far sidewalk curb (z in [-9.54, -9.34], top y=0.08) */}
      <mesh position={[0, 0.01, -9.44]}>
        <boxGeometry args={[68, 0.14, 0.2]} />
        <meshStandardMaterial color="#B8A994" roughness={0.9} />
      </mesh>
      {/* Lush green Alun-Alun park lawn (z in [-23.54, -9.54], starts cleanly behind far curb!) */}
      <mesh position={[0, -0.03, -16.54]} receiveShadow={shadowsEnabled}>
        <boxGeometry args={[74, 0.14, 14.0]} />
        <meshStandardMaterial color="#73B75B" roughness={0.92} />
      </mesh>
      {/* Central plaza walkway (z in [-11.8, -9.6], cleanly between far curb and fountain terrace) */}
      <mesh position={[0, 0.055, -10.7]}>
        <boxGeometry args={[3.2, 0.04, 2.2]} />
        <meshStandardMaterial color="#D6C7B2" roughness={0.92} />
      </mesh>

      {/* Tiered Animated Plaza Fountain */}
      <AnimatedPlazaFountain />

      {/* Warm Wrought-Iron Streetlamps along the plaza edge */}
      {[-6.2, 6.2].map((lx, idx) => (
        <group key={`lamp-${idx}`} position={[lx, 0, -9.6]}>
          <mesh position={[0, 1.65, 0]}>
            <cylinderGeometry args={[0.07, 0.11, 3.3, 8]} />
            <meshStandardMaterial color="#27272A" roughness={0.6} metalness={0.4} />
          </mesh>
          <mesh position={[0, 3.38, 0]}>
            <sphereGeometry args={[0.24, 10, 8]} />
            <meshStandardMaterial
              color="#FEF9C3"
              emissive="#F59E0B"
              emissiveIntensity={0.75}
              roughness={0.3}
            />
          </mesh>
          <mesh position={[0, 3.64, 0]}>
            <coneGeometry args={[0.3, 0.22, 8]} />
            <meshStandardMaterial color="#18181B" roughness={0.65} />
          </mesh>
        </group>
      ))}

      {/* Cozy Wooden Park Benches & Flower Beds */}
      {[-4.2, 4.2].map((bx, idx) => (
        <group key={`bench-${idx}`} position={[bx, 0, -10.5]}>
          <mesh position={[0, 0.42, 0]}>
            <boxGeometry args={[1.65, 0.1, 0.48]} />
            <meshStandardMaterial color="#9A5B2F" roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.72, -0.2]}>
            <boxGeometry args={[1.65, 0.32, 0.08]} />
            <meshStandardMaterial color="#8A4B24" roughness={0.85} />
          </mesh>
          <mesh position={[-0.65, 0.21, 0]}>
            <boxGeometry args={[0.1, 0.42, 0.42]} />
            <meshStandardMaterial color="#3F3F46" roughness={0.7} />
          </mesh>
          <mesh position={[0.65, 0.21, 0]}>
            <boxGeometry args={[0.1, 0.42, 0.42]} />
            <meshStandardMaterial color="#3F3F46" roughness={0.7} />
          </mesh>
        </group>
      ))}

      {/* Lush Multi-Cluster Stylized Plaza Trees */}
      {[
        [-8.8, -11.4, 1.05],
        [-5.2, -13.4, 0.92],
        [5.2, -13.4, 0.96],
        [8.8, -11.4, 1.08],
      ].map(([tx, tz, sc], idx) => (
        <group key={`tree-${idx}`} position={[tx, 0, tz]} scale={sc}>
          <mesh position={[0, 1.15, 0]}>
            <cylinderGeometry args={[0.22, 0.34, 2.3, 8]} />
            <meshStandardMaterial color="#6D3B1A" roughness={0.9} />
          </mesh>
          <mesh position={[0, 2.55, 0]}>
            <sphereGeometry args={[1.18, 10, 8]} />
            <meshStandardMaterial color={idx % 2 === 0 ? "#4D9A48" : "#5AA84F"} roughness={0.86} />
          </mesh>
          <mesh position={[-0.72, 2.22, 0.35]}>
            <sphereGeometry args={[0.78, 9, 7]} />
            <meshStandardMaterial color="#65B856" roughness={0.86} />
          </mesh>
          <mesh position={[0.72, 2.28, -0.22]}>
            <sphereGeometry args={[0.82, 9, 7]} />
            <meshStandardMaterial color="#3E863B" roughness={0.86} />
          </mesh>
        </group>
      ))}

      {/* Detailed Storybook Town Facades across the Alun-Alun */}
      {TOWN_BUILDINGS.map((b, idx) => (
        <group key={`bldg-${idx}`} position={[b.x, 0, b.z]}>
          {/* Stone base trim */}
          <mesh position={[0, 0.35, 0]}>
            <boxGeometry args={[b.w + 0.16, 0.7, 3.8]} />
            <meshStandardMaterial color="#B8ADA0" roughness={0.9} />
          </mesh>
          {/* Main plaster wall */}
          <mesh position={[0, b.h / 2 + 0.2, 0]}>
            <boxGeometry args={[b.w, b.h, 3.6]} />
            <meshStandardMaterial color={b.wallColor} roughness={0.88} />
          </mesh>
          {/* Wooden timber pillars proudly forward of both plaster wall (1.8) & stone base (1.9) */}
          {[-b.w / 2, b.w / 2].map((cx, cIdx) => (
            <mesh key={cIdx} position={[cx, b.h / 2 + 0.2, 1.88]}>
              <boxGeometry args={[0.26, b.h, 0.22]} />
              <meshStandardMaterial color="#6B3D1E" roughness={0.86} />
            </mesh>
          ))}
          {/* Overhanging pitched roof + ridge */}
          <mesh position={[0, b.h + 0.65, 0.75]} rotation={[0.45, 0, 0]}>
            <boxGeometry args={[b.w + 0.7, 0.24, 2.6]} />
            <meshStandardMaterial color={b.roofColor} roughness={0.78} />
          </mesh>
          <mesh position={[0, b.h + 0.65, -0.75]} rotation={[-0.45, 0, 0]}>
            <boxGeometry args={[b.w + 0.7, 0.24, 2.6]} />
            <meshStandardMaterial color={b.roofColor} roughness={0.78} />
          </mesh>
          <mesh position={[0, b.h + 1.18, 0]}>
            <boxGeometry args={[b.w + 0.8, 0.2, 0.3]} />
            <meshStandardMaterial color="#5C2D14" roughness={0.82} />
          </mesh>
          {/* Brick chimney */}
          <mesh position={[b.w * 0.28, b.h + 1.35, -0.4]}>
            <boxGeometry args={[0.62, 1.1, 0.62]} />
            <meshStandardMaterial color="#9A4721" roughness={0.88} />
          </mesh>
          {/* Wooden entry door cleanly proud of stone base trim (front at z=1.99 vs base 1.90) */}
          <mesh position={[0, 1.12, 1.93]}>
            <boxGeometry args={[1.15, 1.78, 0.12]} />
            <meshStandardMaterial color="#5C2D14" roughness={0.84} />
          </mesh>
          <mesh position={[0, 2.18, 2.22]} rotation={[0.32, 0, 0]}>
            <boxGeometry args={[b.w - 0.6, 0.12, 0.92]} />
            <meshStandardMaterial color={b.awningColor} roughness={0.8} />
          </mesh>
          {/* Upper story warm glowing windows cleanly separated in Z to prevent z-fighting */}
          {[-1.35, 1.35].map((wx, wIdx) => (
            <group key={wIdx} position={[wx, b.h - 1.15, 1.87]}>
              <mesh>
                <boxGeometry args={[1.12, 1.12, 0.1]} />
                <meshStandardMaterial color="#5C2D14" roughness={0.82} />
              </mesh>
              <mesh position={[0, 0, 0.065]}>
                <boxGeometry args={[0.88, 0.88, 0.05]} />
                <meshStandardMaterial
                  color="#FEF3C7"
                  emissive="#F59E0B"
                  emissiveIntensity={0.25}
                  roughness={0.3}
                />
              </mesh>
              {/* Window mullion cross */}
              <mesh position={[0, 0, 0.11]}>
                <boxGeometry args={[0.9, 0.08, 0.04]} />
                <meshStandardMaterial color="#5C2D14" roughness={0.82} />
              </mesh>
              <mesh position={[0, 0, 0.11]}>
                <boxGeometry args={[0.08, 0.9, 0.04]} />
                <meshStandardMaterial color="#5C2D14" roughness={0.82} />
              </mesh>
            </group>
          ))}
        </group>
      ))}

      {/* Instanced Human Crowd strolling the street & plaza */}
      <PlazaPedestrianPool tier={tier} />
    </group>
  );
});
PangsitTownBackdrop3D.displayName = "PangsitTownBackdrop3D";
