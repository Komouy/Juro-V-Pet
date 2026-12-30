import React, { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  getLatestGroundTarget,
  subscribeGroundTarget,
} from "../../../application/services/interactionDispatcher";
import { getTerrainHeightAt } from "../../../engine/world/mapTerrain";
import { NOOP_RAYCAST } from "./worldBuilderTypes";

const RING_DURATION_SEC = 1.15;

/**
 * Animated 3D double ring indicator rendered flush over the clicked ground or map coordinate.
 */
export const GroundTargetRing: React.FC<{ isPaused?: boolean }> = ({ isPaused = false }) => {
  const groupRef = useRef<THREE.Group | null>(null);
  const outerMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const innerMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const animStateRef = useRef<{
    active: boolean;
    elapsed: number;
    lastNonce: number;
  }>({
    active: false,
    elapsed: 0,
    lastNonce: 0,
  });

  useEffect(() => {
    const applyMarker = (x: number, z: number, nonce: number) => {
      const group = groupRef.current;
      if (!group) return;
      const groundY = getTerrainHeightAt(x, z) + 0.04;
      group.position.set(x, groundY, z);
      group.visible = true;
      animStateRef.current = { active: true, elapsed: 0, lastNonce: nonce };
    };

    const existing = getLatestGroundTarget();
    if (existing && existing.nonce !== animStateRef.current.lastNonce) {
      applyMarker(existing.x, existing.z, existing.nonce);
    }

    return subscribeGroundTarget((marker) => {
      applyMarker(marker.x, marker.z, marker.nonce);
    });
  }, []);

  useFrame((_, delta) => {
    const state = animStateRef.current;
    const group = groupRef.current;
    if (!state.active || !group || isPaused) return;

    state.elapsed += Math.min(delta, 0.05);
    const t = state.elapsed / RING_DURATION_SEC;

    if (t >= 1) {
      state.active = false;
      group.visible = false;
      return;
    }

    const scale = 0.72 + Math.sin(Math.min(1, t * 1.4) * (Math.PI / 2)) * 0.65;
    group.scale.set(scale, scale, 1);

    const fade = 1 - Math.pow(t, 1.45);
    if (outerMatRef.current) {
      outerMatRef.current.opacity = 0.9 * fade;
    }
    if (innerMatRef.current) {
      innerMatRef.current.opacity = 0.45 * fade;
    }
  });

  return (
    <group ref={groupRef} visible={false} rotation={[-Math.PI / 2, 0, 0]} name="ground-target-ring">
      <mesh raycast={NOOP_RAYCAST}>
        <ringGeometry args={[0.38, 0.52, 24]} />
        <meshBasicMaterial
          ref={outerMatRef}
          color="#f97316"
          transparent
          opacity={0.9}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <mesh raycast={NOOP_RAYCAST}>
        <circleGeometry args={[0.24, 20]} />
        <meshBasicMaterial
          ref={innerMatRef}
          color="#fde68a"
          transparent
          opacity={0.45}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
};
