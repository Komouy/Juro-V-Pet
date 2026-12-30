import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import {
  getPangsitCustomerById,
  type PangsitCustomer,
  type PangsitOrderTicket,
} from "../../data/pangsitCustomerCatalog";
import {
  getPangsitOrderDisplayName,
  getRecipeById,
  type PangsitCookMethod,
  type RecipeId,
} from "../../data/recipeCatalog";
import type { PangsitShopLevel } from "../../data/pangsitUpgradeCatalog";
import type { PangsitCookQuality } from "../../stores/cookingStore";
import {
  detectSoftwareWebGL,
  readGraphicsEnvironment,
  resolveGraphicsProfile,
  type GraphicsTier,
} from "../../engine/world/graphicsProfile";
import { useUIStore } from "../../stores/uiStore";
import { WorldOverlay } from "../pet/viewport/WorldOverlay";
import { DishIllustration } from "../cooking/DishIllustration";
import { PangsitMethodBadgeIcon } from "./PangsitIllustration";
import { PangsitTownBackdrop3D } from "./PangsitTownBackdrop3D";
import {
  CookedPangsitDish3D,
  IngredientModel3D,
  PleatedPangsit3D,
} from "./PangsitProps3D";
import { NOOP_RAYCAST } from "../pet/environment/worldBuilderTypes";

export type PangsitHeldItem =
  | { kind: "ingredient"; key: string; label: string; color: string }
  | { kind: "filling"; label: string }
  | { kind: "raw_pangsit"; label: string }
  | {
      kind: "cooked_pangsit";
      recipeId: RecipeId;
      method: PangsitCookMethod;
      quality: PangsitCookQuality;
      label: string;
    };

export interface CounterIngredientToken {
  key: string;
  label: string;
  color: string;
  isUsed: boolean;
  hasStock: boolean;
  stockCount: number;
  isExtra?: boolean;
}

export interface CookZoneThresholds {
  normalMin: number;
  normalMax: number;
  perfectMin: number;
  perfectMax: number;
}

export type PangsitCameraPreset =
  | "overview"
  | "ingredients"
  | "prep"
  | "stove"
  | "customers";

export interface PangsitShopScene3DProps {
  pangsitLevel: PangsitShopLevel;
  tickets: PangsitOrderTicket[];
  leavingTicketIds: ReadonlySet<string>;
  nowMs: number;
  craftedRecipeId: RecipeId | null;
  preferredMethod?: PangsitCookMethod;
  phase: "mixing" | "wrapping" | "cooking" | "ready_to_serve" | "poor_decision";
  heldItem: PangsitHeldItem | null;
  actionPulseNonce: number;
  cameraPreset?: PangsitCameraPreset;
  cameraPresetNonce?: number;
  counterIngredients: CounterIngredientToken[];
  mixingFilledCount: number;
  mixingTotalCount: number;
  mixingStirCount: number;
  canStirBowl: boolean;
  wrapHasFilling: boolean;
  wrapFoldStep: number;
  liveCookingState: {
    method: PangsitCookMethod;
    isCooking: boolean;
  };
  pendingPoorMethod: PangsitCookMethod;
  cookProgressRef: React.RefObject<number>;
  cookZones: CookZoneThresholds;
  celebratingTicketId: string | null;
  onClickCustomer: (ticket: PangsitOrderTicket) => void;
  onClickIngredient: (token: CounterIngredientToken) => void;
  onClickMixingBowl: () => void;
  onClickWrappingBoard: () => void;
  onClickPot: () => void;
  onClickWok: () => void;
  onLiftCooked: () => void;
  onDiscardPoor: () => void;
  onServePoor: () => void;
  onReleaseHeldItem: () => void;
  onOpenRecipeBook: () => void;
}

const DEFAULT_CAMERA_POS: [number, number, number] = [0, 2.68, 4.18];
const DEFAULT_CAMERA_TARGET: [number, number, number] = [0, 1.32, -0.35];

const CAMERA_PRESET_VIEWS: Record<
  PangsitCameraPreset,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  overview: { pos: DEFAULT_CAMERA_POS, target: DEFAULT_CAMERA_TARGET },
  ingredients: { pos: [-1.42, 2.46, 3.22], target: [-1.42, 1.12, 1.05] },
  prep: { pos: [0.0, 2.44, 3.25], target: [0.0, 1.14, 1.25] },
  stove: { pos: [1.58, 2.48, 3.16], target: [1.58, 1.18, 1.15] },
  customers: { pos: [0.0, 2.55, 3.85], target: [0.0, 1.62, -1.15] },
};

const _counterPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.52);
const _rayHit = new THREE.Vector3();
const _desiredCamPos = new THREE.Vector3();
const _desiredCamTarget = new THREE.Vector3();

interface SharedHumanAssets {
  headGeo: THREE.SphereGeometry;
  hairCrownGeo: THREE.SphereGeometry;
  hairBunGeo: THREE.SphereGeometry;
  hairBackGeo: THREE.BoxGeometry;
  torsoGeo: THREE.CylinderGeometry;
  collarGeo: THREE.TorusGeometry;
  armGeo: THREE.CylinderGeometry;
  handGeo: THREE.SphereGeometry;
  legGeo: THREE.CylinderGeometry;
  eyeGeo: THREE.SphereGeometry;
  eyeHighlightGeo: THREE.SphereGeometry;
  blushGeo: THREE.SphereGeometry;
  eyeMat: THREE.MeshBasicMaterial;
  whiteMat: THREE.MeshBasicMaterial;
  blushMat: THREE.MeshBasicMaterial;
}

function createSharedHumanAssets(): SharedHumanAssets {
  return {
    headGeo: new THREE.SphereGeometry(0.24, 14, 12),
    hairCrownGeo: new THREE.SphereGeometry(0.252, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
    hairBunGeo: new THREE.SphereGeometry(0.11, 10, 8),
    hairBackGeo: new THREE.BoxGeometry(0.42, 0.34, 0.2),
    torsoGeo: new THREE.CylinderGeometry(0.22, 0.27, 0.66, 12),
    collarGeo: new THREE.TorusGeometry(0.17, 0.045, 6, 12),
    armGeo: new THREE.CylinderGeometry(0.062, 0.056, 0.44, 8),
    handGeo: new THREE.SphereGeometry(0.065, 8, 6),
    legGeo: new THREE.CylinderGeometry(0.075, 0.07, 0.56, 8),
    eyeGeo: new THREE.SphereGeometry(0.029, 8, 6),
    eyeHighlightGeo: new THREE.SphereGeometry(0.011, 6, 6),
    blushGeo: new THREE.SphereGeometry(0.036, 7, 6),
    eyeMat: new THREE.MeshBasicMaterial({ color: "#1F1612" }),
    whiteMat: new THREE.MeshBasicMaterial({ color: "#FFFFFF" }),
    blushMat: new THREE.MeshBasicMaterial({ color: "#F48A8A", transparent: true, opacity: 0.55 }),
  };
}

/**
 * Zero-rerender floating in-world timing bar anchored directly above the active 3D pot or wok.
 */
const InWorldCookMeter: React.FC<{
  method: PangsitCookMethod;
  progressRef: React.RefObject<number>;
  zones: CookZoneThresholds;
  onLift: () => void;
}> = ({ method, progressRef, zones, onLift }) => {
  const needleRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let rafId = 0;
    const syncNeedle = () => {
      if (needleRef.current) {
        const pct = Math.min(100, ((progressRef.current ?? 0) / 1.22) * 100);
        needleRef.current.style.left = `calc(${pct.toFixed(2)}% - 3px)`;
      }
      rafId = requestAnimationFrame(syncNeedle);
    };
    rafId = requestAnimationFrame(syncNeedle);
    return () => cancelAnimationFrame(rafId);
  }, [progressRef]);

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onLift();
      }}
      className="pointer-events-auto cursor-pointer p-1.5 rounded-[7px] bg-[#FAF3E3] border-2 border-[#3B2314] shadow-[0_2px_0_#241409] w-28 flex flex-col gap-1 select-none"
    >
      <div className="flex items-center justify-between text-[9px] font-extrabold uppercase text-[#2D1A0E]">
        <span>{method === "boil" ? "Rebus" : "Goreng"}</span>
        <span className="text-[#15803D] hidden sm:inline">Spasi</span>
        <span className="text-[#15803D] sm:hidden">Ketuk</span>
      </div>
      <div className="relative h-3 rounded-[3px] bg-[#E5D7BF] border border-[#3B2314] overflow-hidden">
        <div
          className="absolute top-0 bottom-0 bg-[#FDE68A]"
          style={{
            left: `${(zones.normalMin / 1.22) * 100}%`,
            width: `${((zones.normalMax - zones.normalMin) / 1.22) * 100}%`,
          }}
        />
        <div
          className="absolute top-0 bottom-0 bg-[#22C55E]"
          style={{
            left: `${(zones.perfectMin / 1.22) * 100}%`,
            width: `${((zones.perfectMax - zones.perfectMin) / 1.22) * 100}%`,
          }}
        />
        <div
          ref={needleRef}
          className="absolute top-0 bottom-0 w-1.5 bg-[#2D1A0E] border-x border-white"
          style={{ left: "0%" }}
        />
      </div>
    </button>
  );
};

/**
 * Responsive POV OrbitControls:
 * - Desktop / landscape (aspect >= 1.15): wide framing showing the entire counter & customers at once.
 * - Portrait mobile (aspect < 1.15): widened FOV, smooth 1-finger panning along the counter,
 *   2-finger pinch/rotate, strict interior bounds (zero void), and gentle station-preset glide.
 */
