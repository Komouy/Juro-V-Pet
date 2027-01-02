import React, { useEffect, useRef } from "react";
import { useThree, useFrame } from "@react-three/fiber";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";

export type CameraMode = "follow" | "isometric" | "free";

export interface PovTransitionTarget {
  kind: "shop" | "mine" | "npc_chat" | "campfire" | "fishing";
  lookAtX: number;
  lookAtY: number;
  lookAtZ: number;
}

export interface ResponsiveCameraProps {
  controlsRef: React.RefObject<OrbitControlsImpl | null>;
  targetPosRef?: React.RefObject<THREE.Vector3>;
  cameraMode?: CameraMode;
  povTransition?: PovTransitionTarget | null;
}

/**
 * Storybook Isometric Camera with full user exploration freedom:
 * - "follow" (default): Smoothly follows Juro across the entire valley while giving the user
 *   full freedom to orbit 360° horizontally, tilt, and zoom without breaking tracking.
 * - "isometric": Locks to classic storybook diagonal angle tracking Juro.
 * - "free": Unlocks camera pan so the user can freely explore any part of the valley.
 */
export const ResponsiveCamera: React.FC<ResponsiveCameraProps> = ({
  controlsRef,
  targetPosRef,
  cameraMode = "follow",
  povTransition = null,
}) => {
  const { camera, size } = useThree();
  const lastTargetPos = useRef<THREE.Vector3>(new THREE.Vector3());

  // Configure OrbitControls based on active camera mode
  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;

    if (cameraMode === "free") {
      controls.enablePan = true;
      controls.enableRotate = true;
      controls.enableZoom = true;
    } else {
      // In follow & isometric mode, pan is disabled so dragging smoothly rotates 360° around Juro
      controls.enablePan = false;
      controls.enableRotate = cameraMode === "follow";
      controls.enableZoom = true;
    }
  }, [controlsRef, cameraMode]);

  // Initial Framing around Juro
  useEffect(() => {
    const aspect = size.width / Math.max(1, size.height);
    const isPortrait = aspect < 0.85;

    const camOffsetX = isPortrait ? 10.5 : 9.5;
    const camOffsetY = isPortrait ? 12.8 : 11.2;
    const camOffsetZ = isPortrait ? 10.5 : 9.5;

    const initPos = targetPosRef?.current;
    const focusX = initPos ? initPos.x : 0;
    const focusY = initPos ? initPos.y + 0.45 : 0.0;
    const focusZ = initPos ? initPos.z : 0;

    camera.position.set(focusX + camOffsetX, focusY + camOffsetY, focusZ + camOffsetZ);
    camera.lookAt(focusX, focusY, focusZ);
    camera.updateProjectionMatrix();

    if (controlsRef.current) {
      controlsRef.current.target.set(focusX, focusY, focusZ);
      controlsRef.current.minDistance = 4.0;
      controlsRef.current.maxDistance = 54.0;
      controlsRef.current.minPolarAngle = Math.PI * 0.12;
      controlsRef.current.maxPolarAngle = Math.PI * 0.44;
      controlsRef.current.enablePan = cameraMode === "free";
      controlsRef.current.enableZoom = true;
      controlsRef.current.enableRotate = cameraMode !== "isometric";
      controlsRef.current.enableDamping = true;
      controlsRef.current.dampingFactor = 0.08;
      controlsRef.current.update();
      controlsRef.current.saveState();
    }

    if (initPos) lastTargetPos.current.copy(initPos);
  }, [camera, size.width, size.height, controlsRef, targetPosRef, cameraMode]);

  // Frame loop: continuously track Juro when in "follow" or "isometric" mode
  useFrame((state, delta) => {
    const controls = controlsRef.current;
    const targetPos = targetPosRef?.current;
    if (!controls || !controls.target || !targetPos) return;
    if (
      typeof targetPos.x !== "number" ||
      typeof targetPos.y !== "number" ||
      typeof targetPos.z !== "number" ||
      typeof controls.target.x !== "number"
    ) {
      return;
    }

    if (povTransition) {
      if (povTransition.kind === "npc_chat") {
        // Gentle subtle framing shift toward NPC without jarring zoom or locking
        const focusX = THREE.MathUtils.lerp(targetPos.x, povTransition.lookAtX, 0.52);
        const focusY = THREE.MathUtils.lerp(targetPos.y + 0.45, povTransition.lookAtY, 0.42);
        const focusZ = THREE.MathUtils.lerp(targetPos.z, povTransition.lookAtZ, 0.52);
        const lerpF = 1 - Math.exp(-Math.min(delta, 0.05) * 4.5);

        const nextX = THREE.MathUtils.lerp(controls.target.x, focusX, lerpF);
        const nextY = THREE.MathUtils.lerp(controls.target.y, focusY, lerpF);
        const nextZ = THREE.MathUtils.lerp(controls.target.z, focusZ, lerpF);
        const dx = nextX - controls.target.x;
        const dy = nextY - controls.target.y;
        const dz = nextZ - controls.target.z;

        controls.target.set(nextX, nextY, nextZ);
        state.camera.position.x += dx;
        state.camera.position.y += dy;
        state.camera.position.z += dz;
        controls.update();
        return;
      }

      const toLandmarkX = povTransition.lookAtX - targetPos.x;
      const toLandmarkZ = povTransition.lookAtZ - targetPos.z;
      const dist = Math.hypot(toLandmarkX, toLandmarkZ);
      const dirX = dist > 0.05 ? toLandmarkX / dist : 0.707;
      const dirZ = dist > 0.05 ? toLandmarkZ / dist : -0.707;

      let desiredCamX: number;
      let desiredCamY: number;
      let desiredCamZ: number;
      let desiredFocusX: number;
      let desiredFocusY: number;
      let desiredFocusZ: number;

      if (povTransition.kind === "campfire" || povTransition.kind === "fishing") {
        // Locked side-behind (over-the-shoulder) cozy POV framing Juro + campfire or river bobber
        const sideX = -dirZ;
        const sideZ = dirX;
        const isFishing = povTransition.kind === "fishing";
        const backDist = isFishing ? 5.0 : 4.5;
        const sideOffset = isFishing ? 3.4 : 3.1;
        const camHeight = isFishing ? 2.9 : 2.5;

        desiredCamX = targetPos.x - dirX * backDist + sideX * sideOffset;
        desiredCamY = targetPos.y + camHeight;
        desiredCamZ = targetPos.z - dirZ * backDist + sideZ * sideOffset;

        desiredFocusX = THREE.MathUtils.lerp(targetPos.x, povTransition.lookAtX, 0.52);
        desiredFocusY = THREE.MathUtils.lerp(targetPos.y + 0.55, povTransition.lookAtY, 0.48);
        desiredFocusZ = THREE.MathUtils.lerp(targetPos.z, povTransition.lookAtZ, 0.52);
      } else {
        desiredCamX = targetPos.x - dirX * 7.8;
        desiredCamY = targetPos.y + 4.2;
        desiredCamZ = targetPos.z - dirZ * 7.8;

        desiredFocusX = THREE.MathUtils.lerp(targetPos.x, povTransition.lookAtX, 0.55);
        desiredFocusY = THREE.MathUtils.lerp(targetPos.y + 0.6, povTransition.lookAtY, 0.5);
        desiredFocusZ = THREE.MathUtils.lerp(targetPos.z, povTransition.lookAtZ, 0.55);
      }

      const povLerp = 1 - Math.exp(-Math.min(delta, 0.05) * 6.0);
      state.camera.position.x = THREE.MathUtils.lerp(state.camera.position.x, desiredCamX, povLerp);
      state.camera.position.y = THREE.MathUtils.lerp(state.camera.position.y, desiredCamY, povLerp);
      state.camera.position.z = THREE.MathUtils.lerp(state.camera.position.z, desiredCamZ, povLerp);

      controls.target.x = THREE.MathUtils.lerp(controls.target.x, desiredFocusX, povLerp);
      controls.target.y = THREE.MathUtils.lerp(controls.target.y, desiredFocusY, povLerp);
      controls.target.z = THREE.MathUtils.lerp(controls.target.z, desiredFocusZ, povLerp);
      controls.update();
      return;
    }

    if (cameraMode === "free") {
      controls.update();
      return;
    }

    const aspect = size.width / Math.max(1, size.height);
    const isPortrait = aspect < 0.85;

    if (cameraMode === "isometric") {
      const desiredTargetX = targetPos.x;
      const desiredTargetY = targetPos.y + 0.45;
      const desiredTargetZ = targetPos.z;

      const camOffsetX = isPortrait ? 10.5 : 9.5;
      const camOffsetY = isPortrait ? 12.8 : 11.2;
      const camOffsetZ = isPortrait ? 10.5 : 9.5;

      const lerpFactor = 1 - Math.exp(-Math.min(delta, 0.05) * 6.5);
      controls.target.x = THREE.MathUtils.lerp(controls.target.x, desiredTargetX, lerpFactor);
      controls.target.y = THREE.MathUtils.lerp(controls.target.y, desiredTargetY, lerpFactor);
      controls.target.z = THREE.MathUtils.lerp(controls.target.z, desiredTargetZ, lerpFactor);

      state.camera.position.x = THREE.MathUtils.lerp(
        state.camera.position.x,
        desiredTargetX + camOffsetX,
        lerpFactor
      );
      state.camera.position.y = THREE.MathUtils.lerp(
        state.camera.position.y,
        desiredTargetY + camOffsetY,
        lerpFactor
      );
      state.camera.position.z = THREE.MathUtils.lerp(
        state.camera.position.z,
        desiredTargetZ + camOffsetZ,
        lerpFactor
      );

      controls.update();
      return;
    }

    // Default "follow" mode:
    // Controls orbit freely 360° around Juro at whatever custom angle/distance the user chooses.
    // When Juro moves, the camera translates along with Juro smoothly without altering the user's angle or zoom!
    const curTarget = controls.target;
    const desiredX = targetPos.x;
    const desiredY = targetPos.y + 0.45;
    const desiredZ = targetPos.z;

    const lerpFactor = 1 - Math.exp(-Math.min(delta, 0.05) * 6.5);
    const nextX = THREE.MathUtils.lerp(curTarget.x, desiredX, lerpFactor);
    const nextY = THREE.MathUtils.lerp(curTarget.y, desiredY, lerpFactor);
    const nextZ = THREE.MathUtils.lerp(curTarget.z, desiredZ, lerpFactor);

    const dx = nextX - curTarget.x;
    const dy = nextY - curTarget.y;
    const dz = nextZ - curTarget.z;

    if (Math.abs(dx) > 0.0001 || Math.abs(dy) > 0.0001 || Math.abs(dz) > 0.0001) {
      curTarget.set(nextX, nextY, nextZ);
      state.camera.position.x += dx;
      state.camera.position.y += dy;
      state.camera.position.z += dz;
    }

    controls.update();
  });

  return null;
};
