import React, { useMemo, useRef, useEffect } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { getSkinById } from "../../data/economyCatalog";
import { soundEffects } from "../../engine/audio/soundEffects";
import { buildJuroBodyGeometry } from "../character/juroBodyGeometry";
import { createMouthShapes } from "../character/juroMouthShapes";
import { createSoftShadowTexture } from "../character/juroTextures";
import { JURO_BASE_SCALE } from "../character/juroTypes";
import { NOOP_RAYCAST } from "../../components/pet/environment/worldBuilderTypes";
import {
  INTRO_DURATION_SEC,
  INTRO_REDUCED_DURATION_SEC,
  INTRO_SHOP_STAGE_ORIGIN,
  evaluateIntroCamera,
  evaluatePangsitAwakening,
} from "./introTimeline";

interface SteamPuffSeed {
  angle: number;
  radial: number;
  speed: number;
  phaseOffset: number;
  baseSize: number;
  isGoldenMote: boolean;
}

const STEAM_COUNT = 26;
const _dummy = new THREE.Object3D();

function createSteamSeeds(): SteamPuffSeed[] {
  const seeds: SteamPuffSeed[] = [];
  for (let i = 0; i < STEAM_COUNT; i++) {
    seeds.push({
      angle: (i / STEAM_COUNT) * Math.PI * 2 + (i % 3) * 0.4,
      radial: 0.12 + ((i * 0.29) % 1) * 0.56,
      speed: 0.55 + (i % 5) * 0.16,
      phaseOffset: (i / STEAM_COUNT) * 1.4,
      baseSize: i < 18 ? 0.11 + (i % 4) * 0.045 : 0.035 + (i % 3) * 0.015,
      isGoldenMote: i >= 18,
    });
  }
  return seeds;
}

export interface IntroCutsceneSceneProps {
  introProgressRef: React.RefObject<number>;
  sphereSegments: [number, number];
  usePhysicalMaterial: boolean;
  shadowsEnabled: boolean;
  isPaused?: boolean;
  onComplete?: () => void;
}

/**
 * Shared singleton geometries & materials for the Toko Pangsit intro set so
 * every mesh uses self-closing `dispose={null}` with zero GPU memory leaks and
 * minimal WebGL shader compilations on mobile.
 */
interface SharedIntroAssets {
  floorGeo: THREE.BoxGeometry;
  backWallGeo: THREE.BoxGeometry;
  wainscotGeo: THREE.BoxGeometry;
  sideWallGeo: THREE.BoxGeometry;
  beamGeo: THREE.BoxGeometry;
  plaqueFrameGeo: THREE.BoxGeometry;
  plaquePaperGeo: THREE.BoxGeometry;
  cordGeo: THREE.CylinderGeometry;
  lanternBodyGeo: THREE.SphereGeometry;
  lanternCapTopGeo: THREE.CylinderGeometry;
  lanternCapBotGeo: THREE.CylinderGeometry;
  counterBaseGeo: THREE.BoxGeometry;
  counterTopGeo: THREE.BoxGeometry;
  potBodyGeo: THREE.CylinderGeometry;
  potBrothGeo: THREE.CylinderGeometry;
  jarBigGeo: THREE.CylinderGeometry;
  jarLidGeo: THREE.CylinderGeometry;
  jarSmallGeo: THREE.CylinderGeometry;
  steamerRingGeo: THREE.CylinderGeometry;
  steamerFloorGeo: THREE.CylinderGeometry;
  steamerBandGeo: THREE.TorusGeometry;
  lidRimGeo: THREE.CylinderGeometry;
  lidDomeGeo: THREE.CylinderGeometry;
  lidHandleGeo: THREE.TorusGeometry;
  steamGeo: THREE.SphereGeometry;
  shadowPlaneGeo: THREE.PlaneGeometry;
  unitSphereGeo: THREE.SphereGeometry;
  sleepEyeGeo: THREE.BoxGeometry;
  eyeSphereGeo: THREE.SphereGeometry;
  catchlightGeo: THREE.SphereGeometry;
  cheekGeo: THREE.SphereGeometry;
  mouthGeo: THREE.ShapeGeometry;