const PangsitCameraRig: React.FC<{
  cameraPreset: PangsitCameraPreset;
  cameraPresetNonce: number;
  onCompactChange: (compact: boolean) => void;
}> = ({ cameraPreset, cameraPresetNonce, onCompactChange }) => {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const { camera, size } = useThree();
  const aspect = size.width / Math.max(1, size.height);
  const isCompact = aspect < 1.15;

  const isGlidingRef = useRef(false);
  const glidePosRef = useRef(new THREE.Vector3(...DEFAULT_CAMERA_POS));
  const glideTargetRef = useRef(new THREE.Vector3(...DEFAULT_CAMERA_TARGET));
  const prevCompactRef = useRef<boolean | null>(null);

  useEffect(() => {
    onCompactChange(isCompact);
  }, [isCompact, onCompactChange]);

  // Adapt vertical FOV dynamically so narrow mobile viewports retain generous horizontal visibility
  useEffect(() => {
    if (!(camera instanceof THREE.PerspectiveCamera)) return;
    const targetFov = isCompact
      ? Math.min(62, Math.max(46, 46 + (1.15 - aspect) * 24))
      : 46;
    if (Math.abs(camera.fov - targetFov) > 0.2) {
      camera.fov = targetFov;
      camera.updateProjectionMatrix();
    }
  }, [aspect, camera, isCompact]);

  // Trigger smooth camera glide when user picks a station preset (or switches compact/desktop mode)
  useEffect(() => {
    const modeChanged = prevCompactRef.current !== isCompact;
    prevCompactRef.current = isCompact;

    const effectivePreset: PangsitCameraPreset = isCompact
      ? cameraPreset === "overview"
        ? "ingredients"
        : cameraPreset
      : "overview";

    if (!isCompact && !modeChanged) return;

    const view = CAMERA_PRESET_VIEWS[effectivePreset];
    glidePosRef.current.set(...view.pos);
    glideTargetRef.current.set(...view.target);
    isGlidingRef.current = true;
  }, [cameraPreset, cameraPresetNonce, isCompact]);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;
    const dt = Math.min(delta, 0.05);

    if (isGlidingRef.current) {
      const alpha = 1 - Math.exp(-dt * 9.5);
      _desiredCamPos.copy(glidePosRef.current);
      _desiredCamTarget.copy(glideTargetRef.current);
      camera.position.lerp(_desiredCamPos, alpha);
      controls.target.lerp(_desiredCamTarget, alpha);
      if (
        camera.position.distanceTo(_desiredCamPos) < 0.02 &&
        controls.target.distanceTo(_desiredCamTarget) < 0.02
      ) {
        camera.position.copy(_desiredCamPos);
        controls.target.copy(_desiredCamTarget);
        isGlidingRef.current = false;
      }
      controls.update();
    }

    // Clamp target & camera strictly inside interior walls so panning/zooming never reveals void
    if (isCompact) {
      controls.target.x = THREE.MathUtils.clamp(controls.target.x, -1.78, 1.82);
      controls.target.y = THREE.MathUtils.clamp(controls.target.y, 1.02, 1.88);
      controls.target.z = THREE.MathUtils.clamp(controls.target.z, -1.25, 1.5);
      camera.position.x = THREE.MathUtils.clamp(camera.position.x, -3.15, 3.15);
      camera.position.y = THREE.MathUtils.clamp(camera.position.y, 1.85, 3.45);
      camera.position.z = THREE.MathUtils.clamp(camera.position.z, 2.25, 4.78);
    }
  });

  const touchesConfig = useMemo(
    () =>
      isCompact
        ? { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE }
        : { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN },
    [isCompact]
  );

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      rotateSpeed={isCompact ? 0.52 : 0.62}
      panSpeed={1.15}
      zoomSpeed={0.75}
      enablePan={isCompact}
      screenSpacePanning
      touches={touchesConfig}
      minAzimuthAngle={isCompact ? -0.78 : -0.46}
      maxAzimuthAngle={isCompact ? 0.78 : 0.46}
      minPolarAngle={isCompact ? 0.78 : 0.92}
      maxPolarAngle={isCompact ? 1.44 : 1.38}
      minDistance={isCompact ? 1.85 : 2.35}
      maxDistance={isCompact ? 4.85 : 4.7}
      target={DEFAULT_CAMERA_TARGET}
      onStart={() => {
        isGlidingRef.current = false;
      }}
    />
  );
};

/**
 * Pure retro SVG angry expression shown above a departing customer's head (zero text, zero emoji).
 */
const AngryCustomerBadgeSvg: React.FC = () => (
  <div className="pointer-events-none select-none p-1 rounded-[10px] bg-[#FEE2E2] border-2 border-[#3B2314] shadow-[0_3px_0_#241409] animate-bounce">
    <svg
      width="32"
      height="32"
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Pelanggan kesal"
    >
      {/* Flushed angry face circle */}
      <circle cx="15" cy="17" r="11" fill="#FCA5A5" stroke="#3B2314" strokeWidth="2.2" />
      {/* Furrowed V eyebrows */}
      <path
        d="M9.5 13L13.5 15.2M20.5 13L16.5 15.2"
        stroke="#3B2314"
        strokeWidth="2.3"
        strokeLinecap="round"
      />
      {/* Intense eyes */}
      <circle cx="11.5" cy="17.5" r="1.5" fill="#3B2314" />
      <circle cx="18.5" cy="17.5" r="1.5" fill="#3B2314" />
      {/* Scowl mouth */}
      <path
        d="M11 22.8C12.3 21.1 17.7 21.1 19 22.8"
        stroke="#3B2314"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      {/* Comic red anger vein pop mark */}
      <path
        d="M23.5 4.5L25 7L27.5 5.5M28 8.5L25.5 9.5L27 12M22 8.5L24 9.5L22.5 12"
        stroke="#DC2626"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  </div>
);

/**
 * Clean, seamlessly connected Juro chef paw (simple cute round sphere) plugged directly into
 * a continuous forearm sleeve along a single shared local Z axis (zero detachment, zero stump).
 */
const JuroSinglePaw3D: React.FC<{
  side: "left" | "right";
}> = React.memo(({ side }) => {
  const dir = side === "right" ? 1 : -1;
  return (
    <group position={[0, -0.02, 0]} rotation={[-0.14, dir * 0.16, 0]}>
      {/* Simple cute round paw sphere — spans local z: -0.108 .. +0.048 */}
      <mesh position={[0, 0, -0.03]}>
        <sphereGeometry args={[0.078, 16, 12]} />
        <meshStandardMaterial color="#F7B267" roughness={0.54} />
      </mesh>
      {/* Orange wrist trim band overlapping both paw and sleeve — spans local z: +0.025 .. +0.065 */}
      <mesh position={[0, 0, 0.045]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.076, 0.08, 0.04, 16]} />
        <meshStandardMaterial color="#E86A17" roughness={0.7} />
      </mesh>
      {/* Continuous cream forearm sleeve plugged inside cuff — spans local z: +0.050 .. +0.810 */}
      <mesh position={[0, 0, 0.43]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.078, 0.108, 0.76, 16]} />
        <meshStandardMaterial color="#FAF3E3" roughness={0.78} />
      </mesh>
    </group>
  );
});
JuroSinglePaw3D.displayName = "JuroSinglePaw3D";

/**
 * Phase-choreographed 3D POV Juro Hands:
 * - Picking/placing ingredients (`mixing` before stir): Left hand ONLY (Right hidden).
 * - Stirring bowl (`mixing` ready to stir) & Folding (`wrapping`): BOTH hands cleanly working together.
 * - Cooking (`cooking` & `poor_decision`): Right hand ONLY (Left hidden).
 * - Serving cooked dish (`ready_to_serve`): BOTH hands cradling the bowl/plate symmetrically.
 */
const JuroPovHands3D: React.FC<{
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

  // Strict phase-driven hand visibility per user specification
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

  // Critical: disable raycasting on every mesh inside Juro's POV hands & carried items
  // so hands NEVER block clicks or steal hover from bowls, board, pot, wok, or customers!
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
      targetPosRef.current.set(clampedX, heldItem ? 1.52 : 1.44, clampedZ);
    }

    dipEnergyRef.current = Math.max(0, dipEnergyRef.current - dt * 5.2);
    const dipOffset = Math.sin(dipEnergyRef.current * Math.PI) * 0.19;

    root.position.x += (targetPosRef.current.x - root.position.x) * damp;
    root.position.z += (targetPosRef.current.z - root.position.z) * damp;
    const goalY = targetPosRef.current.y - dipOffset + Math.sin(t * 2.5) * 0.009;
    root.position.y += (goalY - root.position.y) * damp;

    const vx = (root.position.x - prevXRef.current) / Math.max(0.008, dt);
    prevXRef.current = root.position.x;
    const targetRoll = Math.max(-0.18, Math.min(0.18, -vx * 0.036));
    root.rotation.z += (targetRoll - root.rotation.z) * damp;
    const targetPitch = dipOffset * 0.65 + (heldItem ? -0.05 : 0.04);
    root.rotation.x += (targetPitch - root.rotation.x) * damp;

    // Clean, tidy hand positioning for every phase
    let lx = -0.02;
    let ly = 0.0;
    let lz = 0.0;
    let lRotY = 0.06;
    let rx = 0.02;
    let ry = 0.0;
    let rz = 0.0;
    let rRotY = -0.06;

    if (handMode === "left-only") {
      // Single left hand centered neatly on cursor
      lx = -0.02;
      ly = 0.008;
      lz = 0.015;
      lRotY = 0.06;
    } else if (handMode === "right-only") {
      // Single right hand centered neatly on cursor for cooking
      rx = 0.02;
      ry = 0.008;
      rz = 0.015;
      rRotY = -0.06;
    } else if (heldItem?.kind === "cooked_pangsit") {
      // Both hands cradling the finished steaming bowl/plate symmetrically
      lx = -0.205;
      ly = 0.026;
      lz = 0.015;
      lRotY = 0.3;
      rx = 0.205;
      ry = 0.026;
      rz = 0.015;
      rRotY = -0.3;
    } else if (phase === "wrapping") {
      // Both hands framing the dumpling wrapper, gently drawing inward as fold progresses
      const foldPinch = Math.min(2, wrapFoldStep) * 0.022;
      lx = -0.185 + foldPinch;
      ly = -0.005;
      lz = 0.02;
      lRotY = 0.2;
      rx = 0.185 - foldPinch;
      ry = -0.005;
      rz = 0.02;
      rRotY = -0.2;
    } else {
      // Both hands ready for stirring: left steadies bowl rim, right stirs
      lx = -0.21;
      ly = -0.01;
      lz = 0.03;
      lRotY = 0.18;
      rx = 0.16;
      ry = 0.01;
      rz = -0.01;
      rRotY = -0.16;
    }

    if (leftHandRef.current) {
      leftHandRef.current.position.x += (lx - leftHandRef.current.position.x) * damp;
      leftHandRef.current.position.y +=
        (ly + Math.sin(t * 2.4 + 1.0) * 0.006 - leftHandRef.current.position.y) * damp;
      leftHandRef.current.position.z += (lz - leftHandRef.current.position.z) * damp;
      leftHandRef.current.rotation.y += (lRotY - leftHandRef.current.rotation.y) * damp;
    }
    if (rightHandRef.current) {
      rightHandRef.current.position.x += (rx - rightHandRef.current.position.x) * damp;
      rightHandRef.current.position.y +=
        (ry + Math.sin(t * 2.4) * 0.006 - rightHandRef.current.position.y) * damp;
      rightHandRef.current.position.z += (rz - rightHandRef.current.position.z) * damp;
      rightHandRef.current.rotation.y += (rRotY - rightHandRef.current.rotation.y) * damp;
    }
  });

  return (
    <group ref={rootGroupRef} position={[0, 1.48, 1.9]}>
      {/* LEFT HAND — Active when picking ingredients, stirring, folding, and serving */}
      {showLeftHand && (
        <group ref={leftHandRef} position={[-0.02, 0, 0.015]}>
          <JuroSinglePaw3D side="left" />
          {heldItem?.kind === "ingredient" && (
            <group position={[0, 0.042, -0.035]}>
              <IngredientModel3D ingredientKey={heldItem.key} scale={0.86} />
            </group>
          )}
        </group>
      )}

      {/* RIGHT HAND — Active when stirring, folding, cooking (right-only), and serving */}
      {showRightHand && (
        <group ref={rightHandRef} position={[0.02, 0, 0.015]}>
          <JuroSinglePaw3D side="right" />
          {heldItem?.kind === "filling" && (
            <group position={[-0.01, 0.042, -0.05]}>
              <mesh position={[0.01, 0.004, 0.05]} rotation={[Math.PI / 2, 0, 0.14]}>
                <cylinderGeometry args={[0.016, 0.019, 0.28, 8]} />
                <meshStandardMaterial color="#C89B6E" roughness={0.8} />
              </mesh>
              <mesh position={[-0.015, 0.02, -0.085]} scale={[1.1, 0.78, 1.1]}>
                <sphereGeometry args={[0.072, 10, 8]} />
                <meshStandardMaterial color="#E88D5A" roughness={0.7} />
              </mesh>
              <mesh position={[0.0, 0.072, -0.08]}>
                <boxGeometry args={[0.022, 0.012, 0.022]} />
                <meshStandardMaterial color="#22C55E" />
              </mesh>
            </group>
          )}
          {heldItem?.kind === "raw_pangsit" && (
            <group position={[0, 0.038, -0.035]}>
              <PleatedPangsit3D color="#FEF3C7" crestColor="#FDE68A" scale={1.04} />
            </group>
          )}
        </group>
      )}

      {/* TWO-HANDED CENTERED SERVING DISH cradled flush between both paws */}
      {heldItem?.kind === "cooked_pangsit" && (
        <group position={[0, 0.008, -0.025]}>
          <CookedPangsitDish3D method={heldItem.method} scale={1.0} />
        </group>
      )}
    </group>
  );
});
JuroPovHands3D.displayName = "JuroPovHands3D";

