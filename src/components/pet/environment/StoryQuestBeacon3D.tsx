import React, { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  STORY_TUTORIAL_STEPS,
  resolveStoryStepTarget,
} from "../../../data/storyTutorialCatalog";
import { groundHeightAt } from "../../../engine/world/mapTerrain";
import { NOOP_RAYCAST } from "./worldBuilderTypes";

export interface StoryQuestBeacon3DProps {
  active: boolean;
  stepIndex: number;
}

let _sharedBeaconAssets: {
  diamondGeo: THREE.OctahedronGeometry;
  ringGeo: THREE.TorusGeometry;
  diamondMat: THREE.MeshStandardMaterial;
  ringMat: THREE.MeshBasicMaterial;
} | null = null;

function getSharedBeaconAssets() {
  if (!_sharedBeaconAssets) {
    _sharedBeaconAssets = {
      diamondGeo: new THREE.OctahedronGeometry(0.24, 0),
      ringGeo: new THREE.TorusGeometry(0.34, 0.032, 8, 24),
      diamondMat: new THREE.MeshStandardMaterial({
        color: "#F59E0B",
        emissive: "#EA580C",
        emissiveIntensity: 0.45,
        roughness: 0.38,
        metalness: 0.05,
      }),
      ringMat: new THREE.MeshBasicMaterial({
        color: "#FEF3C7",
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      }),
    };
  }
  return _sharedBeaconAssets;
}

/**
 * Lightweight 3D golden beacon marker hovering gently above the active Story Quest
 * target (Bibi Flora, Kebun, Pak Koko, active Visitor, or Notice Board).
 */
export const StoryQuestBeacon3D: React.FC<StoryQuestBeacon3DProps> = ({
  active,
  stepIndex,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const diamondRef = useRef<THREE.Mesh>(null);
  const ringRef = useRef<THREE.Mesh>(null);

  const target = useMemo(() => {
    if (!active) return null;
    const step = STORY_TUTORIAL_STEPS[stepIndex];
    if (!step) return null;
    const resolved = resolveStoryStepTarget(step);
    if (!resolved) return null;
    const groundY = groundHeightAt(resolved.x, resolved.z);
    return {
      x: resolved.x,
      y: groundY + resolved.beaconY,
      z: resolved.z,
    };
  }, [active, stepIndex]);

  const assets = getSharedBeaconAssets();

  useFrame((state) => {
    if (!target || !groupRef.current) return;
    const t = state.clock.elapsedTime;
    groupRef.current.position.set(target.x, target.y + Math.sin(t * 3.2) * 0.14, target.z);
    if (diamondRef.current) {
      diamondRef.current.rotation.y = t * 1.9;
    }
    if (ringRef.current) {
      const s = 0.92 + Math.sin(t * 3.2) * 0.1;
      ringRef.current.scale.set(s, s, 1);
    }
  });

  if (!target) return null;

  return (
    <group ref={groupRef} position={[target.x, target.y, target.z]}>
      <mesh
        ref={diamondRef}
        scale={[0.85, 1.35, 0.85]}
        geometry={assets.diamondGeo}
        material={assets.diamondMat}
        dispose={null}
        raycast={NOOP_RAYCAST}
      />
      <mesh
        ref={ringRef}
        position={[0, -0.32, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        geometry={assets.ringGeo}
        material={assets.ringMat}
        dispose={null}
        raycast={NOOP_RAYCAST}
      />
    </group>
  );
};
