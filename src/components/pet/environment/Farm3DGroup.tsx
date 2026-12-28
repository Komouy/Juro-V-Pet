import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import {
  FARM_PLOT_OFFSETS,
  FARM_ROT_Y,
  JURO_FARM_POS,
  JURO_SEED_NPC_POS,
  SEED_NPC_LOCAL_OFFSET,
  farmLocalToWorld,
  groundHeightAt,
} from "../../../engine/world/mapTerrain";
import {
  MUTATION_CATALOG,
  getSeedById,
  type SeedSpec,
} from "../../../data/farmCatalog";
import { computeGrowthProgress, computePlotStage, type FarmPlotState } from "../../../domain/farm/farmRules";
import { useFarmStore } from "../../../stores/farmStore";
import { NOOP_RAYCAST } from "./worldBuilderTypes";
import { LandmarkActionMenuCard } from "../viewport/LandmarkActionMenuCard";
import { RpgFloraNpcIcon, RpgSproutIcon } from "../../ui/JuroRpgIcons";

export interface Farm3DGroupProps {
  nowMs?: number;
  isPaused?: boolean;
  selectedPlotId: number | null;
  onPlotClick: (plotId: number) => void;
  onSeedNpcClick: () => void;
  isSeedNpcMenuOpen?: boolean;
  onStartSeedShop?: () => void;
  onCloseSeedNpcMenu?: () => void;
  shadowsEnabled?: boolean;
}

const _blendBase = new THREE.Color();
const _blendTint = new THREE.Color();

function getBlendedCropColor(baseHex: string, mutation: FarmPlotState["mutation"]): string {
  if (mutation === "normal") return baseHex;
  const mutSpec = MUTATION_CATALOG[mutation];
  _blendBase.set(baseHex);
  _blendTint.set(mutSpec.tintColor);
  const weight = mutation === "golden" ? 0.55 : mutation === "moonlit" ? 0.36 : 0.28;
  return `#${_blendBase.lerp(_blendTint, weight).getHexString()}`;
}