/**
 * Cozy stylized 3D human customer standing at the service window.
 */
const HumanCustomerMesh: React.FC<{
  customer: PangsitCustomer;
  ticket: PangsitOrderTicket;
  nowMs: number;
  position: [number, number, number];
  isReadyToServe: boolean;
  isCelebrating: boolean;
  isLeaving: boolean;
  assets: SharedHumanAssets;
  isDragClick: () => boolean;
  onClick: () => void;
}> = React.memo(
  ({
    customer,
    ticket,
    nowMs,
    position,
    isReadyToServe,
    isCelebrating,
    isLeaving,
    assets,
    isDragClick,
    onClick,
  }) => {
    const groupRef = useRef<THREE.Group>(null);
    const leftArmRef = useRef<THREE.Group>(null);
    const rightArmRef = useRef<THREE.Group>(null);
    const [hovered, setHovered] = useState(false);

    const { palette, gender } = customer;
    const recipe = getRecipeById(ticket.recipeId);
    const orderDisplayName = recipe
      ? getPangsitOrderDisplayName(recipe, ticket.preferredMethod)
      : "Pangsit";

    const elapsedSec = Math.max(0, (nowMs - ticket.createdAtMs) / 1000);
    const remainingRatio = Math.max(
      0,
      Math.min(1, 1 - elapsedSec / Math.max(1, ticket.patienceSeconds))
    );
    const barColor =
      remainingRatio > 0.5
        ? "bg-[#16A34A]"
        : remainingRatio > 0.25
        ? "bg-[#F59E0B]"
        : "bg-[#DC2626]";

    useFrame((state, delta) => {
      if (!groupRef.current) return;
      const t = state.clock.elapsedTime;
      const damp = 1 - Math.exp(-Math.min(delta, 0.05) * 10);
      const bob = isLeaving
        ? Math.abs(Math.sin(t * 16)) * 0.06
        : isCelebrating
        ? Math.abs(Math.sin(t * 10)) * 0.16
        : Math.sin(t * 2.1 + position[0]) * 0.018;
      const targetY = position[1] + bob + (hovered && !isLeaving ? 0.035 : 0);
      const targetZ = isLeaving ? position[2] - 0.55 : position[2];
      groupRef.current.position.y += (targetY - groupRef.current.position.y) * damp;
      groupRef.current.position.z += (targetZ - groupRef.current.position.z) * (damp * 0.45);
      groupRef.current.rotation.y = isLeaving
        ? Math.sin(t * 18) * 0.22
        : isReadyToServe
        ? Math.sin(t * 1.8) * 0.07
        : 0;

      if (leftArmRef.current && rightArmRef.current) {
        if (isLeaving) {
          leftArmRef.current.rotation.z = 0.48 + Math.sin(t * 16) * 0.15;
          rightArmRef.current.rotation.z = -0.48 - Math.sin(t * 16) * 0.15;
        } else if (isCelebrating || isReadyToServe) {
          leftArmRef.current.rotation.z = 0.65 + Math.sin(t * 8.5) * 0.2;
          rightArmRef.current.rotation.z = -0.65 - Math.sin(t * 8.5) * 0.2;
        } else {
          leftArmRef.current.rotation.z = 0.16;
          rightArmRef.current.rotation.z = -0.16;
        }
      }
    });

    const handleClick = (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation();
      if (isDragClick()) return;
      onClick();
    };

    return (
      <>
        <group
          ref={groupRef}
          position={position}
          onClick={handleClick}
          onPointerOver={(e) => {
            e.stopPropagation();
            setHovered(true);
            if (typeof document !== "undefined") document.body.style.cursor = "pointer";
          }}
          onPointerOut={() => {
            setHovered(false);
            if (typeof document !== "undefined") document.body.style.cursor = "auto";
          }}
        >
          <mesh position={[-0.1, 0.28, 0]} geometry={assets.legGeo}>
            <meshStandardMaterial color={palette.pants} roughness={0.85} />
          </mesh>
          <mesh position={[0.1, 0.28, 0]} geometry={assets.legGeo}>
            <meshStandardMaterial color={palette.pants} roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.88, 0]} geometry={assets.torsoGeo}>
            <meshStandardMaterial
              color={palette.outfit}
              emissive={hovered || isReadyToServe ? "#F59E0B" : "#000000"}
              emissiveIntensity={hovered || isReadyToServe ? 0.2 : 0}
              roughness={0.78}
            />
          </mesh>
          <mesh position={[0, 1.2, 0]} rotation={[Math.PI / 2, 0, 0]} geometry={assets.collarGeo}>
            <meshStandardMaterial color={palette.accent} roughness={0.76} />
          </mesh>

          <group ref={leftArmRef} position={[-0.28, 1.12, 0.04]}>
            <mesh position={[0, -0.2, 0.04]} rotation={[0.25, 0, 0]} geometry={assets.armGeo}>
              <meshStandardMaterial color={palette.outfit} roughness={0.8} />
            </mesh>
            <mesh position={[0, -0.42, 0.1]} geometry={assets.handGeo}>
              <meshStandardMaterial color={palette.skin} roughness={0.72} />
            </mesh>
          </group>
          <group ref={rightArmRef} position={[0.28, 1.12, 0.04]}>
            <mesh position={[0, -0.2, 0.04]} rotation={[0.25, 0, 0]} geometry={assets.armGeo}>
              <meshStandardMaterial color={palette.outfit} roughness={0.8} />
            </mesh>
            <mesh position={[0, -0.42, 0.1]} geometry={assets.handGeo}>
              <meshStandardMaterial color={palette.skin} roughness={0.72} />
            </mesh>
          </group>

          <mesh position={[0, 1.46, 0]} geometry={assets.headGeo}>
            <meshStandardMaterial color={palette.skin} roughness={0.7} />
          </mesh>
          <mesh position={[0, 1.52, -0.04]} rotation={[-0.28, 0, 0]} geometry={assets.hairCrownGeo}>
            <meshStandardMaterial color={palette.hair} roughness={0.82} />
          </mesh>
          {gender === "female" && (
            <>
              <mesh position={[0, 1.36, -0.15]} geometry={assets.hairBackGeo}>
                <meshStandardMaterial color={palette.hair} roughness={0.82} />
              </mesh>
              <mesh position={[0, 1.66, -0.18]} geometry={assets.hairBunGeo}>
                <meshStandardMaterial color={palette.hair} roughness={0.82} />
              </mesh>
            </>
          )}

          <mesh position={[-0.082, 1.46, 0.215]} geometry={assets.eyeGeo} material={assets.eyeMat} />
          <mesh position={[0.082, 1.46, 0.215]} geometry={assets.eyeGeo} material={assets.eyeMat} />
          <mesh
            position={[-0.073, 1.472, 0.238]}
            geometry={assets.eyeHighlightGeo}
            material={assets.whiteMat}
          />
          <mesh
            position={[0.091, 1.472, 0.238]}
            geometry={assets.eyeHighlightGeo}
            material={assets.whiteMat}
          />
          <mesh
            position={[-0.13, 1.41, 0.195]}
            scale={[1.25, 0.65, 0.5]}
            geometry={assets.blushGeo}
            material={assets.blushMat}
          />
          <mesh
            position={[0.13, 1.41, 0.195]}
            scale={[1.25, 0.65, 0.5]}
            geometry={assets.blushGeo}
            material={assets.blushMat}
          />
        </group>

        {isLeaving ? (
          <WorldOverlay
            id={`pangsit-cust-angry-${ticket.ticketId}`}
            position={[position[0], position[1] + 2.12, position[2]]}
            zIndex={32}
          >
            <AngryCustomerBadgeSvg />
          </WorldOverlay>
        ) : (
          recipe && (
            <WorldOverlay
              id={`pangsit-cust-${ticket.ticketId}`}
              position={[position[0], position[1] + 2.08, position[2]]}
              zIndex={isReadyToServe ? 30 : 20}
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onClick();
                }}
                className={`pointer-events-auto cursor-pointer flex items-center gap-1.5 px-2 py-1 rounded-[7px] border-2 transition-transform hover:-translate-y-0.5 select-none ${
                  isReadyToServe
                    ? "bg-[#16A34A] text-white border-[#14532D] shadow-[0_2px_0_#14532D]"
                    : "bg-[#FAF3E3] text-[#2D1A0E] border-[#3B2314] shadow-[0_2px_0_#241409]"
                }`}
              >
                <DishIllustration id={recipe.id} size={20} />
                <div className="text-left min-w-0">
                  <div className="flex items-center gap-1">
                    <span className="text-[10px] font-extrabold leading-tight whitespace-nowrap max-w-[126px] truncate">
                      {orderDisplayName}
                    </span>
                    <PangsitMethodBadgeIcon method={ticket.preferredMethod} size={11} />
                  </div>
                  <div className="w-22 h-1.5 mt-1 rounded-[3px] bg-[#E5D7BF] border border-[#3B2314] overflow-hidden">
                    <div
                      className={`h-full ${isReadyToServe ? "bg-[#FEF08A]" : barColor}`}
                      style={{ width: `${Math.round(remainingRatio * 100)}%` }}
                    />
                  </div>
                </div>
              </button>
            </WorldOverlay>
          )
        )}
      </>
    );
  }
);
HumanCustomerMesh.displayName = "HumanCustomerMesh";

