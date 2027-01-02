import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, type ThreeEvent } from "@react-three/fiber";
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
  getSharedClayGrainTexture,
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
  getSharedInvisibleHitboxMaterial,
} from "./scene/pangsitShopGeometries";
import { JuroPovHands3D } from "./scene/JuroPovHands3D";
import { PartnerPangsitChef3D } from "./scene/PartnerPangsitChef3D";
import { HumanCustomerMesh } from "./scene/HumanCustomerMesh";
import {
  InteractiveKitchenCounter3D,
  RecipeBook3D,
} from "./scene/InteractiveKitchenCounter3D";
import {
  CrosshairRaycaster,
  PangsitCameraRig,
} from "./scene/PangsitCameraAndCrosshair";
import {
  DEFAULT_CAMERA_POS,
  PANGSIT_CAMERA_CONFIG,
  type CookZoneThresholds,
  type CounterIngredientToken,
  type PangsitCameraPreset,
  type PangsitCrosshairAction,
  type PangsitHeldItem,
  type PangsitPlayerPose,
  type PangsitShopScene3DProps,
  type PangsitWalkInput,
} from "./scene/pangsitSceneTypes";

export type {
  CookZoneThresholds,
  CounterIngredientToken,
  PangsitCameraPreset,
  PangsitHeldItem,
  PangsitPlayerPose,
  PangsitShopScene3DProps,
  PangsitWalkInput,
};

let _sharedPrepTopGeo: THREE.BufferGeometry | null = null;
function getSharedPrepTopGeo(): THREE.BufferGeometry {
  if (!_sharedPrepTopGeo) {
    _sharedPrepTopGeo = createSoftBoxGeometry(5.36, 0.075, 1.33, 0.032, 2);
  }
  return _sharedPrepTopGeo;
}

let _sharedPrepTopMat: THREE.MeshStandardMaterial | null = null;
function getSharedPrepTopMat(): THREE.MeshStandardMaterial {
  if (!_sharedPrepTopMat) {
    const grain = getSharedClayGrainTexture();
    _sharedPrepTopMat = new THREE.MeshStandardMaterial({
      color: "#EAD0AA",
      roughness: 0.9,
      metalness: 0.0,
      ...(grain ? { bumpMap: grain, bumpScale: 0.014 } : {}),
    });
  }
  return _sharedPrepTopMat;
}