  woodDarkMat: THREE.MeshStandardMaterial;
  woodMidMat: THREE.MeshStandardMaterial;
  woodBeamMat: THREE.MeshStandardMaterial;
  woodCounterMat: THREE.MeshStandardMaterial;
  woodCounterTopMat: THREE.MeshStandardMaterial;
  wallCreamMat: THREE.MeshStandardMaterial;
  plaquePaperMat: THREE.MeshStandardMaterial;
  cordMat: THREE.MeshStandardMaterial;
  lanternRedMat: THREE.MeshStandardMaterial;
  goldMat: THREE.MeshStandardMaterial;
  potClayMat: THREE.MeshStandardMaterial;
  brothMat: THREE.MeshStandardMaterial;
  ceramicMat: THREE.MeshStandardMaterial;
  jarSpiceMat: THREE.MeshStandardMaterial;
  bambooLightMat: THREE.MeshStandardMaterial;
  bambooMidMat: THREE.MeshStandardMaterial;
  bambooDarkMat: THREE.MeshStandardMaterial;
  steamMat: THREE.MeshStandardMaterial;
  shadowMat: THREE.MeshBasicMaterial;
  juroBodyStandardMat: THREE.MeshStandardMaterial;
  juroBodyPhysicalMat: THREE.MeshPhysicalMaterial;
  juroArmMat: THREE.MeshStandardMaterial;
  inkBasicMat: THREE.MeshBasicMaterial;
  whiteBasicMat: THREE.MeshBasicMaterial;
  cheekBasicMat: THREE.MeshBasicMaterial;
  mouthBasicMat: THREE.MeshBasicMaterial;
}

let _sharedIntroAssets: SharedIntroAssets | null = null;
const _introBodyGeoCache = new Map<string, THREE.BufferGeometry>();

