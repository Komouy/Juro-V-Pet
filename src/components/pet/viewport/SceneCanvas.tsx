import React, { Suspense, lazy, useEffect, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import {
  JuroModel,
  type JuroScreenTarget,
  type BathLiveState,
  type WalkCommand,
} from "../../../features/character/JuroModel";
import { JuroButterflyMoment } from "../../../features/character/JuroButterflyMoment";
import {
  canTriggerButterflyMoment,
} from "../../../domain/cognition/personalityEngine";
import { usePersonalityStore } from "../../../stores/personalityStore";
import { usePetStore } from "../../../stores/petStore";
import { OutdoorEnvironment } from "../OutdoorEnvironment";
import { ResponsiveCamera, type CameraMode, type PovTransitionTarget } from "./ResponsiveCamera";
import { StorybookSky } from "../environment/StorybookSky";
import { ValleyAmbienceFX } from "../environment/ValleyAmbienceFX";
import { ValleyVisitor3D } from "../environment/ValleyVisitor3D";
import { BibiFloraNPC } from "../environment/BibiFloraNPC";
import { WorldOverlay } from "./WorldOverlay";
import {
  NpcShopDialogueOverlay,
  type DialogueSpeakerId,
} from "../../social/NpcShopDialogueOverlay";
import {
  JURO_SEED_NPC_POS,
  JURO_VISITOR_FOX_POS,
  JURO_VISITOR_TRAVELER_POS,
  groundHeightAt,
} from "../../../engine/world/mapTerrain";
import { PangsitPortal3D } from "../environment/PangsitPortal3D";
import { GroundWalkRing } from "../environment/GroundWalkRing";
import { StoryQuestBeacon3D } from "../environment/StoryQuestBeacon3D";
import { ValleyForageSpots3D } from "../environment/ValleyForageSpots3D";
import type { ActiveForageSpot } from "../../../domain/world/foragingEngine";
import type { VisitorId, VisitorSpec } from "../../../data/visitorCatalog";
const IntroCutsceneScene = lazy(() =>
  import("../../../features/intro/IntroCutsceneScene").then((m) => ({
    default: m.IntroCutsceneScene,
  }))
);
import { evaluateTimeLapseAtmosphere } from "../../../features/intro/introTimeline";
import { detectSoftwareWebGL, type GraphicsProfile } from "../../../engine/world/graphicsProfile";
import { JURO_BED_SLOT_2 } from "../../../engine/world/mapTerrain";
import { isSnowSeasonDate, type NormalizedWeather } from "../../../types/ui";
import type { TimeThemeConfig } from "../../../utils/timeOfDay";
import type { PetBehaviorState } from "../../../types/pet";
import type { PartnerPetState } from "../../../types/caregiver";
import { soundEffects } from "../../../engine/audio/soundEffects";
import { useCaregiverStore } from "../../../stores/caregiverStore";
import { usePartnerPetStore } from "../../../stores/partnerPetStore";
import { PersistentStagePortal } from "./PersistentWebGLStage";
import { useHasPersistentWebGLStage } from "./persistentWebGLStageStore";
import type { DragVisualState, WeatherPalette } from "./viewportConstants";

interface SceneCanvasProps {
  graphicsProfile: GraphicsProfile;
  isPaused?: boolean;
  onAdaptiveDowngrade?: () => void;
  setIsSoftwareGl: (software: boolean) => void;
  activePalette: WeatherPalette;
  normalizedWeather: NormalizedWeather;
  activeTheme: TimeThemeConfig;
  isRaining: boolean;
  controlsRef: React.RefObject<OrbitControlsImpl | null>;
  juroWorldPosRef: React.RefObject<THREE.Vector3>;
  juroScreenPosRef: React.RefObject<JuroScreenTarget>;
  juroYawRef: React.RefObject<number>;
  bathStateRef: React.RefObject<BathLiveState>;
  isHeadingToBedRef: React.RefObject<boolean>;
  isHeadingToBenchRef: React.RefObject<boolean>;
  isHeadingToTrampolineRef: React.RefObject<boolean>;
  isHeadingToPierRef: React.RefObject<boolean>;
  isDizzyRef: React.RefObject<boolean>;
  cameraMode: CameraMode;
  orbitEnabled: boolean;
  onOrbitStart: () => void;
  onOrbitChange: () => void;
  onOrbitEnd: () => void;
  walkCommand: WalkCommand | null;
  level: number;
  dragVisual: DragVisualState | null;
  partnerPet: PartnerPetState | null;
  onOpenShop: () => void;
  onOpenMine: () => void;
  onOpenNoticeBoard?: () => void;
  isCampfireMenuOpen?: boolean;
  onOpenCampfire?: () => void;
  onStartCampfire?: () => void;
  onCloseCampfireMenu?: () => void;
  isPangsitPortalMenuOpen?: boolean;
  onPangsitPortalClick?: () => void;
  onStartPangsitPortal?: () => void;
  onClosePangsitPortalMenu?: () => void;
  onSelectVisitor?: (visitor: VisitorSpec) => void;
  openVisitorMenuId?: VisitorId | null;
  onStartVisitorTrade?: (visitor: VisitorSpec) => void;
  onCloseVisitorMenu?: () => void;
  onBedClick: () => void;
  onBedArrival: () => void;
  isBenchMenuOpen: boolean;
  onBenchClick: () => void;
  onSitOnBench: () => void;
  onStandFromBench: () => void;
  onCloseBenchMenu: () => void;
  onBenchArrival: () => void;
  isSittingOnBench: boolean;
  isTrampolineMenuOpen: boolean;
  onTrampolineClick: (kind?: "red" | "yellow") => void;
  onStartBounce: () => void;
  onStopBounce: () => void;
  onCloseTrampolineMenu: () => void;
  onTrampolineArrival: () => void;
  isBouncingOnTrampoline: boolean;
  activeTrampolineKind?: "red" | "yellow";
  isPierMenuOpen: boolean;
  onFishingPierClick: () => void;
  onStartFishing: () => void;
  onClosePierMenu: () => void;
  onFishingPierArrival: () => void;
  isFishingOnPier?: boolean;
  onGroundClick?: (point: { x: number; z: number }) => void;
  selectedFarmPlotId?: number | null;
  onFarmPlotClick?: (plotId: number) => void;
  onCloseFarmPlotMenu?: () => void;
  onSeedNpcClick?: () => void;
  isSeedNpcMenuOpen?: boolean;
  onStartSeedShop?: () => void;
  onCloseSeedNpcMenu?: () => void;
  isSeedNpcLabelHidden?: boolean;
  activeNpcDialogue?: DialogueSpeakerId | null;
  onOpenShopFromNpcDialogue?: (npcId: DialogueSpeakerId) => void;
  onCloseNpcDialogue?: () => void;
  onDraggingPetChange: (dragging: boolean) => void;
  onPetClick: (screenPos?: { x: number; y: number }, tapCount?: number) => void;
  onPetPointerDown: () => void;
  onPetLongPress?: (screenPos: { x: number; y: number }) => void;
  isIntroPlaying?: boolean;
  onIntroComplete?: () => void;
  isValleyTourActive?: boolean;
  valleyTourStep?: number;
  povTransition?: PovTransitionTarget | null;
  forageSpots?: readonly ActiveForageSpot[];
  onSelectForageSpot?: (spot: ActiveForageSpot) => void;
  onWorldReady?: () => void;
}

/**
 * Updates scene background, fog, hemisphere, and directional light in real time
 * during the 3D intro time-lapse without triggering React re-renders.
 */
const IntroAtmosphereDriver: React.FC<{
  introProgressRef: React.RefObject<number>;
  bgColorRef: React.RefObject<THREE.Color | null>;
  fogRef: React.RefObject<THREE.FogExp2 | null>;
  hemiLightRef: React.RefObject<THREE.HemisphereLight | null>;
  sunLightRef: React.RefObject<THREE.DirectionalLight | null>;
  fillLightRef: React.RefObject<THREE.DirectionalLight | null>;
  outdoorGroupRef: React.RefObject<THREE.Group | null>;
}> = ({
  introProgressRef,
  bgColorRef,
  fogRef,
  hemiLightRef,
  sunLightRef,
  fillLightRef,
  outdoorGroupRef,
}) => {
  useFrame(() => {
    const p = introProgressRef.current;
    if (outdoorGroupRef.current) {
      // Cull 400+ valley meshes while camera is inside the enclosed Toko Pangsit intro stage
      outdoorGroupRef.current.visible = p >= 0.84;
    }
    const atmo = evaluateTimeLapseAtmosphere(p);
    bgColorRef.current?.set(atmo.sky);
    if (fogRef.current) {
      fogRef.current.color.set(atmo.sky);
      fogRef.current.density = atmo.fogDensity;
    }
    if (hemiLightRef.current) {
      hemiLightRef.current.color.set(atmo.hemiSky);
      hemiLightRef.current.groundColor.set(atmo.hemiGround);
      hemiLightRef.current.intensity = atmo.hemiIntensity;
    }
    if (sunLightRef.current) {
      sunLightRef.current.position.set(...atmo.celestial.lightDirPos);
      sunLightRef.current.color.set(atmo.sunColor);
      sunLightRef.current.intensity = atmo.sunIntensity;
    }
    if (fillLightRef.current) {
      fillLightRef.current.intensity = atmo.fillIntensity;
    }
  });
  return null;
};

/**
 * Periodically triggers rare joyful butterfly visits around Juro when awake and calm/happy.
 */
const ButterflyMomentDriver: React.FC<{
  juroWorldPosRef: React.RefObject<THREE.Vector3>;
  isDizzyRef: React.RefObject<boolean>;
  isPaused: boolean;
}> = ({ juroWorldPosRef, isDizzyRef, isPaused }) => {
  const butterflyActiveUntil = usePersonalityStore((s) => s.butterflyActiveUntil);
  const triggerButterflyMoment = usePersonalityStore((s) => s.triggerButterflyMoment);
  const clearButterflyMoment = usePersonalityStore((s) => s.clearButterflyMoment);
  const recordMoment = usePersonalityStore((s) => s.recordMoment);
  const [visible, setVisible] = React.useState(false);

  useEffect(() => {
    if (isPaused) return;
    const timer = window.setInterval(() => {
      const now = Date.now();
      const pState = usePersonalityStore.getState();
      const pet = usePetStore.getState();
      const isSleeping = pet.currentState === "sleep";
      const isDizzy = Boolean(isDizzyRef.current);

      if (pState.butterflyActiveUntil > now && !isSleeping && !isDizzy) {
        setVisible(true);
        return;
      }

      if (pState.butterflyActiveUntil > 0 && now >= pState.butterflyActiveUntil) {
        clearButterflyMoment();
      }
      setVisible(false);

      if (
        canTriggerButterflyMoment({
          nowMs: now,
          lastButterflyAt: pState.lastButterflyAt,
          butterflyActiveUntil: pState.butterflyActiveUntil,
          isSleeping,
          isDizzy,
          attributes: {
            hunger: pet.hunger,
            energy: pet.energy,
            cleanliness: pet.cleanliness,
            happiness: pet.happiness,
            affection: pet.affection,
          },
          chance: 0.08,
        })
      ) {
        triggerButterflyMoment();
        recordMoment("Seekor kupu-kupu mampir dan membuat Juro tersenyum lebar.", "butterfly", now);
        setVisible(true);
      }
    }, 3000);
    return () => window.clearInterval(timer);
  }, [isPaused, isDizzyRef, triggerButterflyMoment, clearButterflyMoment, recordMoment]);

  useEffect(() => {
    if (butterflyActiveUntil > Date.now()) {
      const id = window.setTimeout(() => setVisible(true), 0);
      return () => window.clearTimeout(id);
    }
  }, [butterflyActiveUntil]);

  return <JuroButterflyMoment visible={visible} juroWorldPosRef={juroWorldPosRef} />;
};

/**
 * Monitors active WebGL frame pacing and automatically downshifts graphics tier
 * if sustained frame times fall below ~23 FPS on constrained mobile devices.
 */
const PerformanceWatchdog: React.FC<{
  enabled: boolean;
  tier: GraphicsProfile["tier"];
  onDowngrade?: () => void;
}> = ({ enabled, tier, onDowngrade }) => {
  const accumTimeRef = useRef(0);
  const frameCountRef = useRef(0);
  const cooldownRef = useRef(0);
  const slowStreakRef = useRef(0);

  useEffect(() => {
    accumTimeRef.current = 0;
    frameCountRef.current = 0;
    cooldownRef.current = 6.0;
    slowStreakRef.current = 0;
  }, [tier, enabled]);

  useFrame((_, delta) => {
    if (!enabled || !onDowngrade) return;
    const clampedDelta = Math.min(delta, 0.25);
    if (cooldownRef.current > 0) {
      cooldownRef.current -= clampedDelta;
      return;
    }
    accumTimeRef.current += clampedDelta;
    frameCountRef.current += 1;

    if (accumTimeRef.current >= 2.8) {
      const avgDelta = accumTimeRef.current / Math.max(1, frameCountRef.current);
      if (avgDelta > 0.05) {
        slowStreakRef.current += 1;
        if (slowStreakRef.current >= 2) {
          slowStreakRef.current = 0;
          cooldownRef.current = 5.0;
          onDowngrade();
        }
      } else {
        slowStreakRef.current = 0;
      }
      accumTimeRef.current = 0;
      frameCountRef.current = 0;
    }
  });

  return null;
};

/**
 * 3D WebGL viewport canvas containing sky, lighting, outdoor valley landmarks,
 * primary and partner Juro characters, and camera orbit controls.
 */
const SUN_DEFAULT_POS: [number, number, number] = [22, 30, 14];
const FILL_LIGHT_POS: [number, number, number] = [-20, 14, -18];
const CAMERA_CONFIG = { position: [11.5, 13.5, 13.5] as [number, number, number], fov: 42, near: 0.5, far: 180 };
const SHADOWS_PCF = { type: THREE.PCFShadowMap } as const;

const SceneCanvasInner: React.FC<SceneCanvasProps> = ({
  graphicsProfile,
  isPaused = false,
  onAdaptiveDowngrade,
  setIsSoftwareGl,
  activePalette,
  normalizedWeather,
  activeTheme,
  isRaining,
  controlsRef,
  juroWorldPosRef,
  juroScreenPosRef,
  juroYawRef,
  bathStateRef,
  isHeadingToBedRef,
  isHeadingToBenchRef,
  isHeadingToTrampolineRef,
  isHeadingToPierRef,
  isDizzyRef,
  cameraMode,
  orbitEnabled,
  onOrbitStart,
  onOrbitChange,
  onOrbitEnd,
  walkCommand,
  level,
  dragVisual,
  partnerPet,
  onOpenShop,
  onOpenMine,
  onOpenNoticeBoard,
  isCampfireMenuOpen = false,
  onOpenCampfire,
  onStartCampfire,
  onCloseCampfireMenu,
  isPangsitPortalMenuOpen = false,
  onPangsitPortalClick,
  onStartPangsitPortal,
  onClosePangsitPortalMenu,
  onSelectVisitor,
  openVisitorMenuId = null,
  onStartVisitorTrade,
  onCloseVisitorMenu,
  onBedClick,
  onBedArrival,
  isBenchMenuOpen,
  onBenchClick,
  onSitOnBench,
  onStandFromBench,
  onCloseBenchMenu,
  onBenchArrival,
  isSittingOnBench,
  isTrampolineMenuOpen,
  onTrampolineClick,
  onStartBounce,
  onStopBounce,
  onCloseTrampolineMenu,
  onTrampolineArrival,
  isBouncingOnTrampoline,
  activeTrampolineKind = "red",
  isPierMenuOpen,
  onFishingPierClick,
  onStartFishing,
  onClosePierMenu,
  onFishingPierArrival,
  isFishingOnPier = false,
  onGroundClick,
  selectedFarmPlotId = null,
  onFarmPlotClick,
  onCloseFarmPlotMenu,
  onSeedNpcClick,
  isSeedNpcMenuOpen = false,
  onStartSeedShop,
  onCloseSeedNpcMenu,
  isSeedNpcLabelHidden = false,
  activeNpcDialogue = null,
  onOpenShopFromNpcDialogue,
  onCloseNpcDialogue,
  onDraggingPetChange,
  onPetClick,
  onPetPointerDown,
  onPetLongPress,
  isIntroPlaying = false,
  onIntroComplete,
  isValleyTourActive = false,
  valleyTourStep = 0,
  povTransition = null,
  forageSpots = [],
  onSelectForageSpot,
  onWorldReady,
}) => {
  const introProgressRef = useRef(0);
  const bgColorRef = useRef<THREE.Color>(null);
  const fogRef = useRef<THREE.FogExp2>(null);
  const hemiLightRef = useRef<THREE.HemisphereLight>(null);
  const sunLightRef = useRef<THREE.DirectionalLight>(null);
  const fillLightRef = useRef<THREE.DirectionalLight>(null);
  const outdoorGroupRef = useRef<THREE.Group>(null);
  const activeRoomCode = useCaregiverStore((s) => s.activeRoomCode);
  const myCaregiverName = useCaregiverStore((s) => s.myProfile?.name ?? "");
  const livePartnerPet = usePartnerPetStore((s) => s.partnerPet);
  const activePartnerPet = livePartnerPet ?? partnerPet;
  const isPaired = Boolean(activeRoomCode);

  useEffect(() => {
    if (isIntroPlaying) return;
    introProgressRef.current = 0;
    bgColorRef.current?.set(activePalette.sky);
    if (fogRef.current) {
      fogRef.current.color.set(activePalette.sky);
      fogRef.current.density = activePalette.fogDensity;
    }
    if (hemiLightRef.current) {
      hemiLightRef.current.color.set(activePalette.hemiSky);
      hemiLightRef.current.groundColor.set(activePalette.hemiGround);
      hemiLightRef.current.intensity = activePalette.hemiIntensity;
    }
    if (sunLightRef.current) {
      sunLightRef.current.position.set(22, 30, 14);
      sunLightRef.current.color.set(activePalette.sunColor);
      sunLightRef.current.intensity = activePalette.sunIntensity;
    }
    if (fillLightRef.current) {
      fillLightRef.current.intensity = activePalette.fillIntensity;
    }
  }, [isIntroPlaying, activePalette]);

  const isMobileTouch = React.useMemo(() => {
    if (typeof window === "undefined") return false;
    const coarse =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(pointer: coarse)").matches;
    const touchPoints = typeof navigator !== "undefined" ? navigator.maxTouchPoints ?? 0 : 0;
    return coarse || touchPoints > 0 || Math.min(window.innerWidth, window.innerHeight) < 768;
  }, []);

  // Keep shadow maps off on mobile GPUs while preserving sharp DPR + tile MSAA from graphicsProfile
  const effectiveShadowsEnabled = graphicsProfile.shadowsEnabled && !isMobileTouch;
  const effectiveDpr = graphicsProfile.dpr;

  const shadowMapSize = React.useMemo<[number, number]>(
    () => [graphicsProfile.shadowMapSize || 512, graphicsProfile.shadowMapSize || 512],
    [graphicsProfile.shadowMapSize]
  );

  const [glConfig] = React.useState(() => ({
    antialias: graphicsProfile.antialias,
    alpha: false,
    powerPreference: "high-performance" as WebGLPowerPreference,
    toneMapping: THREE.ACESFilmicToneMapping,
    toneMappingExposure: 0.96,
    stencil: false,
    depth: true,
    failIfMajorPerformanceCaveat: false,
  }));

  const [isContextLost, setIsContextLost] = React.useState(false);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);

  useEffect(() => {
    const gl = rendererRef.current;
    if (!gl) return;
    gl.setPixelRatio(effectiveDpr);
    if (gl.shadowMap) {
      gl.shadowMap.enabled = effectiveShadowsEnabled;
    }
  }, [effectiveDpr, effectiveShadowsEnabled]);

  const mouseButtons = React.useMemo(
    () => ({
      LEFT: THREE.MOUSE.ROTATE,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: cameraMode === "free" ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE,
    }),
    [cameraMode]
  );

  const canvasDomRef = useRef<HTMLCanvasElement | null>(null);
  const contextLostHandlerRef = useRef<((e: Event) => void) | null>(null);
  const contextRestoredHandlerRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      const dom = canvasDomRef.current;
      if (dom && contextLostHandlerRef.current) {
        dom.removeEventListener("webglcontextlost", contextLostHandlerRef.current, false);
      }
      if (dom && contextRestoredHandlerRef.current) {
        dom.removeEventListener("webglcontextrestored", contextRestoredHandlerRef.current, false);
      }
      canvasDomRef.current = null;
      contextLostHandlerRef.current = null;
      contextRestoredHandlerRef.current = null;
      rendererRef.current = null;
    };
  }, []);

  const handleCreated = React.useCallback(
    ({ gl }: { gl: THREE.WebGLRenderer }) => {
      rendererRef.current = gl;
      if (detectSoftwareWebGL(gl)) {
        setIsSoftwareGl(true);
      }
      const dom = gl.domElement;
      if (canvasDomRef.current === dom) return;
      if (canvasDomRef.current && contextLostHandlerRef.current) {
        canvasDomRef.current.removeEventListener(
          "webglcontextlost",
          contextLostHandlerRef.current,
          false
        );
      }
      if (canvasDomRef.current && contextRestoredHandlerRef.current) {
        canvasDomRef.current.removeEventListener(
          "webglcontextrestored",
          contextRestoredHandlerRef.current,
          false
        );
      }
      const handleContextLost = (e: Event) => {
        e.preventDefault();
        setIsContextLost(true);
      };
      const handleContextRestored = () => {
        setIsContextLost(false);
        gl.setPixelRatio(Math.min(1.5, effectiveDpr));
        if (gl.shadowMap) {
          gl.shadowMap.enabled = false;
        }
        onAdaptiveDowngrade?.();
      };
      canvasDomRef.current = dom;
      contextLostHandlerRef.current = handleContextLost;
      contextRestoredHandlerRef.current = handleContextRestored;
      dom.addEventListener("webglcontextlost", handleContextLost, false);
      dom.addEventListener("webglcontextrestored", handleContextRestored, false);
    },
    [setIsSoftwareGl, onAdaptiveDowngrade, effectiveDpr]
  );

  const handlePartnerPetClick = React.useCallback(() => {
    if (!activePartnerPet) return;
    soundEffects.playPop();
    useCaregiverStore.getState().recordAction(
      "interaction",
      `Menyapa ${activePartnerPet.name} milik ${activePartnerPet.ownerName} yang sedang berkunjung di lembah.`,
      { affection: 5, happiness: 5 }
    );
  }, [activePartnerPet]);

  const isBlowingBubbles =
    dragVisual !== null &&
    dragVisual.moved &&
    dragVisual.payload.kind === "toy" &&
    dragVisual.payload.toy.id === "bubble-blower";
  const isDraggingFood =
    dragVisual !== null &&
    dragVisual.moved &&
    dragVisual.payload.kind === "food";

  const hasPersistentStage = useHasPersistentWebGLStage();
  const handleSoftwareGlDetected = React.useCallback(() => {
    setIsSoftwareGl(true);
  }, [setIsSoftwareGl]);

  const sceneContent = (
    <>
        <color ref={bgColorRef} attach="background" args={[activePalette.sky]} />
        <fogExp2 ref={fogRef} attach="fog" args={[activePalette.sky, activePalette.fogDensity]} />

        <PerformanceWatchdog
          enabled={!isPaused && !isContextLost && !isFishingOnPier && graphicsProfile.tier !== "low"}
          tier={graphicsProfile.tier}
          onDowngrade={onAdaptiveDowngrade}
        />

        {isIntroPlaying && (
          <IntroAtmosphereDriver
            introProgressRef={introProgressRef}
            bgColorRef={bgColorRef}
            fogRef={fogRef}
            hemiLightRef={hemiLightRef}
            sunLightRef={sunLightRef}
            fillLightRef={fillLightRef}
            outdoorGroupRef={outdoorGroupRef}
          />
        )}

        <StorybookSky
          weather={normalizedWeather}
          isNight={activePalette.isNight}
          isRaining={isRaining}
          isPaused={isPaused}
          cloudSegments={graphicsProfile.cloudSegments}
          introActive={isIntroPlaying}
          introProgressRef={introProgressRef}
        />

        {!isIntroPlaying && (
          <ValleyAmbienceFX
            tier={graphicsProfile.tier}
            isSnowing={
              normalizedWeather === "salju" ||
              (isSnowSeasonDate() && normalizedWeather !== "hujan")
            }
            isNight={activePalette.isNight}
            isRaining={isRaining}
            isPaused={isPaused}
          />
        )}

        {!isIntroPlaying && (
          <ResponsiveCamera
            controlsRef={controlsRef}
            targetPosRef={juroWorldPosRef}
            cameraMode={cameraMode}
            povTransition={povTransition}
          />
        )}

        {!isIntroPlaying && isValleyTourActive && (
          <StoryQuestBeacon3D active={isValleyTourActive} stepIndex={valleyTourStep} />
        )}

        <hemisphereLight
          ref={hemiLightRef}
          args={[activePalette.hemiSky, activePalette.hemiGround, activePalette.hemiIntensity]}
        />
        <directionalLight
          ref={sunLightRef}
          position={SUN_DEFAULT_POS}
          color={activePalette.sunColor}
          intensity={activePalette.sunIntensity}
          castShadow={effectiveShadowsEnabled}
          shadow-mapSize={shadowMapSize}
          shadow-camera-near={2}
          shadow-camera-far={78}
          shadow-camera-left={-28}
          shadow-camera-right={28}
          shadow-camera-top={28}
          shadow-camera-bottom={-28}
          shadow-bias={-0.0004}
          shadow-normalBias={0.018}
        />
        <directionalLight
          ref={fillLightRef}
          position={FILL_LIGHT_POS}
          color="#dcebff"
          intensity={activePalette.fillIntensity}
        />

        <group ref={outdoorGroupRef} visible={!isIntroPlaying}>
          <OutdoorEnvironment
            theme={activeTheme}
            weather={normalizedWeather}
            isRaining={isRaining}
            isPaused={isPaused || isIntroPlaying}
            graphicsProfile={graphicsProfile}
            introActive={isIntroPlaying}
            introProgressRef={introProgressRef}
            onOpenShop={isIntroPlaying ? undefined : onOpenShop}
            onOpenMine={isIntroPlaying ? undefined : onOpenMine}
            onOpenNoticeBoard={isIntroPlaying ? undefined : onOpenNoticeBoard}
            isCampfireMenuOpen={!isIntroPlaying && isCampfireMenuOpen}
            onOpenCampfire={isIntroPlaying ? undefined : onOpenCampfire}
            onStartCampfire={onStartCampfire}
            onCloseCampfireMenu={onCloseCampfireMenu}
            onBedClick={isIntroPlaying ? undefined : onBedClick}
            isBenchMenuOpen={!isIntroPlaying && isBenchMenuOpen}
            onBenchClick={isIntroPlaying ? undefined : onBenchClick}
            onSitOnBench={onSitOnBench}
            onStandFromBench={onStandFromBench}
            onCloseBenchMenu={onCloseBenchMenu}
            isSittingOnBench={isSittingOnBench}
            isTrampolineMenuOpen={!isIntroPlaying && isTrampolineMenuOpen}
            onTrampolineClick={isIntroPlaying ? undefined : onTrampolineClick}
            onStartBounce={onStartBounce}
            onStopBounce={onStopBounce}
            onCloseTrampolineMenu={onCloseTrampolineMenu}
            isBouncingOnTrampoline={isBouncingOnTrampoline}
            isPierMenuOpen={!isIntroPlaying && isPierMenuOpen && !isFishingOnPier}
            onFishingPierClick={isIntroPlaying ? undefined : onFishingPierClick}
            onStartFishing={onStartFishing}
            onClosePierMenu={onClosePierMenu}
            onGroundClick={isIntroPlaying || isFishingOnPier ? undefined : onGroundClick}
            selectedFarmPlotId={isIntroPlaying ? null : selectedFarmPlotId}
            onFarmPlotClick={isIntroPlaying ? undefined : onFarmPlotClick}
            onCloseFarmPlotMenu={onCloseFarmPlotMenu}
            onSeedNpcClick={isIntroPlaying ? undefined : onSeedNpcClick}
            onStartSeedShop={onStartSeedShop}
            onWorldReady={onWorldReady}
          />
        </group>

        {!isIntroPlaying && onSeedNpcClick && (
          <BibiFloraNPC
            isPaused={isPaused}
            isMenuOpen={isSeedNpcMenuOpen}
            isLabelHidden={isSeedNpcLabelHidden}
            onSelectNpc={onSeedNpcClick}
            onStartSeedShop={onStartSeedShop}
            onCloseMenu={onCloseSeedNpcMenu}
            shadowsEnabled={effectiveShadowsEnabled}
          />
        )}

        {!isIntroPlaying &&
          activeNpcDialogue &&
          onOpenShopFromNpcDialogue &&
          onCloseNpcDialogue && (
            <WorldOverlay
              id="npc-dialogue-bubble"
              position={
                activeNpcDialogue === "flora"
                  ? [
                      JURO_SEED_NPC_POS.x,
                      groundHeightAt(JURO_SEED_NPC_POS.x, JURO_SEED_NPC_POS.z) + 3.25,
                      JURO_SEED_NPC_POS.z,
                    ]
                  : activeNpcDialogue === "koko"
                  ? [14.77, groundHeightAt(14.2, 1.7) + 3.15, -0.3]
                  : activeNpcDialogue === "lantern-fox"
                  ? [
                      JURO_VISITOR_FOX_POS.x,
                      groundHeightAt(JURO_VISITOR_FOX_POS.x, JURO_VISITOR_FOX_POS.z) + 2.35,
                      JURO_VISITOR_FOX_POS.z,
                    ]
                  : [
                      JURO_VISITOR_TRAVELER_POS.x,
                      groundHeightAt(
                        JURO_VISITOR_TRAVELER_POS.x,
                        JURO_VISITOR_TRAVELER_POS.z
                      ) + 2.95,
                      JURO_VISITOR_TRAVELER_POS.z,
                    ]
              }
              zIndex={90}
              clampToViewport={true}
            >
              <NpcShopDialogueOverlay
                npcId={activeNpcDialogue}
                onOpenShop={onOpenShopFromNpcDialogue}
                onClose={onCloseNpcDialogue}
              />
            </WorldOverlay>
          )}

        {!isIntroPlaying && onSelectVisitor && (
          <ValleyVisitor3D
            isPaused={isPaused}
            onSelectVisitor={onSelectVisitor}
            openVisitorMenuId={openVisitorMenuId}
            hiddenLabelVisitorId={
              isSeedNpcLabelHidden
                ? null
                : activeNpcDialogue === "lantern-fox" ||
                  activeNpcDialogue === "season-traveler"
                ? activeNpcDialogue
                : null
            }
            onStartVisitorTrade={onStartVisitorTrade}
            onCloseVisitorMenu={onCloseVisitorMenu}
          />
        )}

        {!isIntroPlaying && onSelectForageSpot && forageSpots.length > 0 && (
          <ValleyForageSpots3D
            spots={forageSpots}
            tier={graphicsProfile.tier}
            isPaused={isPaused}
            onSelectSpot={onSelectForageSpot}
          />
        )}

        {!isIntroPlaying && onPangsitPortalClick && onStartPangsitPortal && onClosePangsitPortalMenu && (
          <PangsitPortal3D
            isPaused={isPaused}
            isMenuOpen={isPangsitPortalMenuOpen}
            shadowsEnabled={effectiveShadowsEnabled}
            onSelectPortal={onPangsitPortalClick}
            onEnterPortal={onStartPangsitPortal}
            onCloseMenu={onClosePangsitPortalMenu}
          />
        )}

        {isIntroPlaying ? (
          <IntroCutsceneScene
            introProgressRef={introProgressRef}
            sphereSegments={graphicsProfile.juroSphereSegs}
            usePhysicalMaterial={graphicsProfile.usePhysicalJuroBody}
            shadowsEnabled={effectiveShadowsEnabled}
            isPaused={isPaused}
            onComplete={onIntroComplete}
          />
        ) : (
          <>
            <GroundWalkRing walkCommand={walkCommand} />

            <JuroModel
              onDraggingChange={onDraggingPetChange}
              bathStateRef={bathStateRef}
              juroScreenPosRef={juroScreenPosRef}
              juroWorldPosRef={juroWorldPosRef}
              juroYawRef={juroYawRef}
              walkCommand={walkCommand}
              onPetClick={onPetClick}
              onPetPointerDown={onPetPointerDown}
              onPetLongPress={onPetLongPress}
              isHeadingToBedRef={isHeadingToBedRef}
              onBedArrival={onBedArrival}
              isHeadingToBenchRef={isHeadingToBenchRef}
              onBenchArrival={onBenchArrival}
              isSittingOnBench={isSittingOnBench}
              isHeadingToTrampolineRef={isHeadingToTrampolineRef}
              onTrampolineArrival={onTrampolineArrival}
              isBouncingOnTrampoline={isBouncingOnTrampoline}
              activeTrampolineKind={activeTrampolineKind}
              isHeadingToPierRef={isHeadingToPierRef}
              onFishingPierArrival={onFishingPierArrival}
              isFishingOnPier={isFishingOnPier}
              isInNpcDialogue={Boolean(activeNpcDialogue)}
              isRaining={isRaining}
              isDizzyRef={isDizzyRef}
              level={level}
              caregiverName={myCaregiverName}
              showCaregiverNameplate={isPaired}
              sphereSegments={graphicsProfile.juroSphereSegs}
              usePhysicalMaterial={graphicsProfile.usePhysicalJuroBody}
              shadowsEnabled={effectiveShadowsEnabled}
              isBlowingBubbles={isBlowingBubbles}
              isDraggingFood={isDraggingFood}
            />

            <ButterflyMomentDriver
              juroWorldPosRef={juroWorldPosRef}
              isDizzyRef={isDizzyRef}
              isPaused={isPaused}
            />

            {activePartnerPet && (
              <JuroModel
                isPartner={true}
                customSkin={
                  typeof activePartnerPet.activeSkin === "string"
                    ? activePartnerPet.activeSkin
                    : "classic-orange"
                }
                customHat={
                  typeof activePartnerPet.activeHat === "string"
                    ? activePartnerPet.activeHat
                    : "hat-none"
                }
                level={
                  typeof activePartnerPet.level === "number" &&
                  Number.isFinite(activePartnerPet.level)
                    ? Math.max(1, Math.round(activePartnerPet.level))
                    : 1
                }
                partnerState={activePartnerPet.currentState as PetBehaviorState}
                isPartnerOnline={Boolean(activePartnerPet.isOnline)}
                partnerPosition={activePartnerPet.position}
                partnerWalkTarget={activePartnerPet.walkTarget ?? null}
                partnerYaw={
                  typeof activePartnerPet.yaw === "number" &&
                  Number.isFinite(activePartnerPet.yaw)
                    ? activePartnerPet.yaw
                    : 0
                }
                partnerLastUpdated={activePartnerPet.lastUpdated}
                partnerEmote={activePartnerPet.activeEmote ?? null}
                initialPosition={JURO_BED_SLOT_2}
                partnerName={
                  typeof activePartnerPet.name === "string" && activePartnerPet.name.trim()
                    ? activePartnerPet.name
                    : "Juro"
                }
                caregiverName={
                  typeof activePartnerPet.ownerName === "string"
                    ? activePartnerPet.ownerName
                    : ""
                }
                showCaregiverNameplate={isPaired}
                isFishingOnPier={Boolean(activePartnerPet.isFishing)}
                isSittingOnBench={Boolean(activePartnerPet.isSittingOnBench)}
                isBouncingOnTrampoline={Boolean(activePartnerPet.isBouncingOnTrampoline)}
                isRaining={isRaining}
                sphereSegments={graphicsProfile.juroSphereSegs}
                usePhysicalMaterial={graphicsProfile.usePhysicalJuroBody}
                shadowsEnabled={effectiveShadowsEnabled}
                onPetClick={handlePartnerPetClick}
              />
            )}

            <OrbitControls
              ref={controlsRef}
              enabled={
                orbitEnabled &&
                (!povTransition || povTransition.kind === "npc_chat")
              }
              enablePan={cameraMode === "free"}
              enableZoom={true}
              enableRotate={cameraMode !== "isometric"}
              onStart={onOrbitStart}
              onChange={onOrbitChange}
              onEnd={onOrbitEnd}
              mouseButtons={mouseButtons}
              minDistance={4.0}
              maxDistance={54.0}
              minPolarAngle={Math.PI * 0.12}
              maxPolarAngle={Math.PI * 0.465}
            />
          </>
        )}
    </>
  );

  if (hasPersistentStage) {
    return (
      <PersistentStagePortal
        sceneId="valley"
        content={sceneContent}
        frameloop={isPaused ? "demand" : "always"}
        dpr={effectiveDpr}
        shadowsEnabled={effectiveShadowsEnabled}
        camera={CAMERA_CONFIG}
        onSoftwareGlDetected={handleSoftwareGlDetected}
        onContextRestoredDowngrade={onAdaptiveDowngrade}
      />
    );
  }

  return (
    <Canvas
      frameloop={isPaused || isContextLost ? "demand" : "always"}
      shadows={effectiveShadowsEnabled ? SHADOWS_PCF : false}
      camera={CAMERA_CONFIG}
      dpr={effectiveDpr}
      onCreated={handleCreated}
      gl={glConfig}
    >
      <Suspense fallback={null}>{sceneContent}</Suspense>
    </Canvas>
  );
};

export const SceneCanvas = React.memo(SceneCanvasInner);
