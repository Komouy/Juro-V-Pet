import React, { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

import type { NormalizedWeather } from "../../../types/ui";
import { NOOP_RAYCAST } from "./worldBuilderTypes";

export interface StorybookSkyProps {
  weather: NormalizedWeather;
  isNight: boolean;
  isRaining?: boolean;
  isPaused?: boolean;
  cloudSegments?: [number, number];
  introActive?: boolean;
  introProgressRef?: React.RefObject<number>;
}

type SkyPresetKey = "pagi" | "cerah" | "senja" | "malam" | "hujan" | "salju";

interface SkyPreset {
  zenith: string;
  mid: string;
  horizon: string;
  nadir: string;
  cloudColor: string;
  cloudShade: string;
  cloudAmount: number;
  sunDir: [number, number, number];
  sunColor: string;
  sunIntensity: number;
  starIntensity: number;
  isMoon: number;
}

const SKY_PRESETS: Record<SkyPresetKey, SkyPreset> = {
  pagi: {
    zenith: "#6BB7E8",
    mid: "#B6DCF5",
    horizon: "#FFE2BA",
    nadir: "#E7C5A8",
    cloudColor: "#FFF9EE",
    cloudShade: "#F3D3B8",
    cloudAmount: 0.44,
    sunDir: [0.62, 0.28, -0.73],
    sunColor: "#FFF0C2",
    sunIntensity: 1.0,
    starIntensity: 0.0,
    isMoon: 0.0,
  },
  cerah: {
    zenith: "#3B95E0",
    mid: "#87C8F5",
    horizon: "#E4F3FF",
    nadir: "#B8DCEF",
    cloudColor: "#FFFFFF",
    cloudShade: "#CFE4F5",
    cloudAmount: 0.46,
    sunDir: [0.42, 0.56, -0.71],
    sunColor: "#FFF9DC",
    sunIntensity: 1.0,
    starIntensity: 0.0,
    isMoon: 0.0,
  },
  senja: {
    zenith: "#5D578F",
    mid: "#C97D8A",
    horizon: "#FFB573",
    nadir: "#8E5D6D",
    cloudColor: "#FFE0B5",
    cloudShade: "#B06678",
    cloudAmount: 0.48,
    sunDir: [-0.55, 0.20, -0.81],
    sunColor: "#FFD285",
    sunIntensity: 1.05,
    starIntensity: 0.18,
    isMoon: 0.0,
  },
  malam: {
    zenith: "#0E1630",
    mid: "#1C2952",
    horizon: "#2E3F6B",
    nadir: "#151F3A",
    cloudColor: "#3D4E78",
    cloudShade: "#1D2847",
    cloudAmount: 0.26,
    sunDir: [-0.46, 0.36, -0.81],
    sunColor: "#FFFCEB",
    sunIntensity: 0.95,
    starIntensity: 1.0,
    isMoon: 1.0,
  },
  hujan: {
    zenith: "#56687D",
    mid: "#788B9F",
    horizon: "#A8B7C6",
    nadir: "#6E7F91",
    cloudColor: "#BDCAD6",
    cloudShade: "#6E8094",
    cloudAmount: 0.72,
    sunDir: [0.3, 0.45, -0.84],
    sunColor: "#DCE5EE",
    sunIntensity: 0.18,
    starIntensity: 0.0,
    isMoon: 0.0,
  },
  salju: {
    zenith: "#8DB7D8",
    mid: "#C4DDF0",
    horizon: "#EEF5FA",
    nadir: "#CBDCE8",
    cloudColor: "#FFFFFF",
    cloudShade: "#D2E2EE",
    cloudAmount: 0.56,
    sunDir: [0.38, 0.38, -0.84],
    sunColor: "#FFFDF5",
    sunIntensity: 0.65,
    starIntensity: 0.0,
    isMoon: 0.0,
  },
};

const VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;

  uniform float uTime;
  uniform vec3 uZenith;
  uniform vec3 uMid;
  uniform vec3 uHorizon;
  uniform vec3 uNadir;
  uniform vec3 uCloudColor;
  uniform vec3 uCloudShade;
  uniform float uCloudAmount;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform float uSunIntensity;
  uniform float uStarIntensity;
  uniform float uIsMoon;

  varying vec3 vWorldDir;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float valueNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbmClouds(vec2 p) {
    float v = 0.0;
    float a = 0.55;
    for (int i = 0; i < 3; i++) {
      v += a * valueNoise(p);
      p = p * 2.07 + vec2(13.1, 7.7);
      a *= 0.48;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float h = dir.y;

    // 1. Razor-sharp multi-stop sky & nadir gradient (no open bottom void)
    vec3 skyCol;
    if (h >= 0.0) {
      float tMid = smoothstep(0.0, 0.28, h);
      float tTop = smoothstep(0.22, 0.82, h);
      skyCol = mix(uHorizon, uMid, tMid);
      skyCol = mix(skyCol, uZenith, tTop);
    } else {
      float tDown = smoothstep(0.0, -0.45, h);
      skyCol = mix(uHorizon, uNadir, tDown);
    }

    // 2. Crisp Sun / Moon disk & soft radial halo
    if (uSunIntensity > 0.01) {
      vec3 sDir = normalize(uSunDir);
      float sunDot = max(dot(dir, sDir), 0.0);
      float diskRadius = mix(0.9965, 0.9978, uIsMoon);
      float disk = smoothstep(diskRadius - 0.0012, diskRadius, sunDot);
      float halo = pow(sunDot, mix(14.0, 26.0, uIsMoon)) * (0.34 * uSunIntensity);
      float wideGlow = pow(sunDot, 4.0) * (0.14 * uSunIntensity * (1.0 - uIsMoon * 0.65));
      skyCol += uSunColor * (halo + wideGlow);
      skyCol = mix(skyCol, uSunColor, disk * clamp(uSunIntensity, 0.0, 1.0));
    }

    // 3. Razor-sharp twinkling procedural stars (night & twilight)
    if (uStarIntensity > 0.01 && h > 0.04) {
      vec2 starUv = vec2(atan(dir.z, dir.x) * 28.0, asin(clamp(h, -1.0, 1.0)) * 56.0);
      vec2 cell = floor(starUv);
      vec2 local = fract(starUv) - 0.5;
      float rnd = hash21(cell);
      if (rnd > 0.945) {
        vec2 offset = vec2(hash21(cell + 19.3) - 0.5, hash21(cell + 71.7) - 0.5) * 0.52;
        float dist = length(local - offset);
        float starSize = mix(0.07, 0.14, fract(rnd * 37.0));
        float star = smoothstep(starSize, 0.0, dist);
        float twinkle = 0.68 + 0.32 * sin(uTime * (1.8 + fract(rnd * 13.0) * 2.5) + rnd * 62.0);
        float horizonFade = smoothstep(0.04, 0.22, h);
        vec3 starTint = mix(vec3(0.92, 0.96, 1.0), vec3(1.0, 0.95, 0.78), fract(rnd * 17.0));
        skyCol += starTint * star * twinkle * horizonFade * uStarIntensity * 0.95;
      }
    }

    // 4. Soft painterly drifting storybook clouds on upper dome
    if (h > 0.02 && uCloudAmount > 0.01) {
      vec2 cloudUv = dir.xz / (h + 0.28);
      cloudUv = cloudUv * 1.15 + vec2(uTime * 0.014, uTime * 0.004);
      float n = fbmClouds(cloudUv);
      float threshold = 1.0 - uCloudAmount;
      float cloudMask = smoothstep(threshold, threshold + 0.24, n);
      float horizonFade = smoothstep(0.02, 0.16, h) * (1.0 - smoothstep(0.75, 0.98, h) * 0.35);
      float shadeFactor = smoothstep(threshold, threshold + 0.35, n);
      vec3 cloudCol = mix(uCloudShade, uCloudColor, shadeFactor);
      skyCol = mix(skyCol, cloudCol, cloudMask * horizonFade * 0.88);
    }

    gl_FragColor = vec4(skyCol, 1.0);
  }
`;

let _sharedDomeGeo: THREE.SphereGeometry | null = null;
let _sharedDomeMat: THREE.ShaderMaterial | null = null;

function getSharedDomeGeometry(): THREE.SphereGeometry {
  if (!_sharedDomeGeo) {
    // Closed full sphere so there is never an open/empty bottom edge beneath the island
    _sharedDomeGeo = new THREE.SphereGeometry(85, 24, 16);
  }
  return _sharedDomeGeo;
}

function getSharedDomeMaterial(): THREE.ShaderMaterial {
  if (!_sharedDomeMat) {
    const init = SKY_PRESETS.cerah;
    _sharedDomeMat = new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      toneMapped: false,
      uniforms: {
        uTime: { value: 0 },
        uZenith: { value: new THREE.Color(init.zenith) },
        uMid: { value: new THREE.Color(init.mid) },
        uHorizon: { value: new THREE.Color(init.horizon) },
        uNadir: { value: new THREE.Color(init.nadir) },
        uCloudColor: { value: new THREE.Color(init.cloudColor) },
        uCloudShade: { value: new THREE.Color(init.cloudShade) },
        uCloudAmount: { value: init.cloudAmount },
        uSunDir: { value: new THREE.Vector3(...init.sunDir).normalize() },
        uSunColor: { value: new THREE.Color(init.sunColor) },
        uSunIntensity: { value: init.sunIntensity },
        uStarIntensity: { value: init.starIntensity },
        uIsMoon: { value: init.isMoon },
      },
    });
  }
  return _sharedDomeMat;
}

function resolveSkyPresetKey(
  weather: NormalizedWeather,
  isNight: boolean,
  isRaining: boolean
): SkyPresetKey {
  if (weather === "salju") return "salju";
  if (isRaining || weather === "hujan") return "hujan";
  if (isNight || weather === "malam") return "malam";
  if (weather === "senja") return "senja";
  if (weather === "pagi") return "pagi";
  return "cerah";
}

/**
 * 1-draw-call procedural storybook skydome:
 * - Mathematically infinite resolution (zero pixelation on any screen size)
 * - Closed full sphere (no empty bottom void beneath the diorama island)
 * - Zero image textures in RAM/bundle & zero alpha overdraw
 */
export const StorybookSky: React.FC<StorybookSkyProps> = React.memo(({
  weather,
  isNight,
  isRaining = false,
  isPaused = false,
  introActive = false,
}) => {
  const presetKey = resolveSkyPresetKey(weather, isNight, isRaining);
  const domeGeo = useMemo(() => getSharedDomeGeometry(), []);
  const domeMat = useMemo(() => getSharedDomeMaterial(), []);
  const timeRef = useRef(0);

  useEffect(() => {
    const p = SKY_PRESETS[presetKey];
    const u = domeMat.uniforms;
    (u.uZenith.value as THREE.Color).set(p.zenith);
    (u.uMid.value as THREE.Color).set(p.mid);
    (u.uHorizon.value as THREE.Color).set(p.horizon);
    (u.uNadir.value as THREE.Color).set(p.nadir);
    (u.uCloudColor.value as THREE.Color).set(p.cloudColor);
    (u.uCloudShade.value as THREE.Color).set(p.cloudShade);
    u.uCloudAmount.value = p.cloudAmount;
    (u.uSunDir.value as THREE.Vector3).set(p.sunDir[0], p.sunDir[1], p.sunDir[2]).normalize();
    (u.uSunColor.value as THREE.Color).set(p.sunColor);
    u.uSunIntensity.value = p.sunIntensity;
    u.uStarIntensity.value = p.starIntensity;
    u.uIsMoon.value = p.isMoon;
  }, [domeMat, presetKey]);

  useFrame((_, delta) => {
    if (isPaused) return;
    const dt = Math.min(delta, 0.05);
    timeRef.current += dt * (introActive ? 2.5 : 1.0);
    domeMat.uniforms.uTime.value = timeRef.current;
  });

  return (
    <mesh
      name="StorybookSky"
      geometry={domeGeo}
      material={domeMat}
      raycast={NOOP_RAYCAST}
      dispose={null}
      renderOrder={-10}
    />
  );
});