const PangsitWorldContent: React.FC<
  PangsitShopScene3DProps & {
    tier: GraphicsTier;
    isPointerLocked: boolean;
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
  isModalOpen,
  walkInputRef,
  onCrosshairLabelChange,
  crosshairInteractRef,
  highlightedIngredientKeys,
  counterIngredients,
  mixingFilledCount,
  mixingTotalCount,
  mixingStirCount,
  canStirBowl,
  hasInvalidMix = false,
  chopState = null,
  wrapHasFilling,
  wrapFoldStep,
  liveCookingState,
  pendingPoorMethod,
  cookProgressRef,
  cookZones,
  celebratingTicketId,
  tier,
  isPointerLocked,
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
  onResetWorkstation,
  hasWorkInProgress,
  onOpenRecipeBook,
  onReturnToValley,
  partnerChef = null,
  partnerSkinId,
}) => {
  const sharedAssets = getSharedHumanAssets();
  const [, setIsCompactViewport] = useState(false);
  const crosshairTargetRef = useRef<PangsitCrosshairAction | null>(null);
  const crosshairPickNowRef = useRef<(() => PangsitCrosshairAction | null) | null>(null);
  const playerPoseRef = useRef<PangsitPlayerPose>({
    x: DEFAULT_CAMERA_POS[0],
    z: DEFAULT_CAMERA_POS[2],
    speed: 0,
    walkPhase: 0,
  });

  useEffect(() => {
    if (!crosshairInteractRef) return;
    crosshairInteractRef.current = () => {
      // Lakukan raycast langsung saat klik agar tidak pernah meleset akibat jeda polling 50ms
      const target = crosshairPickNowRef.current?.() ?? crosshairTargetRef.current;
      if (target) {
        target.onInteract();
        return true;
      }
      return false;
    };
    return () => {
      crosshairInteractRef.current = null;
    };
  }, [crosshairInteractRef]);

  const shopInteriorGeo = useMemo(
    () => getCachedShopInteriorGeo(pangsitLevel),
    [pangsitLevel]
  );
  const matteMat = useMemo(() => getSharedSoftClayMaterial("matte"), []);
  const prepTopGeo = getSharedPrepTopGeo();
  const prepTopMat = getSharedPrepTopMat();

  const visibleCustomers = useMemo(() => {
    const slots: Array<[number, number, number]> = [
      [-1.05, 0, -1.48],
      [1.05, 0, -1.48],
    ];
    return tickets.slice(0, 2).map((ticket, idx) => ({
      ticket,
      customer: getPangsitCustomerById(ticket.customerId),
      position: slots[idx] ?? [0, 0, -1.48],
    }));
  }, [tickets]);

  return (
    <>
      <PangsitCameraRig
        isPointerLocked={isPointerLocked}
        isModalOpen={isModalOpen}
        onCompactChange={setIsCompactViewport}
        walkInputRef={walkInputRef}
        playerPoseRef={playerPoseRef}
      />

      <CrosshairRaycaster
        targetRef={crosshairTargetRef}
        pickNowRef={crosshairPickNowRef}
        onLabelChange={onCrosshairLabelChange}
      />

      {/* Pencahayaan soft-clay hangat serasi dengan World Juro (pointLight hanya di desktop high) */}
      <hemisphereLight args={["#FFF9EC", "#D9B38C", tier === "high" ? 1.08 : 1.18]} />
      <directionalLight position={[6.5, 12.5, 8.5]} intensity={tier === "high" ? 0.86 : 0.94} color="#FFF5E2" />
      {tier === "high" && (
        <pointLight position={[0, 3.1, 1.4]} intensity={0.45} distance={9} color="#FDBA74" />
      )}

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

      {/* Lampu dinding hangat di kiri-kanan pintu portal belakang */}
      {[-1.22, 1.22].map((lx, idx) => (
        <mesh key={`back-sconce-${idx}`} position={[lx, 2.34, 5.32]} raycast={NOOP_RAYCAST}>
          <sphereGeometry args={[0.11, 10, 8]} />
          <meshStandardMaterial
            color="#FEF3C7"
            emissive="#F59E0B"
            emissiveIntensity={0.75}
            roughness={0.3}
          />
        </mesh>
      ))}

      {/* Kaca & hitbox interaktif Pintu Portal kembali ke Lembah Juro */}
      <group position={[0, 1.32, 5.32]}>
        <mesh position={[0, 0.56, 0.02]} raycast={NOOP_RAYCAST}>
          <planeGeometry args={[1.18, 0.92]} />
          <meshStandardMaterial
            color="#BEF264"
            emissive="#4ADE80"
            emissiveIntensity={0.55}
            roughness={0.25}
            side={THREE.DoubleSide}
          />
        </mesh>
        {onReturnToValley && (
          <mesh
            position={[0, 0, -0.04]}
            material={getSharedInvisibleHitboxMaterial()}
            userData={{
              pangsitInteract: {
                label: "Ke Lembah Juro",
                onInteract: () => {
                  if (typeof document !== "undefined" && document.pointerLockElement) {
                    document.exitPointerLock?.();
                  }
                  onReturnToValley();
                },
              },
            }}
          >
            <boxGeometry args={[1.76, 2.58, 0.22]} />
          </mesh>
        )}
      </group>

      {/* Meja persiapan soft-clay (tanpa onClick pelepas bahan agar tidak bentrok dengan crosshair pointerup) */}
      <mesh
        position={[0, 1.01, 1.48]}
        geometry={prepTopGeo}
        material={prepTopMat}
        dispose={null}
        raycast={NOOP_RAYCAST}
      />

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
        hasInvalidMix={hasInvalidMix}
        chopState={chopState}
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
        playerPoseRef={playerPoseRef}
      />

      {partnerChef && (
        <PartnerPangsitChef3D
          partnerChef={partnerChef}
          partnerSkinId={partnerSkinId}
        />
      )}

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
  const [isPointerLocked, setIsPointerLocked] = useState(false);
  const canvasElRef = useRef<HTMLCanvasElement | null>(null);
  const contextLostHandlerRef = useRef<((e: Event) => void) | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const pointerDownPosRef = useRef<{ x: number; y: number } | null>(null);
  const pointerMovedRef = useRef(false);

  const onPointerLockChangeRef = useRef(props.onPointerLockChange);
  useEffect(() => {
    onPointerLockChangeRef.current = props.onPointerLockChange;
  }, [props.onPointerLockChange]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const onLockChange = () => {
      const locked = Boolean(document.pointerLockElement);
      setIsPointerLocked(locked);
      onPointerLockChangeRef.current?.(locked);
    };
    document.addEventListener("pointerlockchange", onLockChange);
    return () => {
      document.removeEventListener("pointerlockchange", onLockChange);
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
      onPointerLockChangeRef.current?.(false);
    };
  }, []);

  useEffect(() => {
    if (props.isModalOpen && typeof document !== "undefined" && document.pointerLockElement) {
      document.exitPointerLock?.();
    }
  }, [props.isModalOpen]);

  const requestDesktopPointerLock = useCallback(
    (targetEl?: EventTarget | null) => {
      if (typeof document === "undefined" || props.isModalOpen) return;
      if (document.pointerLockElement) return;
      const el =
        (targetEl instanceof HTMLCanvasElement ? targetEl : null) ??
        canvasElRef.current ??
        document.querySelector("canvas");
      if (el && typeof el.requestPointerLock === "function") {
        try {
          const res = el.requestPointerLock() as unknown as Promise<void> | undefined;
          if (res && typeof res.catch === "function") {
            res.catch(() => {});
          }
        } catch {
          // Ignore browser pointer lock rejection
        }
      }
    },
    [props.isModalOpen]
  );

  // Tombol Shift sebagai toggle ON/OFF untuk mengunci dan melepas kamera crosshair di desktop
  useEffect(() => {
    if (typeof window === "undefined" || typeof document === "undefined") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Shift" || e.repeat) return;
      if (props.isModalOpen) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      } else {
        requestDesktopPointerLock();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [props.isModalOpen, requestDesktopPointerLock]);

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
      if (props.isModalOpen) return;
      const targetEl = e.target as HTMLElement | null;
      const isCanvasTap = targetEl?.tagName === "CANVAS";
      // Abaikan sentuhan/klik pada joystick analog atau tombol HUD agar multi-touch jalan + ketuk dapur tetap responsif
      if (!isCanvasTap && !document.pointerLockElement) return;
      // Browser mewajibkan requestPointerLock dipanggil langsung di pointerdown/click
      if (e.pointerType === "mouse" && e.button === 0 && isCanvasTap && !document.pointerLockElement) {
        requestDesktopPointerLock(targetEl);
      }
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
      if (document.pointerLockElement) return;
      const threshold = e.pointerType === "touch" ? 14 : 12;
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
      const wasCleanTap = !pointerMovedRef.current;
      const targetEl = e.target as HTMLElement | null;
      const isCanvasTap = targetEl?.tagName === "CANVAS" || Boolean(document.pointerLockElement);
      activePointerIdRef.current = null;
      pointerDownPosRef.current = null;
      if (!props.isModalOpen && wasCleanTap && isCanvasTap && e.button === 0) {
        props.crosshairInteractRef?.current?.();
      }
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
  }, [hasPersistentStage, props.crosshairInteractRef, props.isModalOpen, requestDesktopPointerLock]);

  const isDragClick = useMemo(
    () => (e?: ThreeEvent<MouseEvent>) => {
      if (pointerMovedRef.current) return true;
      if (e && typeof e.delta === "number" && e.delta > 14) return true;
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
      isPointerLocked={isPointerLocked}
      isDragClick={isDragClick}
    />
  );

  const pangsitDpr = graphicsProfile.dpr;

  if (hasPersistentStage) {
    return (
      <PersistentStagePortal
        sceneId="pangsit-shop"
        content={content}
        frameloop="always"
        dpr={pangsitDpr}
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
        if (props.isModalOpen) return;
        if (e.pointerType === "mouse" && e.button === 0 && !document.pointerLockElement) {
          requestDesktopPointerLock(e.target);
        }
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
        if (document.pointerLockElement) return;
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
        const wasCleanTap = !pointerMovedRef.current;
        activePointerIdRef.current = null;
        pointerDownPosRef.current = null;
        if (!props.isModalOpen && wasCleanTap && e.button === 0) {
          props.crosshairInteractRef?.current?.();
        }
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
        dpr={pangsitDpr}
        shadows={false}
        camera={PANGSIT_CAMERA_CONFIG}
        gl={{
          antialias: graphicsProfile.antialias,
          alpha: false,
          stencil: false,
          powerPreference: "high-performance",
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
