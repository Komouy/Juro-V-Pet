import type React from "react";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import {
  DEFAULT_CAMERA_POS,
  MOBILE_LANDSCAPE_CAMERA_POS,
  type PangsitCrosshairAction,
  type PangsitPlayerPose,
  type PangsitWalkInput,
} from "./pangsitSceneTypes";

const _camForward = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _worldUp = new THREE.Vector3(0, 1, 0);
const _centerNdc = new THREE.Vector2(0, 0);
const _fpEuler = new THREE.Euler(0, 0, 0, "YXZ");

// Flag zero-re-render untuk menunda raycast crosshair berat saat pengguna aktif menggeser kamera di HP
let _isTouchCameraLooking = false;
let _lastLookMoveAt = 0;

function findPangsitInteract(obj: THREE.Object3D | null): PangsitCrosshairAction | null {
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    const candidate = cur.userData?.pangsitInteract as PangsitCrosshairAction | undefined;
    if (candidate && typeof candidate.onInteract === "function") {
      return candidate;
    }
    cur = cur.parent;
  }
  return null;
}

function findCrosshairDomButton(): HTMLButtonElement | null {
  if (typeof window === "undefined" || typeof document === "undefined") return null;
  if (typeof document.elementsFromPoint !== "function") return null;
  const cx = window.innerWidth * 0.5;
  const cy = window.innerHeight * 0.5;
  const els = document.elementsFromPoint(cx, cy);
  for (let i = 0; i < els.length; i++) {
    const el = els[i];
    if (!(el instanceof Element)) continue;
    const btn = el.closest("button");
    if (
      btn instanceof HTMLButtonElement &&
      !btn.disabled &&
      btn.closest('[data-pangsit-world-overlay="true"]')
    ) {
      return btn;
    }
  }
  return null;
}

/**
 * Center-screen raycaster for Toko Pangsit POV interactions.
 * Prioritizes 2D WorldOverlay buttons under the crosshair (e.g. X, Ulang, 50%, Cook Meter),
 * then falls back to 3D interactive kitchen/customer hitboxes.
 */
export const CrosshairRaycaster: React.FC<{
  targetRef: React.RefObject<PangsitCrosshairAction | null>;
  pickNowRef: React.RefObject<(() => PangsitCrosshairAction | null) | null>;
  onLabelChange?: (label: string | null) => void;
}> = ({ targetRef, pickNowRef, onLabelChange }) => {
  const { camera, scene } = useThree();
  const raycaster = useMemo(() => {
    const r = new THREE.Raycaster();
    r.far = 9.5;
    return r;
  }, []);
  const accumRef = useRef(0);
  const lastLabelRef = useRef<string | null>(null);

  const performRaycast = useCallback((): PangsitCrosshairAction | null => {
    const domBtn = findCrosshairDomButton();
    if (domBtn) {
      return {
        label: domBtn.getAttribute("aria-label") || domBtn.title || "Pilih",
        onInteract: () => {
          domBtn.click();
        },
      };
    }

    raycaster.setFromCamera(_centerNdc, camera);
    const hits = raycaster.intersectObjects(scene.children, true);
    for (let i = 0; i < hits.length; i++) {
      const action = findPangsitInteract(hits[i].object);
      if (action) {
        return action;
      }
    }
    return null;
  }, [camera, raycaster, scene]);

  useEffect(() => {
    pickNowRef.current = () => {
      const found = performRaycast();
      targetRef.current = found;
      const nextLabel = found ? found.label : null;
      if (nextLabel !== lastLabelRef.current) {
        lastLabelRef.current = nextLabel;
        onLabelChange?.(nextLabel);
      }
      return found;
    };
    return () => {
      pickNowRef.current = null;
    };
  }, [onLabelChange, performRaycast, pickNowRef, targetRef]);

  useFrame((_, delta) => {
    accumRef.current += Math.min(delta, 0.05);
    // Saat sedang menggeser kamera di HP, tunda raycast full-scene agar frame rate tetap mulus tanpa patah-patah
    if (_isTouchCameraLooking || performance.now() - _lastLookMoveAt < 120) {
      return;
    }
    if (accumRef.current < 0.085) return;
    accumRef.current = 0;

    const found = performRaycast();
    targetRef.current = found;
    const nextLabel = found ? found.label : null;
    if (nextLabel !== lastLabelRef.current) {
      lastLabelRef.current = nextLabel;
      onLabelChange?.(nextLabel);
    }
  });

  return null;
};

const WALK_MIN_X = -2.65;
const WALK_MAX_X = 2.65;
const WALK_MIN_Z = 2.35;
const WALK_MAX_Z = 4.45;
const WALK_SPEED = 2.55;

const ROOM_CAM_MIN_X = -2.85;
const ROOM_CAM_MAX_X = 2.85;
const ROOM_CAM_MIN_Y = 1.85;
const ROOM_CAM_MAX_Y = 2.85;
const ROOM_CAM_MIN_Z = 2.3;
const ROOM_CAM_MAX_Z = 4.55;