const LiftableIngredientSlot3D: React.FC<{
  token: CounterIngredientToken;
  position: [number, number];
  isHeld: boolean;
  isHighlighted: boolean;
  showTouchLabel: boolean;
  isDragClick: (e?: ThreeEvent<MouseEvent>) => boolean;
  onClick: () => void;
  onHoverChange: (hovered: boolean) => void;
}> = React.memo(
  ({
    token,
    position,
    isHeld,
    isHighlighted,
    showTouchLabel,
    isDragClick,
    onClick,
    onHoverChange,
  }) => {
    const liftRef = useRef<THREE.Group>(null);
    const [hovered, setHovered] = useState(false);

    useFrame((_, delta) => {
      if (!liftRef.current) return;
      const targetY = hovered && !token.isUsed && !isHeld && token.hasStock ? 0.055 : 0;
      const alpha = 1 - Math.exp(-Math.min(delta, 0.05) * 12);
      liftRef.current.position.y += (targetY - liftRef.current.position.y) * alpha;
    });

    return (
      <group position={[position[0], 0, position[1]]}>
        {!token.isUsed && token.hasStock && (hovered || isHighlighted) && !isHeld && (
          <mesh
            position={[0, 0.008, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            raycast={NOOP_RAYCAST}
          >
            <ringGeometry args={[0.15, 0.178, 18]} />
            <meshBasicMaterial
              color={hovered ? "#FACC15" : "#F97316"}
              transparent
              opacity={hovered ? 0.85 : 0.42}
            />
          </mesh>
        )}
        <group ref={liftRef}>
          {/* Generous invisible hitbox sized for both desktop cursor and mobile finger taps */}
          <mesh
            position={[0, 0.14, 0]}
            onClick={(e) => {
              e.stopPropagation();
              if (isDragClick(e)) return;
              if (!token.isUsed) onClick();
            }}
            onPointerOver={(e) => {
              e.stopPropagation();
              if (!token.isUsed) {
                setHovered(true);
                onHoverChange(true);
              }
            }}
            onPointerOut={() => {
              setHovered(false);
              onHoverChange(false);
            }}
          >
            <cylinderGeometry args={[0.185, 0.185, 0.34, 10]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>

          {/* When out of stock, held in hand, or already dropped in bowl, show empty coaster */}
          {token.isUsed || isHeld || !token.hasStock ? (
            <mesh position={[0, 0.015, 0]} raycast={NOOP_RAYCAST}>
              <cylinderGeometry args={[0.13, 0.11, 0.024, 12]} />
              <meshStandardMaterial
                color={!token.hasStock ? "#8C7B68" : "#B8A994"}
                roughness={0.88}
              />
            </mesh>
          ) : (
            <group scale={0.94}>
              <IngredientModel3D ingredientKey={token.key} />
            </group>
          )}
        </group>

        {/* On desktop: hover tooltip. On mobile/portrait: compact tappable 1-word label during mixing */}
        {!token.isUsed && !isHeld && (hovered || showTouchLabel) && (
          <WorldOverlay
            id={`ing-tip-${token.key}`}
            position={[0, hovered ? 0.34 : 0.28, 0]}
            zIndex={hovered ? 26 : 18}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClick();
              }}
              className={`pointer-events-auto cursor-pointer px-1.5 py-0.5 rounded-[5px] border text-[9px] font-extrabold whitespace-nowrap shadow-[0_2px_0_#241409] ${
                token.hasStock
                  ? "bg-[#3B2314]/92 border-[#E8B96A] text-[#FFFBEB]"
                  : "bg-[#7F1D1D]/92 border-[#FCA5A5] text-[#FEF2F2]"
              }`}
            >
              {token.hasStock
                ? hovered
                  ? `${token.label} ×${token.stockCount}`
                  : token.label
                : `${token.label} (Habis)`}
            </button>
          </WorldOverlay>
        )}
      </group>
    );
  }
);
LiftableIngredientSlot3D.displayName = "LiftableIngredientSlot3D";

/**
 * Tactile 3D Open Recipe Book resting on a wooden kitchen stand at the front counter.
 * Clicking it opens the Toko Pangsit Recipe Book modal.
 */
const RecipeBook3D: React.FC<{
  position: [number, number, number];
  rotation?: [number, number, number];
  isDragClick: (e?: ThreeEvent<MouseEvent>) => boolean;
  onClick: () => void;
}> = React.memo(({ position, rotation = [0, 0.36, 0] as [number, number, number], isDragClick, onClick }) => {
  const bookLiftRef = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);

  useFrame((state, delta) => {
    if (!bookLiftRef.current) return;
    const t = state.clock.elapsedTime;
    const targetY = hovered ? 0.04 + Math.sin(t * 4) * 0.008 : 0;
    const alpha = 1 - Math.exp(-Math.min(delta, 0.05) * 12);
    bookLiftRef.current.position.y += (targetY - bookLiftRef.current.position.y) * alpha;
  });

  return (
    <group position={position} rotation={rotation}>
      {/* Generous invisible click hitbox */}
      <mesh
        position={[0, 0.24, 0]}
        onClick={(e) => {
          e.stopPropagation();
          if (isDragClick(e)) return;
          onClick();
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
          if (typeof document !== "undefined") document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          setHovered(false);
          if (typeof document !== "undefined") document.body.style.cursor = "auto";
        }}
      >
        <boxGeometry args={[0.68, 0.56, 0.52]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      {/* Subtle golden highlight ring when hovered */}
      {hovered && (
        <mesh position={[0, 0.008, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={NOOP_RAYCAST}>
          <ringGeometry args={[0.29, 0.34, 22]} />
          <meshBasicMaterial color="#FACC15" transparent opacity={0.85} />
        </mesh>
      )}

      <group ref={bookLiftRef}>
        {/* Wooden cookbook easel base resting flat on counter */}
        <mesh position={[0, 0.02, 0.04]} raycast={NOOP_RAYCAST}>
          <boxGeometry args={[0.48, 0.04, 0.28]} />
          <meshStandardMaterial color="#7C4A27" roughness={0.84} />
        </mesh>
        {/* Front ledge lip holding book bottom edge cleanly */}
        <mesh position={[0, 0.06, 0.165]} raycast={NOOP_RAYCAST}>
          <boxGeometry args={[0.5, 0.048, 0.036]} />
          <meshStandardMaterial color="#5C2D14" roughness={0.84} />
        </mesh>
        {/* Rear wooden easel prop strictly BEHIND the tilted book (zero penetration!) */}
        <mesh position={[0, 0.13, -0.095]} rotation={[0.22, 0, 0]} raycast={NOOP_RAYCAST}>
          <boxGeometry args={[0.32, 0.24, 0.032]} />
          <meshStandardMaterial color="#6B3418" roughness={0.84} />
        </mesh>

        {/* Open Leather-Bound Recipe Book raised cleanly on top of the front ledge */}
        <group position={[0, 0.245, 0.045]} rotation={[-0.58, 0, 0]}>
          {/* Wooden easel backplate flush behind leather hardcover */}
          <mesh position={[0, -0.02, -0.042]} raycast={NOOP_RAYCAST}>
            <boxGeometry args={[0.46, 0.34, 0.022]} />
            <meshStandardMaterial color="#6B3418" roughness={0.84} />
          </mesh>
          {/* Spine & hardcover backing */}
          <mesh position={[0, 0, -0.015]} raycast={NOOP_RAYCAST}>
            <boxGeometry args={[0.56, 0.38, 0.028]} />
            <meshStandardMaterial
              color="#7C2D12"
              emissive={hovered ? "#F59E0B" : "#000000"}
              emissiveIntensity={hovered ? 0.25 : 0}
              roughness={0.62}
            />
          </mesh>
          {/* Gold spine center band */}
          <mesh position={[0, 0, 0.004]} raycast={NOOP_RAYCAST}>
            <boxGeometry args={[0.042, 0.385, 0.026]} />
            <meshStandardMaterial color="#D98B2B" roughness={0.45} />
          </mesh>

          {/* Left open parchment page */}
          <group position={[-0.135, 0, 0.016]} rotation={[0, 0.12, 0]}>
            <mesh raycast={NOOP_RAYCAST}>
              <boxGeometry args={[0.24, 0.34, 0.022]} />
              <meshStandardMaterial color="#FAF3E3" roughness={0.82} />
            </mesh>
            {/* Title bar & ink recipe lines */}
            <mesh position={[0, 0.1, 0.013]} raycast={NOOP_RAYCAST}>
              <boxGeometry args={[0.16, 0.022, 0.004]} />
              <meshStandardMaterial color="#B45309" roughness={0.75} />
            </mesh>
            {[0.03, -0.02, -0.07, -0.115].map((ly, idx) => (
              <mesh key={idx} position={[0, ly, 0.013]} raycast={NOOP_RAYCAST}>
                <boxGeometry args={[idx === 3 ? 0.11 : 0.17, 0.012, 0.004]} />
                <meshStandardMaterial color="#6B4B32" roughness={0.85} />
              </mesh>
            ))}
          </group>

          {/* Right open parchment page */}
          <group position={[0.135, 0, 0.016]} rotation={[0, -0.12, 0]}>
            <mesh raycast={NOOP_RAYCAST}>
              <boxGeometry args={[0.24, 0.34, 0.022]} />
              <meshStandardMaterial color="#FFFDF7" roughness={0.82} />
            </mesh>
            {/* Illustrated golden pangsit bowl sketch on right page */}
            <mesh position={[0, 0.065, 0.014]} raycast={NOOP_RAYCAST}>
              <boxGeometry args={[0.12, 0.075, 0.005]} />
              <meshStandardMaterial color="#F59E0B" roughness={0.68} />
            </mesh>
            <mesh position={[0, 0.035, 0.015]} raycast={NOOP_RAYCAST}>
              <boxGeometry args={[0.14, 0.028, 0.005]} />
              <meshStandardMaterial color="#9A3412" roughness={0.72} />
            </mesh>
            {[-0.03, -0.075, -0.12].map((ly, idx) => (
              <mesh key={idx} position={[0, ly, 0.013]} raycast={NOOP_RAYCAST}>
                <boxGeometry args={[idx === 2 ? 0.12 : 0.17, 0.012, 0.004]} />
                <meshStandardMaterial color="#6B4B32" roughness={0.85} />
              </mesh>
            ))}
          </group>

          {/* Dangling red silk bookmark ribbon */}
          <mesh position={[0.02, -0.21, 0.022]} rotation={[0.12, 0, -0.08]} raycast={NOOP_RAYCAST}>
            <boxGeometry args={[0.028, 0.11, 0.008]} />
            <meshStandardMaterial color="#DC2626" roughness={0.7} />
          </mesh>
        </group>
      </group>

      {/* Minimal hover-only tooltip so counter stays clean & unboxed */}
      {hovered && (
        <WorldOverlay id="pangsit-recipe-book-tip" position={[0, 0.54, 0]} zIndex={26}>
          <span className="px-2 py-0.5 rounded-[5px] bg-[#3B2314] border border-[#E8B96A] text-[10px] font-extrabold text-[#FFFBEB] whitespace-nowrap shadow-[0_2px_0_#241409]">
            Buku Resep
          </span>
        </WorldOverlay>
      )}
    </group>
  );
});
RecipeBook3D.displayName = "RecipeBook3D";

/**
 * Interactive 3D Kitchen Counter — 100% playable directly on the 3D objects with Juro's POV hand!
 */
const InteractiveKitchenCounter3D: React.FC<{
  pangsitLevel: PangsitShopLevel;
  phase: PangsitShopScene3DProps["phase"];
  preferredMethod?: PangsitCookMethod;
  heldItem: PangsitHeldItem | null;
  counterIngredients: CounterIngredientToken[];
  mixingFilledCount: number;
  mixingTotalCount: number;
  mixingStirCount: number;
  canStirBowl: boolean;
  wrapHasFilling: boolean;
  wrapFoldStep: number;
  liveCookingState: PangsitShopScene3DProps["liveCookingState"];
  pendingPoorMethod: PangsitCookMethod;
  cookProgressRef: React.RefObject<number>;
  cookZones: CookZoneThresholds;
  isCompactViewport: boolean;
  isDragClick: (e?: ThreeEvent<MouseEvent>) => boolean;
  onClickIngredient: (token: CounterIngredientToken) => void;
  onClickMixingBowl: () => void;
  onClickWrappingBoard: () => void;
  onClickPot: () => void;
  onClickWok: () => void;
  onLiftCooked: () => void;
  onDiscardPoor: () => void;
  onServePoor: () => void;
}> = React.memo(
  ({
    pangsitLevel,
    phase,
    preferredMethod,
    heldItem,
    counterIngredients,
    mixingFilledCount,
    mixingTotalCount,
    mixingStirCount,
    canStirBowl,
    wrapHasFilling,
    wrapFoldStep,
    liveCookingState,
    pendingPoorMethod,
    cookProgressRef,
    cookZones,
    isCompactViewport,
    isDragClick,
    onClickIngredient,
    onClickMixingBowl,
    onClickWrappingBoard,
    onClickPot,
    onClickWok,
    onLiftCooked,
    onDiscardPoor,
    onServePoor,
  }) => {
    const steamGroupRef = useRef<THREE.Group>(null);
    const boiledPangsitRef = useRef<THREE.Group>(null);
    const friedPangsitMatRef = useRef<THREE.MeshStandardMaterial>(null);
    const wokGlowRef = useRef<THREE.MeshStandardMaterial>(null);
    const spoonRef = useRef<THREE.Group>(null);
    const batterGroupRef = useRef<THREE.Group>(null);
    const leftFlapRef = useRef<THREE.Mesh>(null);
    const rightFlapRef = useRef<THREE.Mesh>(null);

    const [hoveredStation, setHoveredStation] = useState<string | null>(null);

    const setHover = (id: string | null) => {
      setHoveredStation(id);
      if (typeof document !== "undefined") {
        document.body.style.cursor = id ? "pointer" : "auto";
      }
    };

    const fryColorRaw = useMemo(() => new THREE.Color("#FEF3C7"), []);
    const fryColorGold = useMemo(() => new THREE.Color("#F59E0B"), []);
    const fryColorBurnt = useMemo(() => new THREE.Color("#451A03"), []);
    const scratchColor = useMemo(() => new THREE.Color(), []);

    useFrame((state, delta) => {
      const t = state.clock.elapsedTime;
      const dt = Math.min(delta, 0.05);
      const damp = 1 - Math.exp(-dt * 11);
      const cookP = cookProgressRef.current ?? 0;

      if (steamGroupRef.current) {
        const boiling = liveCookingState.isCooking && liveCookingState.method === "boil";
        steamGroupRef.current.children.forEach((child, idx) => {
          const speed = boiling ? 1.65 : 0.6;
          const cycle = (t * speed + idx * 0.25) % 1;
          child.position.y = 0.28 + cycle * (boiling ? 0.85 : 0.42);
          child.scale.setScalar((1 - cycle * 0.45) * (boiling ? 1.05 : 0.62));
        });
      }

      if (boiledPangsitRef.current) {
        const boiling = liveCookingState.isCooking && liveCookingState.method === "boil";
        if (boiling) {
          const floatLift = Math.min(1, cookP / 0.72) * 0.14;
          const targetY = 0.16 + floatLift + Math.sin(t * 5.5) * 0.012;
          boiledPangsitRef.current.position.y +=
            (targetY - boiledPangsitRef.current.position.y) * damp;
        }
      }

      if (wokGlowRef.current) {
        const frying = liveCookingState.isCooking && liveCookingState.method === "fry";
        wokGlowRef.current.emissiveIntensity = frying ? 0.42 + Math.sin(t * 10) * 0.1 : 0.14;
      }

      if (friedPangsitMatRef.current) {
        if (cookP <= 0.72) {
          scratchColor.copy(fryColorRaw).lerp(fryColorGold, Math.min(1, cookP / 0.72));
        } else {
          scratchColor
            .copy(fryColorGold)
            .lerp(fryColorBurnt, Math.min(1, (cookP - 0.72) / 0.45));
        }
        friedPangsitMatRef.current.color.copy(scratchColor);
      }

      if (spoonRef.current) {
        const targetSpoonY = mixingStirCount * 2.15;
        spoonRef.current.rotation.y += (targetSpoonY - spoonRef.current.rotation.y) * damp;
      }

      if (batterGroupRef.current) {
        const fillRatio =
          mixingFilledCount > 0
            ? Math.min(1, mixingFilledCount / Math.max(1, mixingTotalCount))
            : 0;
        // Sits deeply inside the ceramic bowl (top reaches y=0.205 max, well below y=0.278 rim)
        const targetBatterY = 0.105 + fillRatio * 0.048;
        batterGroupRef.current.position.y +=
          (targetBatterY - batterGroupRef.current.position.y) * damp;
      }

      if (leftFlapRef.current) {
        const targetRot = wrapFoldStep >= 1 ? -0.78 : -0.04;
        leftFlapRef.current.rotation.z += (targetRot - leftFlapRef.current.rotation.z) * damp;
      }
      if (rightFlapRef.current) {
        const targetRot = wrapFoldStep >= 2 ? 0.78 : 0.04;
        rightFlapRef.current.rotation.z += (targetRot - rightFlapRef.current.rotation.z) * damp;
      }
    });

    const potColor = pangsitLevel >= 3 ? "#B45309" : "#64748B";
    const wokColor = pangsitLevel >= 4 ? "#334155" : "#3F4B5B";

    const bowlActionCue =
      phase === "mixing" && heldItem?.kind === "ingredient"
        ? "Taruh"
        : phase === "mixing" && canStirBowl
        ? "Aduk"
        : phase === "wrapping" && !wrapHasFilling && heldItem?.kind !== "filling"
        ? "Ambil"
        : null;

    const boardActionCue =
      phase === "wrapping" && heldItem?.kind === "filling"
        ? "Taruh"
        : phase === "wrapping" && wrapHasFilling && wrapFoldStep < 3
        ? "Lipat"
        : phase === "cooking" && !liveCookingState.isCooking && heldItem?.kind !== "raw_pangsit"
        ? "Angkat"
        : null;

    const potCue =
      phase === "cooking" && !liveCookingState.isCooking && heldItem?.kind === "raw_pangsit"
        ? "Rebus"
        : null;

    const wokCue =
      phase === "cooking" && !liveCookingState.isCooking && heldItem?.kind === "raw_pangsit"
        ? "Goreng"
        : null;

    const ingredientSlots: Array<[number, number]> = [
      [-2.02, 0.28],
      [-1.64, 0.28],
      [-1.26, 0.28],
      [-0.88, 0.28],
      [-2.02, -0.18],
      [-1.64, -0.18],
      [-1.26, -0.18],
      [-0.88, -0.18],
    ];

    const activeApplianceX =
      (phase === "poor_decision" ? pendingPoorMethod : liveCookingState.method) === "boil"
        ? 1.32
        : 2.0;

    return (
      <>
        <group position={[0, 1.02, 1.48]}>
          {/* Dark-oak prep mat (fits 4 pantry bases front row + up to 4 specialty ingredients back row) */}
          <mesh position={[-1.46, 0.008, 0.05]}>
            <boxGeometry args={[1.54, 0.016, 0.96]} />
            <meshStandardMaterial color="#7C4A27" roughness={0.86} />
          </mesh>

          {/* Distinct 3D Ingredient Models */}
          {counterIngredients.slice(0, 8).map((token, idx) => {
            const slot = ingredientSlots[idx] ?? [-1.5, 0];
            const isHeld = heldItem?.kind === "ingredient" && heldItem.key === token.key;
            return (
              <LiftableIngredientSlot3D
                key={token.key}
                token={token}
                position={slot}
                isHeld={isHeld}
                isHighlighted={
                  phase === "mixing" && !heldItem && mixingStirCount === 0 && !token.isExtra
                }
                showTouchLabel={isCompactViewport && phase === "mixing"}
                isDragClick={isDragClick}
                onClick={() => onClickIngredient(token)}
                onHoverChange={(h) => setHover(h ? `ing-${token.key}` : null)}
              />
            );
          })}

          {/* Hollow 3D Ceramic Mixing Bowl */}
          <group position={[-0.38, 0, 0.08]}>
            {/* Generous invisible hitbox */}
            <mesh
              position={[0, 0.18, 0]}
              onClick={(e) => {
                e.stopPropagation();
                if (isDragClick(e)) return;
                onClickMixingBowl();
              }}
              onPointerOver={(e) => {
                e.stopPropagation();
                setHover("mixing-bowl");
              }}
              onPointerOut={() => setHover(null)}
            >
              <cylinderGeometry args={[0.35, 0.3, 0.38, 12]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
            {bowlActionCue && (
              <mesh
                position={[0, 0.01, 0]}
                rotation={[-Math.PI / 2, 0, 0]}
                raycast={NOOP_RAYCAST}
              >
                <ringGeometry args={[0.31, 0.35, 22]} />
                <meshBasicMaterial color="#F97316" transparent opacity={0.78} />
              </mesh>
            )}
            {/* Open-topped ceramic bowl exterior */}
            <mesh position={[0, 0.145, 0]}>
              <cylinderGeometry args={[0.3, 0.19, 0.27, 18, 1, true]} />
              <meshStandardMaterial
                color="#A04B1E"
                emissive={hoveredStation === "mixing-bowl" ? "#F59E0B" : "#000000"}
                emissiveIntensity={hoveredStation === "mixing-bowl" ? 0.26 : 0}
                roughness={0.52}
                side={THREE.DoubleSide}
              />
            </mesh>
            {/* Inner ceramic wall & recessed bottom so empty bowl reads genuinely hollow */}
            <mesh position={[0, 0.145, 0]}>
              <cylinderGeometry args={[0.285, 0.18, 0.26, 18, 1, true]} />
              <meshStandardMaterial color="#EFE4CE" roughness={0.62} side={THREE.BackSide} />
            </mesh>
            <mesh position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[0.2, 18]} />
              <meshStandardMaterial color="#DDD0B8" roughness={0.72} />
            </mesh>
            <mesh position={[0, 0.278, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.292, 0.026, 8, 20]} />
              <meshStandardMaterial color="#FAF3E3" roughness={0.42} />
            </mesh>
            <group ref={batterGroupRef} position={[0, 0.115, 0]} visible={mixingFilledCount > 0}>
              <mesh>
                <cylinderGeometry args={[0.232, 0.182, 0.11, 16]} />
                <meshStandardMaterial
                  color={mixingStirCount >= 3 ? "#E88D5A" : "#F3B68B"}
                  roughness={0.72}
                />
              </mesh>
              {[
                [-0.08, 0.058, 0.04, "#22C55E"],
                [0.07, 0.058, -0.05, "#16A34A"],
                [0.02, 0.058, 0.08, "#FEF3C7"],
                [-0.05, 0.058, -0.06, "#EA580C"],
              ].map(([fx, fy, fz, fc], idx) => (
                <mesh key={idx} position={[fx as number, fy as number, fz as number]}>
                  <boxGeometry args={[0.03, 0.012, 0.03]} />
                  <meshStandardMaterial color={fc as string} roughness={0.7} />
                </mesh>
              ))}
            </group>
            <group ref={spoonRef} position={[0, 0.18, 0]}>
              <group position={[0.09, 0.08, 0]} rotation={[0, 0, -0.34]}>
                <mesh position={[0, 0.08, 0]}>
                  <cylinderGeometry args={[0.015, 0.019, 0.34, 7]} />
                  <meshStandardMaterial color="#C89B6E" roughness={0.78} />
                </mesh>
                <mesh position={[0, -0.08, 0]} scale={[1.3, 1.8, 0.45]}>
                  <sphereGeometry args={[0.032, 8, 6]} />
                  <meshStandardMaterial color="#B58355" roughness={0.8} />
                </mesh>
              </group>
            </group>
          </group>

          {/* Oak Wrapping Board + Rolling Pin + Pleated 3D Pangsit */}
          <group position={[0.34, 0, 0.1]}>
            {/* Generous invisible hitbox */}
            <mesh
              position={[0, 0.12, 0]}
              onClick={(e) => {
                e.stopPropagation();
                if (isDragClick(e)) return;
                onClickWrappingBoard();
              }}
              onPointerOver={(e) => {
                e.stopPropagation();
                setHover("wrapping-board");
              }}
              onPointerOut={() => setHover(null)}
            >
              <boxGeometry args={[0.84, 0.28, 0.64]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
            {boardActionCue && (
              <mesh
                position={[0, 0.01, 0]}
                rotation={[-Math.PI / 2, 0, 0]}
                raycast={NOOP_RAYCAST}
              >
                <ringGeometry args={[0.42, 0.46, 22]} />
                <meshBasicMaterial color="#F97316" transparent opacity={0.78} />
              </mesh>
            )}
            <mesh position={[0, 0.038, 0]}>
              <boxGeometry args={[0.76, 0.072, 0.56]} />
              <meshStandardMaterial
                color="#CE9D6D"
                emissive={hoveredStation === "wrapping-board" ? "#F59E0B" : "#000000"}
                emissiveIntensity={hoveredStation === "wrapping-board" ? 0.24 : 0}
                roughness={0.82}
              />
            </mesh>
            <group position={[0.14, 0.1, -0.19]} rotation={[0, 0, Math.PI / 2]}>
              <mesh>
                <cylinderGeometry args={[0.028, 0.028, 0.26, 10]} />
                <meshStandardMaterial color="#E6C39B" roughness={0.76} />
              </mesh>
              <mesh position={[0, 0.16, 0]}>
                <cylinderGeometry args={[0.014, 0.014, 0.07, 8]} />
                <meshStandardMaterial color="#A66B3B" roughness={0.8} />
              </mesh>
              <mesh position={[0, -0.16, 0]}>
                <cylinderGeometry args={[0.014, 0.014, 0.07, 8]} />
                <meshStandardMaterial color="#A66B3B" roughness={0.8} />
              </mesh>
            </group>
            {[0, 0.012, 0.024].map((ly, idx) => (
              <mesh key={idx} position={[-0.22, 0.08 + ly, -0.11]} rotation={[0, idx * 0.08, 0]}>
                <boxGeometry args={[0.2, 0.008, 0.2]} />
                <meshStandardMaterial color={idx === 2 ? "#FFFBEB" : "#FDE68A"} roughness={0.68} />
              </mesh>
            ))}
            {heldItem?.kind !== "raw_pangsit" && !liveCookingState.isCooking && (
              <group position={[0.07, 0.082, 0.05]}>
                {wrapFoldStep < 3 ? (
                  <>
                    <mesh rotation={[0, Math.PI / 4, 0]}>
                      <boxGeometry args={[0.25, 0.012, 0.25]} />
                      <meshStandardMaterial color="#FEF9C3" roughness={0.66} />
                    </mesh>
                    {wrapHasFilling && (
                      <group position={[0, 0.045, 0]}>
                        <mesh scale={[1.15, 0.72, 1.15]}>
                          <sphereGeometry args={[0.068, 10, 8]} />
                          <meshStandardMaterial color="#E88D5A" roughness={0.72} />
                        </mesh>
                        <mesh position={[0.02, 0.048, 0.01]}>
                          <boxGeometry args={[0.022, 0.01, 0.022]} />
                          <meshStandardMaterial color="#22C55E" />
                        </mesh>
                      </group>
                    )}
                    <mesh
                      ref={leftFlapRef}
                      position={[-0.075, 0.032, 0]}
                      visible={wrapFoldStep >= 1}
                    >
                      <boxGeometry args={[0.13, 0.012, 0.21]} />
                      <meshStandardMaterial color="#FDE68A" roughness={0.66} />
                    </mesh>
                    <mesh
                      ref={rightFlapRef}
                      position={[0.075, 0.032, 0]}
                      visible={wrapFoldStep >= 2}
                    >
                      <boxGeometry args={[0.13, 0.012, 0.21]} />
                      <meshStandardMaterial color="#FDE68A" roughness={0.66} />
                    </mesh>
                  </>
                ) : (
                  <PleatedPangsit3D color="#FEF3C7" crestColor="#FDE68A" scale={1.08} />
                )}
              </group>
            )}
          </group>

          {/* 2-Burner Slate-Steel Stove (shifted right & back cleanly clear of wrapping board) */}
          <group position={[1.66, 0.075, -0.12]}>
            {/* Four subtle stove feet raising body cleanly off counter */}
            {[
              [-0.6, -0.055, -0.3],
              [0.6, -0.055, -0.3],
              [-0.6, -0.055, 0.3],
              [0.6, -0.055, 0.3],
            ].map(([fx, fy, fz], idx) => (
              <mesh key={`foot-${idx}`} position={[fx, fy, fz]} raycast={NOOP_RAYCAST}>
                <cylinderGeometry args={[0.032, 0.036, 0.04, 8]} />
                <meshStandardMaterial color="#18181B" roughness={0.85} />
              </mesh>
            ))}
            <mesh>
              <boxGeometry args={[1.38, 0.1, 0.74]} />
              <meshStandardMaterial color="#475569" metalness={0.38} roughness={0.52} />
            </mesh>
            {[-0.36, 0.36].map((kx, idx) => (
              <mesh key={idx} position={[kx, 0, 0.385]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.032, 0.036, 0.035, 10]} />
                <meshStandardMaterial color="#F97316" roughness={0.45} />
              </mesh>
            ))}
            {[-0.34, 0.34].map((bx, idx) => {
              const burnerLit =
                liveCookingState.isCooking &&
                ((idx === 0 && liveCookingState.method === "boil") ||
                  (idx === 1 && liveCookingState.method === "fry"));
              return (
                <group key={idx} position={[bx, 0.056, 0]}>
                  <mesh rotation={[Math.PI / 2, 0, 0]} raycast={NOOP_RAYCAST}>
                    <torusGeometry args={[0.25, 0.018, 6, 16]} />
                    <meshStandardMaterial color="#1E293B" roughness={0.7} />
                  </mesh>
                  <mesh rotation={[-Math.PI / 2, 0, 0]} raycast={NOOP_RAYCAST}>
                    <ringGeometry args={[0.14, 0.21, 16]} />
                    <meshBasicMaterial
                      color={burnerLit ? "#FB923C" : "#334155"}
                      transparent
                      opacity={burnerLit ? 0.85 : 0.4}
                    />
                  </mesh>
                </group>
              );
            })}
          </group>

          {/* Boiling Broth Pot */}
          <group position={[1.32, 0.13, -0.12]}>
            {/* Generous invisible hitbox */}
            <mesh
              position={[0, 0.18, 0]}
              onClick={(e) => {
                e.stopPropagation();
                if (isDragClick(e)) return;
                onClickPot();
              }}
              onPointerOver={(e) => {
                e.stopPropagation();
                setHover("boil-pot");
              }}
              onPointerOut={() => setHover(null)}
            >
              <cylinderGeometry args={[0.34, 0.3, 0.4, 12]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
            {/* Open-topped boiling pot wall so bright golden broth is clearly visible */}
            <mesh position={[0, 0.15, 0]}>
              <cylinderGeometry args={[0.29, 0.26, 0.29, 18, 1, true]} />
              <meshStandardMaterial
                color={potColor}
                emissive={hoveredStation === "boil-pot" || potCue ? "#F97316" : "#000000"}
                emissiveIntensity={hoveredStation === "boil-pot" ? 0.3 : potCue ? 0.12 : 0}
                metalness={0.42}
                roughness={0.38}
                side={THREE.DoubleSide}
              />
            </mesh>
            <mesh position={[0, 0.295, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.288, 0.018, 8, 18]} />
              <meshStandardMaterial color="#E2E8F0" metalness={0.55} roughness={0.3} />
            </mesh>
            {[-0.31, 0.31].map((hx, idx) => (
              <mesh key={idx} position={[hx, 0.22, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.048, 0.014, 6, 10]} />
                <meshStandardMaterial color="#1E293B" metalness={0.45} roughness={0.45} />
              </mesh>
            ))}
            <mesh position={[0, 0.26, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[0.278, 16]} />
              <meshStandardMaterial
                color="#FBBF24"
                emissive="#D97706"
                emissiveIntensity={
                  liveCookingState.isCooking && liveCookingState.method === "boil" ? 0.45 : 0.24
                }
                roughness={0.2}
              />
            </mesh>
            {[
              [-0.1, 0.266, 0.06],
              [0.08, 0.266, -0.07],
              [-0.04, 0.266, -0.11],
            ].map(([gx, gy, gz], idx) => (
              <mesh key={idx} position={[gx, gy, gz]} raycast={NOOP_RAYCAST}>
                <cylinderGeometry args={[0.018, 0.018, 0.008, 6]} />
                <meshStandardMaterial color="#22C55E" roughness={0.65} />
              </mesh>
            ))}
            {liveCookingState.isCooking && liveCookingState.method === "boil" && (
              <group ref={boiledPangsitRef} position={[0, 0.16, 0]}>
                <PleatedPangsit3D color="#FFFBEB" crestColor="#FEF3C7" scale={0.95} />
              </group>
            )}
            <group ref={steamGroupRef}>
              {[-0.09, 0, 0.09, 0.03].map((sx, idx) => (
                <mesh key={idx} position={[sx, 0.38, (idx - 1.5) * 0.04]} raycast={NOOP_RAYCAST}>
                  <sphereGeometry args={[0.062, 7, 6]} />
                  <meshBasicMaterial color="#FFFBEB" transparent opacity={0.38} />
                </mesh>
              ))}
            </group>
          </group>

          {/* Frying Wok */}
          <group position={[2.0, 0.13, -0.12]}>
            {/* Generous invisible hitbox */}
            <mesh
              position={[0, 0.16, 0]}
              onClick={(e) => {
                e.stopPropagation();
                if (isDragClick(e)) return;
                onClickWok();
              }}
              onPointerOver={(e) => {
                e.stopPropagation();
                setHover("fry-wok");
              }}
              onPointerOut={() => setHover(null)}
            >
              <cylinderGeometry args={[0.36, 0.28, 0.34, 12]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
            {/* Open-topped curved wok wall so hot golden oil shines clearly inside */}
            <mesh position={[0, 0.105, 0]}>
              <cylinderGeometry args={[0.32, 0.17, 0.19, 18, 1, true]} />
              <meshStandardMaterial
                color={wokColor}
                emissive={hoveredStation === "fry-wok" || wokCue ? "#F97316" : "#000000"}
                emissiveIntensity={hoveredStation === "fry-wok" ? 0.3 : wokCue ? 0.12 : 0}
                metalness={0.48}
                roughness={0.36}
                side={THREE.DoubleSide}
              />
            </mesh>
            <mesh position={[0, 0.2, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.318, 0.016, 8, 18]} />
              <meshStandardMaterial color="#CBD5E1" metalness={0.55} roughness={0.32} />
            </mesh>
            <group position={[0.3, 0.195, 0]} rotation={[0, 0, 0.22]}>
              <mesh position={[0.04, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.026, 0.028, 0.09, 8]} />
                <meshStandardMaterial color="#D97706" metalness={0.45} roughness={0.4} />
              </mesh>
              <mesh position={[0.21, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.026, 0.032, 0.27, 10]} />
                <meshStandardMaterial color="#9A5B2F" roughness={0.78} />
              </mesh>
            </group>
            <mesh position={[0, 0.145, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[0.255, 16]} />
              <meshStandardMaterial
                ref={wokGlowRef}
                color="#FDE047"
                emissive="#F59E0B"
                emissiveIntensity={0.22}
                roughness={0.18}
              />
            </mesh>
            {liveCookingState.isCooking && liveCookingState.method === "fry" && (
              <group position={[0, 0.16, 0]}>
                <PleatedPangsit3D
                  color="#FEF3C7"
                  crestColor="#F59E0B"
                  scale={0.95}
                  materialRef={friedPangsitMatRef}
                />
              </group>
            )}
          </group>
        </group>

        {/* Minimalist Clickable In-World 3D Action Cues (directly clickable + progress dots) */}
        {bowlActionCue && (
          <WorldOverlay id="cue-bowl" position={[-0.38, 1.56, 1.56]} zIndex={25}>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClickMixingBowl();
              }}
              className="pointer-events-auto cursor-pointer inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-[6px] bg-[#E86A17] hover:bg-[#D85E10] border-2 border-[#3B2314] shadow-[0_2px_0_#241409] text-[10px] font-extrabold uppercase text-white whitespace-nowrap"
            >
              <span>{bowlActionCue}</span>
              {bowlActionCue === "Aduk" && (
                <span className="inline-flex items-center gap-0.5">
                  {[0, 1, 2].map((d) => (
                    <span
                      key={d}
                      className={`w-1.5 h-1.5 rounded-full ${
                        mixingStirCount > d ? "bg-[#FEF08A]" : "bg-[#3B2314]/45"
                      }`}
                    />
                  ))}
                </span>
              )}
            </button>
          </WorldOverlay>
        )}

        {boardActionCue && (
          <WorldOverlay id="cue-board" position={[0.34, 1.46, 1.58]} zIndex={25}>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClickWrappingBoard();
              }}
              className="pointer-events-auto cursor-pointer inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-[6px] bg-[#E86A17] hover:bg-[#D85E10] border-2 border-[#3B2314] shadow-[0_2px_0_#241409] text-[10px] font-extrabold uppercase text-white whitespace-nowrap"
            >
              <span>{boardActionCue}</span>
              {boardActionCue === "Lipat" && (
                <span className="inline-flex items-center gap-0.5">
                  {[0, 1, 2].map((d) => (
                    <span
                      key={d}
                      className={`w-1.5 h-1.5 rounded-full ${
                        wrapFoldStep > d ? "bg-[#FEF08A]" : "bg-[#3B2314]/45"
                      }`}
                    />
                  ))}
                </span>
              )}
            </button>
          </WorldOverlay>
        )}

        {potCue && (
          <WorldOverlay id="cue-pot" position={[1.32, 1.68, 1.36]} zIndex={25}>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClickPot();
              }}
              className={`pointer-events-auto cursor-pointer px-2 py-0.5 rounded-[5px] bg-[#0284C7] hover:bg-[#0369A1] border-2 shadow-[0_2px_0_#241409] text-[10px] font-extrabold uppercase text-white whitespace-nowrap ${
                preferredMethod === "boil" ? "border-[#FEF08A]" : "border-[#3B2314]"
              }`}
            >
              {potCue}
            </button>
          </WorldOverlay>
        )}

        {wokCue && (
          <WorldOverlay id="cue-wok" position={[2.0, 1.64, 1.36]} zIndex={25}>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClickWok();
              }}
              className={`pointer-events-auto cursor-pointer px-2 py-0.5 rounded-[5px] bg-[#D97706] hover:bg-[#B45309] border-2 shadow-[0_2px_0_#241409] text-[10px] font-extrabold uppercase text-white whitespace-nowrap ${
                preferredMethod === "fry" ? "border-[#FEF08A]" : "border-[#3B2314]"
              }`}
            >
              {wokCue}
            </button>
          </WorldOverlay>
        )}

        {/* In-World Live Cooking Meter floating cleanly above the active pot or wok */}
        {phase === "cooking" && liveCookingState.isCooking && (
          <WorldOverlay id="inworld-cook-meter" position={[activeApplianceX, 1.82, 1.36]} zIndex={34}>
            <InWorldCookMeter
              method={liveCookingState.method}
              progressRef={cookProgressRef}
              zones={cookZones}
              onLift={onLiftCooked}
            />
          </WorldOverlay>
        )}

        {/* Minimal In-World Poor-Quality Choice */}
        {phase === "poor_decision" && (
          <WorldOverlay id="inworld-poor-choice" position={[activeApplianceX, 1.82, 1.36]} zIndex={35}>
            <div className="pointer-events-auto p-1 rounded-[7px] bg-[#FAF3E3] border-2 border-[#3B2314] shadow-[0_2px_0_#241409] flex items-center gap-1">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDiscardPoor();
                }}
                className="px-2 py-1 rounded-[5px] bg-[#EFE4CE] hover:bg-[#E7DCC7] border border-[#3B2314] text-[10px] font-extrabold uppercase text-[#2D1A0E] cursor-pointer"
              >
                Ulang
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onServePoor();
                }}
                className="px-2 py-1 rounded-[5px] bg-[#D97706] hover:bg-[#B45309] border border-[#3B2314] text-[10px] font-extrabold uppercase text-white cursor-pointer"
              >
                50%
              </button>
            </div>
          </WorldOverlay>
        )}
      </>
    );
  }
);
InteractiveKitchenCounter3D.displayName = "InteractiveKitchenCounter3D";