function getSharedIntroAssets(): SharedIntroAssets {
  if (!_sharedIntroAssets) {
    const softShadowTexture = createSoftShadowTexture();
    const mouthShapes = createMouthShapes();
    const classicSkin = getSkinById("classic-orange");

    _sharedIntroAssets = {
      floorGeo: new THREE.BoxGeometry(9.5, 0.2, 7.5),
      backWallGeo: new THREE.BoxGeometry(9.5, 5.2, 0.24),
      wainscotGeo: new THREE.BoxGeometry(9.2, 1.6, 0.14),
      sideWallGeo: new THREE.BoxGeometry(0.24, 5.2, 6.5),
      beamGeo: new THREE.BoxGeometry(9.2, 0.26, 0.28),
      plaqueFrameGeo: new THREE.BoxGeometry(0.42, 0.78, 0.05),
      plaquePaperGeo: new THREE.BoxGeometry(0.3, 0.62, 0.02),
      cordGeo: new THREE.CylinderGeometry(0.02, 0.02, 0.44, 6),
      lanternBodyGeo: new THREE.SphereGeometry(0.28, 12, 10),
      lanternCapTopGeo: new THREE.CylinderGeometry(0.14, 0.14, 0.07, 10),
      lanternCapBotGeo: new THREE.CylinderGeometry(0.12, 0.12, 0.07, 10),
      counterBaseGeo: new THREE.BoxGeometry(5.4, 0.82, 2.25),
      counterTopGeo: new THREE.BoxGeometry(5.62, 0.09, 2.42),
      potBodyGeo: new THREE.CylinderGeometry(0.42, 0.36, 0.48, 16),
      potBrothGeo: new THREE.CylinderGeometry(0.37, 0.37, 0.05, 16),
      jarBigGeo: new THREE.CylinderGeometry(0.14, 0.16, 0.36, 10),
      jarLidGeo: new THREE.CylinderGeometry(0.12, 0.12, 0.06, 10),
      jarSmallGeo: new THREE.CylinderGeometry(0.11, 0.11, 0.3, 10),
      steamerRingGeo: new THREE.CylinderGeometry(0.66, 0.64, 0.38, 22, 1, true),
      steamerFloorGeo: new THREE.CylinderGeometry(0.63, 0.63, 0.08, 22),
      steamerBandGeo: new THREE.TorusGeometry(0.66, 0.032, 8, 24),
      lidRimGeo: new THREE.CylinderGeometry(0.68, 0.69, 0.12, 22),
      lidDomeGeo: new THREE.CylinderGeometry(0.58, 0.68, 0.08, 22),
      lidHandleGeo: new THREE.TorusGeometry(0.14, 0.032, 8, 14, Math.PI),
      steamGeo: new THREE.SphereGeometry(1, 8, 6),
      shadowPlaneGeo: new THREE.PlaneGeometry(1.15, 1.15),
      unitSphereGeo: new THREE.SphereGeometry(1, 10, 8),
      sleepEyeGeo: new THREE.BoxGeometry(0.24, 0.045, 0.02),
      eyeSphereGeo: new THREE.SphereGeometry(0.135, 12, 10),
      catchlightGeo: new THREE.SphereGeometry(0.042, 8, 8),
      cheekGeo: new THREE.SphereGeometry(0.095, 10, 8),
      mouthGeo: new THREE.ShapeGeometry(mouthShapes.mouthShape),

      woodDarkMat: new THREE.MeshStandardMaterial({ color: "#5C3A21", roughness: 0.85 }),
      woodMidMat: new THREE.MeshStandardMaterial({ color: "#7C4D2B", roughness: 0.82 }),
      woodBeamMat: new THREE.MeshStandardMaterial({ color: "#4A2C17", roughness: 0.82 }),
      woodCounterMat: new THREE.MeshStandardMaterial({ color: "#9C6644", roughness: 0.78 }),
      woodCounterTopMat: new THREE.MeshStandardMaterial({ color: "#C89B6E", roughness: 0.72 }),
      wallCreamMat: new THREE.MeshStandardMaterial({ color: "#F3E5CE", roughness: 0.9 }),
      plaquePaperMat: new THREE.MeshStandardMaterial({ color: "#FAF3E3", roughness: 0.92 }),
      cordMat: new THREE.MeshStandardMaterial({ color: "#2D1A0E", roughness: 0.9 }),
      lanternRedMat: new THREE.MeshStandardMaterial({
        color: "#DC2626",
        emissive: "#EA580C",
        emissiveIntensity: 0.65,
        roughness: 0.65,
      }),
      goldMat: new THREE.MeshStandardMaterial({ color: "#F59E0B", roughness: 0.5 }),
      potClayMat: new THREE.MeshStandardMaterial({ color: "#9A3412", roughness: 0.78 }),
      brothMat: new THREE.MeshStandardMaterial({ color: "#F59E0B", roughness: 0.4 }),
      ceramicMat: new THREE.MeshStandardMaterial({ color: "#E7D8BE", roughness: 0.65 }),
      jarSpiceMat: new THREE.MeshStandardMaterial({ color: "#B45309", roughness: 0.7 }),
      bambooLightMat: new THREE.MeshStandardMaterial({
        color: "#D9A86C",
        roughness: 0.84,
        side: THREE.DoubleSide,
      }),
      bambooMidMat: new THREE.MeshStandardMaterial({ color: "#C89356", roughness: 0.84 }),
      bambooDarkMat: new THREE.MeshStandardMaterial({ color: "#A46F34", roughness: 0.82 }),
      steamMat: new THREE.MeshStandardMaterial({
        color: "#FFFBEB",
        emissive: "#FDE68A",
        emissiveIntensity: 0.35,
        transparent: true,
        opacity: 0.78,
        roughness: 0.95,
        depthWrite: false,
      }),
      shadowMat: new THREE.MeshBasicMaterial({
        map: softShadowTexture ?? undefined,
        color: "#241409",
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
      juroBodyStandardMat: new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.74,
        metalness: 0,
      }),
      juroBodyPhysicalMat: new THREE.MeshPhysicalMaterial({
        vertexColors: true,
        roughness: 0.72,
        metalness: 0,
        clearcoat: 0.05,
        clearcoatRoughness: 0.6,
      }),
      juroArmMat: new THREE.MeshStandardMaterial({
        color: classicSkin.midColor,
        roughness: 0.75,
      }),
      inkBasicMat: new THREE.MeshBasicMaterial({ color: "#241409" }),
      whiteBasicMat: new THREE.MeshBasicMaterial({ color: "#FFFFFF" }),
      cheekBasicMat: new THREE.MeshBasicMaterial({
        color: "#F48FA6",
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
      }),
      mouthBasicMat: new THREE.MeshBasicMaterial({
        color: "#241409",
        side: THREE.DoubleSide,
      }),
    };
  }
  return _sharedIntroAssets;
}

function getCachedIntroBodyGeo(
  centerColor: string,
  midColor: string,
  edgeColor: string,
  widthSegments: number,
  heightSegments: number
): THREE.BufferGeometry {
  const key = `${centerColor}|${midColor}|${edgeColor}|${widthSegments}|${heightSegments}`;
  const cached = _introBodyGeoCache.get(key);
  if (cached) return cached;
  const geo = buildJuroBodyGeometry({
    centerColor,
    midColor,
    edgeColor,
    hasHat: false,
    widthSegments,
    heightSegments,
  });
  _introBodyGeoCache.set(key, geo);
  return geo;
}

