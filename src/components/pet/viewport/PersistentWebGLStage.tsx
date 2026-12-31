import React, {
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Canvas, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { detectSoftwareWebGL } from "../../../engine/world/graphicsProfile";
import { SceneErrorBoundary } from "./SceneErrorBoundary";
import {
  PersistentStageContext,
  getStageSnapshot,
  registerStageScene,
  subscribeStage,
  unregisterStageScene,
  type PersistentStageCameraConfig,
  type PersistentStageRegistration,
} from "./persistentWebGLStageStore";

/**
 * Mounts a 3D scene tree into the single app-wide persistent <Canvas> without
 * creating or destroying WebGL contexts when switching routes (e.g. Valley <-> Toko Pangsit).
 */
export const PersistentStagePortal: React.FC<PersistentStageRegistration> = ({
  sceneId,
  content,
  frameloop,
  dpr,
  shadowsEnabled,
  camera,
  onSoftwareGlDetected,
  onContextRestoredDowngrade,
}) => {
  useEffect(() => {
    registerStageScene({
      sceneId,
      content,
      frameloop,
      dpr,
      shadowsEnabled,
      camera,
      onSoftwareGlDetected,
      onContextRestoredDowngrade,
    });
  }, [
    sceneId,
    content,
    frameloop,
    dpr,
    shadowsEnabled,
    camera,
    onSoftwareGlDetected,
    onContextRestoredDowngrade,
  ]);

  useEffect(() => {
    return () => {
      unregisterStageScene(sceneId);
    };
  }, [sceneId]);

  return null;
};

/**
 * Applies camera projection changes whenever the active sceneId switches inside the shared Canvas.
 */
const StageCameraSynchronizer: React.FC<{
  sceneId: string;
  cameraConfig: PersistentStageCameraConfig;
}> = ({ sceneId, cameraConfig }) => {
  const getThree = useThree((s) => s.get);
  const lastSceneIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (lastSceneIdRef.current === sceneId) return;
    lastSceneIdRef.current = sceneId;
    const cam = getThree().camera;
    cam.position.set(...cameraConfig.position);
    if (cam instanceof THREE.PerspectiveCamera) {
      cam.fov = cameraConfig.fov;
      cam.near = cameraConfig.near;
      cam.far = cameraConfig.far;
      cam.updateProjectionMatrix();
    }
  }, [getThree, sceneId, cameraConfig]);

  return null;
};

const DEFAULT_STAGE_CAMERA: PersistentStageCameraConfig = {
  position: [11.5, 13.5, 13.5],
  fov: 42,
  near: 0.5,
  far: 180,
};
const SHADOWS_PCF = { type: THREE.PCFShadowMap } as const;

