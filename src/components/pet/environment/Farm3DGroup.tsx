import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import {
  FARM_PLOT_OFFSETS,
  FARM_ROT_Y,
  JURO_FARM_POS,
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

export interface Farm3DGroupProps {
  nowMs?: number;
  isPaused?: boolean;
  selectedPlotId: number | null;
  onPlotClick: (plotId: number) => void;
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

interface SharedCropAssets {
  readyGemGeo: THREE.OctahedronGeometry;
  readyGemMat: THREE.MeshStandardMaterial;
  dropletGeo: THREE.SphereGeometry;
  dropletMatA: THREE.MeshStandardMaterial;
  dropletMatB: THREE.MeshStandardMaterial;
  haloGeo: THREE.RingGeometry;
  leafGreenMat: THREE.MeshStandardMaterial;
  leafLightMat: THREE.MeshStandardMaterial;
  stemDarkMat: THREE.MeshStandardMaterial;
  seedDotGeo: THREE.SphereGeometry;
  seedDotMat: THREE.MeshBasicMaterial;
}

let _sharedCropAssets: SharedCropAssets | null = null;
function getSharedCropAssets(): SharedCropAssets {
  if (!_sharedCropAssets) {
    _sharedCropAssets = {
      readyGemGeo: new THREE.OctahedronGeometry(0.085, 0),
      readyGemMat: new THREE.MeshStandardMaterial({
        color: "#facc15",
        emissive: "#f59e0b",
        emissiveIntensity: 0.45,
        roughness: 0.25,
      }),
      dropletGeo: new THREE.SphereGeometry(0.04, 7, 6),
      dropletMatA: new THREE.MeshStandardMaterial({
        color: "#38bdf8",
        emissive: "#0ea5e9",
        emissiveIntensity: 0.35,
        roughness: 0.15,
      }),
      dropletMatB: new THREE.MeshStandardMaterial({
        color: "#7dd3fc",
        emissive: "#0ea5e9",
        emissiveIntensity: 0.35,
        roughness: 0.15,
      }),
      haloGeo: new THREE.RingGeometry(0.42, 0.465, 24),
      leafGreenMat: new THREE.MeshStandardMaterial({ color: "#16a34a", roughness: 0.76 }),
      leafLightMat: new THREE.MeshStandardMaterial({ color: "#22c55e", roughness: 0.68 }),
      stemDarkMat: new THREE.MeshStandardMaterial({ color: "#15803d", roughness: 0.82 }),
      seedDotGeo: new THREE.SphereGeometry(0.026, 6, 5),
      seedDotMat: new THREE.MeshBasicMaterial({ color: "#fef08a" }),
    };
  }
  return _sharedCropAssets;
}

const _cropMaterialCache = new Map<string, THREE.MeshStandardMaterial>();
function getCachedCropMaterial(
  blendedColor: string,
  mutation: FarmPlotState["mutation"],
  emissiveColor: string,
  emissiveIntensity: number
): THREE.MeshStandardMaterial {
  const key = `${blendedColor}|${mutation}|${emissiveColor}|${emissiveIntensity}`;
  const existing = _cropMaterialCache.get(key);
  if (existing) return existing;
  const mat = new THREE.MeshStandardMaterial({
    color: blendedColor,
    emissive: emissiveColor,
    emissiveIntensity: mutation === "normal" ? 0.06 : emissiveIntensity * 0.85,
    roughness: mutation === "golden" ? 0.24 : mutation === "dewy" ? 0.26 : 0.48,
    metalness: mutation === "golden" ? 0.55 : 0.05,
  });
  _cropMaterialCache.set(key, mat);
  return mat;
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

  const sharedAssets = useMemo(() => getSharedCropAssets(), []);
  const blendedColor = useMemo(
    () => getBlendedCropColor(seed.cropColor, mutation),
    [seed.cropColor, mutation]
  );

  const cropMat = getCachedCropMaterial(
    blendedColor,
    mutation,
    mutSpec.emissiveColor,
    mutSpec.emissiveIntensity
  );

  return (
    <group ref={readyGroupRef} dispose={null} position={[0, 0.29, 0]} scale={baseScale}>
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

      {/* 2. WORTEL: rounded orange shoulder peeking from soil + bright splayed ferny crown */}
      {stage !== "sprout" && seed.shape === "root" && (
        <group position={[0, 0.02, 0]} rotation={[0.06, 0.2, -0.05]}>
          {/* Lower tapered root partly buried in soil */}
          <mesh position={[0, 0.1, 0]} rotation={[Math.PI, 0, 0]} material={cropMat} raycast={NOOP_RAYCAST}>
            <coneGeometry args={[0.21, 0.32, 12]} />
          </mesh>
          {/* Rounded carrot shoulder (removes harsh flat cup rim) */}
          <mesh position={[0, 0.25, 0]} scale={[1.0, 0.62, 1.0]} material={cropMat} raycast={NOOP_RAYCAST}>
            <sphereGeometry args={[0.21, 12, 9]} />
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

      {/* 2b. BAWANG PUTIH: umbi bulat krem bergalur + tunas hijau ramping */}
      {stage !== "sprout" && seed.shape === "garlic" && (
        <group position={[0, 0.04, 0]}>
          {[0, 1, 2, 3, 4].map((idx) => {
            const ang = (idx / 5) * Math.PI * 2;
            return (
              <mesh
                key={idx}
                position={[Math.cos(ang) * 0.09, 0.14, Math.sin(ang) * 0.09]}
                scale={[0.88, 0.96, 0.88]}
                material={cropMat}
                raycast={NOOP_RAYCAST}
              >
                <sphereGeometry args={[0.14, 9, 7]} />
              </mesh>
            );
          })}
          <mesh position={[0, 0.28, 0]} material={cropMat} raycast={NOOP_RAYCAST}>
            <coneGeometry args={[0.11, 0.18, 9]} />
          </mesh>
          <mesh dispose={null} position={[-0.04, 0.42, 0]} rotation={[0, 0, 0.18]} material={sharedAssets.leafLightMat} raycast={NOOP_RAYCAST}>
            <cylinderGeometry args={[0.022, 0.036, 0.28, 6]} />
          </mesh>
          <mesh dispose={null} position={[0.05, 0.4, 0.03]} rotation={[0.14, 0, -0.22]} material={sharedAssets.leafGreenMat} raycast={NOOP_RAYCAST}>
            <cylinderGeometry args={[0.02, 0.032, 0.24, 6]} />
          </mesh>
        </group>
      )}

      {/* 2c. DAUN BAWANG: rumpun batang putih ke hijau segar tegak */}
      {stage !== "sprout" && seed.shape === "scallion" && (
        <group position={[0, 0.02, 0]}>
          {[
            { x: -0.09, z: 0.04, rz: 0.16, rx: 0.06, h: 0.46 },
            { x: 0.0, z: -0.04, rz: -0.04, rx: -0.08, h: 0.54 },
            { x: 0.1, z: 0.05, rz: -0.18, rx: 0.1, h: 0.44 },
          ].map((stalk, idx) => (
            <group key={idx} position={[stalk.x, 0, stalk.z]} rotation={[stalk.rx, 0, stalk.rz]}>
              <mesh position={[0, 0.1, 0]} raycast={NOOP_RAYCAST}>
                <cylinderGeometry args={[0.042, 0.055, 0.2, 7]} />
                <meshStandardMaterial color="#f8fafc" roughness={0.62} />
              </mesh>
              <mesh position={[0, 0.18 + stalk.h * 0.42, 0]} material={cropMat} raycast={NOOP_RAYCAST}>
                <cylinderGeometry args={[0.024, 0.042, stalk.h, 7]} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {/* 3. SAWI PUTIH: berlapis daun hijau segar membungkus inti putih krem */}
      {stage !== "sprout" && seed.shape === "cabbage" && (
        <group position={[0, 0.04, 0]}>
          <mesh position={[0, 0.16, 0]} scale={[0.92, 1.25, 0.92]} raycast={NOOP_RAYCAST}>
            <sphereGeometry args={[0.17, 12, 10]} />
            <meshStandardMaterial color="#fefce8" roughness={0.68} />
          </mesh>
          {[0, 1, 2, 3, 4, 5].map((idx) => {
            const ang = (idx / 6) * Math.PI * 2;
            return (
              <mesh
                key={idx}
                position={[Math.cos(ang) * 0.15, 0.2, Math.sin(ang) * 0.15]}
                rotation={[Math.sin(ang) * 0.35, -ang, -Math.cos(ang) * 0.35]}
                scale={[0.85, 1.45, 0.42]}
                material={cropMat}
                raycast={NOOP_RAYCAST}
              >
                <sphereGeometry args={[0.15, 9, 7]} />
              </mesh>
            );
          })}
        </group>
      )}

      {/* 4. JAHE HANGAT: rimpang keemasan bercabang + tunas hijau ramping */}
      {stage !== "sprout" && seed.shape === "ginger" && (
        <group position={[0, 0.06, 0]}>
          {[
            [0, 0.1, 0, 0.14],
            [-0.13, 0.09, 0.05, 0.11],
            [0.14, 0.11, -0.04, 0.11],
            [0.04, 0.09, 0.13, 0.095],
          ].map(([gx, gy, gz, gr], idx) => (
            <mesh key={idx} position={[gx, gy, gz]} scale={[1.2, 0.78, 0.95]} material={cropMat} raycast={NOOP_RAYCAST}>
              <sphereGeometry args={[gr, 10, 8]} />
            </mesh>
          ))}
          <mesh dispose={null} position={[-0.04, 0.34, 0]} rotation={[0, 0, 0.15]} material={sharedAssets.leafGreenMat} raycast={NOOP_RAYCAST}>
            <cylinderGeometry args={[0.02, 0.03, 0.38, 6]} />
          </mesh>
          <mesh dispose={null} position={[0.06, 0.36, 0.02]} rotation={[0.1, 0, -0.18]} material={sharedAssets.leafLightMat} raycast={NOOP_RAYCAST}>
            <cylinderGeometry args={[0.02, 0.028, 0.42, 6]} />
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
          <mesh position={[0, 0.32, 0]} scale={[1.22, 0.72, 1.22]} material={cropMat} raycast={NOOP_RAYCAST}>
            <sphereGeometry args={[0.28, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.56]} />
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

      {/* 6. CABAI MERAH: semak hijau rimbun dengan buah cabai merah menggantung */}
      {stage !== "sprout" && seed.shape === "chili" && (
        <group position={[0, 0.02, 0]}>
          <mesh position={[0, 0.22, 0]} raycast={NOOP_RAYCAST}>
            <cylinderGeometry args={[0.032, 0.044, 0.42, 8]} />
            <meshStandardMaterial color="#15803d" roughness={0.76} />
          </mesh>
          {[
            [0, 0.38, 0, 0.18],
            [-0.14, 0.3, 0.08, 0.13],
            [0.14, 0.32, -0.06, 0.13],
          ].map(([cx, cy, cz, cr], idx) => (
            <mesh dispose={null} key={idx} position={[cx, cy, cz]} material={sharedAssets.leafGreenMat} raycast={NOOP_RAYCAST}>
              <sphereGeometry args={[cr, 9, 7]} />
            </mesh>
          ))}
          {[
            [-0.14, 0.22, 0.14, 0.32],
            [0.15, 0.24, 0.12, -0.28],
            [0.02, 0.2, -0.16, 0.18],
          ].map(([px, py, pz, rz], idx) => (
            <mesh key={idx} position={[px, py, pz]} rotation={[Math.PI, 0, rz]} material={cropMat} raycast={NOOP_RAYCAST}>
              <coneGeometry args={[0.055, 0.22, 8]} />
            </mesh>
          ))}
        </group>
      )}

      {/* Sleek thin mutation halo ring at soil base */}
      {mutation !== "normal" && (
        <mesh
          dispose={null}
          position={[0, 0.025, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          geometry={sharedAssets.haloGeo}
          raycast={NOOP_RAYCAST}
        >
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
          <mesh
            dispose={null}
            position={[-0.24, 0.06, 0.14]}
            geometry={sharedAssets.dropletGeo}
            material={sharedAssets.dropletMatA}
            raycast={NOOP_RAYCAST}
          />
          <mesh
            dispose={null}
            position={[0.24, 0.12, -0.1]}
            geometry={sharedAssets.dropletGeo}
            material={sharedAssets.dropletMatB}
            scale={0.9}
            raycast={NOOP_RAYCAST}
          />
        </group>
      )}

      {/* Subtle golden ready-to-harvest indicator diamond */}
      {isReady && (
        <mesh
          dispose={null}
          position={[0, 0.84, 0]}
          rotation={[0, Math.PI / 4, 0]}
          geometry={sharedAssets.readyGemGeo}
          material={sharedAssets.readyGemMat}
          raycast={NOOP_RAYCAST}
        />
      )}
    </group>
  );
});

interface SharedFarmPlotAssets {
  geos: {
    postRegular: THREE.BoxGeometry;
    postGate: THREE.BoxGeometry;
    postGateCap: THREE.BoxGeometry;
    railLongX: THREE.BoxGeometry;
    railLongZ: THREE.BoxGeometry;
    railFrontWing: THREE.BoxGeometry;
    plotBorder: THREE.BoxGeometry;
    plotSoil: THREE.BoxGeometry;
    furrow: THREE.BoxGeometry;
  };
  mats: {
    postRegular: THREE.MeshStandardMaterial;
    postGate: THREE.MeshStandardMaterial;
    postGateCap: THREE.MeshStandardMaterial;
    rail: THREE.MeshStandardMaterial;
    borderSelected: THREE.MeshStandardMaterial;
    borderReady: THREE.MeshStandardMaterial;
    borderUnlocked: THREE.MeshStandardMaterial;
    borderLocked: THREE.MeshStandardMaterial;
    soilLocked: THREE.MeshStandardMaterial;
    soilDry: THREE.MeshStandardMaterial;
    soilWet: THREE.MeshStandardMaterial;
    furrowDry: THREE.MeshStandardMaterial;
    furrowWet: THREE.MeshStandardMaterial;
  };
}

let _sharedFarmPlotAssets: SharedFarmPlotAssets | null = null;
function getSharedFarmPlotAssets(): SharedFarmPlotAssets {
  if (!_sharedFarmPlotAssets) {
    _sharedFarmPlotAssets = {
      geos: {
        postRegular: new THREE.BoxGeometry(0.18, 0.85, 0.18),
        postGate: new THREE.BoxGeometry(0.24, 1.05, 0.24),
        postGateCap: new THREE.BoxGeometry(0.3, 0.12, 0.3),
        railLongX: new THREE.BoxGeometry(8.4, 0.11, 0.09),
        railLongZ: new THREE.BoxGeometry(0.09, 0.11, 8.4),
        railFrontWing: new THREE.BoxGeometry(2.7, 0.11, 0.09),
        plotBorder: new THREE.BoxGeometry(2.28, 0.2, 2.28),
        plotSoil: new THREE.BoxGeometry(1.98, 0.2, 1.98),
        furrow: new THREE.BoxGeometry(1.76, 0.04, 0.2),
      },
      mats: {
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
      },
    };
  }
  return _sharedFarmPlotAssets;
}

/**
 * 3D Farm ("Kebun Lembah") beside the Shop.
 * Aligned cleanly side-by-side (rotation 0) with raised timber deck so zero grass clips through.
 */
export const Farm3DGroup: React.FC<Farm3DGroupProps> = React.memo(
  ({
    nowMs: nowMsProp,
    isPaused = false,
    selectedPlotId,
    onPlotClick,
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

    // Module-level singleton geometries & materials prevent React 19 StrictMode / route-switch disposal races
    const shared = getSharedFarmPlotAssets();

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

    return (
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
                    dispose={null}
                    position={[0, postH / 2, 0]}
                    geometry={isGatePost ? shared.geos.postGate : shared.geos.postRegular}
                    material={isGatePost ? shared.mats.postGate : shared.mats.postRegular}
                    raycast={NOOP_RAYCAST}
                  />
                  {isGatePost && (
                    <mesh
                      dispose={null}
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
                dispose={null}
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
                dispose={null}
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
                dispose={null}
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
                dispose={null}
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
                dispose={null}
                key={`front-r-${ry}`}
                position={[2.83, ry, 4.18]}
                geometry={shared.geos.railFrontWing}
                material={shared.mats.rail}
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
                  dispose={null}
                  position={[0, 0.18, 0]}
                  geometry={shared.geos.plotBorder}
                  material={borderMat}
                  receiveShadow={shadowsEnabled}
                  raycast={NOOP_RAYCAST}
                />

                {/* Soil interior (clickable plot hitbox) */}
                <mesh
                  dispose={null}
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
                      dispose={null}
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
      </group>
    );
  }
);
