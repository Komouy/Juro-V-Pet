import React, { useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import { VALLEY_TOUR_STEPS } from "../../../data/valleyTourSteps";

export interface ValleyTourCameraDriverProps {
  active: boolean;
  stepIndex: number;
  controlsRef: React.RefObject<OrbitControlsImpl | null>;
}

const _desiredTarget = new THREE.Vector3();
const _desiredCamPos = new THREE.Vector3();

/**
 * Smoothly flies the 3D camera between valley landmarks during the guided tour
 * without triggering React re-renders.
 */
export const ValleyTourCameraDriver: React.FC<ValleyTourCameraDriverProps> = ({
  active,
  stepIndex,
  controlsRef,
}) => {
  const { camera } = useThree();
  const initializedRef = useRef(false);

  useFrame((_, delta) => {
    if (!active) {
      initializedRef.current = false;
      return;
    }

    const step = VALLEY_TOUR_STEPS[stepIndex] ?? VALLEY_TOUR_STEPS[0];
    if (!step) return;

    const dt = Math.min(delta, 0.1);
    const lerpAlpha = 1 - Math.exp(-dt * 4.2);

    _desiredTarget.set(step.targetPos[0], step.targetPos[1], step.targetPos[2]);
    _desiredCamPos.set(
      step.targetPos[0] + step.cameraOffset[0],
      step.targetPos[1] + step.cameraOffset[1],
      step.targetPos[2] + step.cameraOffset[2]
    );

    if (!initializedRef.current) {
      camera.position.lerp(_desiredCamPos, Math.min(1, lerpAlpha * 1.35));
      initializedRef.current = true;
    } else {
      camera.position.lerp(_desiredCamPos, lerpAlpha);
    }

    const controls = controlsRef.current;
    if (controls) {
      controls.target.lerp(_desiredTarget, lerpAlpha);
      controls.update();
    } else {
      camera.lookAt(_desiredTarget);
    }
  });

  return null;
};