const PangsitWorldContent: React.FC<
  PangsitShopScene3DProps & {
    tier: GraphicsTier;
    shadowsEnabled: boolean;
    isDragClick: (e?: ThreeEvent<MouseEvent>) => boolean;
  }
> = ({
  pangsitLevel,
  tickets,
  leavingTicketIds,
  nowMs,
  craftedRecipeId,
  preferredMethod,
  phase,
  heldItem,
  actionPulseNonce,
  cameraPreset = "overview",
  cameraPresetNonce = 0,
  counterIngredients,
  mixingFilledCount,
  mixingTotalCount,
  mixingStirCount,
  canStirBowl,
  wrapHasFilling,
  wrapFoldStep,
  liveCookingState,
  pendingPoorMethod,
  cookProgressRef,
  cookZones,
  celebratingTicketId,
  tier,
  shadowsEnabled,
  isDragClick,
  onClickCustomer,
  onClickIngredient,
  onClickMixingBowl,
  onClickWrappingBoard,
  onClickPot,
  onClickWok,
  onLiftCooked,
  onDiscardPoor,
  onServePoor,
  onReleaseHeldItem,
  onOpenRecipeBook,
}) => {
  const sharedAssets = useMemo(() => createSharedHumanAssets(), []);
  const [isCompactViewport, setIsCompactViewport] = useState(false);

  useEffect(() => {
    return () => {
      sharedAssets.headGeo.dispose();
      sharedAssets.hairCrownGeo.dispose();
      sharedAssets.hairBunGeo.dispose();
      sharedAssets.hairBackGeo.dispose();
      sharedAssets.torsoGeo.dispose();
      sharedAssets.collarGeo.dispose();
      sharedAssets.armGeo.dispose();
      sharedAssets.handGeo.dispose();
      sharedAssets.legGeo.dispose();
      sharedAssets.eyeGeo.dispose();
      sharedAssets.eyeHighlightGeo.dispose();
      sharedAssets.blushGeo.dispose();
      sharedAssets.eyeMat.dispose();
      sharedAssets.whiteMat.dispose();
      sharedAssets.blushMat.dispose();
    };
  }, [sharedAssets]);

  const counterWoodColor =
    pangsitLevel >= 4 ? "#6B3418" : pangsitLevel >= 3 ? "#8A4B24" : "#9E5E30";

  const visibleCustomers = useMemo(() => {
    const slots: Array<[number, number, number]> = [
      [-1.7, 0, -1.55],
      [0, 0, -1.45],
      [1.7, 0, -1.55],
    ];
    return tickets.slice(0, 3).map((ticket, idx) => ({
      ticket,
      customer: getPangsitCustomerById(ticket.customerId),
      position: slots[idx] ?? [0, 0, -1.5],
    }));
  }, [tickets]);

  return (
    <>
      <PangsitCameraRig
        cameraPreset={cameraPreset}
        cameraPresetNonce={cameraPresetNonce}
        onCompactChange={setIsCompactViewport}
      />

      <ambientLight intensity={0.82} color="#FFF7ED" />
      <directionalLight
        position={[7, 13, 8]}
        intensity={1.15}
        color="#FFF5E1"
        castShadow={shadowsEnabled}
      />
      <pointLight position={[0, 3.2, 1.4]} intensity={0.95} distance={10} color="#FDBA74" />

      <PangsitTownBackdrop3D tier={tier} shadowsEnabled={shadowsEnabled} />

      {/* Shop Interior: Floor, Enclosed Cozy Side Walls, Shelves & Ceiling (zero void visible!) */}
      <mesh position={[0, -0.02, 2.2]}>
        <boxGeometry args={[8.4, 0.1, 6.8]} />
        <meshStandardMaterial color="#6F4122" roughness={0.88} />
      </mesh>
      {/* Wooden ceiling rafters & roof soffit */}
      <mesh position={[0, 4.02, 2.2]}>
        <boxGeometry args={[8.6, 0.22, 6.8]} />
        <meshStandardMaterial color="#4A2411" roughness={0.86} />
      </mesh>
      {/* Left & Right enclosed plaster + timber wainscot interior walls with kitchen shelves */}
      {[-4.05, 4.05].map((wx, idx) => {
        const inward = wx < 0 ? 1 : -1;
        return (
          <group key={`wall-${idx}`} position={[wx, 0, 2.2]}>
            {/* Upper warm cream plaster wall */}
            <mesh position={[0, 2.65, 0]}>
              <boxGeometry args={[0.24, 2.8, 6.8]} />
              <meshStandardMaterial color="#EFE3CE" roughness={0.9} />
            </mesh>
            {/* Lower wooden wainscoting */}
            <mesh position={[0, 0.65, 0]}>
              <boxGeometry args={[0.28, 1.35, 6.8]} />
              <meshStandardMaterial color="#7C4A27" roughness={0.86} />
            </mesh>
            {/* Horizontal timber molding rail */}
            <mesh position={[inward * 0.14, 1.32, 0]}>
              <boxGeometry args={[0.08, 0.1, 6.6]} />
              <meshStandardMaterial color="#5C2D14" roughness={0.84} />
            </mesh>
            {/* Wall-mounted wooden kitchen shelf with stacked bowls & spice jars */}
            <mesh position={[inward * 0.34, 2.18, -0.6]}>
              <boxGeometry args={[0.42, 0.08, 2.6]} />
              <meshStandardMaterial color="#8A4B24" roughness={0.82} />
            </mesh>
            {[-1.3, -0.6, 0.1].map((sz, sIdx) => (
              <mesh key={sIdx} position={[inward * 0.32, 2.34, sz]}>
                <cylinderGeometry args={[0.14, 0.1, 0.22, 10]} />
                <meshStandardMaterial
                  color={sIdx === 1 ? "#FAF3E3" : sIdx === 0 ? "#B45309" : "#D97706"}
                  roughness={0.55}
                />
              </mesh>
            ))}
          </group>
        );
      })}
      {/* Back kitchen wall behind the camera so zooming out never clips into void */}
      <mesh position={[0, 2.0, 5.55]}>
        <boxGeometry args={[8.4, 4.2, 0.24]} />
        <meshStandardMaterial color="#E7D8C0" roughness={0.9} />
      </mesh>
      {[-3.85, 3.85].map((px, idx) => (
        <mesh key={`pillar-${idx}`} position={[px, 2.0, -0.45]}>
          <boxGeometry args={[0.46, 4.1, 0.56]} />
          <meshStandardMaterial color="#5C2D14" roughness={0.84} />
        </mesh>
      ))}
      <mesh position={[0, 3.68, -0.45]}>
        <boxGeometry args={[8.2, 0.5, 0.72]} />
        <meshStandardMaterial color="#4A2411" roughness={0.82} />
      </mesh>
      {[-2.8, -1.4, 0, 1.4, 2.8].map((ax, idx) => (
        <mesh key={`awning-${idx}`} position={[ax, 3.38, -1.22]} rotation={[0.28, 0, 0]}>
          <boxGeometry args={[1.4, 0.14, 1.42]} />
          <meshStandardMaterial color={idx % 2 === 0 ? "#D85E10" : "#FAF3E3"} roughness={0.78} />
        </mesh>
      ))}

      {pangsitLevel >= 2 &&
        [-2.05, -0.68, 0.68, 2.05].map((nx, idx) => (
          <group key={`noren-${idx}`} position={[nx, 3.08, -0.58]}>
            <mesh>
              <boxGeometry args={[1.18, 0.56, 0.05]} />
              <meshStandardMaterial
                color={pangsitLevel >= 3 ? "#B91C1C" : "#D97706"}
                roughness={0.85}
              />
            </mesh>
            <mesh position={[0, -0.25, 0.01]}>
              <boxGeometry args={[1.18, 0.06, 0.055]} />
              <meshStandardMaterial color="#FAF3E3" roughness={0.8} />
            </mesh>
          </group>
        ))}

      {[-3.28, 3.28].map((lx, idx) => (
        <group key={`lantern-${idx}`} position={[lx, 3.45, -0.82]}>
          <mesh position={[0, -0.22, 0]}>
            <cylinderGeometry args={[0.02, 0.02, 0.44, 6]} />
            <meshStandardMaterial color="#27272A" />
          </mesh>
          <mesh position={[0, -0.56, 0]}>
            <sphereGeometry args={[0.24, 12, 10]} />
            <meshStandardMaterial
              color="#FEF08A"
              emissive="#F97316"
              emissiveIntensity={0.68}
              roughness={0.35}
            />
          </mesh>
          <mesh position={[0, -0.34, 0]}>
            <cylinderGeometry args={[0.1, 0.12, 0.07, 10]} />
            <meshStandardMaterial color="#3B2314" />
          </mesh>
          <mesh position={[0, -0.78, 0]}>
            <cylinderGeometry args={[0.12, 0.09, 0.07, 10]} />
            <meshStandardMaterial color="#3B2314" />
          </mesh>
        </group>
      ))}

      {/* Front Service Window Counter */}
      <mesh position={[0, 0.52, -0.45]}>
        <boxGeometry args={[7.6, 1.04, 0.84]} />
        <meshStandardMaterial color={counterWoodColor} roughness={0.82} />
      </mesh>
      <mesh position={[0, 1.06, -0.45]}>
        <boxGeometry args={[7.8, 0.09, 0.98]} />
        <meshStandardMaterial color="#E7C89E" roughness={0.72} />
      </mesh>

      {/* 3D Open Recipe Book resting on a wooden stand at the left front counter */}
      <RecipeBook3D
        position={[-2.35, 1.105, -0.22]}
        rotation={[0, 0.36, 0]}
        isDragClick={isDragClick}
        onClick={onOpenRecipeBook}
      />

      {/* Wide Inner Kitchen Prep Bench (clicking bare wood puts down held ingredient) */}
      <mesh position={[0, 0.5, 1.48]}>
        <boxGeometry args={[5.2, 1.0, 1.25]} />
        <meshStandardMaterial color={counterWoodColor} roughness={0.82} />
      </mesh>
      <mesh
        position={[0, 1.01, 1.48]}
        onClick={(e) => {
          e.stopPropagation();
          if (isDragClick(e)) return;
          if (heldItem?.kind === "ingredient") {
            onReleaseHeldItem();
          }
        }}
      >
        <boxGeometry args={[5.35, 0.06, 1.32]} />
        <meshStandardMaterial color="#E6CBA5" roughness={0.74} />
      </mesh>

      {/* Interactive 3D Kitchen Stations */}
      <InteractiveKitchenCounter3D
        pangsitLevel={pangsitLevel}
        phase={phase}
        preferredMethod={preferredMethod}
        heldItem={heldItem}
        counterIngredients={counterIngredients}
        mixingFilledCount={mixingFilledCount}
        mixingTotalCount={mixingTotalCount}
        mixingStirCount={mixingStirCount}
        canStirBowl={canStirBowl}
        wrapHasFilling={wrapHasFilling}
        wrapFoldStep={wrapFoldStep}
        liveCookingState={liveCookingState}
        pendingPoorMethod={pendingPoorMethod}
        cookProgressRef={cookProgressRef}
        cookZones={cookZones}
        isCompactViewport={isCompactViewport}
        isDragClick={isDragClick}
        onClickIngredient={onClickIngredient}
        onClickMixingBowl={onClickMixingBowl}
        onClickWrappingBoard={onClickWrappingBoard}
        onClickPot={onClickPot}
        onClickWok={onClickWok}
        onLiftCooked={onLiftCooked}
        onDiscardPoor={onDiscardPoor}
        onServePoor={onServePoor}
      />

      {/* Phase-Choreographed 3D POV Juro Hands (Left: ingredients, Both: stir/fold/serve, Right: cook) */}
      <JuroPovHands3D
        phase={phase}
        canStirBowl={canStirBowl}
        wrapFoldStep={wrapFoldStep}
        heldItem={heldItem}
        actionPulseNonce={actionPulseNonce}
      />

      {/* Expressive Clickable 3D Human Customers */}
      {(() => {
        const cookedMethod =
          heldItem?.kind === "cooked_pangsit" ? heldItem.method : undefined;
        const anyExactMatch =
          phase === "ready_to_serve" &&
          Boolean(craftedRecipeId) &&
          visibleCustomers.some(
            ({ ticket }) =>
              !leavingTicketIds.has(ticket.ticketId) &&
              ticket.recipeId === craftedRecipeId &&
              (!cookedMethod || ticket.preferredMethod === cookedMethod)
          );

        return visibleCustomers.map(({ ticket, customer, position }) => {
          if (!customer) return null;
          const isLeaving = leavingTicketIds.has(ticket.ticketId);
          const matchesRecipe =
            !isLeaving &&
            phase === "ready_to_serve" &&
            heldItem?.kind === "cooked_pangsit" &&
            ticket.recipeId === craftedRecipeId;
          const isReadyToServe =
            matchesRecipe &&
            (!anyExactMatch || !cookedMethod || ticket.preferredMethod === cookedMethod);
          return (
            <HumanCustomerMesh
              key={ticket.ticketId}
              customer={customer}
              ticket={ticket}
              nowMs={nowMs}
              position={position}
              isReadyToServe={isReadyToServe}
              isCelebrating={celebratingTicketId === ticket.ticketId}
              isLeaving={isLeaving}
              assets={sharedAssets}
              isDragClick={isDragClick}
              onClick={() => {
                if (!isLeaving) onClickCustomer(ticket);
              }}
            />
          );
        });
      })()}
    </>
  );
};