const PersistentCanvasShell: React.FC = () => {
  const active = useSyncExternalStore(subscribeStage, getStageSnapshot, getStageSnapshot);
  const [isContextLost, setIsContextLost] = useState(false);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const canvasDomRef = useRef<HTMLCanvasElement | null>(null);
  const isSoftwareGlRef = useRef(false);
  const lostHandlerRef = useRef<((e: Event) => void) | null>(null);
  const restoredHandlerRef = useRef<(() => void) | null>(null);
  const activeRef = useRef(active);

  useEffect(() => {
    activeRef.current = active;
    if (isSoftwareGlRef.current && active?.onSoftwareGlDetected) {
      active.onSoftwareGlDetected();
    }
  }, [active]);

  const [isMobileTouch] = useState(() => {
    if (typeof window === "undefined") return false;
    const coarse =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(pointer: coarse)").matches;
    const touchPoints = typeof navigator !== "undefined" ? navigator.maxTouchPoints ?? 0 : 0;
    return coarse || touchPoints > 0 || Math.min(window.innerWidth, window.innerHeight) < 768;
  });

  const [glConfig] = useState(() => ({
    antialias: true,
    alpha: false,
    powerPreference: "high-performance" as WebGLPowerPreference,
    toneMapping: THREE.ACESFilmicToneMapping,
    toneMappingExposure: 0.96,
    stencil: false,
    depth: true,
    failIfMajorPerformanceCaveat: false,
  }));

  const effectiveDpr = active?.dpr ?? (isMobileTouch ? 1.75 : 1.75);
  const effectiveShadows = (active?.shadowsEnabled ?? false) && !isMobileTouch;

  useEffect(() => {
    const gl = rendererRef.current;
    if (!gl) return;
    gl.setPixelRatio(effectiveDpr);
    if (gl.shadowMap) {
      gl.shadowMap.enabled = effectiveShadows;
    }
  }, [effectiveDpr, effectiveShadows]);

  useEffect(() => {
    return () => {
      const dom = canvasDomRef.current;
      if (dom && lostHandlerRef.current) {
        dom.removeEventListener("webglcontextlost", lostHandlerRef.current, false);
      }
      if (dom && restoredHandlerRef.current) {
        dom.removeEventListener("webglcontextrestored", restoredHandlerRef.current, false);
      }
      canvasDomRef.current = null;
      lostHandlerRef.current = null;
      restoredHandlerRef.current = null;
      rendererRef.current = null;
    };
  }, []);

  const handleCreated = useCallback(({ gl }: { gl: THREE.WebGLRenderer }) => {
    rendererRef.current = gl;
    if (detectSoftwareWebGL(gl)) {
      isSoftwareGlRef.current = true;
      activeRef.current?.onSoftwareGlDetected?.();
    }
    const dom = gl.domElement;
    dom.style.touchAction = "none";
    dom.style.userSelect = "none";
    dom.style.webkitUserSelect = "none";
    if (canvasDomRef.current === dom) return;
    if (canvasDomRef.current && lostHandlerRef.current) {
      canvasDomRef.current.removeEventListener("webglcontextlost", lostHandlerRef.current, false);
    }
    if (canvasDomRef.current && restoredHandlerRef.current) {
      canvasDomRef.current.removeEventListener(
        "webglcontextrestored",
        restoredHandlerRef.current,
        false
      );
    }
    const handleLost = (e: Event) => {
      e.preventDefault();
      setIsContextLost(true);
    };
    const handleRestored = () => {
      setIsContextLost(false);
      const curDpr = activeRef.current?.dpr ?? 1.5;
      gl.setPixelRatio(Math.min(1.5, curDpr));
      if (gl.shadowMap) {
        gl.shadowMap.enabled = false;
      }
      activeRef.current?.onContextRestoredDowngrade?.();
    };
    canvasDomRef.current = dom;
    lostHandlerRef.current = handleLost;
    restoredHandlerRef.current = handleRestored;
    dom.addEventListener("webglcontextlost", handleLost, false);
    dom.addEventListener("webglcontextrestored", handleRestored, false);
  }, []);

  const handleRecover = useCallback(() => {
    activeRef.current?.onContextRestoredDowngrade?.();
  }, []);

  return (
    <div
      className="absolute inset-0 z-0 select-none touch-none"
      data-persistent-webgl-stage="true"
      data-active-scene={active?.sceneId ?? "idle"}
    >
      <SceneErrorBoundary onRecover={handleRecover}>
        <Canvas
          frameloop={!active || isContextLost ? "demand" : active.frameloop}
          shadows={effectiveShadows ? SHADOWS_PCF : false}
          camera={DEFAULT_STAGE_CAMERA}
          dpr={effectiveDpr}
          onCreated={handleCreated}
          gl={glConfig}
        >
          <Suspense fallback={null}>
            {active && (
              <React.Fragment key={active.sceneId}>
                <StageCameraSynchronizer
                  sceneId={active.sceneId}
                  cameraConfig={active.camera}
                />
                {active.content}
              </React.Fragment>
            )}
          </Suspense>
        </Canvas>
      </SceneErrorBoundary>
      {isContextLost && (
        <div
          role="status"
          aria-live="polite"
          className="absolute inset-0 z-10 flex items-center justify-center bg-[#F4EFE6]/90 dark:bg-[#141210]/90 pointer-events-auto"
        >
          <div className="px-4 py-3 rounded-[10px] bg-[#FAF3E3] dark:bg-[#1C1917] border border-[#3B2314]/70 shadow-[0_2px_0_rgba(36,20,9,0.4)] text-center space-y-1">
            <p className="font-sans text-xs font-bold text-[#2D1A0E] dark:text-white">
              Memulihkan tampilan 3D...
            </p>
            <p className="font-sans text-[11px] text-[#6B4F37] dark:text-neutral-400">
              Mohon tunggu sebentar atau muat ulang jika tidak segera pulih.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

/**
 * Provides ONE persistent WebGL <Canvas> behind all full-screen 3D routes
 * (Lembah Utama and Toko Pangsit) so route switches never churn WebGL contexts.
 */
export const PersistentWebGLStageProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  return (
    <PersistentStageContext.Provider value={true}>
      <PersistentCanvasShell />
      {children}
    </PersistentStageContext.Provider>
  );
};