/**
 * Pure First-Person 360-degree camera rig with exponential angular damping,
 * Pointer Lock on desktop, 1-finger touch look on mobile, WASD/D-pad walking,
 * locked zoom, and strict interior room clamping (zero OrbitControls overhead).
 */
export const PangsitCameraRig: React.FC<{
  isPointerLocked: boolean;
  isModalOpen?: boolean;
  onCompactChange: (compact: boolean) => void;
  walkInputRef?: React.RefObject<PangsitWalkInput>;
  playerPoseRef: React.RefObject<PangsitPlayerPose>;
}> = ({
  isPointerLocked,
  isModalOpen = false,
  onCompactChange,
  walkInputRef,
  playerPoseRef,
}) => {
  const { camera: r3fCamera, size } = useThree();
  const aspect = size.width / Math.max(1, size.height);
  const isMobileLandscape = size.height <= 520;

  const targetFovRef = useRef<number>(46);
  const walkVelRef = useRef({ x: 0, z: 0 });
  const prevBobYRef = useRef(0);
  const targetAnglesRef = useRef({ yaw: 0, pitch: -0.22 });
  const currentAnglesRef = useRef({ yaw: 0, pitch: -0.22 });
  const lookDragRef = useRef<{
    pointerId: number;
    lastX: number;
    lastY: number;
    isTouch: boolean;
    moved: boolean;
    totalDist: number;
  } | null>(null);
  const initializedPosRef = useRef(false);

  useEffect(() => {
    if (initializedPosRef.current) return;
    initializedPosRef.current = true;
    const startPos = isMobileLandscape ? MOBILE_LANDSCAPE_CAMERA_POS : DEFAULT_CAMERA_POS;
    r3fCamera.position.set(startPos[0], startPos[1], startPos[2]);
    _fpEuler.set(currentAnglesRef.current.pitch, currentAnglesRef.current.yaw, 0, "YXZ");
    r3fCamera.quaternion.setFromEuler(_fpEuler);
  }, [isMobileLandscape, r3fCamera]);

  useEffect(() => {
    if (typeof window === "undefined" || isModalOpen) {
      lookDragRef.current = null;
      return;
    }

    const onMouseMove = (e: MouseEvent) => {
      if (!document.pointerLockElement) return;
      const sensitivity = 0.0022;
      targetAnglesRef.current.yaw -= e.movementX * sensitivity;
      targetAnglesRef.current.pitch = THREE.MathUtils.clamp(
        targetAnglesRef.current.pitch - e.movementY * sensitivity,
        -0.76,
        0.92
      );
    };

    const onPointerDown = (e: PointerEvent) => {
      if (document.pointerLockElement) return;
      const targetEl = e.target as HTMLElement | null;
      if (targetEl?.closest?.('[data-juro-analog="true"]')) return;
      if (targetEl?.tagName !== "CANVAS") return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      if (lookDragRef.current !== null) return;
      lookDragRef.current = {
        pointerId: e.pointerId,
        lastX: e.clientX,
        lastY: e.clientY,
        isTouch: e.pointerType === "touch",
        moved: false,
        totalDist: 0,
      };
    };

    const onPointerMove = (e: PointerEvent) => {
      const drag = lookDragRef.current;
      if (!drag || drag.pointerId !== e.pointerId || document.pointerLockElement) return;
      const rawDx = e.clientX - drag.lastX;
      const rawDy = e.clientY - drag.lastY;
      drag.lastX = e.clientX;
      drag.lastY = e.clientY;
      const stepDist = Math.hypot(rawDx, rawDy);
      drag.totalDist += stepDist;

      // Abaikan lonjakan touch sintetis ekstrem akibat edge gesture / multi-touch reset Android
      if (stepDist > 180) return;

      // Deadzone kecil agar ketukan jari tidak terasa goyang / memicu ghost look
      if (drag.isTouch && !drag.moved) {
        if (drag.totalDist < 4) return;
        drag.moved = true;
      }

      if (drag.isTouch) {
        _isTouchCameraLooking = true;
        _lastLookMoveAt = performance.now();
      }

      const sensitivity = drag.isTouch ? 0.007 : 0.0032;
      targetAnglesRef.current.yaw -= rawDx * sensitivity;
      targetAnglesRef.current.pitch = THREE.MathUtils.clamp(
        targetAnglesRef.current.pitch - rawDy * sensitivity,
        -0.76,
        0.92
      );
    };

    const onPointerUpOrCancel = (e: PointerEvent) => {
      if (lookDragRef.current?.pointerId === e.pointerId) {
        lookDragRef.current = null;
        _isTouchCameraLooking = false;
      }
    };

    document.addEventListener("mousemove", onMouseMove);
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerup", onPointerUpOrCancel, { passive: true });
    window.addEventListener("pointercancel", onPointerUpOrCancel, { passive: true });
    window.addEventListener("lostpointercapture", onPointerUpOrCancel, { passive: true });
    return () => {
      document.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUpOrCancel);
      window.removeEventListener("pointercancel", onPointerUpOrCancel);
      window.removeEventListener("lostpointercapture", onPointerUpOrCancel);
      lookDragRef.current = null;
      _isTouchCameraLooking = false;
    };
  }, [isModalOpen, isPointerLocked]);

  useEffect(() => {
    onCompactChange(false);
  }, [onCompactChange]);

  useEffect(() => {
    if (isMobileLandscape) {
      targetFovRef.current = aspect >= 1.95 ? 50 : 48;
    } else {
      targetFovRef.current = 46;
    }
  }, [aspect, isMobileLandscape]);

  useFrame((state, delta) => {
    const cam = state.camera;
    const dt = Math.min(delta, 0.05);

    if (cam instanceof THREE.PerspectiveCamera) {
      const nextFov = targetFovRef.current;
      if (Math.abs(cam.fov - nextFov) > 0.2) {
        cam.fov = nextFov;
        cam.updateProjectionMatrix();
      }
    }

    const lookDamp = 1 - Math.exp(-dt * 30);
    currentAnglesRef.current.yaw +=
      (targetAnglesRef.current.yaw - currentAnglesRef.current.yaw) * lookDamp;
    currentAnglesRef.current.pitch +=
      (targetAnglesRef.current.pitch - currentAnglesRef.current.pitch) * lookDamp;
    _fpEuler.set(currentAnglesRef.current.pitch, currentAnglesRef.current.yaw, 0, "YXZ");
    cam.quaternion.setFromEuler(_fpEuler);

    const input = walkInputRef?.current;
    const kbForward = (input?.forward ? 1 : 0) - (input?.backward ? 1 : 0);
    const kbRight = (input?.right ? 1 : 0) - (input?.left ? 1 : 0);
    const analogX = input?.moveX ?? 0;
    const analogY = input?.moveY ?? 0;
    const moveForward = kbForward !== 0 ? kbForward : analogY;
    const moveRight = kbRight !== 0 ? kbRight : analogX;

    let targetVx = 0;
    let targetVz = 0;
    if (Math.abs(moveForward) > 0.04 || Math.abs(moveRight) > 0.04) {
      cam.getWorldDirection(_camForward);
      _camForward.y = 0;
      if (_camForward.lengthSq() < 1e-4) {
        _camForward.set(0, 0, -1);
      } else {
        _camForward.normalize();
      }
      _camRight.crossVectors(_camForward, _worldUp).normalize();

      const len = Math.hypot(moveForward, moveRight);
      const scale = len > 1 ? 1 / len : 1;
      const nf = moveForward * scale;
      const nr = moveRight * scale;
      targetVx = (_camForward.x * nf + _camRight.x * nr) * WALK_SPEED;
      targetVz = (_camForward.z * nf + _camRight.z * nr) * WALK_SPEED;
    }

    const velDamp = 1 - Math.exp(-dt * 12);
    walkVelRef.current.x += (targetVx - walkVelRef.current.x) * velDamp;
    walkVelRef.current.z += (targetVz - walkVelRef.current.z) * velDamp;

    const speed = Math.hypot(walkVelRef.current.x, walkVelRef.current.z);
    if (speed > 0.015) {
      const nextX = THREE.MathUtils.clamp(
        cam.position.x + walkVelRef.current.x * dt,
        WALK_MIN_X,
        WALK_MAX_X
      );
      const nextZ = THREE.MathUtils.clamp(
        cam.position.z + walkVelRef.current.z * dt,
        WALK_MIN_Z,
        WALK_MAX_Z
      );

      playerPoseRef.current.walkPhase += dt * (4.8 + speed * 2.1);
      const nextBobY =
        Math.sin(playerPoseRef.current.walkPhase * 2) * 0.016 * Math.min(1, speed / 1.5);
      const dy = nextBobY - prevBobYRef.current;
      prevBobYRef.current = nextBobY;

      cam.position.x = nextX;
      cam.position.z = nextZ;
      cam.position.y += dy;
    } else if (Math.abs(prevBobYRef.current) > 0.0005) {
      const settle = prevBobYRef.current * (1 - Math.exp(-dt * 10));
      cam.position.y -= settle;
      prevBobYRef.current -= settle;
    }

    cam.position.set(
      THREE.MathUtils.clamp(cam.position.x, ROOM_CAM_MIN_X, ROOM_CAM_MAX_X),
      THREE.MathUtils.clamp(cam.position.y, ROOM_CAM_MIN_Y, ROOM_CAM_MAX_Y),
      THREE.MathUtils.clamp(cam.position.z, ROOM_CAM_MIN_Z, ROOM_CAM_MAX_Z)
    );

    playerPoseRef.current.x = cam.position.x;
    playerPoseRef.current.z = cam.position.z;
    playerPoseRef.current.speed = speed;
  });

  return null;
};
