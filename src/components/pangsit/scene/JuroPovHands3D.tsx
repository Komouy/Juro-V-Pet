import React, { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { getSharedSoftClayMaterial } from "../../../engine/world/softDioramaKit";
import { NOOP_RAYCAST } from "../../pet/environment/worldBuilderTypes";
import {
  ChoppedIngredientModel3D,
  CookedPangsitDish3D,
  HeldFillingSpoon3D,
  IngredientModel3D,
  PleatedPangsit3D,
} from "../PangsitProps3D";
import { getCachedJuroChefBodyGeo, getCachedJuroSleeveGeo } from "./pangsitShopGeometries";
import type {
  PangsitHeldItem,
  PangsitPlayerPose,
  PangsitShopScene3DProps,
} from "./pangsitSceneTypes";

const _camDir = new THREE.Vector3();

const JuroSinglePaw3D: React.FC<{ side: "left" | "right" }> = React.memo(({ side }) => {
  const dir = side === "right" ? 1 : -1;
  const geo = useMemo(() => getCachedJuroSleeveGeo(side), [side]);
  const mat = useMemo(() => getSharedSoftClayMaterial("matte"), []);

  return (
    <group position={[0, -0.014, 0]} rotation={[0.16, dir * -0.18, dir * 0.08]}>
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
  playerPoseRef?: React.RefObject<PangsitPlayerPose>;
}> = React.memo(
  ({ phase, canStirBowl, wrapFoldStep, heldItem, actionPulseNonce, playerPoseRef }) => {
    const camAnchorRef = useRef<THREE.Group>(null);
    const leftHandRef = useRef<THREE.Group>(null);
    const rightHandRef = useRef<THREE.Group>(null);
    const dishAnchorRef = useRef<THREE.Group>(null);
    const chefBodyRef = useRef<THREE.Group>(null);
    const { camera } = useThree();
    const dipEnergyRef = useRef(0);

    const chefBodyGeo = useMemo(() => getCachedJuroChefBodyGeo(), []);
    const chefBodyMat = useMemo(() => getSharedSoftClayMaterial("matte"), []);

    const activeFocusHand: "left" | "right" | "both" =
      phase === "mixing"
        ? heldItem?.kind === "ingredient" || !canStirBowl
          ? "left"
          : "both"
        : phase === "wrapping"
        ? "both"
        : phase === "cooking" || phase === "poor_decision"
        ? "right"
        : "both";

    useEffect(() => {
      if (actionPulseNonce > 0) {
        dipEnergyRef.current = 1;
      }
    }, [actionPulseNonce]);

    useLayoutEffect(() => {
      const group = camAnchorRef.current;
      if (!group) return;
      group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).raycast = NOOP_RAYCAST;
        }
      });
    }, [heldItem, activeFocusHand]);

    useFrame((state, delta) => {
      const anchor = camAnchorRef.current;
      if (!anchor) return;
      const dt = Math.min(delta, 0.05);
      const damp = 1 - Math.exp(-dt * 15);
      const t = state.clock.elapsedTime;
      const pose = playerPoseRef?.current;
      const walkSpeed = pose ? pose.speed : 0;
      const walkPhase = pose ? pose.walkPhase : 0;
      const walkBlend = Math.min(1, walkSpeed / 1.6);

      // Jangkar langsung ke kamera POV sehingga lengan memanjang alami dari tepi bawah layar (tidak mengambang)
      anchor.position.copy(camera.position);
      anchor.quaternion.copy(camera.quaternion);

      dipEnergyRef.current = Math.max(0, dipEnergyRef.current - dt * 6.0);
      const dip = Math.sin(dipEnergyRef.current * Math.PI);
      const walkSwingZ = Math.sin(walkPhase) * 0.045 * walkBlend;
      const walkBobY = Math.abs(Math.sin(walkPhase)) * 0.016 * walkBlend;

      // Posisi dasar kedua tangan sejajar mengikuti arah crosshair tengah kamera POV
      let lx = -0.34;
      let ly = -0.29 + walkBobY;
      let lz = -0.62 + walkSwingZ;
      let lRotX = 0.04;
      let lRotY = 0.14;

      let rx = 0.34;
      let ry = -0.29 + walkBobY;
      let rz = -0.62 - walkSwingZ;
      let rRotX = 0.04;
      let rRotY = -0.14;

      if (heldItem?.kind === "cooked_pangsit") {
        // Membawa piring pangsit matang dengan dua tangan rapi di tengah-bawah
        lx = -0.17;
        ly = -0.24 + walkBobY * 0.5 - dip * 0.03;
        lz = -0.58 - dip * 0.05;
        lRotY = 0.28;
        rx = 0.17;
        ry = -0.24 + walkBobY * 0.5 - dip * 0.03;
        rz = -0.58 - dip * 0.05;
        rRotY = -0.28;
      } else if (heldItem?.kind === "ingredient") {
        // Tangan kiri mengangkat bahan sedikit ke depan agar terlihat jelas
        lx = -0.22;
        ly = -0.24 + walkBobY * 0.6 - dip * 0.04;
        lz = -0.56 - dip * 0.06;
        lRotX = -0.06 - dip * 0.18;
        lRotY = 0.2;
      } else if (heldItem?.kind === "filling" || heldItem?.kind === "raw_pangsit") {
        // Tangan kanan mengangkat sendok isian / pangsit mentah
        rx = 0.22;
        ry = -0.24 + walkBobY * 0.6 - dip * 0.04;
        rz = -0.56 - dip * 0.06;
        rRotX = -0.06 - dip * 0.18;
        rRotY = -0.2;
      } else if (phase === "wrapping") {
        const foldPinch = Math.min(2, wrapFoldStep) * 0.025;
        lx = -0.24 + foldPinch;
        ly = -0.26 - dip * 0.04;
        lz = -0.58 - dip * 0.05;
        lRotX = -dip * 0.2;
        lRotY = 0.22;
        rx = 0.24 - foldPinch;
        ry = -0.26 - dip * 0.04;
        rz = -0.58 - dip * 0.05;
        rRotX = -dip * 0.2;
        rRotY = -0.22;
      } else if (activeFocusHand === "left") {
        lz -= dip * 0.08;
        ly -= dip * 0.04;
        lRotX -= dip * 0.22;
      } else if (activeFocusHand === "right") {
        rz -= dip * 0.08;
        ry -= dip * 0.04;
        rRotX -= dip * 0.22;
      } else {
        lz -= dip * 0.06;
        rz -= dip * 0.06;
        ly -= dip * 0.03;
        ry -= dip * 0.03;
      }

      if (leftHandRef.current) {
        leftHandRef.current.position.x += (lx - leftHandRef.current.position.x) * damp;
        leftHandRef.current.position.y +=
          (ly + Math.sin(t * 2.0 + 1.0) * 0.003 - leftHandRef.current.position.y) * damp;
        leftHandRef.current.position.z += (lz - leftHandRef.current.position.z) * damp;
        leftHandRef.current.rotation.x += (lRotX - leftHandRef.current.rotation.x) * damp;
        leftHandRef.current.rotation.y += (lRotY - leftHandRef.current.rotation.y) * damp;
      }
      if (rightHandRef.current) {
        rightHandRef.current.position.x += (rx - rightHandRef.current.position.x) * damp;
        rightHandRef.current.position.y +=
          (ry + Math.sin(t * 2.0) * 0.003 - rightHandRef.current.position.y) * damp;
        rightHandRef.current.position.z += (rz - rightHandRef.current.position.z) * damp;
        rightHandRef.current.rotation.x += (rRotX - rightHandRef.current.rotation.x) * damp;
        rightHandRef.current.rotation.y += (rRotY - rightHandRef.current.rotation.y) * damp;
      }
      if (dishAnchorRef.current) {
        dishAnchorRef.current.position.set(0, -0.25 + walkBobY * 0.5 - dip * 0.03, -0.62 - dip * 0.05);
      }

      // Model manusia berkepala pangsit + topi chef di bawah/belakang kamera POV (tidak menutupi pandangan depan)
      if (chefBodyRef.current) {
        camera.getWorldDirection(_camDir);
        const camYaw = Math.atan2(-_camDir.x, -_camDir.z);
        const backOffsetX = -_camDir.x * 0.44;
        const backOffsetZ = -_camDir.z * 0.44;
        chefBodyRef.current.position.x +=
          (camera.position.x + backOffsetX - chefBodyRef.current.position.x) * damp;
        chefBodyRef.current.position.z +=
          (camera.position.z + backOffsetZ - chefBodyRef.current.position.z) * damp;
        chefBodyRef.current.position.y = Math.abs(Math.sin(walkPhase)) * 0.035 * walkBlend;
        chefBodyRef.current.rotation.y = camYaw;
        chefBodyRef.current.rotation.z = Math.sin(walkPhase) * 0.035 * walkBlend;
      }
    });

    return (
      <>
        <group ref={camAnchorRef}>
          <group ref={leftHandRef} position={[-0.34, -0.29, -0.62]}>
            <JuroSinglePaw3D side="left" />
            {heldItem?.kind === "ingredient" && (
              <group position={[0.015, 0.02, -0.065]} rotation={[0.05, 0.14, -0.04]}>
                {heldItem.isChopped ? (
                  <ChoppedIngredientModel3D ingredientKey={heldItem.key} scale={0.84} />
                ) : (
                  <IngredientModel3D ingredientKey={heldItem.key} scale={0.72} showShadow={false} />
                )}
              </group>
            )}
          </group>

          <group ref={rightHandRef} position={[0.34, -0.29, -0.62]}>
            <JuroSinglePaw3D side="right" />
            {heldItem?.kind === "filling" && (
              <group position={[-0.014, 0.008, -0.05]} rotation={[0.06, -0.1, 0.04]}>
                <HeldFillingSpoon3D scale={0.92} />
              </group>
            )}
            {heldItem?.kind === "raw_pangsit" && (
              <group position={[-0.012, 0.02, -0.055]} rotation={[0.04, -0.12, 0.03]}>
                <PleatedPangsit3D color="#FEF3C7" crestColor="#FDE68A" scale={0.9} />
              </group>
            )}
          </group>

          {heldItem?.kind === "cooked_pangsit" && (
            <group ref={dishAnchorRef} position={[0, -0.25, -0.62]}>
              <CookedPangsitDish3D method={heldItem.method} scale={0.86} />
            </group>
          )}
        </group>

        {/* Model manusia berkepala pangsit dengan topi chef (diposisikan mundur dan sedikit lebih kecil agar tidak masuk ke sudut pandang bawah) */}
        <group ref={chefBodyRef} position={[0, 0, 4.25]} scale={0.86}>
          <mesh
            geometry={chefBodyGeo}
            material={chefBodyMat}
            dispose={null}
            raycast={NOOP_RAYCAST}
          />
        </group>
      </>
    );
  }
);
JuroPovHands3D.displayName = "JuroPovHands3D";