export const PangsitShopScene3D: React.FC<PangsitShopScene3DProps> = (props) => {
  const graphicsQuality = useUIStore((s) => s.graphicsQuality);
  const [isSoftwareGl, setIsSoftwareGl] = useState(false);
  const canvasElRef = useRef<HTMLCanvasElement | null>(null);
  const contextLostHandlerRef = useRef<((e: Event) => void) | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const pointerDownPosRef = useRef<{ x: number; y: number } | null>(null);
  const pointerMovedRef = useRef(false);

  useEffect(() => {
    return () => {
      if (canvasElRef.current && contextLostHandlerRef.current) {
        canvasElRef.current.removeEventListener(
          "webglcontextlost",
          contextLostHandlerRef.current
        );
      }
      canvasElRef.current = null;
      contextLostHandlerRef.current = null;
      if (typeof document !== "undefined") {
        document.body.style.cursor = "auto";
      }
    };
  }, []);

  const isDragClick = useMemo(
    () => (e?: ThreeEvent<MouseEvent>) => {
      if (pointerMovedRef.current) return true;
      if (e && typeof e.delta === "number" && e.delta > 28) return true;
      return false;
    },
    []
  );

  const graphicsProfile = useMemo(
    () =>
      resolveGraphicsProfile(
        graphicsQuality,
        readGraphicsEnvironment({ isSoftwareRenderer: isSoftwareGl })
      ),
    [graphicsQuality, isSoftwareGl]
  );

  return (
    <div
      className="absolute inset-0 z-0 select-none touch-none"
      onPointerDown={(e) => {
        if (activePointerIdRef.current !== null && activePointerIdRef.current !== e.pointerId) {
          // Second finger down (pinch/zoom gesture) -> treat as drag/zoom, not click
          pointerMovedRef.current = true;
          return;
        }
        activePointerIdRef.current = e.pointerId;
        pointerDownPosRef.current = { x: e.clientX, y: e.clientY };
        pointerMovedRef.current = false;
      }}
      onPointerMove={(e) => {
        if (activePointerIdRef.current !== e.pointerId || !pointerDownPosRef.current) return;
        const threshold = e.pointerType === "touch" ? 28 : 12;
        const dist = Math.hypot(
          e.clientX - pointerDownPosRef.current.x,
          e.clientY - pointerDownPosRef.current.y
        );
        if (dist > threshold) {
          pointerMovedRef.current = true;
        }
      }}
      onPointerUp={(e) => {
        if (activePointerIdRef.current !== e.pointerId) return;
        activePointerIdRef.current = null;
        pointerDownPosRef.current = null;
        window.setTimeout(() => {
          pointerMovedRef.current = false;
        }, 0);
      }}
      onPointerCancel={() => {
        activePointerIdRef.current = null;
        pointerDownPosRef.current = null;
        pointerMovedRef.current = false;
      }}
    >
      <Canvas
        dpr={graphicsProfile.dpr}
        shadows={graphicsProfile.shadowsEnabled}
        camera={{ position: DEFAULT_CAMERA_POS, fov: 46, near: 0.1, far: 80 }}
        gl={{
          antialias: graphicsProfile.antialias,
          powerPreference: "high-performance",
        }}
        onCreated={({ gl }) => {
          if (detectSoftwareWebGL(gl)) {
            setIsSoftwareGl(true);
          }
          const handleContextLost = (event: Event) => {
            event.preventDefault();
          };
          canvasElRef.current = gl.domElement;
          contextLostHandlerRef.current = handleContextLost;
          gl.domElement.addEventListener("webglcontextlost", handleContextLost, false);
        }}
      >
        <PangsitWorldContent
          {...props}
          tier={graphicsProfile.tier}
          shadowsEnabled={graphicsProfile.shadowsEnabled}
          isDragClick={isDragClick}
        />
      </Canvas>
    </div>
  );
};
