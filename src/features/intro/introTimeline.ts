import * as THREE from "three";
import {
  RAIN_TIME_PALETTES,
  WEATHER_PALETTES,
  type WeatherPalette,
} from "../../components/pet/viewport/viewportConstants";

export const INTRO_DURATION_SEC = 11.5;
export const INTRO_REDUCED_DURATION_SEC = 4.2;

export const INTRO_POND_ORIGIN = { x: 9.5, y: -0.28, z: 9.5 } as const;
export const INTRO_CENTER_TARGET = { x: 0, z: 0.2 } as const;
export const INTRO_SHOP_STAGE_ORIGIN = { x: 0, y: 26, z: 0 } as const;

export interface CelestialArcState {
  dayPhase: number;
  sunPos: [number, number, number];
  moonPos: [number, number, number];
  sunOpacity: number;
  moonOpacity: number;
  starOpacity: number;
  lightDirPos: [number, number, number];
}

export interface TimeLapseAtmosphere {
  celestial: CelestialArcState;
  sky: string;
  fogDensity: number;
  sunColor: string;
  sunIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  fillIntensity: number;
  isNight: boolean;
  isRaining: boolean;
  rainIntensity: number;
  cloudSpeedMultiplier: number;
}

export interface IntroCameraPose {
  position: [number, number, number];
  lookAt: [number, number, number];
}

export interface SlimeFormationState {
  pondRippleProgress: number;
  coalesceProgress: number;
  morphProgress: number;
  faceReveal: number;
  welcomeHopY: number;
}

export interface PangsitAwakeningState {
  /** Rattling intensity of the bamboo steamer lid before opening (0..1) */
  lidWobble: number;
  /** Progress of lid popping open and resting beside the steamer (0..1) */
  lidOpen: number;
  /** Burst of golden steam puffs when the lid pops open (0..1) */
  steamBurst: number;
  /** Juro rising gracefully from inside the bamboo steamer (0..1) */
  juroRise: number;
  /** Blinking awake reveal from closed eyes to wide sparkly eyes (0..1) */
  eyeOpen: number;
  /** Curious head turn yaw (radians) while looking around Toko Pangsit */
  lookAroundYaw: number;
  /** Anticipation squash before leaping out of the steamer (0..1) */
  anticipationSquash: number;
  /** Parabolic hop progress from steamer to wooden counter (0..1) */
  hopProgress: number;
  /** Joyful arm wave & greeting energy on the counter (0..1) */
  greetEnergy: number;
  /** Visibility of the elevated Toko Pangsit set before transitioning to the valley (1..0) */
  stageVisibility: number;
}

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

const _cA = new THREE.Color();
const _cB = new THREE.Color();
const _cOut = new THREE.Color();

function lerpHex(hexA: string, hexB: string, t: number): string {
  _cA.set(hexA);
  _cB.set(hexB);
  _cOut.lerpColors(_cA, _cB, clamp01(t));
  return `#${_cOut.getHexString()}`;
}

function lerpNumber(a: number, b: number, t: number): number {
  return a + (b - a) * clamp01(t);
}

function blendPalettes(a: WeatherPalette, b: WeatherPalette, t: number): WeatherPalette {
  const k = clamp01(t);
  return {
    sky: lerpHex(a.sky, b.sky, k),
    fogDensity: lerpNumber(a.fogDensity, b.fogDensity, k),
    sunColor: lerpHex(a.sunColor, b.sunColor, k),
    sunIntensity: lerpNumber(a.sunIntensity, b.sunIntensity, k),
    hemiSky: lerpHex(a.hemiSky, b.hemiSky, k),
    hemiGround: lerpHex(a.hemiGround, b.hemiGround, k),
    hemiIntensity: lerpNumber(a.hemiIntensity, b.hemiIntensity, k),
    fillIntensity: lerpNumber(a.fillIntensity, b.fillIntensity, k),
    isNight: k < 0.5 ? a.isNight : b.isNight,
  };
}

/**
 * Evaluates sun and moon coordinates moving East (+X) -> Zenith (+Y) -> West (-X)
 * across the horizon sky dome for a continuous dayPhase in [0, 1).
 */