/**
 * Real-time 3D cinematic awakening sequence inside a warm lantern-lit Toko Pangsit kitchen:
 * rattling bamboo steamer -> dramatic lid pop & golden steam burst -> Juro rises & blinks awake ->
 * joyful hop onto the wooden counter & greeting wave -> seamless swoop to Lembah Juro.
 */
export const IntroCutsceneScene: React.FC<IntroCutsceneSceneProps> = ({
  introProgressRef,
  sphereSegments,
  usePhysicalMaterial,
  shadowsEnabled,
  isPaused = false,
  onComplete,
}) => {
  const { camera, size } = useThree();
  const elapsedRef = useRef(0);
  const completedRef = useRef(false);
  const firedSfxRef = useRef<Set<string>>(new Set());
  const prefersReducedMotionRef = useRef(false);

  const stageGroupRef = useRef<THREE.Group>(null);
  const steamerLidRef = useRef<THREE.Group>(null);
  const juroGroupRef = useRef<THREE.Group>(null);
  const sleepEyesRef = useRef<THREE.Group>(null);
  const openEyesRef = useRef<THREE.Group>(null);
  const mouthRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Mesh>(null);
  const rightArmRef = useRef<THREE.Mesh>(null);
  const steamInstRef = useRef<THREE.InstancedMesh>(null);
  const goldenGlowRef = useRef<THREE.PointLight>(null);
  const lanternLeftRef = useRef<THREE.Group>(null);
  const lanternMidRef = useRef<THREE.Group>(null);
  const lanternRightRef = useRef<THREE.Group>(null);
  const juroShadowRef = useRef<THREE.Mesh>(null);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    prefersReducedMotionRef.current = mq.matches;
    const onChange = (e: MediaQueryListEvent) => {
      prefersReducedMotionRef.current = e.matches;
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const steamSeeds = useMemo(() => createSteamSeeds(), []);
  const skinPalette = getSkinById("classic-orange");
  const assets = getSharedIntroAssets();
  const juroBodyGeo = getCachedIntroBodyGeo(
    skinPalette.centerColor,
    skinPalette.midColor,
    skinPalette.edgeColor,
    sphereSegments[0],
    sphereSegments[1]
  );

  const fireSfxOnce = (id: string, fn: () => void) => {
    if (firedSfxRef.current.has(id)) return;
    firedSfxRef.current.add(id);
    fn();
  };

  useFrame((state, delta) => {
    if (isPaused) return;
    const duration = prefersReducedMotionRef.current
      ? INTRO_REDUCED_DURATION_SEC
      : INTRO_DURATION_SEC;

    elapsedRef.current += Math.min(delta, 0.1);
    const p = Math.min(1, elapsedRef.current / duration);
    introProgressRef.current = p;

    const t = state.clock.elapsedTime;
    const anim = evaluatePangsitAwakening(p);

    // 1. Synchronized Web Audio SFX cues for each cinematic beat
    if (p >= 0.04) fireSfxOnce("kitchen-sizzle", () => soundEffects.playCookSizzle(0.45));
    if (p >= 0.12) fireSfxOnce("steamer-rattle-1", () => soundEffects.playBubble());
    if (p >= 0.21) fireSfxOnce("steamer-rattle-2", () => soundEffects.playBubble());
    if (p >= 0.28) fireSfxOnce("lid-pop", () => soundEffects.playPop());
    if (p >= 0.31) fireSfxOnce("steam-whoosh", () => soundEffects.playSplash());
    if (p >= 0.42) fireSfxOnce("juro-rise", () => soundEffects.playSquish());
    if (p >= 0.52) fireSfxOnce("juro-blink", () => soundEffects.playClick());
    if (p >= 0.70) fireSfxOnce("juro-hop", () => soundEffects.playHop());
    if (p >= 0.79) fireSfxOnce("juro-land", () => soundEffects.playPlop());
    if (p >= 0.82) fireSfxOnce("juro-greet", () => soundEffects.playHappy());

    // 2. Drive cinematic camera choreography
    const isPortrait = size.width / Math.max(1, size.height) < 0.85;
    const camPose = evaluateIntroCamera(p, isPortrait);
    camera.position.set(camPose.position[0], camPose.position[1], camPose.position[2]);
    camera.lookAt(camPose.lookAt[0], camPose.lookAt[1], camPose.lookAt[2]);

    // 3. Stage visibility fade-out during transition into Lembah Juro
    if (stageGroupRef.current) {
      stageGroupRef.current.visible = anim.stageVisibility > 0.02;
    }

    // 4. Gently swaying red paper lanterns
    if (lanternLeftRef.current) lanternLeftRef.current.rotation.z = Math.sin(t * 1.6) * 0.06;
    if (lanternMidRef.current) lanternMidRef.current.rotation.z = Math.sin(t * 1.45 + 1.2) * 0.05;
    if (lanternRightRef.current) lanternRightRef.current.rotation.z = Math.sin(t * 1.7 + 2.4) * 0.06;

    // 5. Bamboo steamer lid rattle -> dramatic pop & slide to the side
    if (steamerLidRef.current) {
      const rattleFreq = 26 + anim.lidWobble * 18;
      const rattleTilt = Math.sin(t * rattleFreq) * 0.095 * anim.lidWobble;
      const rattleLift = Math.abs(Math.sin(t * rattleFreq)) * 0.055 * anim.lidWobble;

      const popArcY = Math.sin(anim.lidOpen * Math.PI) * 0.82;
      const restX = THREE.MathUtils.lerp(0, -1.08, anim.lidOpen);
      const restY = THREE.MathUtils.lerp(1.24, 0.96, anim.lidOpen) + popArcY + rattleLift;
      const restZ = THREE.MathUtils.lerp(0.15, -0.05, anim.lidOpen);

      steamerLidRef.current.position.set(restX, restY, restZ);
      steamerLidRef.current.rotation.set(
        anim.lidOpen * 0.28,
        anim.lidOpen * 0.45,
        rattleTilt + anim.lidOpen * 0.42
      );
    }

    // 6. Warm golden awakening glow inside the steamer
    if (goldenGlowRef.current) {
      goldenGlowRef.current.intensity = 1.2 + anim.steamBurst * 3.8 + anim.greetEnergy * 1.1;
    }

    // 7. Rising soft-clay steam puffs & warm golden aroma motes (1 InstancedMesh draw call)
    if (steamInstRef.current) {
      for (let i = 0; i < steamSeeds.length; i++) {
        const s = steamSeeds[i];
        const cycle = (t * s.speed + s.phaseOffset) % 1;
        const burstBoost = s.isGoldenMote
          ? anim.steamBurst + anim.greetEnergy * 0.7
          : 0.45 + anim.steamBurst * 1.15;
        const radius = s.radial * (0.65 + cycle * (0.85 + anim.steamBurst * 0.7));
        const x = Math.cos(s.angle + t * 0.45) * radius;
        const z = 0.15 + Math.sin(s.angle + t * 0.45) * radius;
        const y = 1.12 + cycle * (1.35 + anim.steamBurst * 0.95);
        const fade = Math.sin(cycle * Math.PI) * Math.min(1, burstBoost);
        const scale = s.baseSize * (0.55 + cycle * 0.95) * fade;

        _dummy.position.set(x, y, z);
        _dummy.scale.setScalar(Math.max(0.001, scale));
        _dummy.updateMatrix();
        steamInstRef.current.setMatrixAt(i, _dummy.matrix);
      }
      steamInstRef.current.instanceMatrix.needsUpdate = true;
    }

    // 8. Animate Juro rising from steamer -> blinking awake -> hopping to counter -> waving
    if (juroGroupRef.current) {
      const baseScale = JURO_BASE_SCALE * 0.62;
      const inSteamerY = THREE.MathUtils.lerp(0.84, 1.32, anim.juroRise);
      const counterY = 1.14;
      const hopArcY = Math.sin(anim.hopProgress * Math.PI) * 0.85;
      const greetBounce = Math.abs(Math.sin(t * 7.5)) * 0.12 * anim.greetEnergy;

      const juroY = THREE.MathUtils.lerp(inSteamerY, counterY, anim.hopProgress) + hopArcY + greetBounce;
      const juroZ = THREE.MathUtils.lerp(0.15, 0.96, anim.hopProgress);

      const squashFactor =
        1 - anim.anticipationSquash * 0.22 + Math.sin(anim.hopProgress * Math.PI) * 0.16;
      const widthFactor = 1 / Math.sqrt(Math.max(0.65, squashFactor));
      const revealScale = Math.max(0.01, anim.juroRise);

      juroGroupRef.current.visible = anim.juroRise > 0.02;
      juroGroupRef.current.position.set(0, juroY, juroZ);
      juroGroupRef.current.scale.set(
        baseScale * revealScale * widthFactor,
        baseScale * revealScale * squashFactor,
        baseScale * revealScale * widthFactor
      );
      juroGroupRef.current.rotation.set(
        anim.anticipationSquash * 0.14,
        anim.lookAroundYaw,
        Math.sin(t * 7.5) * 0.08 * anim.greetEnergy
      );

      const eyesOpenNow = anim.eyeOpen > 0.45;
      if (sleepEyesRef.current) sleepEyesRef.current.visible = !eyesOpenNow;
      if (openEyesRef.current) {
        openEyesRef.current.visible = eyesOpenNow;
        const eyePop = Math.min(1, (anim.eyeOpen - 0.45) / 0.35);
        openEyesRef.current.scale.set(1, Math.max(0.15, eyePop), 1);
      }
      if (mouthRef.current) {
        mouthRef.current.visible = eyesOpenNow;
        const smileScale = 0.85 + anim.greetEnergy * 0.32;
        mouthRef.current.scale.set(smileScale, smileScale, 1);
      }

      if (leftArmRef.current && rightArmRef.current) {
        const wave = Math.sin(t * 12) * 0.38 * anim.greetEnergy;
        leftArmRef.current.position.y = -0.16 + anim.greetEnergy * 0.22 + wave * 0.25;
        rightArmRef.current.position.y = -0.16 + anim.greetEnergy * 0.22 - wave * 0.25;
      }

      if (juroShadowRef.current) {
        const shadowOpacity = anim.hopProgress * (1 - hopArcY * 0.55) * 0.55;
        juroShadowRef.current.visible = anim.hopProgress > 0.15;
        juroShadowRef.current.position.set(0, 0.875, juroZ);
        const s = 0.85 + (1 - hopArcY) * 0.25;
        juroShadowRef.current.scale.set(s, s, 1);
        const shadowMat = juroShadowRef.current.material as THREE.MeshBasicMaterial;
        shadowMat.opacity = Math.max(0, shadowOpacity);
      }
    }

    if (p >= 1 && !completedRef.current) {
      completedRef.current = true;
      onComplete?.();
    }
  });

  const sy = INTRO_SHOP_STAGE_ORIGIN.y;
  const juroBodyMat = usePhysicalMaterial
    ? assets.juroBodyPhysicalMat
    : assets.juroBodyStandardMat;

  return (
    <group
      ref={stageGroupRef}
      position={[INTRO_SHOP_STAGE_ORIGIN.x, sy, INTRO_SHOP_STAGE_ORIGIN.z]}
    >
      {/* Warm Cozy Toko Pangsit Interior Lighting */}
      <pointLight position={[0, 3.1, 1.4]} color="#FFE4B5" intensity={3.2} distance={12} />
      <pointLight
        ref={goldenGlowRef}
        position={[0, 1.45, 0.25]}
        color="#FBBF24"
        intensity={1.6}
        distance={5.5}
      />

      {/* Enclosed Warm Wood Kitchen Backdrop & Floor */}
      <mesh position={[0, 0, 0]} geometry={assets.floorGeo} material={assets.woodDarkMat} receiveShadow={shadowsEnabled} dispose={null} raycast={NOOP_RAYCAST} />
      <mesh position={[0, 2.4, -1.65]} geometry={assets.backWallGeo} material={assets.wallCreamMat} dispose={null} raycast={NOOP_RAYCAST} />
      <mesh position={[0, 0.85, -1.48]} geometry={assets.wainscotGeo} material={assets.woodMidMat} dispose={null} raycast={NOOP_RAYCAST} />
      <mesh position={[-4.6, 2.4, 1.2]} geometry={assets.sideWallGeo} material={assets.woodMidMat} dispose={null} raycast={NOOP_RAYCAST} />
      <mesh position={[4.6, 2.4, 1.2]} geometry={assets.sideWallGeo} material={assets.woodMidMat} dispose={null} raycast={NOOP_RAYCAST} />
      <mesh position={[0, 3.55, -0.35]} geometry={assets.beamGeo} material={assets.woodBeamMat} dispose={null} raycast={NOOP_RAYCAST} />

      {/* Hanging Wooden Menu Plaques on Back Wall */}
      {[-1.55, -0.95, 0.95, 1.55].map((px, idx) => (
        <group key={idx} position={[px, 2.38, -1.46]}>
          <mesh geometry={assets.plaqueFrameGeo} material={assets.woodMidMat} dispose={null} raycast={NOOP_RAYCAST} />
          <mesh position={[0, 0, 0.03]} geometry={assets.plaquePaperGeo} material={assets.plaquePaperMat} dispose={null} raycast={NOOP_RAYCAST} />
        </group>
      ))}

      {/* 3 Swaying Red Paper Lanterns */}
      {[
        { ref: lanternLeftRef, x: -1.85 },
        { ref: lanternMidRef, x: 0 },
        { ref: lanternRightRef, x: 1.85 },
      ].map((l, idx) => (
        <group key={idx} ref={l.ref} position={[l.x, 3.42, -0.35]}>
          <mesh position={[0, -0.22, 0]} geometry={assets.cordGeo} material={assets.cordMat} dispose={null} raycast={NOOP_RAYCAST} />
          <mesh position={[0, -0.62, 0]} scale={[1, 1.18, 1]} geometry={assets.lanternBodyGeo} material={assets.lanternRedMat} dispose={null} raycast={NOOP_RAYCAST} />
          <mesh position={[0, -0.32, 0]} geometry={assets.lanternCapTopGeo} material={assets.goldMat} dispose={null} raycast={NOOP_RAYCAST} />
          <mesh position={[0, -0.92, 0]} geometry={assets.lanternCapBotGeo} material={assets.goldMat} dispose={null} raycast={NOOP_RAYCAST} />
        </group>
      ))}

      {/* Main Toko Pangsit Wooden Counter */}
      <mesh position={[0, 0.42, 0.45]} geometry={assets.counterBaseGeo} material={assets.woodCounterMat} receiveShadow={shadowsEnabled} dispose={null} raycast={NOOP_RAYCAST} />
      <mesh position={[0, 0.82, 0.48]} geometry={assets.counterTopGeo} material={assets.woodCounterTopMat} receiveShadow={shadowsEnabled} dispose={null} raycast={NOOP_RAYCAST} />

      {/* Left Kitchen Prop: Steaming Clay Broth Pot */}
      <group position={[-1.78, 0.86, -0.05]}>
        <mesh position={[0, 0.24, 0]} geometry={assets.potBodyGeo} material={assets.potClayMat} dispose={null} raycast={NOOP_RAYCAST} />
        <mesh position={[0, 0.45, 0]} geometry={assets.potBrothGeo} material={assets.brothMat} dispose={null} raycast={NOOP_RAYCAST} />
      </group>

      {/* Right Kitchen Props: Ceramic Spice Jars */}
      <group position={[1.65, 0.86, 0.05]}>
        <mesh position={[0, 0.18, 0]} geometry={assets.jarBigGeo} material={assets.ceramicMat} dispose={null} raycast={NOOP_RAYCAST} />
        <mesh position={[0, 0.38, 0]} geometry={assets.jarLidGeo} material={assets.woodMidMat} dispose={null} raycast={NOOP_RAYCAST} />
        <mesh position={[0.42, 0.15, 0.18]} geometry={assets.jarSmallGeo} material={assets.jarSpiceMat} dispose={null} raycast={NOOP_RAYCAST} />
      </group>

      {/* Centerpiece Woven Bamboo Steamer Basket */}
      <group position={[0, 0.86, 0.15]}>
        <mesh position={[0, 0.19, 0]} geometry={assets.steamerRingGeo} material={assets.bambooLightMat} dispose={null} raycast={NOOP_RAYCAST} />
        <mesh position={[0, 0.05, 0]} geometry={assets.steamerFloorGeo} material={assets.bambooMidMat} dispose={null} raycast={NOOP_RAYCAST} />
        <mesh position={[0, 0.35, 0]} rotation={[Math.PI / 2, 0, 0]} geometry={assets.steamerBandGeo} material={assets.bambooDarkMat} dispose={null} raycast={NOOP_RAYCAST} />
        <mesh position={[0, 0.08, 0]} rotation={[Math.PI / 2, 0, 0]} geometry={assets.steamerBandGeo} material={assets.bambooDarkMat} dispose={null} raycast={NOOP_RAYCAST} />
      </group>

      {/* Animated Bamboo Steamer Lid */}
      <group ref={steamerLidRef} position={[0, 1.24, 0.15]}>
        <mesh position={[0, 0.06, 0]} geometry={assets.lidRimGeo} material={assets.bambooLightMat} dispose={null} raycast={NOOP_RAYCAST} />
        <mesh position={[0, 0.14, 0]} geometry={assets.lidDomeGeo} material={assets.bambooMidMat} dispose={null} raycast={NOOP_RAYCAST} />
        <mesh position={[0, 0.21, 0]} rotation={[0, 0, Math.PI / 2]} geometry={assets.lidHandleGeo} material={assets.bambooDarkMat} dispose={null} raycast={NOOP_RAYCAST} />
      </group>

      {/* Instanced Steam Puffs & Golden Aroma Motes */}
      <instancedMesh
        ref={steamInstRef}
        args={[assets.steamGeo, assets.steamMat, STEAM_COUNT]}
        dispose={null}
        frustumCulled={false}
        raycast={NOOP_RAYCAST}
      />

      {/* Soft Contact Shadow for Juro on the Wooden Counter */}
      <mesh
        ref={juroShadowRef}
        position={[0, 0.875, 0.96]}
        rotation={[-Math.PI / 2, 0, 0]}
        geometry={assets.shadowPlaneGeo}
        material={assets.shadowMat}
        visible={false}
        dispose={null}
        raycast={NOOP_RAYCAST}
      />

      {/* Juro Si Pangsit Character Awakening */}
      <group ref={juroGroupRef} position={[0, 0.86, 0.15]} visible={false}>
        <mesh
          geometry={juroBodyGeo}
          material={juroBodyMat}
          dispose={null}
          castShadow={shadowsEnabled}
          raycast={NOOP_RAYCAST}
        />

        {/* Little Dumpling Arms */}
        <mesh
          ref={leftArmRef}
          position={[-1.02, -0.16, 0.12]}
          scale={[0.22, 0.18, 0.2]}
          geometry={assets.unitSphereGeo}
          material={assets.juroArmMat}
          dispose={null}
          raycast={NOOP_RAYCAST}
        />
        <mesh
          ref={rightArmRef}
          position={[1.02, -0.16, 0.12]}
          scale={[0.22, 0.18, 0.2]}
          geometry={assets.unitSphereGeo}
          material={assets.juroArmMat}
          dispose={null}
          raycast={NOOP_RAYCAST}
        />

        {/* Peaceful Closed Eyes */}
        <group ref={sleepEyesRef} position={[0, 0.02, 1.07]}>
          <mesh position={[-0.36, 0, 0]} rotation={[0, 0, -0.08]} geometry={assets.sleepEyeGeo} material={assets.inkBasicMat} dispose={null} raycast={NOOP_RAYCAST} />
          <mesh position={[0.36, 0, 0]} rotation={[0, 0, 0.08]} geometry={assets.sleepEyeGeo} material={assets.inkBasicMat} dispose={null} raycast={NOOP_RAYCAST} />
        </group>

        {/* Sparkling Open Eyes */}
        <group ref={openEyesRef} position={[0, 0.03, 1.06]} visible={false}>
          <group position={[-0.38, 0, 0]}>
            <mesh scale={[1, 1.12, 0.55]} geometry={assets.eyeSphereGeo} material={assets.inkBasicMat} dispose={null} raycast={NOOP_RAYCAST} />
            <mesh position={[0.035, 0.045, 0.065]} geometry={assets.catchlightGeo} material={assets.whiteBasicMat} dispose={null} raycast={NOOP_RAYCAST} />
          </group>
          <group position={[0.38, 0, 0]}>
            <mesh scale={[1, 1.12, 0.55]} geometry={assets.eyeSphereGeo} material={assets.inkBasicMat} dispose={null} raycast={NOOP_RAYCAST} />
            <mesh position={[0.035, 0.045, 0.065]} geometry={assets.catchlightGeo} material={assets.whiteBasicMat} dispose={null} raycast={NOOP_RAYCAST} />
          </group>
        </group>

        {/* Rosy Dumpling Cheeks */}
        <mesh position={[-0.52, -0.1, 0.94]} rotation={[0.12, -0.45, 0]} scale={[1.3, 0.8, 0.25]} geometry={assets.cheekGeo} material={assets.cheekBasicMat} dispose={null} raycast={NOOP_RAYCAST} />
        <mesh position={[0.52, -0.1, 0.94]} rotation={[0.12, 0.45, 0]} scale={[1.3, 0.8, 0.25]} geometry={assets.cheekGeo} material={assets.cheekBasicMat} dispose={null} raycast={NOOP_RAYCAST} />

        {/* Cute Awakening Smile */}
        <group ref={mouthRef} position={[0, -0.06, 1.078]} visible={false}>
          <mesh geometry={assets.mouthGeo} material={assets.mouthBasicMat} dispose={null} raycast={NOOP_RAYCAST} />
        </group>
      </group>
    </group>
  );
};