const CropMesh: React.FC<{
  seed: SeedSpec;
  stage: "sprout" | "growing" | "ready";
  progress: number;
  mutation: FarmPlotState["mutation"];
  watered: boolean;
  phaseOffset: number;
  isPaused: boolean;
}> = React.memo(({ seed, stage, progress, mutation, watered, phaseOffset, isPaused }) => {
  const readyGroupRef = useRef<THREE.Group>(null);
  const mutSpec = MUTATION_CATALOG[mutation] ?? MUTATION_CATALOG.normal;
  const isReady = stage === "ready";
  // Smooth continuous scaling across growth progress (0 -> 1)
  const clampedP = Math.max(0, Math.min(1, progress));
  const baseScale = isReady ? 1.28 : 0.5 + clampedP * 0.72;

  useFrame((state) => {
    if (isPaused || !isReady || !readyGroupRef.current) return;
    const t = state.clock.elapsedTime;
    const bob = Math.sin(t * 2.4 + phaseOffset) * 0.025;
    readyGroupRef.current.position.y = 0.29 + Math.max(0, bob);
  });

  const blendedColor = useMemo(
    () => getBlendedCropColor(seed.cropColor, mutation),
    [seed.cropColor, mutation]
  );

  const cropMatProps = {
    color: blendedColor,
    emissive: mutSpec.emissiveColor,
    emissiveIntensity: mutation === "normal" ? 0.06 : mutSpec.emissiveIntensity * 0.85,
    roughness: mutation === "golden" ? 0.24 : mutation === "dewy" ? 0.26 : 0.48,
    metalness: mutation === "golden" ? 0.55 : 0.05,
  };

  return (
    <group ref={readyGroupRef} position={[0, 0.29, 0]} scale={baseScale}>
      {/* Sprout stage: neat twin rounded seedling leaves */}
      {stage === "sprout" && (
        <group>
          <mesh position={[0, 0.09, 0]} raycast={NOOP_RAYCAST}>
            <cylinderGeometry args={[0.04, 0.055, 0.18, 7]} />
            <meshStandardMaterial color={seed.stemColor} roughness={0.75} />
          </mesh>
          <mesh
            position={[-0.14, 0.17, 0]}
            rotation={[0.08, 0, 0.52]}
            scale={[1.4, 0.24, 0.82]}
            raycast={NOOP_RAYCAST}
          >
            <sphereGeometry args={[0.12, 8, 6]} />
            <meshStandardMaterial color="#4ade80" roughness={0.7} />
          </mesh>
          <mesh
            position={[0.14, 0.17, 0]}
            rotation={[-0.08, 0, -0.52]}
            scale={[1.4, 0.24, 0.82]}
            raycast={NOOP_RAYCAST}
          >
            <sphereGeometry args={[0.12, 8, 6]} />
            <meshStandardMaterial color="#22c55e" roughness={0.7} />
          </mesh>
        </group>
      )}

      {/* 1. STROBERI: tapered plump berry + green calyx cap + tiny seeds on low leaf cushion */}
      {stage !== "sprout" && seed.shape === "berry" && (
        <group position={[0, 0.02, 0]}>
          {/* Low leafy cushion */}
          {[-0.2, 0.2, 0].map((lx, i) => (
            <mesh
              key={i}
              position={[lx, 0.05, i === 2 ? 0.18 : -0.1]}
              rotation={[i === 2 ? 0.35 : -0.15, i * 1.1, lx * 1.5]}
              scale={[1.35, 0.22, 0.9]}
              raycast={NOOP_RAYCAST}
            >
              <sphereGeometry args={[0.18, 8, 6]} />
              <meshStandardMaterial color="#16a34a" roughness={0.76} />
            </mesh>
          ))}
          {/* Main upright plump berry (wider top shoulder, tapered lower tip) */}
          <group position={[0, 0.24, 0.02]}>
            <mesh position={[0, 0.06, 0]} scale={[1.08, 0.92, 1.08]} raycast={NOOP_RAYCAST}>
              <sphereGeometry args={[0.24, 14, 10]} />
              <meshStandardMaterial {...cropMatProps} />
            </mesh>
            <mesh position={[0, -0.09, 0]} rotation={[Math.PI, 0, 0]} raycast={NOOP_RAYCAST}>
              <coneGeometry args={[0.22, 0.28, 12]} />
              <meshStandardMaterial {...cropMatProps} />
            </mesh>
            {/* Tiny yellow strawberry seeds */}
            {[
              [0.18, 0.02, 0.14],
              [-0.18, 0.03, 0.14],
              [0, -0.04, 0.23],
              [0.12, -0.1, 0.14],
              [-0.12, -0.1, 0.14],
              [0.08, 0.08, -0.22],
              [-0.1, 0.06, -0.21],
            ].map(([sx, sy, sz], idx) => (
              <mesh key={idx} position={[sx, sy, sz]} raycast={NOOP_RAYCAST}>
                <sphereGeometry args={[0.026, 6, 5]} />
                <meshBasicMaterial color="#fef08a" />
              </mesh>
            ))}
            {/* Green calyx crown leaves on top of berry */}
            {[0, 1, 2, 3, 4].map((idx) => {
              const ang = (idx / 5) * Math.PI * 2;
              return (
                <mesh
                  key={idx}
                  position={[Math.cos(ang) * 0.12, 0.25, Math.sin(ang) * 0.12]}
                  rotation={[Math.sin(ang) * 0.35, -ang, -Math.cos(ang) * 0.35]}
                  scale={[1.45, 0.22, 0.72]}
                  raycast={NOOP_RAYCAST}
                >
                  <sphereGeometry args={[0.1, 7, 5]} />
                  <meshStandardMaterial color="#22c55e" roughness={0.68} />
                </mesh>
              );
            })}
            <mesh position={[0, 0.33, 0]} raycast={NOOP_RAYCAST}>
              <cylinderGeometry args={[0.028, 0.04, 0.16, 6]} />
              <meshStandardMaterial color="#15803d" roughness={0.8} />
            </mesh>
          </group>
        </group>
      )}

      {/* 2. WORTEL: rounded orange shoulder peeking from soil + bright splayed ferny crown */}
      {stage !== "sprout" && seed.shape === "root" && (
        <group position={[0, 0.02, 0]} rotation={[0.06, 0.2, -0.05]}>
          {/* Lower tapered root partly buried in soil */}
          <mesh position={[0, 0.1, 0]} rotation={[Math.PI, 0, 0]} raycast={NOOP_RAYCAST}>
            <coneGeometry args={[0.21, 0.32, 12]} />
            <meshStandardMaterial {...cropMatProps} />
          </mesh>
          {/* Rounded carrot shoulder (removes harsh flat cup rim) */}
          <mesh position={[0, 0.25, 0]} scale={[1.0, 0.62, 1.0]} raycast={NOOP_RAYCAST}>
            <sphereGeometry args={[0.21, 12, 9]} />
            <meshStandardMaterial {...cropMatProps} />
          </mesh>
          {/* Cheerful fanned bright-green carrot tops */}
          {[0, 1, 2, 3, 4].map((idx) => {
            const ang = (idx / 5) * Math.PI * 2;
            const tilt = 0.42;
            return (
              <mesh
                key={idx}
                position={[Math.cos(ang) * 0.12, 0.47, Math.sin(ang) * 0.12]}
                rotation={[Math.sin(ang) * tilt, -ang, -Math.cos(ang) * tilt]}
                scale={[0.45, 1.65, 0.9]}
                raycast={NOOP_RAYCAST}
              >
                <sphereGeometry args={[0.11, 7, 6]} />
                <meshStandardMaterial color={idx % 2 === 0 ? "#4ade80" : "#22c55e"} roughness={0.68} />
              </mesh>
            );
          })}
          <mesh position={[0, 0.5, 0]} scale={[0.55, 1.7, 0.55]} raycast={NOOP_RAYCAST}>
            <sphereGeometry args={[0.1, 7, 6]} />
            <meshStandardMaterial color="#4ade80" roughness={0.68} />
          </mesh>
        </group>
      )}

      {/* 3. LABU MADU: classic 5-ribbed plump pumpkin resting cleanly on soil */}
      {stage !== "sprout" && seed.shape === "pumpkin" && (
        <group position={[0, 0.18, 0]}>
          {[0, 1, 2, 3, 4].map((idx) => {
            const ang = (idx / 5) * Math.PI * 2;
            return (
              <mesh
                key={idx}
                position={[Math.cos(ang) * 0.12, 0, Math.sin(ang) * 0.12]}
                scale={[0.85, 0.78, 0.85]}
                raycast={NOOP_RAYCAST}
              >
                <sphereGeometry args={[0.24, 10, 8]} />
                <meshStandardMaterial {...cropMatProps} />
              </mesh>
            );
          })}
          <mesh position={[0, 0.24, 0]} rotation={[0.15, 0, -0.22]} raycast={NOOP_RAYCAST}>
            <cylinderGeometry args={[0.04, 0.065, 0.18, 7]} />
            <meshStandardMaterial color="#15803d" roughness={0.85} />
          </mesh>
        </group>
      )}

      {/* 4. MELON KRISTAL: glossy striped round melon with curled vine stem */}
      {stage !== "sprout" && seed.shape === "melon" && (
        <group position={[0, 0.24, 0]}>
          <mesh scale={[1.05, 0.96, 1.05]} raycast={NOOP_RAYCAST}>
            <sphereGeometry args={[0.27, 16, 12]} />
            <meshStandardMaterial {...cropMatProps} />
          </mesh>
          {/* Dark green melon meridian stripes */}
          {[0, Math.PI / 3, (2 * Math.PI) / 3].map((rot, idx) => (
            <mesh key={idx} rotation={[0, rot, 0]} scale={[1.07, 0.98, 1.07]} raycast={NOOP_RAYCAST}>
              <torusGeometry args={[0.27, 0.018, 6, 20]} />
              <meshStandardMaterial color="#065f46" roughness={0.65} />
            </mesh>
          ))}
          <mesh position={[0, 0.27, 0]} rotation={[0, 0, 0.28]} raycast={NOOP_RAYCAST}>
            <cylinderGeometry args={[0.025, 0.038, 0.14, 6]} />
            <meshStandardMaterial color="#166534" roughness={0.85} />
          </mesh>
        </group>
      )}

      {/* 5. JAMUR PELANGI: tapered cream stem + wide curved spotted cap */}
      {stage !== "sprout" && seed.shape === "mushroom" && (
        <group position={[0, 0.02, 0]}>
          <mesh position={[0, 0.17, 0]} raycast={NOOP_RAYCAST}>
            <cylinderGeometry args={[0.1, 0.15, 0.34, 10]} />
            <meshStandardMaterial color="#fef3c7" roughness={0.72} />
          </mesh>
          <mesh position={[0, 0.32, 0]} scale={[1.22, 0.72, 1.22]} raycast={NOOP_RAYCAST}>
            <sphereGeometry args={[0.28, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.56]} />
            <meshStandardMaterial {...cropMatProps} />
          </mesh>
          {[
            { pos: [-0.14, 0.44, 0.16] as [number, number, number], c: "#f472b6", r: 0.058 },
            { pos: [0.16, 0.42, 0.12] as [number, number, number], c: "#facc15", r: 0.052 },
            { pos: [0.02, 0.46, -0.18] as [number, number, number], c: "#38bdf8", r: 0.055 },
            { pos: [-0.18, 0.39, -0.12] as [number, number, number], c: "#4ade80", r: 0.048 },
          ].map((sp, i) => (
            <mesh key={i} position={sp.pos} raycast={NOOP_RAYCAST}>
              <sphereGeometry args={[sp.r, 8, 6]} />
              <meshBasicMaterial color={sp.c} />
            </mesh>
          ))}
        </group>
      )}

      {/* 6. BUNGA BINTANG: stem + leaves + 5 bright star petals + luminous center */}
      {stage !== "sprout" && seed.shape === "flower" && (
        <group position={[0, 0.02, 0]}>
          <mesh position={[0, 0.22, 0]} raycast={NOOP_RAYCAST}>
            <cylinderGeometry args={[0.036, 0.048, 0.44, 8]} />
            <meshStandardMaterial color="#16a34a" roughness={0.74} />
          </mesh>
          <mesh position={[-0.12, 0.14, 0]} rotation={[0, 0, 0.6]} scale={[1.35, 0.22, 0.72]} raycast={NOOP_RAYCAST}>
            <sphereGeometry args={[0.1, 7, 5]} />
            <meshStandardMaterial color="#22c55e" roughness={0.72} />
          </mesh>
          <mesh position={[0.12, 0.18, 0]} rotation={[0, 0, -0.6]} scale={[1.35, 0.22, 0.72]} raycast={NOOP_RAYCAST}>
            <sphereGeometry args={[0.1, 7, 5]} />
            <meshStandardMaterial color="#22c55e" roughness={0.72} />
          </mesh>
          <group position={[0, 0.46, 0]} rotation={[0.26, 0, 0]}>
            <mesh raycast={NOOP_RAYCAST}>
              <sphereGeometry args={[0.125, 12, 9]} />
              <meshStandardMaterial color="#fef9c3" emissive="#fef08a" emissiveIntensity={0.35} />
            </mesh>
            {[0, 1, 2, 3, 4].map((idx) => {
              const ang = (idx / 5) * Math.PI * 2;
              return (
                <mesh
                  key={idx}
                  position={[Math.cos(ang) * 0.2, 0, Math.sin(ang) * 0.2]}
                  rotation={[0, -ang, 0]}
                  scale={[1.25, 0.42, 0.85]}
                  raycast={NOOP_RAYCAST}
                >
                  <sphereGeometry args={[0.115, 8, 6]} />
                  <meshStandardMaterial {...cropMatProps} />
                </mesh>
              );
            })}
          </group>
        </group>
      )}

      {/* Sleek thin mutation halo ring at soil base */}
      {mutation !== "normal" && (
        <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={NOOP_RAYCAST}>
          <ringGeometry args={[0.42, 0.465, 24]} />
          <meshBasicMaterial
            color={mutSpec.emissiveColor}
            transparent
            opacity={mutation === "golden" ? 0.5 : 0.36}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}

      {/* Subtle blue water droplets when plot is watered & still growing */}
      {watered && !isReady && (
        <group position={[0, 0.34, 0]}>
          <mesh position={[-0.24, 0.06, 0.14]} raycast={NOOP_RAYCAST}>
            <sphereGeometry args={[0.042, 7, 6]} />
            <meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={0.35} roughness={0.15} />
          </mesh>
          <mesh position={[0.24, 0.12, -0.1]} raycast={NOOP_RAYCAST}>
            <sphereGeometry args={[0.038, 7, 6]} />
            <meshStandardMaterial color="#7dd3fc" emissive="#0ea5e9" emissiveIntensity={0.35} roughness={0.15} />
          </mesh>
        </group>
      )}

      {/* Subtle golden ready-to-harvest indicator diamond */}
      {isReady && (
        <mesh position={[0, 0.84, 0]} rotation={[0, Math.PI / 4, 0]} raycast={NOOP_RAYCAST}>
          <octahedronGeometry args={[0.085, 0]} />
          <meshStandardMaterial
            color="#facc15"
            emissive="#f59e0b"
            emissiveIntensity={0.45}
            roughness={0.25}
          />
        </mesh>
      )}
    </group>
  );
});

/**
 * 3D Farm ("Kebun Lembah") beside the Shop + Bibi Flora Seed NPC.
 * Aligned cleanly side-by-side (rotation 0) with raised timber deck so zero grass clips through.
 */
export const Farm3DGroup: React.FC<Farm3DGroupProps> = React.memo(
  ({
    nowMs: nowMsProp,
    isPaused = false,
    selectedPlotId,
    onPlotClick,
    onSeedNpcClick,
    isSeedNpcMenuOpen = false,
    onStartSeedShop,
    onCloseSeedNpcMenu,
    shadowsEnabled = false,
  }) => {
    const plots = useFarmStore((s) => s.plots);
    const unlockedPlotCount = useFarmStore((s) => s.unlockedPlotCount);
    const [localNowMs, setLocalNowMs] = useState(() => nowMsProp ?? Date.now());
    const nowMs = nowMsProp ?? localNowMs;

    const hasGrowingCrop = useMemo(() => {
      for (let i = 0; i < unlockedPlotCount; i++) {
        const plot = plots[i];
        if (!plot?.seedId) continue;
        const seed = getSeedById(plot.seedId);
        const stage = computePlotStage(plot, seed, nowMs);
        if (stage === "sprout" || stage === "growing") return true;
      }
      return false;
    }, [plots, unlockedPlotCount, nowMs]);

    useEffect(() => {
      if (nowMsProp !== undefined || isPaused || !hasGrowingCrop) return;
      const timer = window.setInterval(() => {
        setLocalNowMs(Date.now());
      }, 2000);
      return () => window.clearInterval(timer);
    }, [nowMsProp, isPaused, hasGrowingCrop]);

    // Shared geometries & materials for repeated farm fence/plot/furrow meshes (reduces VRAM & draw setup)
    const shared = useMemo(() => {
      const geos = {
        postRegular: new THREE.BoxGeometry(0.18, 0.85, 0.18),
        postGate: new THREE.BoxGeometry(0.24, 1.05, 0.24),
        postGateCap: new THREE.BoxGeometry(0.3, 0.12, 0.3),
        railLongX: new THREE.BoxGeometry(8.4, 0.11, 0.09),
        railLongZ: new THREE.BoxGeometry(0.09, 0.11, 8.4),
        railFrontWing: new THREE.BoxGeometry(2.7, 0.11, 0.09),
        plotBorder: new THREE.BoxGeometry(2.28, 0.2, 2.28),
        plotSoil: new THREE.BoxGeometry(1.98, 0.2, 1.98),
        furrow: new THREE.BoxGeometry(1.76, 0.04, 0.2),
        paver: new THREE.CylinderGeometry(0.46, 0.5, 0.07, 8),
        stallBulb: new THREE.SphereGeometry(0.09, 8, 6),
      };
      const mats = {
        postRegular: new THREE.MeshStandardMaterial({ color: "#9c6644", roughness: 0.9 }),
        postGate: new THREE.MeshStandardMaterial({ color: "#7f4f24", roughness: 0.9 }),
        postGateCap: new THREE.MeshStandardMaterial({ color: "#d4a373", roughness: 0.8 }),
        rail: new THREE.MeshStandardMaterial({ color: "#b08968", roughness: 0.88 }),
        borderSelected: new THREE.MeshStandardMaterial({ color: "#f97316", roughness: 0.88 }),
        borderReady: new THREE.MeshStandardMaterial({ color: "#eab308", roughness: 0.88 }),
        borderUnlocked: new THREE.MeshStandardMaterial({ color: "#8b5a2b", roughness: 0.88 }),
        borderLocked: new THREE.MeshStandardMaterial({ color: "#52525b", roughness: 0.88 }),
        soilLocked: new THREE.MeshStandardMaterial({ color: "#6b7280", roughness: 0.96 }),
        soilDry: new THREE.MeshStandardMaterial({ color: "#82573b", roughness: 0.96 }),
        soilWet: new THREE.MeshStandardMaterial({ color: "#3d2314", roughness: 0.52 }),
        furrowDry: new THREE.MeshStandardMaterial({ color: "#6c452c", roughness: 0.95 }),
        furrowWet: new THREE.MeshStandardMaterial({ color: "#28150b", roughness: 0.95 }),
        paver: new THREE.MeshStandardMaterial({ color: "#cfc2ad", roughness: 0.92 }),
        stallBulb: new THREE.MeshBasicMaterial({ color: "#fde047" }),
      };
      return { geos, mats };
    }, []);

    useEffect(() => {
      return () => {
        Object.values(shared.geos).forEach((g) => g.dispose());
        Object.values(shared.mats).forEach((m) => m.dispose());
      };
    }, [shared]);

    const npcBodyRef = useRef<THREE.Group>(null);
    const plotPointerDownRef = useRef<{ x: number; y: number; time: number; isTouch: boolean } | null>(null);
    const [hoveredTarget, setHoveredTarget] = useState(false);

    useEffect(() => {
      if (typeof document === "undefined") return;
      if (hoveredTarget) {
        document.body.style.cursor = "pointer";
      }
      return () => {
        if (hoveredTarget && document.body.style.cursor === "pointer") {
          document.body.style.cursor = "auto";
        }
      };
    }, [hoveredTarget]);

    const farmBaseY = useMemo(
      () => groundHeightAt(JURO_FARM_POS.x, JURO_FARM_POS.z),
      []
    );
    const seedNpcGroundY = useMemo(
      () => groundHeightAt(JURO_SEED_NPC_POS.x, JURO_SEED_NPC_POS.z),
      []
    );
    const floraWorldPavers = useMemo(
      () =>
        [1.65, 2.45, 3.25, 4.05].map((lz) => {
          const wp = farmLocalToWorld(SEED_NPC_LOCAL_OFFSET.x, lz);
          return { x: wp.x, y: groundHeightAt(wp.x, wp.z) + 0.035, z: wp.z };
        }),
      []
    );

    useFrame((state) => {
      if (isPaused || !npcBodyRef.current) return;
      const t = state.clock.elapsedTime;
      const breath = Math.sin(t * 2.1) * 0.03;
      npcBodyRef.current.scale.set(1 + breath, 1 - breath * 1.1, 1 + breath);
      npcBodyRef.current.position.y = 0.58 + Math.abs(Math.sin(t * 1.3)) * 0.04;
    });

    const handlePlotPointerDown = useCallback((e: ThreeEvent<PointerEvent>) => {
      plotPointerDownRef.current = {
        x: e.nativeEvent.clientX,
        y: e.nativeEvent.clientY,
        time: Date.now(),
        isTouch: e.nativeEvent.pointerType === "touch",
      };
    }, []);

    const isCleanTap = useCallback(
      (
        e: ThreeEvent<MouseEvent>,
        startRef: React.MutableRefObject<{ x: number; y: number; time: number; isTouch: boolean } | null>
      ): boolean => {
        if (e.nativeEvent.button !== undefined && e.nativeEvent.button !== 0) return false;
        const start = startRef.current;
        startRef.current = null;
        if (!start) return true;
        const dist = Math.hypot(
          e.nativeEvent.clientX - start.x,
          e.nativeEvent.clientY - start.y
        );
        const elapsed = Date.now() - start.time;
        const maxSlop = start.isTouch ? 24 : 12;
        return dist <= maxSlop && elapsed <= 1200;
      },
      []
    );

    const handlePlotPointerClick = (plotId: number) => (e: ThreeEvent<MouseEvent>) => {
      if (!isCleanTap(e, plotPointerDownRef)) return;
      e.stopPropagation();
      onPlotClick(plotId);
    };

    const handleNpcPointerClick = useCallback(
      (e: ThreeEvent<MouseEvent>) => {
        if (e.nativeEvent.button !== undefined && e.nativeEvent.button !== 0) return;
        const isTouch =
          typeof PointerEvent !== "undefined" &&
          e.nativeEvent instanceof PointerEvent &&
          e.nativeEvent.pointerType === "touch";
        const maxDelta = isTouch ? 26 : 14;
        if (e.delta > maxDelta) return;
        e.stopPropagation();
        onSeedNpcClick();
      },
      [onSeedNpcClick]
    );

    return (
      <>
      <group
        name="KebunLembah"
        position={[JURO_FARM_POS.x, farmBaseY, JURO_FARM_POS.z]}
        rotation={[0, FARM_ROT_Y, 0]}
      >
        {/* === 3D FARM PLOTS (Spacious 3x3 Grid facing river/south-west) === */}
        <group>
          {/* Solid raised timber terrace foundation skirt so corners never float */}
          <mesh
            position={[0, -0.17, 0]}
            receiveShadow={shadowsEnabled}
            raycast={NOOP_RAYCAST}
          >
            <boxGeometry args={[8.65, 0.62, 8.65]} />
            <meshStandardMaterial color="#7a5c3c" roughness={0.96} />
          </mesh>
          <mesh
            position={[0, 0.08, 0]}
            receiveShadow={shadowsEnabled}
            raycast={NOOP_RAYCAST}
          >
            <boxGeometry args={[8.55, 0.16, 8.55]} />
            <meshStandardMaterial color="#8f754f" roughness={0.95} />
          </mesh>

          {/* Wooden Perimeter Fence with Front Entrance Gap for Juro */}
          <group name="FarmPerimeterFence">
            {/* Corner & Side Posts */}
            {[
              [-4.18, -4.18],
              [-1.4, -4.18],
              [1.4, -4.18],
              [4.18, -4.18],
              [-4.18, -1.4],
              [-4.18, 1.4],
              [-4.18, 4.18],
              [4.18, -1.4],
              [4.18, 1.4],
              [4.18, 4.18],
              // Gate posts flanking front entrance gap (x: -1.45 .. +1.45)
              [-1.48, 4.18],
              [1.48, 4.18],
            ].map(([px, pz], idx) => {
              const isGatePost = pz === 4.18 && Math.abs(px) < 2;
              const postH = isGatePost ? 1.05 : 0.85;
              return (
                <group key={`post-${idx}`} position={[px, 0.16, pz]}>
                  <mesh
                    position={[0, postH / 2, 0]}
                    geometry={isGatePost ? shared.geos.postGate : shared.geos.postRegular}
                    material={isGatePost ? shared.mats.postGate : shared.mats.postRegular}
                    raycast={NOOP_RAYCAST}
                  />
                  {isGatePost && (
                    <mesh
                      position={[0, postH + 0.08, 0]}
                      geometry={shared.geos.postGateCap}
                      material={shared.mats.postGateCap}
                      raycast={NOOP_RAYCAST}
                    />
                  )}
                </group>
              );
            })}

            {/* Back Fence Rails (z = -4.18) */}
            {[0.44, 0.74].map((ry) => (
              <mesh
                key={`back-${ry}`}
                position={[0, ry, -4.18]}
                geometry={shared.geos.railLongX}
                material={shared.mats.rail}
                raycast={NOOP_RAYCAST}
              />
            ))}

            {/* Left Fence Rails (x = -4.18) */}
            {[0.44, 0.74].map((ry) => (
              <mesh
                key={`left-${ry}`}
                position={[-4.18, ry, 0]}
                geometry={shared.geos.railLongZ}
                material={shared.mats.rail}
                raycast={NOOP_RAYCAST}
              />
            ))}

            {/* Right Fence Rails (x = +4.18) */}
            {[0.44, 0.74].map((ry) => (
              <mesh
                key={`right-${ry}`}
                position={[4.18, ry, 0]}
                geometry={shared.geos.railLongZ}
                material={shared.mats.rail}
                raycast={NOOP_RAYCAST}
              />
            ))}

            {/* Front Fence Rails — Left Wing (x: -4.18 .. -1.48) */}
            {[0.44, 0.74].map((ry) => (
              <mesh
                key={`front-l-${ry}`}
                position={[-2.83, ry, 4.18]}
                geometry={shared.geos.railFrontWing}
                material={shared.mats.rail}
                raycast={NOOP_RAYCAST}
              />
            ))}

            {/* Front Fence Rails — Right Wing (x: +1.48 .. +4.18) */}
            {[0.44, 0.74].map((ry) => (
              <mesh
                key={`front-r-${ry}`}
                position={[2.83, ry, 4.18]}
                geometry={shared.geos.railFrontWing}
                material={shared.mats.rail}
                raycast={NOOP_RAYCAST}
              />
            ))}

            {/* Stepping pavers leading into the farm front gate */}
            {[4.75, 5.55, 6.35].map((pz, idx) => (
              <mesh
                key={`farm-paver-${idx}`}
                position={[0, 0.03 - idx * 0.01, pz]}
                geometry={shared.geos.paver}
                material={shared.mats.paver}
                receiveShadow={shadowsEnabled}
                raycast={NOOP_RAYCAST}
              />
            ))}
          </group>

          {FARM_PLOT_OFFSETS.map((offset, idx) => {
            const plot = plots[idx];
            if (!plot) return null;
            const isUnlocked = idx < unlockedPlotCount;
            const isSelected = selectedPlotId === idx;
            const seed = plot.seedId ? getSeedById(plot.seedId) : null;
            const stage = computePlotStage(plot, seed, nowMs);
            const progress = computeGrowthProgress(plot, seed, nowMs);

            const borderMat = isSelected
              ? shared.mats.borderSelected
              : stage === "ready"
              ? shared.mats.borderReady
              : isUnlocked
              ? shared.mats.borderUnlocked
              : shared.mats.borderLocked;
            const soilMat = !isUnlocked
              ? shared.mats.soilLocked
              : plot.watered
              ? shared.mats.soilWet
              : shared.mats.soilDry;
            const furrowMat = plot.watered ? shared.mats.furrowWet : shared.mats.furrowDry;

            return (
              <group key={idx} position={[offset.x, 0, offset.z]}>
                {/* Wooden border frame */}
                <mesh
                  position={[0, 0.18, 0]}
                  geometry={shared.geos.plotBorder}
                  material={borderMat}
                  receiveShadow={shadowsEnabled}
                  raycast={NOOP_RAYCAST}
                />

                {/* Soil interior (clickable plot hitbox) */}
                <mesh
                  position={[0, 0.2, 0]}
                  geometry={shared.geos.plotSoil}
                  material={soilMat}
                  receiveShadow={shadowsEnabled}
                  userData={{ farmPlotId: idx }}
                  onPointerDown={handlePlotPointerDown}
                  onPointerOver={(e) => {
                    e.stopPropagation();
                    setHoveredTarget(true);
                  }}
                  onPointerOut={() => setHoveredTarget(false)}
                  onClick={handlePlotPointerClick(idx)}
                />

                {/* Soil furrows */}
                {isUnlocked &&
                  [-0.54, 0, 0.54].map((fz) => (
                    <mesh
                      key={fz}
                      position={[0, 0.31, fz]}
                      geometry={shared.geos.furrow}
                      material={furrowMat}
                      raycast={NOOP_RAYCAST}
                    />
                  ))}

                {/* Plant crop mesh */}
                {isUnlocked && seed && stage !== "empty" && (
                  <CropMesh
                    seed={seed}
                    stage={stage}
                    progress={progress}
                    mutation={plot.mutation}
                    watered={plot.watered}
                    phaseOffset={idx * 0.7}
                    isPaused={isPaused}
                  />
                )}
              </group>
            );
          })}
        </group>

        {/* === BIBI FLORA: SEED NPC & STALL (Aligned straight with Farm terrace) === */}
        <group
          name="BibiFloraStall"
          position={[SEED_NPC_LOCAL_OFFSET.x, 0, SEED_NPC_LOCAL_OFFSET.z]}
          scale={1.32}
          onClick={handleNpcPointerClick}
          onPointerOver={(e) => {
            e.stopPropagation();
            setHoveredTarget(true);
          }}
          onPointerOut={() => setHoveredTarget(false)}
        >
          {/* Solid foundation skirt matching farm deck height */}
          <mesh position={[0, -0.18, 0.28]} receiveShadow={shadowsEnabled} raycast={NOOP_RAYCAST}>
            <boxGeometry args={[2.35, 0.6, 1.9]} />
            <meshStandardMaterial color="#7a5c3c" roughness={0.96} />
          </mesh>
          <mesh position={[0, 0.06, 0.28]} receiveShadow={shadowsEnabled}>
            <boxGeometry args={[2.3, 0.14, 1.85]} />
            <meshStandardMaterial color="#8f754f" roughness={0.95} />
          </mesh>

          {/* Invisible comfortable click hitbox for Bibi Flora (material.visible=false still raycasts cleanly) */}
          <mesh
            position={[0, 1.05, 0.18]}
            userData={{ landmarkId: "seed_npc" }}
          >
            <boxGeometry args={[2.45, 2.5, 2.2]} />
            <meshBasicMaterial visible={false} />
          </mesh>

          {/* Warm hanging canopy lantern bulb clearly visible below front lip of awning */}
          <mesh position={[0, 1.81, 0.92]} raycast={NOOP_RAYCAST}>
            <cylinderGeometry args={[0.018, 0.018, 0.22, 6]} />
            <meshBasicMaterial color="#27272a" />
          </mesh>
          <mesh
            position={[0, 1.66, 0.92]}
            geometry={shared.geos.stallBulb}
            material={shared.mats.stallBulb}
            raycast={NOOP_RAYCAST}
          />

          {/* Small wooden counter in front of Bibi Flora */}
          <mesh
            position={[0, 0.4, 0.66]}
            castShadow={shadowsEnabled}
            receiveShadow={shadowsEnabled}
          >
            <boxGeometry args={[1.75, 0.64, 0.56]} />
            <meshStandardMaterial color="#9c6644" roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.74, 0.66]}>
            <boxGeometry args={[1.88, 0.08, 0.66]} />
            <meshStandardMaterial color="#ddb892" roughness={0.82} />
          </mesh>

          {/* Seed bags on counter */}
          <mesh position={[-0.45, 0.88, 0.68]}>
            <boxGeometry args={[0.26, 0.24, 0.2]} />
            <meshStandardMaterial color="#ef4444" roughness={0.75} />
          </mesh>
          <mesh position={[0, 0.88, 0.68]}>
            <boxGeometry args={[0.26, 0.24, 0.2]} />
            <meshStandardMaterial color="#22c55e" roughness={0.75} />
          </mesh>
          <mesh position={[0.45, 0.88, 0.68]}>
            <boxGeometry args={[0.26, 0.24, 0.2]} />
            <meshStandardMaterial color="#a855f7" roughness={0.75} />
          </mesh>

          {/* Canopy posts & striped green/cream awning */}
          <mesh position={[-0.78, 1.08, 0.45]} raycast={NOOP_RAYCAST}>
            <cylinderGeometry args={[0.05, 0.05, 2.0, 6]} />
            <meshStandardMaterial color="#7f5539" roughness={0.9} />
          </mesh>
          <mesh position={[0.78, 1.08, 0.45]} raycast={NOOP_RAYCAST}>
            <cylinderGeometry args={[0.05, 0.05, 2.0, 6]} />
            <meshStandardMaterial color="#7f5539" roughness={0.9} />
          </mesh>
          <mesh
            position={[0, 2.06, 0.36]}
            rotation={[0.22, 0, 0]}
            castShadow={shadowsEnabled}
          >
            <boxGeometry args={[2.0, 0.14, 1.35]} />
            <meshStandardMaterial color="#16a34a" roughness={0.72} />
          </mesh>
          <mesh
            position={[0, 2.08, 0.36]}
            rotation={[0.22, 0, 0]}
          >
            <boxGeometry args={[0.65, 0.15, 1.36]} />
            <meshStandardMaterial color="#fef3c7" roughness={0.75} />
          </mesh>

          {/* Bibi Flora Body (Yellow Juro-like Chubby Slime + Straw Hat) */}
          <group ref={npcBodyRef} position={[0, 0.64, -0.02]}>
            <mesh scale={[1.15, 0.92, 1.05]} castShadow={shadowsEnabled}>
              <sphereGeometry args={[0.56, 20, 16]} />
              <meshStandardMaterial
                color="#facc15"
                emissive="#eab308"
                emissiveIntensity={0.2}
                roughness={0.22}
                metalness={0.04}
              />
            </mesh>
            <mesh position={[-0.2, 0.08, 0.51]} raycast={NOOP_RAYCAST}>
              <sphereGeometry args={[0.068, 10, 8]} />
              <meshStandardMaterial color="#18181b" roughness={0.3} />
            </mesh>
            <mesh position={[0.2, 0.08, 0.51]} raycast={NOOP_RAYCAST}>
              <sphereGeometry args={[0.068, 10, 8]} />
              <meshStandardMaterial color="#18181b" roughness={0.3} />
            </mesh>
            <mesh position={[-0.18, 0.1, 0.57]} raycast={NOOP_RAYCAST}>
              <sphereGeometry args={[0.022, 6, 6]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>
            <mesh position={[0.22, 0.1, 0.57]} raycast={NOOP_RAYCAST}>
              <sphereGeometry args={[0.022, 6, 6]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>
            <mesh position={[-0.32, -0.04, 0.45]} scale={[1.3, 0.7, 0.5]} raycast={NOOP_RAYCAST}>
              <sphereGeometry args={[0.075, 8, 6]} />
              <meshBasicMaterial color="#fb7185" transparent opacity={0.7} />
            </mesh>
            <mesh position={[0.32, -0.04, 0.45]} scale={[1.3, 0.7, 0.5]} raycast={NOOP_RAYCAST}>
              <sphereGeometry args={[0.075, 8, 6]} />
              <meshBasicMaterial color="#fb7185" transparent opacity={0.7} />
            </mesh>

            {/* Straw Hat (Topi Jerami) */}
            <group position={[0, 0.44, -0.02]} rotation={[-0.08, 0, 0]}>
              <mesh>
                <cylinderGeometry args={[0.78, 0.82, 0.07, 18]} />
                <meshStandardMaterial
                  color="#eab308"
                  emissive="#ca8a04"
                  emissiveIntensity={0.14}
                  roughness={0.85}
                />
              </mesh>
              <mesh position={[0, 0.19, 0]}>
                <cylinderGeometry args={[0.38, 0.44, 0.32, 16]} />
                <meshStandardMaterial
                  color="#f59e0b"
                  emissive="#d97706"
                  emissiveIntensity={0.14}
                  roughness={0.85}
                />
              </mesh>
              <mesh position={[0, 0.07, 0]} raycast={NOOP_RAYCAST}>
                <cylinderGeometry args={[0.45, 0.45, 0.07, 16]} />
                <meshStandardMaterial color="#dc2626" roughness={0.65} />
              </mesh>
            </group>
          </group>
        </group>
      </group>

      {/* World-space stepping stone path connecting Bibi Flora's counter straight to the sandy trail */}
      {floraWorldPavers.map((paver, idx) => (
        <mesh
          key={`flora-world-paver-${idx}`}
          position={[paver.x, paver.y, paver.z]}
          geometry={shared.geos.paver}
          material={shared.mats.paver}
          receiveShadow={shadowsEnabled}
          raycast={NOOP_RAYCAST}
        />
      ))}

      {/* World-space RPG nameplate / contextual card above Bibi Flora (matches ValleyVisitor3D) */}
      <Html
        position={[
          JURO_SEED_NPC_POS.x,
          seedNpcGroundY + (isSeedNpcMenuOpen ? 3.35 : 3.15),
          JURO_SEED_NPC_POS.z,
        ]}
        center
        zIndexRange={isSeedNpcMenuOpen ? [80, 0] : [20, 0]}
        style={{ pointerEvents: "none" }}
      >
        {isSeedNpcMenuOpen ? (
          <LandmarkActionMenuCard
            menuId="bibi-flora"
            headerIcon={<RpgFloraNpcIcon size={17} />}
            title="Bibi Flora"
            closeLabel="Tutup menu Bibi Flora"
            onClose={() => onCloseSeedNpcMenu?.()}
            actionIcon={<RpgSproutIcon size={15} />}
            actionLabel="Kios Benih"
            actionColorClass="bg-emerald-600 hover:bg-emerald-700 text-white"
            onAction={() => onStartSeedShop?.()}
          />
        ) : (
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onSeedNpcClick();
            }}
            className="pointer-events-auto cursor-pointer inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[5px] bg-[#FDFBF7] border-2 border-charcoal shadow-[0_2px_0_#18181B] hover:border-juro-orange whitespace-nowrap select-none"
          >
            <RpgFloraNpcIcon size={13} />
            <span className="font-sans text-[11px] font-bold text-charcoal leading-none">
              Bibi Flora
            </span>
          </button>
        )}
      </Html>
      </>
    );
  }
);