export function evaluateCelestialArc(dayPhase: number): CelestialArcState {
  const phase = ((dayPhase % 1) + 1) % 1;
  const sunTheta = phase * Math.PI * 2;
  const moonTheta = sunTheta + Math.PI;

  const arcRadiusX = 28;
  const arcHeightY = 16.5;
  const arcBaseY = 1.6;
  const skyZ = -25;

  const sunX = Math.cos(sunTheta) * arcRadiusX;
  const sunY = Math.sin(sunTheta) * arcHeightY + arcBaseY;

  const moonX = Math.cos(moonTheta) * arcRadiusX;
  const moonY = Math.sin(moonTheta) * arcHeightY + arcBaseY;

  const sunOpacity = smoothstep(-1.5, 4.0, sunY);
  const moonOpacity = smoothstep(-1.5, 4.0, moonY);
  const starOpacity = 1 - smoothstep(-2.0, 4.2, sunY);

  // Keep directional light above horizon plane for crisp shadow & shading coverage
  const activeSun = sunY >= moonY;
  const rawX = activeSun ? sunX : moonX;
  const rawY = Math.max(8, activeSun ? sunY * 1.45 : moonY * 1.35);

  return {
    dayPhase: phase,
    sunPos: [sunX, sunY, skyZ],
    moonPos: [moonX, moonY, skyZ - 1.5],
    sunOpacity,
    moonOpacity,
    starOpacity,
    lightDirPos: [rawX * 0.72, rawY, 13],
  };
}

/**
 * Computes smoothly interpolated sky, fog, directional lighting, and fast weather cycles
 * across the 11.5-second intro time-lapse montage.
 */
export function evaluateTimeLapseAtmosphere(progress: number): TimeLapseAtmosphere {
  const p = clamp01(progress);
  // 2.16 cycles starting at sunrise (0.04) -> passes 2 full day/night cycles, settling at bright morning-day (0.20)
  const dayPhase = (0.04 + p * 2.16) % 1;
  const celestial = evaluateCelestialArc(dayPhase);

  // Map dayPhase to seamless palette loop:
  // 0.00 (sunrise/pagi) -> 0.25 (noon/cerah) -> 0.50 (sunset/senja) -> 0.75 (midnight/malam) -> 1.00 (sunrise/pagi)
  let basePalette: WeatherPalette;
  if (dayPhase < 0.25) {
    basePalette = blendPalettes(WEATHER_PALETTES.pagi, WEATHER_PALETTES.cerah, dayPhase / 0.25);
  } else if (dayPhase < 0.5) {
    basePalette = blendPalettes(
      WEATHER_PALETTES.cerah,
      WEATHER_PALETTES.senja,
      (dayPhase - 0.25) / 0.25
    );
  } else if (dayPhase < 0.75) {
    basePalette = blendPalettes(
      WEATHER_PALETTES.senja,
      WEATHER_PALETTES.malam,
      (dayPhase - 0.5) / 0.25
    );
  } else {
    basePalette = blendPalettes(
      WEATHER_PALETTES.malam,
      WEATHER_PALETTES.pagi,
      (dayPhase - 0.75) / 0.25
    );
  }

  // Brief rain shower burst during the mid time-lapse cycle before clearing up as Juro forms
  const rainUp = smoothstep(0.42, 0.48, p);
  const rainDown = 1 - smoothstep(0.61, 0.68, p);
  const rainIntensity = rainUp * rainDown;

  let rainPalette: WeatherPalette;
  if (dayPhase < 0.25) {
    rainPalette = blendPalettes(RAIN_TIME_PALETTES.pagi, RAIN_TIME_PALETTES.cerah, dayPhase / 0.25);
  } else if (dayPhase < 0.5) {
    rainPalette = blendPalettes(
      RAIN_TIME_PALETTES.cerah,
      RAIN_TIME_PALETTES.senja,
      (dayPhase - 0.25) / 0.25
    );
  } else if (dayPhase < 0.75) {
    rainPalette = blendPalettes(
      RAIN_TIME_PALETTES.senja,
      RAIN_TIME_PALETTES.malam,
      (dayPhase - 0.5) / 0.25
    );
  } else {
    rainPalette = blendPalettes(
      RAIN_TIME_PALETTES.malam,
      RAIN_TIME_PALETTES.pagi,
      (dayPhase - 0.75) / 0.25
    );
  }

  const finalPalette =
    rainIntensity > 0.001 ? blendPalettes(basePalette, rainPalette, rainIntensity) : basePalette;

  const isNight = celestial.sunPos[1] < 0.5;
  const cloudSpeedMultiplier = 1 + 7.5 * (1 - smoothstep(0.84, 1.0, p));

  return {
    celestial,
    sky: finalPalette.sky,
    fogDensity: finalPalette.fogDensity,
    sunColor: finalPalette.sunColor,
    sunIntensity: finalPalette.sunIntensity,
    hemiSky: finalPalette.hemiSky,
    hemiGround: finalPalette.hemiGround,
    hemiIntensity: finalPalette.hemiIntensity,
    fillIntensity: finalPalette.fillIntensity,
    isNight,
    isRaining: rainIntensity > 0.15,
    rainIntensity,
    cloudSpeedMultiplier,
  };
}

