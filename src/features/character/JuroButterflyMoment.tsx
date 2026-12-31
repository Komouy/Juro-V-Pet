import React, { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

export interface JuroButterflyMomentProps {
  visible: boolean;
  juroWorldPosRef: React.RefObject<THREE.Vector3>;
}

const BUTTERFLY_SPECS = [
  { color: "#f9a8d4", radius: 1.45, height: 1.35, speed: 1.35, phase: 0.0, scale: 1.0 },
  { color: "#7dd3fc", radius: 1.8, height: 1.65, speed: 1.05, phase: 2.1, scale: 0.9 },
  { color: "#fde047", radius: 1.25, height: 1.85, speed: 1.6, phase: 4.2, scale: 0.8 },
];

const NOOP_RAYCAST = () => {};

let _sharedButterflyAssets: {
  wingGeo: THREE.PlaneGeometry;
  bodyGeo: THREE.BoxGeometry;
  bodyMat: THREE.MeshStandardMaterial;
  wingMats: THREE.MeshStandardMaterial[];
} | null = null;

function getSharedButterflyAssets() {
  if (!_sharedButterflyAssets) {
    _sharedButterflyAssets = {
      wingGeo: new THREE.PlaneGeometry(0.18, 0.24),
      bodyGeo: new THREE.BoxGeometry(0.03, 0.03, 0.16),
      bodyMat: new THREE.MeshStandardMaterial({ color: "#3f2e21", roughness: 0.7 }),
      wingMats: BUTTERFLY_SPECS.map(
        (spec) =>
          new THREE.MeshStandardMaterial({
            color: spec.color,
            emissive: spec.color,
            emissiveIntensity: 0.35,
            roughness: 0.45,
            side: THREE.DoubleSide,
          })
      ),
    };
  }
  return _sharedButterflyAssets;
}

/**
 * Lightweight 3D butterfly trio that gently orbits Juro during random joyful moments.
 */
export const JuroButterflyMoment: React.FC<JuroButterflyMomentProps> = ({
  visible,
  juroWorldPosRef,
}) => {
  const rootRef = useRef<THREE.Group>(null);
  const butterflyRefs = useRef<Array<THREE.Group | null>>([]);
  const leftWingRefs = useRef<Array<THREE.Mesh | null>>([]);
  const rightWingRefs = useRef<Array<THREE.Mesh | null>>([]);

  const { wingGeo, bodyGeo, bodyMat, wingMats } = getSharedButterflyAssets();

  useFrame((state) => {
    if (!visible || !rootRef.current) return;
    const t = state.clock.elapsedTime;
    const pos = juroWorldPosRef.current;
    rootRef.current.position.set(pos.x, pos.y, pos.z);

    for (let i = 0; i < BUTTERFLY_SPECS.length; i++) {
      const spec = BUTTERFLY_SPECS[i];
      const bf = butterflyRefs.current[i];
      if (!bf) continue;

      const angle = t * spec.speed + spec.phase;
      const x = Math.cos(angle) * spec.radius;
      const z = Math.sin(angle) * spec.radius;
      const y = spec.height + Math.sin(t * 2.8 + spec.phase) * 0.26;
      bf.position.set(x, y, z);

      // Face forward tangent along orbit
      const vx = -Math.sin(angle);
      const vz = Math.cos(angle);
      bf.rotation.y = Math.atan2(vx, vz);
      bf.rotation.x = Math.sin(t * 2.8 + spec.phase) * 0.15;

      const flap = Math.sin(t * 16 + spec.phase) * 0.95;
      const lw = leftWingRefs.current[i];
      const rw = rightWingRefs.current[i];
      if (lw) lw.rotation.y = flap;
      if (rw) rw.rotation.y = -flap;
    }
  });

  if (!visible) return null;

  return (
    <group ref={rootRef} name="juro-butterfly-moment">
      {BUTTERFLY_SPECS.map((spec, idx) => (
        <group
          key={spec.color}
          ref={(el) => {
            butterflyRefs.current[idx] = el;
          }}
          scale={spec.scale}
        >
          <mesh dispose={null} geometry={bodyGeo} material={bodyMat} raycast={NOOP_RAYCAST} />
          <mesh
            dispose={null}
            ref={(el) => {
              leftWingRefs.current[idx] = el;
            }}
            geometry={wingGeo}
            material={wingMats[idx]}
            position={[-0.09, 0.02, 0]}
            rotation={[Math.PI * 0.45, 0, 0.2]}
            raycast={NOOP_RAYCAST}
          />
          <mesh
            dispose={null}
            ref={(el) => {
              rightWingRefs.current[idx] = el;
            }}
            geometry={wingGeo}
            material={wingMats[idx]}
            position={[0.09, 0.02, 0]}
            rotation={[Math.PI * 0.45, 0, -0.2]}
            raycast={NOOP_RAYCAST}
          />
        </group>
      ))}
    </group>
  );
};
