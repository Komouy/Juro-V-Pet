import React, { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import { getPangsitCustomerById } from "../../data/pangsitCustomerCatalog";
import {
  detectSoftwareWebGL,
  readGraphicsEnvironment,
  resolveGraphicsProfile,
  type GraphicsTier,
} from "../../engine/world/graphicsProfile";
import {
  createSoftBoxGeometry,
  getSharedSoftClayMaterial,
} from "../../engine/world/softDioramaKit";
import { useUIStore } from "../../stores/uiStore";
import { PersistentStagePortal } from "../pet/viewport/PersistentWebGLStage";
import { useHasPersistentWebGLStage } from "../pet/viewport/persistentWebGLStageStore";
import { PangsitTownBackdrop3D } from "./PangsitTownBackdrop3D";
import { NOOP_RAYCAST } from "../pet/environment/worldBuilderTypes";
import {
  getCachedShopInteriorGeo,
  getSharedHumanAssets,
} from "./scene/pangsitShopGeometries";
import { JuroPovHands3D } from "./scene/JuroPovHands3D";
import { HumanCustomerMesh } from "./scene/HumanCustomerMesh";
import {
  InteractiveKitchenCounter3D,
  RecipeBook3D,
} from "./scene/InteractiveKitchenCounter3D";
import type {
  CookZoneThresholds,
  CounterIngredientToken,
  PangsitCameraPreset,
  PangsitHeldItem,
  PangsitShopScene3DProps,
} from "./scene/pangsitSceneTypes";

export type {
  CookZoneThresholds,
  CounterIngredientToken,
  PangsitCameraPreset,
  PangsitHeldItem,
  PangsitShopScene3DProps,
};

let _sharedPrepTopGeo: THREE.BufferGeometry | null = null;
function getSharedPrepTopGeo(): THREE.BufferGeometry {
  if (!_sharedPrepTopGeo) {
    _sharedPrepTopGeo = createSoftBoxGeometry(5.36, 0.075, 1.33, 0.032, 2);
  }
  return _sharedPrepTopGeo;
}

const DEFAULT_CAMERA_POS: [number, number, number] = [0, 2.74, 4.46];
const DEFAULT_CAMERA_TARGET: [number, number, number] = [0, 1.3, -0.35];

const MOBILE_LANDSCAPE_CAMERA_POS: [number, number, number] = [0, 2.82, 4.72];
const MOBILE_LANDSCAPE_CAMERA_TARGET: [number, number, number] = [0, 1.28, -0.32];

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

const PANGSIT_CAMERA_CONFIG = {
  position: DEFAULT_CAMERA_POS,
  fov: 46,
  near: 0.1,
  far: 72,
};

const _desiredCamPos = new THREE.Vector3();
const _desiredCamTarget = new THREE.Vector3();

const PangsitCameraRig: React.FC<{
  cameraPreset: PangsitCameraPreset;
  cameraPresetNonce: number;
  orbitLocked: boolean;
  onCompactChange: (compact: boolean) => void;
}> = ({ cameraPreset, cameraPresetNonce, orbitLocked, onCompactChange }) => {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const size = useThree((s) => s.size);
  const aspect = size.width / Math.max(1, size.height);
  const isCompact = aspect < 1.15;
  const isMobileLandscape = !isCompact && size.height <= 520;

  const isGlidingRef = useRef(false);
  const glidePosRef = useRef(new THREE.Vector3(...DEFAULT_CAMERA_POS));
  const glideTargetRef = useRef(new THREE.Vector3(...DEFAULT_CAMERA_TARGET));
  const prevLayoutKeyRef = useRef<string | null>(null);
  const targetFovRef = useRef<number>(46);

  useEffect(() => {
    onCompactChange(isCompact);
  }, [isCompact, onCompactChange]);

  useEffect(() => {
    if (isCompact) {
      targetFovRef.current = Math.min(62, Math.max(46, 46 + (1.15 - aspect) * 24));
    } else if (isMobileLandscape) {
      targetFovRef.current = aspect >= 1.95 ? 50 : 48;
    } else {
      targetFovRef.current = 46;
    }
  }, [aspect, isCompact, isMobileLandscape]);

  useEffect(() => {
    const layoutKey = isCompact
      ? "compact"
      : isMobileLandscape
      ? "mobile-landscape"
      : "desktop";
    const modeChanged = prevLayoutKeyRef.current !== layoutKey;
    prevLayoutKeyRef.current = layoutKey;

    if (!isCompact && !modeChanged) return;

    if (isCompact) {
      const effectivePreset: PangsitCameraPreset =
        cameraPreset === "overview" ? "ingredients" : cameraPreset;
      const view = CAMERA_PRESET_VIEWS[effectivePreset];
      glidePosRef.current.set(...view.pos);
      glideTargetRef.current.set(...view.target);
    } else if (isMobileLandscape) {
      glidePosRef.current.set(...MOBILE_LANDSCAPE_CAMERA_POS);
      glideTargetRef.current.set(...MOBILE_LANDSCAPE_CAMERA_TARGET);
    } else {
      glidePosRef.current.set(...DEFAULT_CAMERA_POS);
      glideTargetRef.current.set(...DEFAULT_CAMERA_TARGET);
    }
    isGlidingRef.current = true;
  }, [cameraPreset, cameraPresetNonce, isCompact, isMobileLandscape]);

  useFrame((state, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;
    const cam = state.camera;
    const dt = Math.min(delta, 0.05);

    if (cam instanceof THREE.PerspectiveCamera) {
      const nextFov = targetFovRef.current;
      if (Math.abs(cam.fov - nextFov) > 0.2) {
        cam.fov = nextFov;
        cam.updateProjectionMatrix();
      }
    }

    if (isGlidingRef.current) {
      const alpha = 1 - Math.exp(-dt * 9.5);
      _desiredCamPos.copy(glidePosRef.current);
      _desiredCamTarget.copy(glideTargetRef.current);
      cam.position.lerp(_desiredCamPos, alpha);
      controls.target.lerp(_desiredCamTarget, alpha);
      if (
        cam.position.distanceTo(_desiredCamPos) < 0.02 &&
        controls.target.distanceTo(_desiredCamTarget) < 0.02
      ) {
        cam.position.copy(_desiredCamPos);
        controls.target.copy(_desiredCamTarget);
        isGlidingRef.current = false;
      }
      controls.update();
    }

    if (isCompact) {
      controls.target.x = THREE.MathUtils.clamp(controls.target.x, -1.78, 1.82);
      controls.target.y = THREE.MathUtils.clamp(controls.target.y, 1.02, 1.88);
      controls.target.z = THREE.MathUtils.clamp(controls.target.z, -1.25, 1.5);
      cam.position.x = THREE.MathUtils.clamp(cam.position.x, -3.15, 3.15);
      cam.position.y = THREE.MathUtils.clamp(cam.position.y, 1.85, 3.45);
      cam.position.z = THREE.MathUtils.clamp(cam.position.z, 2.25, 4.78);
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
      enabled={!orbitLocked}
      enableDamping
      dampingFactor={0.08}
      rotateSpeed={isCompact ? 0.52 : 0.62}
      panSpeed={1.15}
      zoomSpeed={0.75}
      enablePan={isCompact}
      screenSpacePanning
      touches={touchesConfig}
      minAzimuthAngle={isCompact ? -0.78 : -0.44}
      maxAzimuthAngle={isCompact ? 0.78 : 0.44}
      minPolarAngle={isCompact ? 0.78 : 0.92}
      maxPolarAngle={isCompact ? 1.44 : 1.38}
      minDistance={isCompact ? 1.85 : 2.4}
      maxDistance={isCompact ? 4.85 : 5.15}
      target={DEFAULT_CAMERA_TARGET}
      onStart={() => {
        isGlidingRef.current = false;
      }}
    />
  );
};

const PangsitWorldContent: React.FC<
  PangsitShopScene3DProps & {
    tier: GraphicsTier;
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
  highlightedIngredientKeys,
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
  onResetWorkstation,
  hasWorkInProgress,
  onOpenRecipeBook,
}) => {
  const sharedAssets = getSharedHumanAssets();
  const [, setIsCompactViewport] = useState(false);

  const shopInteriorGeo = useMemo(
    () => getCachedShopInteriorGeo(pangsitLevel),
    [pangsitLevel]
  );
  const matteMat = useMemo(() => getSharedSoftClayMaterial("matte"), []);
  const prepTopGeo = getSharedPrepTopGeo();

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
        orbitLocked={false}
        onCompactChange={setIsCompactViewport}
      />

      <hemisphereLight args={["#FFFDF7", "#D9B38C", 0.96]} />
      <directionalLight position={[6.5, 12.5, 8.5]} intensity={0.88} color="#FFF6E5" />
      <pointLight position={[0, 3.1, 1.4]} intensity={0.65} distance={10} color="#FDBA74" />

      <PangsitTownBackdrop3D tier={tier} />

      <mesh geometry={shopInteriorGeo} material={matteMat} dispose={null} raycast={NOOP_RAYCAST} />

      {[-3.28, 3.28].map((lx, idx) => (
        <mesh key={`lantern-bulb-${idx}`} position={[lx, 2.89, -0.82]} raycast={NOOP_RAYCAST}>
          <sphereGeometry args={[0.235, 12, 10]} />
          <meshStandardMaterial
            color="#FEF08A"
            emissive="#F97316"
            emissiveIntensity={0.62}
            roughness={0.35}
          />
        </mesh>
      ))}

      <mesh
        dispose={null}
        position={[0, 1.01, 1.48]}
        geometry={prepTopGeo}
        onClick={(e) => {
          e.stopPropagation();
          if (isDragClick(e)) return;
          if (heldItem?.kind === "ingredient") {
            onReleaseHeldItem();
          }
        }}
      >
        <meshStandardMaterial color="#EAD0AA" roughness={0.72} />
      </mesh>

      <RecipeBook3D
        position={[-2.35, 1.105, -0.22]}
        rotation={[0, 0.36, 0]}
        isDragClick={isDragClick}
        onClick={onOpenRecipeBook}
      />

      <InteractiveKitchenCounter3D
        pangsitLevel={pangsitLevel}
        phase={phase}
        preferredMethod={preferredMethod}
        heldItem={heldItem}
        highlightedIngredientKeys={highlightedIngredientKeys}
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
        isDragClick={isDragClick}
        onClickIngredient={onClickIngredient}
        onClickMixingBowl={onClickMixingBowl}
        onClickWrappingBoard={onClickWrappingBoard}
        onClickPot={onClickPot}
        onClickWok={onClickWok}
        onLiftCooked={onLiftCooked}
        onDiscardPoor={onDiscardPoor}
        onServePoor={onServePoor}
        hasWorkInProgress={hasWorkInProgress}
        onResetWorkstation={onResetWorkstation}
      />

      <JuroPovHands3D
        phase={phase}
        canStirBowl={canStirBowl}
        wrapFoldStep={wrapFoldStep}
        heldItem={heldItem}
        actionPulseNonce={actionPulseNonce}
      />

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
  const hasPersistentStage = useHasPersistentWebGLStage();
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

  useEffect(() => {
    if (!hasPersistentStage || typeof window === "undefined") return;
    const onDown = (e: PointerEvent) => {
      if (activePointerIdRef.current !== null && activePointerIdRef.current !== e.pointerId) {
        pointerMovedRef.current = true;
        return;
      }
      activePointerIdRef.current = e.pointerId;
      pointerDownPosRef.current = { x: e.clientX, y: e.clientY };
      pointerMovedRef.current = false;
    };
    const onMove = (e: PointerEvent) => {
      if (activePointerIdRef.current !== e.pointerId || !pointerDownPosRef.current) return;
      const threshold = e.pointerType === "touch" ? 28 : 12;
      const dist = Math.hypot(
        e.clientX - pointerDownPosRef.current.x,
        e.clientY - pointerDownPosRef.current.y
      );
      if (dist > threshold) {
        pointerMovedRef.current = true;
      }
    };
    const onUp = (e: PointerEvent) => {
      if (activePointerIdRef.current !== e.pointerId) return;
      activePointerIdRef.current = null;
      pointerDownPosRef.current = null;
      window.setTimeout(() => {
        pointerMovedRef.current = false;
      }, 0);
    };
    const onCancel = () => {
      activePointerIdRef.current = null;
      pointerDownPosRef.current = null;
      pointerMovedRef.current = false;
    };
    window.addEventListener("pointerdown", onDown, { capture: true, passive: true });
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerup", onUp, { passive: true });
    window.addEventListener("pointercancel", onCancel, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", onDown, { capture: true });
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
    };
  }, [hasPersistentStage]);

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

  const handleSoftwareGl = useMemo(() => () => setIsSoftwareGl(true), []);

  const content = (
    <PangsitWorldContent
      {...props}
      tier={graphicsProfile.tier}
      isDragClick={isDragClick}
    />
  );

  if (hasPersistentStage) {
    return (
      <PersistentStagePortal
        sceneId="pangsit-shop"
        content={content}
        frameloop="always"
        dpr={Math.min(graphicsProfile.dpr, 1.5)}
        shadowsEnabled={false}
        camera={PANGSIT_CAMERA_CONFIG}
        onSoftwareGlDetected={handleSoftwareGl}
      />
    );
  }

  return (
    <div
      className="absolute inset-0 z-0 select-none touch-none"
      onPointerDown={(e) => {
        if (activePointerIdRef.current !== null && activePointerIdRef.current !== e.pointerId) {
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
        dpr={Math.min(graphicsProfile.dpr, 1.5)}
        shadows={false}
        camera={PANGSIT_CAMERA_CONFIG}
        gl={{
          antialias: graphicsProfile.tier === "high" ? graphicsProfile.antialias : false,
          alpha: false,
          stencil: false,
          powerPreference: graphicsProfile.tier === "high" ? "default" : "low-power",
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.0,
          failIfMajorPerformanceCaveat: false,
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
        {content}
      </Canvas>
    </div>
  );
};