/**
 * Matches ResponsiveCamera's exact default gameplay camera coordinates so the intro
 * transitions cleanly into gameplay without a camera pop.
 */
export function getGameplayCameraLanding(isPortrait = false): IntroCameraPose {
  const camOffsetX = isPortrait ? 10.5 : 9.5;
  const camOffsetY = isPortrait ? 12.8 : 11.2;
  const camOffsetZ = isPortrait ? 10.5 : 9.5;
  const focusX = INTRO_CENTER_TARGET.x;
  const focusY = 1.02;
  const focusZ = INTRO_CENTER_TARGET.z;

  return {
    position: [focusX + camOffsetX, focusY + camOffsetY, focusZ + camOffsetZ],
    lookAt: [focusX, focusY, focusZ],
  };
}

function catmullRom1D(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

function sampleSpline3(
  points: ReadonlyArray<readonly [number, number, number]>,
  tNorm: number
): [number, number, number] {
  const p = clamp01(tNorm);
  if (p <= 0) return [points[0][0], points[0][1], points[0][2]];
  if (p >= 1) {
    const last = points[points.length - 1];
    return [last[0], last[1], last[2]];
  }

  const segCount = points.length - 1;
  const scaled = p * segCount;
  const idx = Math.min(segCount - 1, Math.floor(scaled));
  const localT = scaled - idx;

  const p0 = points[Math.max(0, idx - 1)];
  const p1 = points[idx];
  const p2 = points[Math.min(segCount, idx + 1)];
  const p3 = points[Math.min(segCount, idx + 2)];

  return [
    catmullRom1D(p0[0], p1[0], p2[0], p3[0], localT),
    catmullRom1D(p0[1], p1[1], p2[1], p3[1], localT),
    catmullRom1D(p0[2], p1[2], p2[2], p3[2], localT),
  ];
}

/**
 * Evaluates the cinematic camera trajectory inside the lantern-lit Toko Pangsit kitchen
 * (steamer push-in -> lid pop orbit -> Juro awakening close-up -> hero hop -> valley landing).
 */
export function evaluateIntroCamera(progress: number, isPortrait = false): IntroCameraPose {
  const p = clamp01(progress);
  const landing = getGameplayCameraLanding(isPortrait);
  if (p >= 1) return landing;
  const sy = INTRO_SHOP_STAGE_ORIGIN.y;
  const zBoost = isPortrait ? 1.15 : 0;

  // Phase 1..4 (0.00 -> 0.86): Inside the cozy Toko Pangsit kitchen stage
  if (p < 0.86) {
    const localP = clamp01(p / 0.86);
    const posWaypoints: ReadonlyArray<readonly [number, number, number]> = [
      [-1.85, sy + 2.05, 4.6 + zBoost], // 1. Dramatic warm establishing push-in
      [-0.55, sy + 1.82, 3.35 + zBoost], // 2. Tight on rattling bamboo steamer
      [1.35, sy + 2.25, 3.05 + zBoost], // 3. Arc right as lid pops & steam bursts
      [0.45, sy + 1.72, 2.55 + zBoost], // 4. Intimate close-up as Juro blinks awake
      [-0.35, sy + 1.85, 3.45 + zBoost], // 5. Hero framing as Juro hops onto counter & waves
    ];

    const lookWaypoints: ReadonlyArray<readonly [number, number, number]> = [
      [0, sy + 1.12, 0.1],
      [0, sy + 1.18, 0.15],
      [0, sy + 1.32, 0.25],
      [0, sy + 1.38, 0.35],
      [0, sy + 1.24, 0.95],
    ];

    const eased = smoothstep(0, 1, localP * 0.94 + Math.pow(localP, 1.15) * 0.06);
    return {
      position: sampleSpline3(posWaypoints, eased),
      lookAt: sampleSpline3(lookWaypoints, eased),
    };
  }

  // Phase 5 (0.86 -> 1.00): Seamless cinematic swoop down to exact Lembah Juro landing pose
  const exitT = smoothstep(0.86, 1.0, p);
  const exitStartPos: [number, number, number] = [-0.35, sy + 1.85, 3.45 + zBoost];
  const exitStartLook: [number, number, number] = [0, sy + 1.24, 0.95];

  return {
    position: [
      lerpNumber(exitStartPos[0], landing.position[0], exitT),
      lerpNumber(exitStartPos[1], landing.position[1], exitT),
      lerpNumber(exitStartPos[2], landing.position[2], exitT),
    ],
    lookAt: [
      lerpNumber(exitStartLook[0], landing.lookAt[0], exitT),
      lerpNumber(exitStartLook[1], landing.lookAt[1], exitT),
      lerpNumber(exitStartLook[2], landing.lookAt[2], exitT),
    ],
  };
}

/**
 * Evaluates all animated milestones for Juro's Toko Pangsit bamboo-steamer awakening cutscene.
 */
export function evaluatePangsitAwakening(progress: number): PangsitAwakeningState {
  const p = clamp01(progress);

  const lidWobble =
    smoothstep(0.05, 0.26, p) * (1 - smoothstep(0.27, 0.31, p));
  const lidOpen = smoothstep(0.27, 0.42, p);
  const steamBurst =
    smoothstep(0.26, 0.34, p) * (1 - smoothstep(0.46, 0.62, p));
  const juroRise = smoothstep(0.34, 0.52, p);
  const eyeOpen = smoothstep(0.49, 0.60, p);

  let lookAroundYaw = 0;
  if (p > 0.56 && p < 0.70) {
    const u = (p - 0.56) / 0.14;
    lookAroundYaw = Math.sin(u * Math.PI * 2) * 0.34;
  }

  const anticipationSquash =
    smoothstep(0.66, 0.70, p) * (1 - smoothstep(0.70, 0.73, p));
  const hopProgress = smoothstep(0.70, 0.80, p);
  const greetEnergy =
    smoothstep(0.79, 0.83, p) * (1 - smoothstep(0.90, 0.96, p));
  const stageVisibility = 1 - smoothstep(0.86, 0.95, p);

  return {
    lidWobble,
    lidOpen,
    steamBurst,
    juroRise,
    eyeOpen,
    lookAroundYaw,
    anticipationSquash,
    hopProgress,
    greetEnergy,
    stageVisibility,
  };
}

/**
 * Evaluates slime emergence, droplet travel, body morphing, face reveal, and welcome hop.
 */
export function evaluateSlimeFormation(progress: number): SlimeFormationState {
  const p = clamp01(progress);
  const pondRippleProgress = smoothstep(0.0, 0.36, p);
  const coalesceProgress = smoothstep(0.06, 0.80, p);
  const morphProgress = smoothstep(0.58, 0.90, p);
  const faceReveal = smoothstep(0.80, 0.93, p);

  let welcomeHopY = 0;
  if (p > 0.88 && p < 0.99) {
    const hopPhase = (p - 0.88) / 0.11;
    welcomeHopY = Math.sin(hopPhase * Math.PI) * 0.42;
  }

  return {
    pondRippleProgress,
    coalesceProgress,
    morphProgress,
    faceReveal,
    welcomeHopY,
  };
}
