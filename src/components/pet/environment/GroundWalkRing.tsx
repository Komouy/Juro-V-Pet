import React, { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { getTerrainHeightAt } from "../../../engine/world/mapTerrain";
import type { WalkCommand } from "../../../features/character/juroTypes";
import { NOOP_RAYCAST } from "./worldBuilderTypes";

interface GroundWalkRingProps {
  walkCommand: WalkCommand | null;
}

const RING_DURATION_SEC = 0.58;

/**
 * Brief soft-clay ground ripple ring rendered where the player taps to walk Juro.
 * Self-animates and fades cleanly with zero React re-renders per frame.
 */
export const GroundWalkRing: React.FC<GroundWalkRingProps> = ({ walkCommand }) => {
  const outerRef = useRef<THREE.Mesh>(null);
  const innerRef = useRef<THREE.Mesh>(null);
  const outerMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const innerMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const stateRef = useRef({
    lastNonce: -1,
    elapsed: RING_DURATION_SEC + 1,
    x: 0,
    y: 0,
    z: 0,
  });

  useFrame((_, delta) => {
    const st = stateRef.current;
    if (
      walkCommand &&
      walkCommand.nonce !== st.lastNonce &&
      Number.isFinite(walkCommand.x) &&
      Number.isFinite(walkCommand.z)
    ) {
      st.lastNonce = walkCommand.nonce;
      st.elapsed = 0;
      st.x = walkCommand.x;
      st.z = walkCommand.z;
      st.y = getTerrainHeightAt(walkCommand.x, walkCommand.z) + 0.035;
    }

    const outer = outerRef.current;
    const inner = innerRef.current;
    if (!outer || !inner) return;

    if (st.elapsed >= RING_DURATION_SEC) {
      outer.visible = false;
      inner.visible = false;
      return;
    }

    st.elapsed += Math.min(delta, 0.05);
    const p = Math.min(1, st.elapsed / RING_DURATION_SEC);
    const easeOut = 1 - (1 - p) * (1 - p);
    const fade = 1 - p;

    outer.visible = true;
    inner.visible = true;
    outer.position.set(st.x, st.y, st.z);
    inner.position.set(st.x, st.y + 0.004, st.z);

    const outerScale = 0.32 + easeOut * 0.62;
    const innerScale = 0.22 + easeOut * 0.34;
    outer.scale.set(outerScale, outerScale, 1);
    inner.scale.set(innerScale, innerScale, 1);

    if (outerMatRef.current) outerMatRef.current.opacity = fade * 0.72;
    if (innerMatRef.current) innerMatRef.current.opacity = fade * 0.45;
  });

  return (
    <>
      <mesh
        ref={outerRef}
        rotation={[-Math.PI / 2, 0, 0]}
        visible={false}
        raycast={NOOP_RAYCAST}
      >
        <ringGeometry args={[0.72, 0.92, 28]} />
        <meshBasicMaterial
          ref={outerMatRef}
          color="#FFF7E6"
          transparent
          opacity={0}
          depthWrite={false}
        />
      </mesh>
      <mesh
        ref={innerRef}
        rotation={[-Math.PI / 2, 0, 0]}
        visible={false}
        raycast={NOOP_RAYCAST}
      >
        <circleGeometry args={[0.42, 20]} />
        <meshBasicMaterial
          ref={innerMatRef}
          color="#F59E0B"
          transparent
          opacity={0}
          depthWrite={false}
        />
      </mesh>
    </>
  );
};
