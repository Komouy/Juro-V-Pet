import React, { useRef, useMemo, useEffect, useCallback } from "react";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import type { TimeThemeConfig } from "../../utils/timeOfDay";
import { clampToCircularWorld } from "../../engine/world/mapTerrain";
import { createPixelTextureSet } from "./environment/pixelTextures";
import { buildRetroWorld, type BuiltWorld } from "./environment/mapWorldBuilder";
import {
  type WeatherMode,
  isRainingWeather,
  isSnowSeasonDate,
  normalizeWeather,
} from "../../types/ui";
import type { GraphicsProfile } from "../../engine/world/graphicsProfile";
import { evaluateTimeLapseAtmosphere } from "../../features/intro/introTimeline";
import { Farm3DGroup } from "./environment/Farm3DGroup";
import { GroundTargetRing } from "./environment/GroundTargetRing";
import { FarmPlotMenu } from "../farm/FarmPlotMenu";
import { useFarmStore } from "../../stores/farmStore";
import { useGameStore } from "../../stores/gameStore";

interface OutdoorEnvironmentProps {
  theme: TimeThemeConfig;
  weather?: WeatherMode;
  isRaining?: boolean;
  isPaused?: boolean;
  graphicsProfile?: GraphicsProfile;
  introActive?: boolean;
  introProgressRef?: React.RefObject<number>;
  onOpenShop?: () => void;
  onOpenMine?: () => void;
  onOpenNoticeBoard?: () => void;
  isCampfireMenuOpen?: boolean;
  onOpenCampfire?: () => void;
  onStartCampfire?: () => void;
  onCloseCampfireMenu?: () => void;
  onBedClick?: () => void;
  isBenchMenuOpen?: boolean;
  onBenchClick?: () => void;
  onSitOnBench?: () => void;
  onStandFromBench?: () => void;
  onCloseBenchMenu?: () => void;
  isSittingOnBench?: boolean;
  isTrampolineMenuOpen?: boolean;
  onTrampolineClick?: (kind?: "red" | "yellow") => void;
  onStartBounce?: () => void;
  onStopBounce?: () => void;
  onCloseTrampolineMenu?: () => void;
  isBouncingOnTrampoline?: boolean;
  isPierMenuOpen?: boolean;
  onFishingPierClick?: () => void;
  onStartFishing?: () => void;
  onClosePierMenu?: () => void;
  onGroundClick?: (point: { x: number; z: number }) => void;
  selectedFarmPlotId?: number | null;
  onFarmPlotClick?: (plotId: number) => void;
  onCloseFarmPlotMenu?: () => void;
  onSeedNpcClick?: () => void;
  onStartSeedShop?: () => void;
  onWorldReady?: () => void;
}

