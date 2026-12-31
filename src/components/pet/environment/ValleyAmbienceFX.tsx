import React, { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { GraphicsTier } from "../../../engine/world/graphicsProfile";

export interface ValleyAmbienceFXProps {
  tier: GraphicsTier;
  isSnowing: boolean;
  isNight: boolean;
  isRaining: boolean;
  isPaused?: boolean;
}

function seededRandom(seedStart: number): () => number {
  let seed = seedStart;
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

interface SnowParticleCache {
  geometry: THREE.BufferGeometry;
  positions: Float32Array;
  speeds: Float32Array;
  drifts: Float32Array;
}

interface FireflyParticleCache {
  geometry: THREE.BufferGeometry;
  positions: Float32Array;
  baseY: Float32Array;
  phases: Float32Array;
}

const _snowCache = new Map<number, SnowParticleCache>();
const _fireflyCache = new Map<number, FireflyParticleCache>();

function getCachedSnowData(snowCount: number): SnowParticleCache {
  const existing = _snowCache.get(snowCount);
  if (existing) return existing;
  const rnd = seededRandom(42071);
  const positions = new Float32Array(snowCount * 3);
  const speeds = new Float32Array(snowCount);
  const drifts = new Float32Array(snowCount);
  for (let i = 0; i < snowCount; i++) {
    positions[i * 3] = (rnd() - 0.5) * 44;
    positions[i * 3 + 1] = rnd() * 20 + 0.5;
    positions[i * 3 + 2] = (rnd() - 0.5) * 44;
    speeds[i] = 1.2 + rnd() * 1.4;
    drifts[i] = rnd() * Math.PI * 2;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const entry: SnowParticleCache = { geometry, positions, speeds, drifts };
  _snowCache.set(snowCount, entry);
  return entry;
}

function getCachedFireflyData(fireflyCount: number): FireflyParticleCache {
  const existing = _fireflyCache.get(fireflyCount);
  if (existing) return existing;
  const rnd = seededRandom(91337);
  const positions = new Float32Array(fireflyCount * 3);
  const baseY = new Float32Array(fireflyCount);
  const phases = new Float32Array(fireflyCount);
  for (let i = 0; i < fireflyCount; i++) {
    const angle = rnd() * Math.PI * 2;
    const radius = 3.5 + rnd() * 18.5;
    const y = 0.65 + rnd() * 2.2;
    positions[i * 3] = Math.cos(angle) * radius;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = Math.sin(angle) * radius;
    baseY[i] = y;
    phases[i] = rnd() * Math.PI * 2;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const entry: FireflyParticleCache = { geometry, positions, baseY, phases };
  _fireflyCache.set(fireflyCount, entry);
  return entry;
}

/**
 * Ultra-lightweight atmospheric FX built with single THREE.Points draw calls
 * (zero extra lights, zero shadow casting, zero custom GLSL shaders):
 * - Snowfall season (`salju`): gentle drifting white flakes scaled per GPU tier.
 * - Night fireflies (`malam` & clear): warm floating specks over the meadow/river.
 */
export const ValleyAmbienceFX: React.FC<ValleyAmbienceFXProps> = ({
  tier,
  isSnowing,
  isNight,
  isRaining,
  isPaused = false,
}) => {
  const showFireflies = isNight && !isRaining && !isSnowing;
  const snowCount = tier === "low" ? 45 : tier === "balanced" ? 80 : 120;
  const fireflyCount = tier === "low" ? 14 : tier === "balanced" ? 22 : 30;

  const snowRef = useRef<THREE.Points>(null);
  const fireflyRef = useRef<THREE.Points>(null);
  const frameAccumRef = useRef(0);

  const snowData = isSnowing ? getCachedSnowData(snowCount) : null;
  const fireflyData = showFireflies ? getCachedFireflyData(fireflyCount) : null;

  useFrame((state, delta) => {
    if (isPaused) return;
    let dt = Math.min(delta, 0.05);
    // Throttle GPU buffer uploads to 30Hz on mobile/balanced tiers
    if (tier !== "high") {
      frameAccumRef.current += dt;
      if (frameAccumRef.current < 1 / 30) return;
      dt = Math.min(frameAccumRef.current, 0.08);
      frameAccumRef.current = 0;
    }
    const t = state.clock.elapsedTime;

    if (isSnowing && snowData && snowRef.current) {
      const attr = snowRef.current.geometry.getAttribute("position") as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      const { speeds, drifts } = snowData;
      for (let i = 0; i < snowCount; i++) {
        const idx = i * 3;
        arr[idx + 1] -= speeds[i] * dt;
        arr[idx] += Math.sin(t * 0.7 + drifts[i]) * 0.35 * dt;
        if (arr[idx + 1] < 0.05) {
          arr[idx + 1] = 19.5;
        }
      }
      attr.needsUpdate = true;
    }

    if (showFireflies && fireflyData && fireflyRef.current) {
      const attr = fireflyRef.current.geometry.getAttribute("position") as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      const { baseY, phases } = fireflyData;
      for (let i = 0; i < fireflyCount; i++) {
        const idx = i * 3;
        arr[idx + 1] = baseY[i] + Math.sin(t * 1.4 + phases[i]) * 0.38;
        arr[idx] += Math.cos(t * 0.5 + phases[i]) * 0.14 * dt;
      }
      attr.needsUpdate = true;
    }
  });

  if (!snowData && !fireflyData) return null;

  return (
    <group>
      {isSnowing && snowData && (
        <points ref={snowRef} dispose={null} geometry={snowData.geometry} frustumCulled={false}>
          <pointsMaterial
            color="#f8fafc"
            size={tier === "low" ? 0.24 : 0.2}
            transparent
            opacity={0.88}
            depthWrite={false}
            sizeAttenuation
          />
        </points>
      )}
      {showFireflies && fireflyData && (
        <points ref={fireflyRef} dispose={null} geometry={fireflyData.geometry} frustumCulled={false}>
          <pointsMaterial
            color="#fde68a"
            size={tier === "low" ? 0.26 : 0.22}
            transparent
            opacity={0.9}
            depthWrite={false}
            sizeAttenuation
          />
        </points>
      )}
    </group>
  );
};
