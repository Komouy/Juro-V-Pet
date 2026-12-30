import React, { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import {
  FARM_ROT_Y,
  JURO_SEED_NPC_POS,
  groundHeightAt,
} from "../../../engine/world/mapTerrain";
import { NOOP_RAYCAST } from "./worldBuilderTypes";
import { LandmarkActionMenuCard } from "../viewport/LandmarkActionMenuCard";
import { WorldOverlay } from "../viewport/WorldOverlay";
import { RpgFloraNpcIcon, RpgSproutIcon } from "../../ui/JuroRpgIcons";
import { useFarmStore } from "../../../stores/farmStore";
import type { FloraKioskLevel } from "../../../data/farmCatalog";

export interface BibiFloraTierOrnamentsProps {
  floraLevel: FloraKioskLevel;
  stallBulbGeo: THREE.BufferGeometry;
  stallBulbMat: THREE.Material;
  shadowsEnabled?: boolean;
}

interface SharedFloraTierAssets {
  planterBoxGeo: THREE.BoxGeometry;
  soilGeo: THREE.BoxGeometry;
  leafSphereGeoA: THREE.SphereGeometry;
  leafSphereGeoB: THREE.SphereGeometry;
  budGeoA: THREE.SphereGeometry;
  budGeoB: THREE.SphereGeometry;
  cordGeo: THREE.CylinderGeometry;
  jarGeo: THREE.CylinderGeometry;
  jarCapGeo: THREE.CylinderGeometry;
  pennantGeo: THREE.BoxGeometry;
  vineRingGeo: THREE.CylinderGeometry;
  blossomGeo: THREE.SphereGeometry;
  petalGeo: THREE.SphereGeometry;
  woodDarkMat: THREE.MeshStandardMaterial;
  soilMat: THREE.MeshStandardMaterial;
  leafGreenMat: THREE.MeshStandardMaterial;
  leafDeepMat: THREE.MeshStandardMaterial;
  cordMat: THREE.MeshBasicMaterial;
  jarCapMat: THREE.MeshStandardMaterial;
  budOrangeMat: THREE.MeshStandardMaterial;
  budCoralMat: THREE.MeshStandardMaterial;
  budYellowMat: THREE.MeshStandardMaterial;
  jarGreenMat: THREE.MeshStandardMaterial;
  jarAmberMat: THREE.MeshStandardMaterial;
  jarPurpleMat: THREE.MeshStandardMaterial;
  jarRedMat: THREE.MeshStandardMaterial;
  pennantCreamMat: THREE.MeshStandardMaterial;
  goldMat: THREE.MeshStandardMaterial;
  starPetalMat: THREE.MeshStandardMaterial;
  blossomRoseMat: THREE.MeshStandardMaterial;
}

let _sharedFloraTierAssets: SharedFloraTierAssets | null = null;
function getSharedFloraTierAssets(): SharedFloraTierAssets {
  if (!_sharedFloraTierAssets) {
    _sharedFloraTierAssets = {
      planterBoxGeo: new THREE.BoxGeometry(0.24, 0.28, 0.48),
      soilGeo: new THREE.BoxGeometry(0.2, 0.05, 0.44),
      leafSphereGeoA: new THREE.SphereGeometry(0.095, 8, 6),
      leafSphereGeoB: new THREE.SphereGeometry(0.09, 8, 6),
      budGeoA: new THREE.SphereGeometry(0.048, 8, 6),
      budGeoB: new THREE.SphereGeometry(0.042, 8, 6),
      cordGeo: new THREE.CylinderGeometry(0.015, 0.015, 0.22, 6),
      jarGeo: new THREE.CylinderGeometry(0.085, 0.09, 0.18, 8),
      jarCapGeo: new THREE.CylinderGeometry(0.062, 0.062, 0.04, 8),
      pennantGeo: new THREE.BoxGeometry(0.16, 0.16, 0.03),
      vineRingGeo: new THREE.CylinderGeometry(0.072, 0.072, 0.09, 8),
      blossomGeo: new THREE.SphereGeometry(0.04, 8, 6),
      petalGeo: new THREE.SphereGeometry(0.052, 8, 6),
      woodDarkMat: new THREE.MeshStandardMaterial({ color: "#7f5539", roughness: 0.9 }),
      soilMat: new THREE.MeshStandardMaterial({ color: "#4a311e", roughness: 0.95 }),
      leafGreenMat: new THREE.MeshStandardMaterial({ color: "#16a34a", roughness: 0.78 }),
      leafDeepMat: new THREE.MeshStandardMaterial({ color: "#15803d", roughness: 0.8 }),
      cordMat: new THREE.MeshBasicMaterial({ color: "#27272a" }),
      jarCapMat: new THREE.MeshStandardMaterial({ color: "#fde68a", roughness: 0.7 }),
      budOrangeMat: new THREE.MeshStandardMaterial({ color: "#f97316", roughness: 0.55 }),
      budCoralMat: new THREE.MeshStandardMaterial({ color: "#fb7185", roughness: 0.55 }),
      budYellowMat: new THREE.MeshStandardMaterial({ color: "#fde047", roughness: 0.5 }),
      jarGreenMat: new THREE.MeshStandardMaterial({ color: "#22c55e", roughness: 0.45 }),
      jarAmberMat: new THREE.MeshStandardMaterial({ color: "#f59e0b", roughness: 0.45 }),
      jarPurpleMat: new THREE.MeshStandardMaterial({ color: "#a855f7", roughness: 0.45 }),
      jarRedMat: new THREE.MeshStandardMaterial({ color: "#ef4444", roughness: 0.45 }),
      pennantCreamMat: new THREE.MeshStandardMaterial({ color: "#fef3c7", roughness: 0.72 }),
      goldMat: new THREE.MeshStandardMaterial({ color: "#eab308", metalness: 0.25, roughness: 0.45 }),
      starPetalMat: new THREE.MeshStandardMaterial({
        color: "#facc15",
        emissive: "#f59e0b",
        emissiveIntensity: 0.38,
        roughness: 0.3,
      }),
      blossomRoseMat: new THREE.MeshStandardMaterial({ color: "#f43f5e", roughness: 0.45 }),
    };
  }
  return _sharedFloraTierAssets;
}

const FLORA_JAR_SPECS = [
  { x: -0.52, y: 0.69, kind: "green" },
  { x: -0.18, y: 0.69, kind: "amber" },
  { x: 0.18, y: 0.69, kind: "purple" },
  { x: 0.52, y: 0.69, kind: "red" },
  { x: -0.48, y: 1.11, kind: "red" },
  { x: -0.12, y: 1.11, kind: "green" },
  { x: 0.24, y: 1.11, kind: "amber" },
  { x: 0.56, y: 1.11, kind: "purple" },
] as const;

/**
 * Progressive 3D stall upgrades matching FLORA_KIOSK_TIERS (Lv.1-4).
 * Every decorative mesh uses NOOP_RAYCAST and stays strictly inside the
 * existing foundation footprint (x in [-1.14, 1.14], z in [-0.62, 1.16]).
 * Repeated geometries and materials are shared across tiers.
 */
export const BibiFloraTierOrnaments: React.FC<BibiFloraTierOrnamentsProps> = React.memo(
  ({ floraLevel, stallBulbGeo, stallBulbMat, shadowsEnabled = false }) => {
    const a = getSharedFloraTierAssets();
    const jarMats = {
      green: a.jarGreenMat,
      amber: a.jarAmberMat,
      purple: a.jarPurpleMat,
      red: a.jarRedMat,
    };

    return (
      <>
        {floraLevel >= 2 && (
          <group name="flora-tier-2">
            {/* Flanking wooden flower planter boxes with sprouts and berry/pumpkin buds */}
            {[-1.03, 1.03].map((px, idx) => (
              <group key={px} position={[px, 0, 0.62]}>
                <mesh
                  position={[0, 0.27, 0]}
                  geometry={a.planterBoxGeo}
                  material={a.woodDarkMat}
                  castShadow={shadowsEnabled}
                  receiveShadow={shadowsEnabled}
                  raycast={NOOP_RAYCAST}
                />
                <mesh
                  position={[0, 0.42, 0]}
                  geometry={a.soilGeo}
                  material={a.soilMat}
                  raycast={NOOP_RAYCAST}
                />
                <mesh
                  position={[0, 0.5, -0.1]}
                  geometry={a.leafSphereGeoA}
                  material={a.leafGreenMat}
                  raycast={NOOP_RAYCAST}
                />
                <mesh
                  position={[0, 0.5, 0.1]}
                  geometry={a.leafSphereGeoB}
                  material={a.leafDeepMat}
                  raycast={NOOP_RAYCAST}
                />
                <mesh
                  position={[idx === 0 ? 0.03 : -0.03, 0.58, -0.09]}
                  geometry={a.budGeoA}
                  material={idx === 0 ? a.budOrangeMat : a.budCoralMat}
                  raycast={NOOP_RAYCAST}
                />
                <mesh
                  position={[idx === 0 ? -0.03 : 0.03, 0.56, 0.11]}
                  geometry={a.budGeoB}
                  material={a.budYellowMat}
                  raycast={NOOP_RAYCAST}
                />
              </group>
            ))}

            {/* Twin warm hanging side bulbs under front awning corners */}
            {[-0.74, 0.74].map((bx) => (
              <group key={bx}>
                <mesh
                  position={[bx, 1.81, 0.88]}
                  geometry={a.cordGeo}
                  material={a.cordMat}
                  raycast={NOOP_RAYCAST}
                />
                <mesh
                  position={[bx, 1.66, 0.88]}
                  geometry={stallBulbGeo}
                  material={stallBulbMat}
                  raycast={NOOP_RAYCAST}
                />
              </group>
            ))}
          </group>
        )}

        {floraLevel >= 3 && (
          <group name="flora-tier-3">
            {/* Rear wooden seed display shelf rack */}
            <mesh
              position={[0, 0.78, -0.58]}
              castShadow={shadowsEnabled}
              receiveShadow={shadowsEnabled}
              raycast={NOOP_RAYCAST}
            >
              <boxGeometry args={[1.64, 1.22, 0.07]} />
              <meshStandardMaterial color="#6c472d" roughness={0.9} />
            </mesh>
            <mesh position={[-0.78, 0.78, -0.5]} raycast={NOOP_RAYCAST}>
              <boxGeometry args={[0.08, 1.26, 0.18]} />
              <meshStandardMaterial color="#5b3a24" roughness={0.9} />
            </mesh>
            <mesh position={[0.78, 0.78, -0.5]} raycast={NOOP_RAYCAST}>
              <boxGeometry args={[0.08, 1.26, 0.18]} />
              <meshStandardMaterial color="#5b3a24" roughness={0.9} />
            </mesh>
            <mesh position={[0, 0.56, -0.47]} raycast={NOOP_RAYCAST}>
              <boxGeometry args={[1.52, 0.06, 0.22]} />
              <meshStandardMaterial color="#8f633e" roughness={0.85} />
            </mesh>
            <mesh position={[0, 0.98, -0.47]} raycast={NOOP_RAYCAST}>
              <boxGeometry args={[1.52, 0.06, 0.22]} />
              <meshStandardMaterial color="#8f633e" roughness={0.85} />
            </mesh>

            {/* Stocked seed jars and crates on rear shelves (shared geometries & materials) */}
            {FLORA_JAR_SPECS.map((jar, idx) => (
              <group key={idx} position={[jar.x, jar.y, -0.47]}>
                <mesh
                  geometry={a.jarGeo}
                  material={jarMats[jar.kind]}
                  raycast={NOOP_RAYCAST}
                />
                <mesh
                  position={[0, 0.105, 0]}
                  geometry={a.jarCapGeo}
                  material={a.jarCapMat}
                  raycast={NOOP_RAYCAST}
                />
              </group>
            ))}

            {/* Brass counter front trim strip */}
            <mesh position={[0, 0.74, 0.995]} material={a.goldMat} raycast={NOOP_RAYCAST}>
              <boxGeometry args={[1.88, 0.055, 0.03]} />
            </mesh>

            {/* Botanical pennant tabs along front awning lip */}
            {[-0.68, -0.34, 0, 0.34, 0.68].map((px, idx) => (
              <mesh
                key={px}
                position={[px, 1.87, 0.98]}
                geometry={a.pennantGeo}
                material={
                  idx % 3 === 0 ? a.jarAmberMat : idx % 3 === 1 ? a.leafDeepMat : a.pennantCreamMat
                }
                raycast={NOOP_RAYCAST}
              />
            ))}
          </group>
        )}

        {floraLevel >= 4 && (
          <group name="flora-tier-4">
            {/* Mini brass-and-glass greenhouse skylight ridge atop canopy */}
            <group position={[0, 2.22, 0.36]} rotation={[0.22, 0, 0]}>
              <mesh position={[0, 0, 0]} raycast={NOOP_RAYCAST}>
                <boxGeometry args={[1.28, 0.06, 0.78]} />
                <meshStandardMaterial color="#d97706" metalness={0.3} roughness={0.4} />
              </mesh>
              <mesh position={[0, 0.14, 0]} raycast={NOOP_RAYCAST}>
                <boxGeometry args={[1.16, 0.22, 0.68]} />
                <meshStandardMaterial
                  color="#bae6fd"
                  emissive="#38bdf8"
                  emissiveIntensity={0.2}
                  transparent
                  opacity={0.74}
                  roughness={0.18}
                />
              </mesh>
              <mesh position={[0, 0.27, 0]} raycast={NOOP_RAYCAST}>
                <boxGeometry args={[1.22, 0.05, 0.1]} />
                <meshStandardMaterial color="#f59e0b" metalness={0.35} roughness={0.35} />
              </mesh>

              {/* Glowing golden Bunga Bintang crest emblem on skylight front */}
              <group position={[0, 0.18, 0.38]}>
                <mesh raycast={NOOP_RAYCAST}>
                  <sphereGeometry args={[0.055, 8, 6]} />
                  <meshStandardMaterial
                    color="#fb7185"
                    emissive="#f43f5e"
                    emissiveIntensity={0.28}
                    roughness={0.35}
                  />
                </mesh>
                {[
                  [0, 0.095, 0],
                  [0, -0.095, 0],
                  [-0.095, 0, 0],
                  [0.095, 0, 0],
                ].map((pos, idx) => (
                  <mesh
                    key={idx}
                    position={pos as [number, number, number]}
                    geometry={a.petalGeo}
                    material={a.starPetalMat}
                    raycast={NOOP_RAYCAST}
                  />
                ))}
              </group>
            </group>

            {/* Flowering vine garlands wrapping both front canopy posts */}
            {[-0.78, 0.78].map((vx, postIdx) => (
              <group key={vx} position={[vx, 0, 0.45]}>
                {[0.72, 1.08, 1.44].map((vy, ringIdx) => (
                  <group key={vy} position={[0, vy, 0]}>
                    <mesh
                      geometry={a.vineRingGeo}
                      material={a.leafDeepMat}
                      raycast={NOOP_RAYCAST}
                    />
                    <mesh
                      position={[postIdx === 0 ? -0.075 : 0.075, 0, 0.04]}
                      geometry={a.blossomGeo}
                      material={ringIdx % 2 === 0 ? a.budYellowMat : a.blossomRoseMat}
                      raycast={NOOP_RAYCAST}
                    />
                  </group>
                ))}
              </group>
            ))}

            {/* Woven botanical welcome mat on front deck edge */}
            <mesh position={[0, 0.13, 1.04]} material={a.goldMat} raycast={NOOP_RAYCAST}>
              <boxGeometry args={[1.16, 0.02, 0.38]} />
            </mesh>
            <mesh position={[0, 0.135, 1.04]} raycast={NOOP_RAYCAST}>
              <boxGeometry args={[1.08, 0.025, 0.32]} />
              <meshStandardMaterial color="#14532d" roughness={0.88} />
            </mesh>
          </group>
        )}
      </>
    );
  }
);
BibiFloraTierOrnaments.displayName = "BibiFloraTierOrnaments";

export interface BibiFloraNPCProps {
  isPaused?: boolean;
  isMenuOpen: boolean;
  /** Hides the floating nameplate while another modal or menu has focus. */
  isLabelHidden?: boolean;
  /** Optional override for unit tests; defaults to live useFarmStore floraLevel. */
  floraLevel?: FloraKioskLevel;
  onSelectNpc: () => void;
  onStartSeedShop?: () => void;
  onCloseMenu?: () => void;
  shadowsEnabled?: boolean;
}

/**
 * Standalone 3D Bibi Flora seed merchant NPC & stall.
 * Uses a single invisible click hitbox + NOOP_RAYCAST on all visual meshes,
 * and renders its nameplate/menu through the shared WorldOverlay system.
 */
export const BibiFloraNPC: React.FC<BibiFloraNPCProps> = React.memo(
  ({
    isPaused = false,
    isMenuOpen,
    isLabelHidden = false,
    floraLevel,
    onSelectNpc,
    onStartSeedShop,
    onCloseMenu,
    shadowsEnabled = false,
  }) => {
    const storeFloraLevel = useFarmStore((s) => s.floraLevel);
    const activeFloraLevel: FloraKioskLevel = floraLevel ?? storeFloraLevel;
    const npcBodyRef = useRef<THREE.Group>(null);
    const pointerDownPosRef = useRef<{
      x: number;
      y: number;
      time: number;
      isTouch: boolean;
    } | null>(null);
    const [hovered, setHovered] = useState(false);

    useEffect(() => {
      if (typeof document === "undefined") return;
      if (hovered) {
        document.body.style.cursor = "pointer";
      }
      return () => {
        if (hovered && document.body.style.cursor === "pointer") {
          document.body.style.cursor = "auto";
        }
      };
    }, [hovered]);

    const shared = useMemo(() => {
      const geos = {
        stallBulb: new THREE.SphereGeometry(0.09, 8, 6),
      };
      const mats = {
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

    const groundY = useMemo(
      () => groundHeightAt(JURO_SEED_NPC_POS.x, JURO_SEED_NPC_POS.z),
      []
    );

    useFrame((state) => {
      if (isPaused || !npcBodyRef.current) return;
      const t = state.clock.elapsedTime;
      const breath = Math.sin(t * 2.1) * 0.03;
      npcBodyRef.current.scale.set(1 + breath, 1 - breath * 1.1, 1 + breath);
      npcBodyRef.current.position.y = 0.58 + Math.abs(Math.sin(t * 1.3)) * 0.04;
    });

    const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
      pointerDownPosRef.current = {
        x: e.nativeEvent.clientX,
        y: e.nativeEvent.clientY,
        time: Date.now(),
        isTouch: e.nativeEvent.pointerType === "touch",
      };
    };

    const handleClick = (e: ThreeEvent<MouseEvent>) => {
      if (e.nativeEvent.button !== undefined && e.nativeEvent.button !== 0) return;
      e.stopPropagation();
      if (pointerDownPosRef.current) {
        const dist = Math.hypot(
          e.nativeEvent.clientX - pointerDownPosRef.current.x,
          e.nativeEvent.clientY - pointerDownPosRef.current.y
        );
        const maxSlop = pointerDownPosRef.current.isTouch ? 24 : 12;
        const elapsed = Date.now() - pointerDownPosRef.current.time;
        pointerDownPosRef.current = null;
        if (dist > maxSlop || elapsed > 1200) {
          return;
        }
      }
      onSelectNpc();
    };

    const handleOver = (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      setHovered(true);
    };

    const handleOut = () => {
      setHovered(false);
    };

    return (
      <>
        <group
          name="BibiFloraStall"
          position={[JURO_SEED_NPC_POS.x, groundY, JURO_SEED_NPC_POS.z]}
          rotation={[0, FARM_ROT_Y, 0]}
          scale={1.32}
        >
          {/* Single invisible comfortable click hitbox for Bibi Flora */}
          <mesh
            position={[0, 1.05, 0.18]}
            userData={{ landmarkId: "seed_npc" }}
            onPointerDown={handlePointerDown}
            onClick={handleClick}
            onPointerOver={handleOver}
            onPointerOut={handleOut}
          >
            <boxGeometry args={[2.8, 3.0, 2.6]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>

          {/* Solid foundation skirt matching farm deck height */}
          <mesh position={[0, -0.18, 0.28]} receiveShadow={shadowsEnabled} raycast={NOOP_RAYCAST}>
            <boxGeometry args={[2.35, 0.6, 1.9]} />
            <meshStandardMaterial color="#7a5c3c" roughness={0.96} />
          </mesh>
          <mesh position={[0, 0.06, 0.28]} receiveShadow={shadowsEnabled} raycast={NOOP_RAYCAST}>
            <boxGeometry args={[2.3, 0.14, 1.85]} />
            <meshStandardMaterial color="#8f754f" roughness={0.95} />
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
            raycast={NOOP_RAYCAST}
          >
            <boxGeometry args={[1.75, 0.64, 0.56]} />
            <meshStandardMaterial color="#9c6644" roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.74, 0.66]} raycast={NOOP_RAYCAST}>
            <boxGeometry args={[1.88, 0.08, 0.66]} />
            <meshStandardMaterial color="#ddb892" roughness={0.82} />
          </mesh>

          {/* Seed bags on counter */}
          <mesh position={[-0.45, 0.88, 0.68]} raycast={NOOP_RAYCAST}>
            <boxGeometry args={[0.26, 0.24, 0.2]} />
            <meshStandardMaterial color="#ef4444" roughness={0.75} />
          </mesh>
          <mesh position={[0, 0.88, 0.68]} raycast={NOOP_RAYCAST}>
            <boxGeometry args={[0.26, 0.24, 0.2]} />
            <meshStandardMaterial color="#22c55e" roughness={0.75} />
          </mesh>
          <mesh position={[0.45, 0.88, 0.68]} raycast={NOOP_RAYCAST}>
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
            raycast={NOOP_RAYCAST}
          >
            <boxGeometry args={[2.0, 0.14, 1.35]} />
            <meshStandardMaterial color="#16a34a" roughness={0.72} />
          </mesh>
          <mesh
            position={[0, 2.08, 0.36]}
            rotation={[0.22, 0, 0]}
            raycast={NOOP_RAYCAST}
          >
            <boxGeometry args={[0.65, 0.15, 1.36]} />
            <meshStandardMaterial color="#fef3c7" roughness={0.75} />
          </mesh>

          <BibiFloraTierOrnaments
            floraLevel={activeFloraLevel}
            stallBulbGeo={shared.geos.stallBulb}
            stallBulbMat={shared.mats.stallBulb}
            shadowsEnabled={shadowsEnabled}
          />

          {/* Bibi Flora Body (Yellow Juro-like Chubby Slime + Straw Hat) */}
          <group ref={npcBodyRef} position={[0, 0.64, -0.02]}>
            <mesh scale={[1.15, 0.92, 1.05]} castShadow={shadowsEnabled} raycast={NOOP_RAYCAST}>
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
              <mesh raycast={NOOP_RAYCAST}>
                <cylinderGeometry args={[0.78, 0.82, 0.07, 18]} />
                <meshStandardMaterial
                  color="#eab308"
                  emissive="#ca8a04"
                  emissiveIntensity={0.14}
                  roughness={0.85}
                />
              </mesh>
              <mesh position={[0, 0.19, 0]} raycast={NOOP_RAYCAST}>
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

        <WorldOverlay
          id="bibi-flora"
          position={[JURO_SEED_NPC_POS.x, groundY + (isMenuOpen ? 3.35 : 3.15), JURO_SEED_NPC_POS.z]}
          zIndex={isMenuOpen ? 80 : 15}
        >
          {isMenuOpen ? (
            <LandmarkActionMenuCard
              menuId="bibi-flora"
              headerIcon={<RpgFloraNpcIcon size={17} />}
              title="Bibi Flora"
              closeLabel="Tutup menu Bibi Flora"
              onClose={() => onCloseMenu?.()}
              actionIcon={<RpgSproutIcon size={15} />}
              actionLabel="Kios Benih"
              actionColorClass="bg-emerald-600 hover:bg-emerald-700 text-white"
              onAction={() => onStartSeedShop?.()}
            />
          ) : isLabelHidden ? null : (
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onSelectNpc();
              }}
              className="pointer-events-auto cursor-pointer inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[5px] bg-[#FDFBF7] border-2 border-charcoal shadow-[0_2px_0_#18181B] hover:border-juro-orange whitespace-nowrap select-none"
            >
              <RpgFloraNpcIcon size={13} />
              <span className="font-sans text-[11px] font-bold text-charcoal leading-none">
                Bibi Flora
              </span>
            </button>
          )}
        </WorldOverlay>
      </>
    );
  }
);
BibiFloraNPC.displayName = "BibiFloraNPC";