export const OutdoorEnvironment: React.FC<OutdoorEnvironmentProps> = React.memo(
  ({
    theme,
    weather = "clear",
    isRaining: isRainingProp,
    isPaused = false,
    graphicsProfile,
    onOpenShop,
    onOpenMine,
    onOpenNoticeBoard,
    onOpenCampfire,
    onBedClick,
    onBenchClick,
    onTrampolineClick,
    onFishingPierClick,
    onGroundClick,
    selectedFarmPlotId = null,
    onFarmPlotClick,
    onCloseFarmPlotMenu,
    onSeedNpcClick,
    onStartSeedShop,
    onWorldReady,
    introActive = false,
    introProgressRef,
  }) => {
    const waterAllPlotsForRain = useFarmStore((s) => s.waterAllPlotsForRain);
    const warungLevel = useGameStore((s) => s.warungLevel);
    const handleFarmPlotClick = useCallback(
      (plotId: number) => {
        onFarmPlotClick?.(plotId);
      },
      [onFarmPlotClick]
    );

    useEffect(() => {
      if (isRainingProp || isRainingWeather(weather)) {
        waterAllPlotsForRain();
      }
    }, [isRainingProp, weather, waterAllPlotsForRain]);
    const gl = useThree((s) => s.gl);
    const worldRef = useRef<BuiltWorld | null>(null);
    const readyNotifiedRef = useRef(false);
    const onWorldReadyRef = useRef(onWorldReady);
    useEffect(() => {
      onWorldReadyRef.current = onWorldReady;
    }, [onWorldReady]);
    const updatedBulbMatsRef = useRef<Set<THREE.Material>>(new Set());
    const updatedGlowMatsRef = useRef<Set<THREE.Material>>(new Set());
    const ambientFrameAccumRef = useRef(0);
    const isLowTier = graphicsProfile?.tier === "low";
    const isMobileTouch =
      typeof window !== "undefined" &&
      ((typeof navigator !== "undefined" && (navigator.maxTouchPoints ?? 0) > 0) ||
        window.innerWidth < 768);
    // Throttle background ambient animations (koi, ducks, lanterns) to 30Hz on mobile low/balanced
    // tiers while keeping Juro, camera, and input controls at full 60Hz.
    const throttleAmbient30Hz =
      isLowTier || (isMobileTouch && graphicsProfile?.tier === "balanced");

    const shadowsEnabled = graphicsProfile?.shadowsEnabled ?? true;
    const rainCount = graphicsProfile?.rainCount ?? 200;
    const anisotropyTarget = graphicsProfile?.anisotropy ?? 4;
    const isSnowWorld =
      weather === "salju" || (isSnowSeasonDate() && weather !== "hujan");

    // Lock structural geometry budgets at first mount so adaptive quality downgrades
    // never synchronously tear down and rebuild the entire 3D valley mid-gameplay.
    const [worldBuildBudget] = React.useState(() => ({
      terrainSegments: graphicsProfile?.terrainSegments ?? 80,
      shadowsEnabled: graphicsProfile?.shadowsEnabled ?? true,
      maxPointLights: graphicsProfile?.maxPointLights ?? 3,
      maxRainCount: Math.max(60, graphicsProfile?.rainCount ?? 120),
    }));

    // Build textures & 3D valley inside useEffect so React 19 StrictMode remounts
    // always allocate fresh WebGL buffers/textures instead of reusing disposed ones.
    const [worldInstance, setWorldInstance] = React.useState<{
      group: THREE.Group;
      built: BuiltWorld;
      textures: ReturnType<typeof createPixelTextureSet>;
    } | null>(null);

    useEffect(() => {
      let cancelled = false;
      readyNotifiedRef.current = false;

      const textures = createPixelTextureSet();

      const g = new THREE.Group();
      const b = buildRetroWorld(g, textures, {
        terrainSegments: worldBuildBudget.terrainSegments,
        shadowsEnabled: worldBuildBudget.shadowsEnabled,
        maxPointLights: worldBuildBudget.maxPointLights,
        rainCount: worldBuildBudget.maxRainCount,
        isSnowWorld,
        warungLevel,
      });

      if (cancelled) {
        b.dispose();
        textures.dispose();
        return;
      }

      worldRef.current = b;
      setWorldInstance({ group: g, built: b, textures });

      return () => {
        cancelled = true;
        worldRef.current = null;
        b.dispose();
        textures.dispose();
      };
    }, [worldBuildBudget, isSnowWorld, warungLevel]);

    // Dynamically adjust active rain particle count without rebuilding world geometry
    useEffect(() => {
      if (!worldInstance?.built?.rain?.mesh) return;
      worldInstance.built.rain.mesh.count = Math.max(
        20,
        Math.min(rainCount, worldInstance.built.rain.count)
      );
    }, [worldInstance, rainCount]);

    useEffect(() => {
      if (!worldInstance?.textures) return;
      const maxSupported =
        typeof gl?.capabilities?.getMaxAnisotropy === "function"
          ? gl.capabilities.getMaxAnisotropy()
          : 4;
      worldInstance.textures.applyAnisotropy(Math.min(maxSupported, anisotropyTarget));
    }, [gl, worldInstance, anisotropyTarget]);

    // Record pointer down coordinates to distinguish clean tap vs camera orbit/drag
    const pointerDownPosRef = useRef<{ x: number; y: number; time: number; isTouch: boolean } | null>(null);

    const handlePointerDown = useCallback((e: ThreeEvent<PointerEvent>) => {
      pointerDownPosRef.current = {
        x: e.nativeEvent.clientX,
        y: e.nativeEvent.clientY,
        time: Date.now(),
        isTouch: e.nativeEvent.pointerType === "touch",
      };
    }, []);

    // Handle clicks across interactive landmarks and walkable 3D valley ground
    const handleClick = useCallback(
      (e: ThreeEvent<MouseEvent>) => {
        if (e.nativeEvent.button !== 0) {
          return;
        }

        // Reject if this click was actually a camera rotate/drag gesture
        if (pointerDownPosRef.current) {
          const dx = e.nativeEvent.clientX - pointerDownPosRef.current.x;
          const dy = e.nativeEvent.clientY - pointerDownPosRef.current.y;
          const dist = Math.hypot(dx, dy);
          const elapsed = Date.now() - pointerDownPosRef.current.time;
          const maxSlop = pointerDownPosRef.current.isTouch ? 24 : 12;
          if (dist > maxSlop || elapsed > 1200) {
            return;
          }
        }

        const hitObj = e.object;
        const landmarkId = hitObj.userData?.landmarkId;
        const isInteractive =
          landmarkId === "cafe" ||
          landmarkId === "tunnel" ||
          landmarkId === "bed" ||
          landmarkId === "overlook" ||
          landmarkId === "trampoline" ||
          landmarkId === "trampoline_yellow" ||
          landmarkId === "fishing_pier" ||
          landmarkId === "campfire" ||
          landmarkId === "notice_board";

        if (isInteractive) {
          e.stopPropagation();
          if (landmarkId === "cafe") {
            onOpenShop?.();
            return;
          }
          if (landmarkId === "tunnel") {
            onOpenMine?.();
            return;
          }
          if (landmarkId === "notice_board") {
            onOpenNoticeBoard?.();
            return;
          }
          if (landmarkId === "campfire") {
            onOpenCampfire?.();
            return;
          }
          if (landmarkId === "bed") {
            onBedClick?.();
            return;
          }
          if (landmarkId === "overlook") {
            onBenchClick?.();
            return;
          }
          if (landmarkId === "trampoline") {
            onTrampolineClick?.("red");
            return;
          }
          if (landmarkId === "trampoline_yellow") {
            onTrampolineClick?.("yellow");
            return;
          }
          if (landmarkId === "fishing_pier") {
            onFishingPierClick?.();
          }
          return;
        }

        const isTouchTap =
          Boolean(pointerDownPosRef.current?.isTouch) ||
          (typeof window !== "undefined" &&
            typeof window.matchMedia === "function" &&
            window.matchMedia("(pointer: coarse)").matches);

        if (!isTouchTap && onGroundClick && hitObj.name !== "island-cliff-skirt") {
          e.stopPropagation();
          const { x, z } = clampToCircularWorld(e.point.x, e.point.z);
          onGroundClick({ x, z });
        }
      },
      [
        onOpenShop,
        onOpenMine,
        onOpenNoticeBoard,
        onOpenCampfire,
        onBedClick,
        onBenchClick,
        onTrampolineClick,
        onFishingPierClick,
        onGroundClick,
      ]
    );

    // Precompute weather/time flags outside useFrame to avoid normalizing strings 60 times/sec
    const weatherFlags = useMemo(() => {
      const normW = normalizeWeather(weather);
      return {
        isRaining: isRainingProp ?? isRainingWeather(weather),
        isNight: normW === "malam" || theme.isNight,
        isSunset: normW === "senja",
        isMorning: normW === "pagi",
      };
    }, [weather, isRainingProp, theme.isNight]);

    // Frame loop for ambient animations (koi, ducks, ripples, rain, lanterns) — 30Hz on low tier to save mobile CPU/GPU
    useFrame((state, delta) => {
      if (worldRef.current && !readyNotifiedRef.current) {
        readyNotifiedRef.current = true;
        onWorldReadyRef.current?.();
      }
      if (isPaused || !worldRef.current) return;
      let dt = Math.min(delta, 0.1);
      if (throttleAmbient30Hz && !introActive) {
        ambientFrameAccumRef.current += dt;
        if (ambientFrameAccumRef.current < 1 / 30) return;
        dt = Math.min(ambientFrameAccumRef.current, 0.1);
        ambientFrameAccumRef.current = 0;
      }
      const elapsed = state.clock.elapsedTime;
      const { kois, rain, lanternLights, lanternBulbs, lanternGlows } = worldRef.current;

      // Legacy waterPixel/waterfallPixel canvas textures are no longer mapped onto river water
      // (plain clear-water surface), so skip per-frame texture offset mutations.

      // Animate swimming koi along canal/pond with tangent heading, S-wave sway, fin paddling & water depth
      for (let i = 0; i < kois.length; i++) {
        const k = kois[i];
        k.phase += dt * k.speed;

        const rot = k.pathRotation ?? 0;
        const cosR = rot === 0 ? 1 : Math.cos(rot);
        const sinR = rot === 0 ? 0 : Math.sin(rot);
        const meander = k.meanderAmp ?? 0;

        // Local elliptical patrol + gentle sinusoidal river weave
        const lx = Math.cos(k.phase) * k.radiusX;
        const lz = Math.sin(k.phase) * k.radiusZ + Math.sin(k.phase * 3.0) * meander;

        // Derivatives w.r.t. phase for exact forward tangent direction
        const dlx = -Math.sin(k.phase) * k.radiusX;
        const dlz = Math.cos(k.phase) * k.radiusZ + Math.cos(k.phase * 3.0) * 3.0 * meander;

        const wx = k.centerX + lx * cosR - lz * sinR;
        const wz = k.centerZ + lx * sinR + lz * cosR;
        const vx = dlx * cosR - dlz * sinR;
        const vz = dlx * sinR + dlz * cosR;

        const bob = Math.sin(elapsed * (k.isDuck ? 2.4 : 2.1) + i * 1.4) * (k.isDuck ? 0.018 : 0.022);
        k.group.position.set(wx, k.baseY + bob, wz);

        // Model nose faces +Z locally -> atan2(vx, vz) aligns nose exactly along motion vector
        k.group.rotation.y = Math.atan2(vx, vz);

        const swimWave = elapsed * (k.isDuck ? 4.8 : 7.5 + i * 0.4) + i * 1.3;
        if (k.tail) {
          k.tail.rotation.y = Math.sin(swimWave) * (k.isDuck ? 0.16 : 0.44);
        }
        if (k.body) {
          k.body.rotation.y = Math.sin(swimWave - 0.6) * 0.1;
          k.body.rotation.z = Math.sin(swimWave * 0.5) * 0.04;
        }
        if (k.leftFin && k.rightFin) {
          const pad = Math.sin(swimWave * 0.85) * 0.35;
          k.leftFin.rotation.y = -0.15 + pad;
          k.rightFin.rotation.y = 0.15 - pad;
        }
      }

      const introAtmo =
        introActive && introProgressRef
          ? evaluateTimeLapseAtmosphere(introProgressRef.current)
          : null;

      // Animate rain & water ripples during rain
      const isRaining = introAtmo ? introAtmo.isRaining : weatherFlags.isRaining;
      if (rain.mesh.visible !== isRaining) {
        rain.mesh.visible = isRaining;
        for (let r = 0; r < rain.ripples.length; r++) {
          rain.ripples[r].visible = isRaining;
        }
      }

      if (isRaining) {
        const pos = rain.positions;
        const speeds = rain.speeds;
        const count = Math.min(rain.mesh.count, rain.count);
        const matrixArray = rain.mesh.instanceMatrix.array as Float32Array;
        for (let i = 0; i < count; i++) {
          let nextY = pos[i * 3 + 1] - speeds[i] * dt;
          if (nextY < -0.3) {
            nextY = 16 + ((i * 0.6180339) % 1) * 4;
          }
          pos[i * 3 + 1] = nextY;
          // Directly update the Y translation element of the 4x4 instance matrix
          matrixArray[i * 16 + 13] = nextY;
        }
        rain.mesh.instanceMatrix.needsUpdate = true;

        for (let r = 0; r < rain.ripples.length; r++) {
          rain.ripplePhases[r] += dt * 1.5;
          if (rain.ripplePhases[r] > 1.0) rain.ripplePhases[r] = 0;
          const s = 0.5 + rain.ripplePhases[r] * 1.2;
          rain.ripples[r].scale.set(s, s, s);
          const mat = rain.ripples[r].material as THREE.MeshBasicMaterial;
          mat.opacity = (1 - rain.ripplePhases[r]) * 0.5;
        }
      }

      // Adjust lantern light intensity & bulb emissive based on time-of-day + rain
      const isNight = introAtmo ? introAtmo.isNight : weatherFlags.isNight;
      const isSunset = introAtmo ? false : weatherFlags.isSunset;
      const isMorning = introAtmo ? false : weatherFlags.isMorning;
      const targetIntensity = isNight
        ? isRaining
          ? 5.2
          : 4.8
        : isSunset
        ? isRaining
          ? 3.2
          : 2.6
        : isMorning
        ? isRaining
          ? 1.5
          : 0.6
        : isRaining
        ? 2.0
        : 0.0;
      const targetEmissive = isNight
        ? 3.2
        : isSunset
        ? isRaining
          ? 2.3
          : 2.0
        : isMorning
        ? isRaining
          ? 1.3
          : 0.75
        : isRaining
        ? 1.6
        : 0.25;
      const targetGlowFactor = isNight
        ? 1.0
        : isSunset
        ? isRaining
          ? 0.75
          : 0.65
        : isMorning
        ? isRaining
          ? 0.45
          : 0.22
        : isRaining
        ? 0.55
        : 0.0;
      const needLights = isNight || isSunset || isRaining || isMorning;

      // Keep all valley street lamps, cafe window, and bed lamp lit warmly at night/sunset/rain
      if (lanternLights.length > 0) {
        for (let l = 0; l < lanternLights.length; l++) {
          const lt = lanternLights[l];
          const isBedLamp = Boolean(lt.userData?.isBedLamp);
          if (lt.visible !== needLights) {
            lt.visible = needLights;
          }
          const currTargetIntensity = needLights
            ? isBedLamp
              ? targetIntensity * 0.78
              : targetIntensity
            : 0;
          if (Math.abs(lt.intensity - currTargetIntensity) > 0.01) {
            lt.intensity = THREE.MathUtils.lerp(
              lt.intensity,
              currTargetIntensity,
              dt * 3.0
            );
          }
        }
      }
      if (lanternBulbs.length > 0) {
        const updatedMats = updatedBulbMatsRef.current;
        updatedMats.clear();
        for (let b = 0; b < lanternBulbs.length; b++) {
          const bulb = lanternBulbs[b];
          const mat = bulb.material as THREE.MeshStandardMaterial;
          if (mat && !updatedMats.has(mat)) {
            updatedMats.add(mat);
            if (Math.abs(mat.emissiveIntensity - targetEmissive) > 0.01) {
              mat.emissiveIntensity = THREE.MathUtils.lerp(
                mat.emissiveIntensity,
                targetEmissive,
                dt * 3.0
              );
            }
          }
        }
      }
      if (lanternGlows.length > 0) {
        const updatedGlowMats = updatedGlowMatsRef.current;
        updatedGlowMats.clear();
        for (let g = 0; g < lanternGlows.length; g++) {
          const glowObj = lanternGlows[g];
          const baseOpacity =
            typeof glowObj.userData?.baseOpacity === "number"
              ? glowObj.userData.baseOpacity
              : 0.4;
          const mat = (glowObj as THREE.Mesh | THREE.Sprite).material as
            | THREE.MeshBasicMaterial
            | THREE.SpriteMaterial;
          if (mat) {
            const targetOp = baseOpacity * targetGlowFactor;
            if (!updatedGlowMats.has(mat)) {
              updatedGlowMats.add(mat);
              if (Math.abs(mat.opacity - targetOp) > 0.005) {
                mat.opacity = THREE.MathUtils.lerp(mat.opacity, targetOp, dt * 3.0);
              }
            }
            const shouldShow = mat.opacity > 0.015;
            if (glowObj.visible !== shouldShow) {
              glowObj.visible = shouldShow;
            }
          }
        }
      }
    });

    return (
      <group>
        {/* 3D Storybook World Mesh Hierarchy (disposed explicitly by OutdoorEnvironment) */}
        {worldInstance && (
          <primitive
            object={worldInstance.group}
            dispose={null}
            onClick={handleClick}
            onPointerDown={handlePointerDown}
          />
        )}

        {/* Animated 3D Target Ring Feedback on Ground/Map Click */}
        {!introActive && <GroundTargetRing isPaused={isPaused} />}

        {/* 3D Farm "Kebun Lembah" */}
        {!introActive && (
          <Farm3DGroup
            isPaused={isPaused}
            selectedPlotId={selectedFarmPlotId}
            onPlotClick={handleFarmPlotClick}
            shadowsEnabled={shadowsEnabled}
          />
        )}

        {!introActive && selectedFarmPlotId !== null && (
          <FarmPlotMenu
            plotId={selectedFarmPlotId}
            isRaining={weatherFlags.isRaining}
            isNight={weatherFlags.isNight}
            onClose={() => onCloseFarmPlotMenu?.()}
            onOpenSeedShop={() => (onStartSeedShop ?? onSeedNpcClick)?.()}
          />
        )}
      </group>
    );
  }
);
