import React, { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { getSharedSoftClayMaterial } from "../../../engine/world/softDioramaKit";
import { NOOP_RAYCAST } from "../../pet/environment/worldBuilderTypes";
import {
  CookedPangsitDish3D,
  HeldFillingSpoon3D,
  IngredientModel3D,
  PleatedPangsit3D,
} from "../PangsitProps3D";
import { getCachedJuroSleeveGeo } from "./pangsitShopGeometries";
import type { PangsitHeldItem, PangsitShopScene3DProps } from "./pangsitSceneTypes";

const _counterPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.52);
const _rayHit = new THREE.Vector3();

const JuroSinglePaw3D: React.FC<{ side: "left" | "right" }> = React.memo(({ side }) => {
  const dir = side === "right" ? 1 : -1;
  const geo = useMemo(() => getCachedJuroSleeveGeo(side), [side]);
  const mat = useMemo(() => getSharedSoftClayMaterial("matte"), []);

  return (
    <group position={[0, -0.014, 0]} rotation={[-0.08, dir * 0.1, 0]}>
      <mesh geometry={geo} material={mat} dispose={null} raycast={NOOP_RAYCAST} />
    </group>
  );
});
JuroSinglePaw3D.displayName = "JuroSinglePaw3D";

export const JuroPovHands3D: React.FC<{
  phase: PangsitShopScene3DProps["phase"];
  canStirBowl: boolean;
  wrapFoldStep: number;
  heldItem: PangsitHeldItem | null;
  actionPulseNonce: number;
}> = React.memo(({ phase, canStirBowl, wrapFoldStep, heldItem, actionPulseNonce }) => {
  const rootGroupRef = useRef<THREE.Group>(null);
  const leftHandRef = useRef<THREE.Group>(null);
  const rightHandRef = useRef<THREE.Group>(null);
  const { raycaster, pointer, camera } = useThree();
  const targetPosRef = useRef(new THREE.Vector3(0, 1.48, 1.9));
  const dipEnergyRef = useRef(0);
  const prevXRef = useRef(0);

  const handMode: "left-only" | "right-only" | "both" =
    phase === "mixing"
      ? heldItem?.kind === "ingredient" || !canStirBowl
        ? "left-only"
        : "both"
      : phase === "wrapping"
      ? "both"
      : phase === "cooking" || phase === "poor_decision"
      ? "right-only"
      : "both";

  const showLeftHand = handMode === "left-only" || handMode === "both";
  const showRightHand = handMode === "right-only" || handMode === "both";

  useEffect(() => {
    if (actionPulseNonce > 0) {
      dipEnergyRef.current = 1;
    }
  }, [actionPulseNonce]);

  useLayoutEffect(() => {
    const group = rootGroupRef.current;
    if (!group) return;
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        (obj as THREE.Mesh).raycast = NOOP_RAYCAST;
      }
    });
  }, [heldItem, handMode]);

  useFrame((state, delta) => {
    const root = rootGroupRef.current;
    if (!root) return;
    const dt = Math.min(delta, 0.05);
    const damp = 1 - Math.exp(-dt * 14);
    const t = state.clock.elapsedTime;

    raycaster.setFromCamera(pointer, camera);
    if (raycaster.ray.intersectPlane(_counterPlane, _rayHit)) {
      const clampedX = Math.max(-2.15, Math.min(2.15, _rayHit.x));
      const clampedZ = Math.max(-1.05, Math.min(2.25, _rayHit.z));
      targetPosRef.current.set(clampedX, heldItem ? 1.56 : 1.46, clampedZ);
    }

    dipEnergyRef.current = Math.max(0, dipEnergyRef.current - dt * 6.5);
    const dipOffset = Math.sin(dipEnergyRef.current * Math.PI) * 0.06;

    root.position.x += (targetPosRef.current.x - root.position.x) * damp;
    root.position.z += (targetPosRef.current.z - root.position.z) * damp;
    const goalY = targetPosRef.current.y - dipOffset + Math.sin(t * 2.1) * 0.004;
    root.position.y += (goalY - root.position.y) * damp;

    const vx = (root.position.x - prevXRef.current) / Math.max(0.008, dt);
    prevXRef.current = root.position.x;
    const targetRoll = Math.max(-0.06, Math.min(0.06, -vx * 0.014));
    root.rotation.z += (targetRoll - root.rotation.z) * damp;
    const targetPitch = dipOffset * 0.35 + (heldItem ? -0.02 : 0.02);
    root.rotation.x += (targetPitch - root.rotation.x) * damp;

    let lx = -0.02;
    let ly = 0.0;
    let lz = 0.0;
    let lRotY = 0.05;
    let rx = 0.02;
    let ry = 0.0;
    let rz = 0.0;
    let rRotY = -0.05;

    if (handMode === "left-only") {
      lx = -0.01;
      ly = 0.0;
      lz = 0.04;
      lRotY = 0.04;
    } else if (handMode === "right-only") {
      rx = 0.01;
      ry = 0.0;
      rz = 0.04;
      rRotY = -0.04;
    } else if (heldItem?.kind === "cooked_pangsit") {
      lx = -0.165;
      ly = -0.014;
      lz = -0.01;
      lRotY = 0.28;
      rx = 0.165;
      ry = -0.014;
      rz = -0.01;
      rRotY = -0.28;
    } else if (phase === "wrapping") {
      const foldPinch = Math.min(2, wrapFoldStep) * 0.018;
      lx = -0.18 + foldPinch;
      ly = -0.005;
      lz = 0.03;
      lRotY = 0.16;
      rx = 0.18 - foldPinch;
      ry = -0.005;
      rz = 0.03;
      rRotY = -0.16;
    } else {
      lx = -0.2;
      ly = -0.005;
      lz = 0.03;
      lRotY = 0.14;
      rx = 0.17;
      ry = 0.005;
      rz = 0.0;
      rRotY = -0.14;
    }

    if (leftHandRef.current) {
      leftHandRef.current.position.x += (lx - leftHandRef.current.position.x) * damp;
      leftHandRef.current.position.y +=
        (ly + Math.sin(t * 2.0 + 1.0) * 0.003 - leftHandRef.current.position.y) * damp;
      leftHandRef.current.position.z += (lz - leftHandRef.current.position.z) * damp;
      leftHandRef.current.rotation.y += (lRotY - leftHandRef.current.rotation.y) * damp;
    }
    if (rightHandRef.current) {
      rightHandRef.current.position.x += (rx - rightHandRef.current.position.x) * damp;
      rightHandRef.current.position.y +=
        (ry + Math.sin(t * 2.0) * 0.003 - rightHandRef.current.position.y) * damp;
      rightHandRef.current.position.z += (rz - rightHandRef.current.position.z) * damp;
      rightHandRef.current.rotation.y += (rRotY - rightHandRef.current.rotation.y) * damp;
    }
  });

  return (
    <group ref={rootGroupRef} position={[0, 1.48, 1.9]}>
      {showLeftHand && (
        <group ref={leftHandRef} position={[-0.01, 0, 0.04]}>
          <JuroSinglePaw3D side="left" />
          {heldItem?.kind === "ingredient" && (
            <group position={[0.01, 0.016, -0.054]} rotation={[0.05, 0.14, -0.04]}>
              <IngredientModel3D ingredientKey={heldItem.key} scale={0.76} showShadow={false} />
            </group>
          )}
        </group>
      )}

      {showRightHand && (
        <group ref={rightHandRef} position={[0.01, 0, 0.04]}>
          <JuroSinglePaw3D side="right" />
          {heldItem?.kind === "filling" && (
            <group position={[-0.012, 0.004, -0.04]} rotation={[0.06, -0.1, 0.04]}>
              <HeldFillingSpoon3D scale={0.96} />
            </group>
          )}
          {heldItem?.kind === "raw_pangsit" && (
            <group position={[-0.01, 0.018, -0.048]} rotation={[0.04, -0.12, 0.03]}>
              <PleatedPangsit3D color="#FEF3C7" crestColor="#FDE68A" scale={0.94} />
            </group>
          )}
        </group>
      )}

      {heldItem?.kind === "cooked_pangsit" && (
        <group position={[0, -0.014, -0.062]}>
          <CookedPangsitDish3D method={heldItem.method} scale={0.92} />
        </group>
      )}
    </group>
  );
});
JuroPovHands3D.displayName = "JuroPovHands3D";
