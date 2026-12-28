import React, { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import {
  getActiveVisitorsForDate,
  type VisitorId,
  type VisitorSpec,
} from "../../../data/visitorCatalog";
import { groundHeightAt } from "../../../engine/world/mapTerrain";
import { NOOP_RAYCAST } from "./worldBuilderTypes";
import { LandmarkActionMenuCard } from "../viewport/LandmarkActionMenuCard";
import {
  RpgLanternFoxIcon,
  RpgLanternIcon,
  RpgMealBowlIcon,
  RpgTravelerIcon,
} from "../../ui/JuroRpgIcons";

export interface ValleyVisitor3DProps {
  now?: Date;
  isPaused?: boolean;
  onSelectVisitor: (visitor: VisitorSpec) => void;
  openVisitorMenuId?: VisitorId | null;
  onStartVisitorTrade?: (visitor: VisitorSpec) => void;
  onCloseVisitorMenu?: () => void;
}

const SingleVisitorMesh: React.FC<{
  visitor: VisitorSpec;
  isPaused?: boolean;
  isMenuOpen: boolean;
  onSelectVisitor: (visitor: VisitorSpec) => void;
  onStartVisitorTrade?: (visitor: VisitorSpec) => void;
  onCloseVisitorMenu?: () => void;
}> = React.memo(
  ({
    visitor,
    isPaused = false,
    isMenuOpen,
    onSelectVisitor,
    onStartVisitorTrade,
    onCloseVisitorMenu,
  }) => {
    const groupRef = useRef<THREE.Group>(null);
    const lanternRef = useRef<THREE.Group>(null);
    const pointerDownPosRef = useRef<{ x: number; y: number; time: number; isTouch: boolean } | null>(
      null
    );
    const [hovered, setHovered] = useState(false);

    useEffect(() => {
      if (typeof document === "undefined") return;
      if (hovered) {
        document.body.style.cursor = "pointer";
      }
      return () => {
        if (hovered) {
          document.body.style.cursor = "auto";
        }
      };
    }, [hovered]);

    const groundY = useMemo(
      () => groundHeightAt(visitor.position.x, visitor.position.z),
      [visitor.position.x, visitor.position.z]
    );

    useFrame((state) => {
      if (isPaused) return;
      const t = state.clock.elapsedTime;
      const phase = visitor.id === "lantern-fox" ? 0 : 1.7;
      if (groupRef.current) {
        groupRef.current.position.y = groundY + Math.sin(t * 2.1 + phase) * 0.035;
      }
      if (lanternRef.current) {
        lanternRef.current.rotation.z = Math.sin(t * 2.8) * 0.08;
      }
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
      if (e.nativeEvent.button !== 0) return;
      e.stopPropagation();
      if (pointerDownPosRef.current) {
        const dist = Math.hypot(
          e.nativeEvent.clientX - pointerDownPosRef.current.x,
          e.nativeEvent.clientY - pointerDownPosRef.current.y
        );
        const maxSlop = pointerDownPosRef.current.isTouch ? 24 : 12;
        if (dist > maxSlop || Date.now() - pointerDownPosRef.current.time > 1200) {
          return;
        }
      }
      onSelectVisitor(visitor);
    };

    const handleOver = (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      setHovered(true);
    };

    const handleOut = () => {
      setHovered(false);
    };

    const isLanternFox = visitor.id === "lantern-fox";

    return (
      <>
        <group
          ref={groupRef}
          position={[visitor.position.x, groundY, visitor.position.z]}
          rotation={[0, visitor.rotationY, 0]}
        >
          {/* Invisible comfortable click hitbox */}
          <mesh
            position={[0, 0.9, 0]}
            onPointerDown={handlePointerDown}
            onClick={handleClick}
            onPointerOver={handleOver}
            onPointerOut={handleOut}
          >
            <cylinderGeometry args={[0.95, 0.95, 1.9, 10]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>

        {/* Ground contact shadow disc */}
        <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={NOOP_RAYCAST}>
          <circleGeometry args={[0.62, 16]} />
          <meshBasicMaterial color="#18181B" transparent opacity={0.22} depthWrite={false} />
        </mesh>

        {/* Stepping pavers marking Juro's front greeting spot */}
        {[0.88, 1.48].map((pz, idx) => (
          <mesh key={`visitor-paver-${idx}`} position={[0, 0.025, pz]} raycast={NOOP_RAYCAST}>
            <cylinderGeometry args={[0.38, 0.42, 0.05, 8]} />
            <meshStandardMaterial color="#cfc2ad" roughness={0.92} />
          </mesh>
        ))}

        {visitor.id === "lantern-fox" ? (
          <group raycast={NOOP_RAYCAST}>
            {/* Tiny Dark Paws resting cleanly on the ground */}
            <mesh position={[-0.17, 0.08, 0.14]} scale={[1.0, 0.65, 1.3]} raycast={NOOP_RAYCAST}>
              <sphereGeometry args={[0.11, 10, 8]} />
              <meshStandardMaterial color="#3B2314" roughness={0.78} />
            </mesh>
            <mesh position={[0.17, 0.08, 0.14]} scale={[1.0, 0.65, 1.3]} raycast={NOOP_RAYCAST}>
              <sphereGeometry args={[0.11, 10, 8]} />
              <meshStandardMaterial color="#3B2314" roughness={0.78} />
            </mesh>

            {/* Plump Cozy Fox Body */}
            <mesh position={[0, 0.44, 0]} scale={[1.02, 1.12, 0.96]} raycast={NOOP_RAYCAST}>
              <sphereGeometry args={[0.37, 16, 12]} />
              <meshStandardMaterial color="#E66E24" roughness={0.72} />
            </mesh>
            {/* Soft Cream Belly */}
            <mesh position={[0, 0.4, 0.25]} scale={[0.78, 0.94, 0.5]} raycast={NOOP_RAYCAST}>
              <sphereGeometry args={[0.27, 12, 10]} />
              <meshStandardMaterial color="#FFF7EC" roughness={0.78} />
            </mesh>

            {/* Cozy Maroon Scarf & Hanging Tail */}
            <mesh position={[0, 0.78, 0.02]} rotation={[Math.PI / 2, 0, 0]} raycast={NOOP_RAYCAST}>
              <torusGeometry args={[0.27, 0.085, 8, 18]} />
              <meshStandardMaterial color="#9F1239" roughness={0.74} />
            </mesh>
            <mesh position={[-0.2, 0.62, 0.24]} rotation={[0.2, 0, 0.25]} raycast={NOOP_RAYCAST}>
              <boxGeometry args={[0.12, 0.28, 0.07]} />
              <meshStandardMaterial color="#BE123C" roughness={0.74} />
            </mesh>

            {/* Chibi Rounded Fox Head */}
            <group position={[0, 1.07, 0.03]}>
              <mesh scale={[1.14, 0.96, 1.0]} raycast={NOOP_RAYCAST}>
                <sphereGeometry args={[0.34, 16, 12]} />
                <meshStandardMaterial color="#F27D28" roughness={0.68} />
              </mesh>
              {/* Fluffy Cream Cheeks (Left & Right) */}
              <mesh position={[-0.23, -0.07, 0.14]} scale={[1.0, 0.72, 0.85]} raycast={NOOP_RAYCAST}>
                <sphereGeometry args={[0.18, 12, 10]} />
                <meshStandardMaterial color="#FFF7EC" roughness={0.78} />
              </mesh>
              <mesh position={[0.23, -0.07, 0.14]} scale={[1.0, 0.72, 0.85]} raycast={NOOP_RAYCAST}>
                <sphereGeometry args={[0.18, 12, 10]} />
                <meshStandardMaterial color="#FFF7EC" roughness={0.78} />
              </mesh>
              {/* Snout & Glossy Nose */}
              <mesh position={[0, -0.08, 0.30]} scale={[1.0, 0.78, 1.08]} raycast={NOOP_RAYCAST}>
                <sphereGeometry args={[0.14, 12, 10]} />
                <meshStandardMaterial color="#FFF7EC" roughness={0.75} />
              </mesh>
              <mesh position={[0, -0.055, 0.435]} scale={[1.15, 0.85, 0.85]} raycast={NOOP_RAYCAST}>
                <sphereGeometry args={[0.042, 8, 6]} />
                <meshStandardMaterial color="#1C1917" roughness={0.25} />
              </mesh>

              {/* Big Glossy Eyes with Catchlights */}
              <mesh position={[-0.145, 0.04, 0.31]} raycast={NOOP_RAYCAST}>
                <sphereGeometry args={[0.052, 10, 8]} />
                <meshBasicMaterial color="#18181B" />
              </mesh>
              <mesh position={[-0.13, 0.058, 0.352]} raycast={NOOP_RAYCAST}>
                <sphereGeometry args={[0.017, 6, 6]} />
                <meshBasicMaterial color="#FFFFFF" />
              </mesh>
              <mesh position={[0.145, 0.04, 0.31]} raycast={NOOP_RAYCAST}>
                <sphereGeometry args={[0.052, 10, 8]} />
                <meshBasicMaterial color="#18181B" />
              </mesh>
              <mesh position={[0.16, 0.058, 0.352]} raycast={NOOP_RAYCAST}>
                <sphereGeometry args={[0.017, 6, 6]} />
                <meshBasicMaterial color="#FFFFFF" />
              </mesh>

              {/* Sculpted Ears with Cream Inner & Dark Tips */}
              <group position={[-0.23, 0.28, -0.02]} rotation={[0.08, 0.18, 0.3]}>
                <mesh raycast={NOOP_RAYCAST}>
                  <coneGeometry args={[0.14, 0.34, 8]} />
                  <meshStandardMaterial color="#E66E24" roughness={0.7} />
                </mesh>
                <mesh position={[0, -0.03, 0.068]} scale={[0.58, 0.65, 0.35]} raycast={NOOP_RAYCAST}>
                  <coneGeometry args={[0.12, 0.24, 6]} />
                  <meshStandardMaterial color="#FFF3E0" roughness={0.8} />
                </mesh>
                <mesh position={[0, 0.12, 0]} raycast={NOOP_RAYCAST}>
                  <coneGeometry args={[0.065, 0.12, 6]} />
                  <meshStandardMaterial color="#3B2314" roughness={0.76} />
                </mesh>
              </group>
              <group position={[0.23, 0.28, -0.02]} rotation={[0.08, -0.18, -0.3]}>
                <mesh raycast={NOOP_RAYCAST}>
                  <coneGeometry args={[0.14, 0.34, 8]} />
                  <meshStandardMaterial color="#E66E24" roughness={0.7} />
                </mesh>
                <mesh position={[0, -0.03, 0.068]} scale={[0.58, 0.65, 0.35]} raycast={NOOP_RAYCAST}>
                  <coneGeometry args={[0.12, 0.24, 6]} />
                  <meshStandardMaterial color="#FFF3E0" roughness={0.8} />
                </mesh>
                <mesh position={[0, 0.12, 0]} raycast={NOOP_RAYCAST}>
                  <coneGeometry args={[0.065, 0.12, 6]} />
                  <meshStandardMaterial color="#3B2314" roughness={0.76} />
                </mesh>
              </group>
            </group>

            {/* Big Fluffy Curved Tail with Snow-White Tip */}
            <group position={[-0.2, 0.38, -0.32]} rotation={[-0.55, -0.45, 0.25]}>
              <mesh scale={[0.85, 1.35, 0.82]} raycast={NOOP_RAYCAST}>
                <sphereGeometry args={[0.24, 14, 10]} />
                <meshStandardMaterial color="#E66E24" roughness={0.76} />
              </mesh>
              <mesh position={[0, 0.24, -0.04]} scale={[0.72, 0.9, 0.72]} raycast={NOOP_RAYCAST}>
                <sphereGeometry args={[0.20, 12, 10]} />
                <meshStandardMaterial color="#FFFDF9" roughness={0.8} />
              </mesh>
            </group>

            {/* Wooden Staff & Hanging Glowing Paper Lampion */}
            <group position={[0.46, 0.0, 0.22]}>
              <mesh position={[0, 0.72, 0]} raycast={NOOP_RAYCAST}>
                <cylinderGeometry args={[0.032, 0.038, 1.44, 8]} />
                <meshStandardMaterial color="#6B3F1D" roughness={0.82} />
              </mesh>
              <mesh position={[0.16, 1.38, 0]} rotation={[0, 0, Math.PI / 2]} raycast={NOOP_RAYCAST}>
                <cylinderGeometry args={[0.026, 0.026, 0.36, 8]} />
                <meshStandardMaterial color="#6B3F1D" roughness={0.82} />
              </mesh>
              <group ref={lanternRef} position={[0.3, 1.12, 0]}>
                <mesh position={[0, 0.19, 0]} raycast={NOOP_RAYCAST}>
                  <cylinderGeometry args={[0.014, 0.014, 0.18, 6]} />
                  <meshBasicMaterial color="#292524" />
                </mesh>
                {/* Top & bottom wooden caps */}
                <mesh position={[0, 0.12, 0]} raycast={NOOP_RAYCAST}>
                  <cylinderGeometry args={[0.095, 0.105, 0.04, 10]} />
                  <meshStandardMaterial color="#4A2B18" roughness={0.75} />
                </mesh>
                <mesh position={[0, -0.12, 0]} raycast={NOOP_RAYCAST}>
                  <cylinderGeometry args={[0.09, 0.075, 0.04, 10]} />
                  <meshStandardMaterial color="#4A2B18" roughness={0.75} />
                </mesh>
                {/* Warm glowing paper lampion body */}
                <mesh scale={[1.08, 0.92, 1.08]} raycast={NOOP_RAYCAST}>
                  <sphereGeometry args={[0.145, 14, 10]} />
                  <meshBasicMaterial color="#FDE047" />
                </mesh>
              </group>
            </group>
          </group>
        ) : (
          <group raycast={NOOP_RAYCAST}>
            {/* Dark Leather Boots */}
            <mesh position={[-0.14, 0.09, 0.08]} scale={[0.95, 0.72, 1.35]} raycast={NOOP_RAYCAST}>
              <sphereGeometry args={[0.11, 10, 8]} />
              <meshStandardMaterial color="#3B2314" roughness={0.82} />
            </mesh>
            <mesh position={[0.14, 0.09, 0.08]} scale={[0.95, 0.72, 1.35]} raycast={NOOP_RAYCAST}>
              <sphereGeometry args={[0.11, 10, 8]} />
              <meshStandardMaterial color="#3B2314" roughness={0.82} />
            </mesh>

            {/* Layered Teal-Indigo Winter Cloak */}
            <mesh position={[0, 0.54, 0]} raycast={NOOP_RAYCAST}>
              <cylinderGeometry args={[0.25, 0.46, 0.86, 14]} />
              <meshStandardMaterial color="#1E40AF" roughness={0.76} />
            </mesh>
            {/* Cream Fur Hem Trim */}
            <mesh position={[0, 0.14, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={NOOP_RAYCAST}>
              <torusGeometry args={[0.45, 0.068, 8, 18]} />
              <meshStandardMaterial color="#FFF7ED" roughness={0.84} />
            </mesh>
            {/* Shoulder Capelet */}
            <mesh position={[0, 0.78, 0]} scale={[1.08, 0.56, 1.02]} raycast={NOOP_RAYCAST}>
              <sphereGeometry args={[0.34, 14, 10]} />
              <meshStandardMaterial color="#2563EB" roughness={0.72} />
            </mesh>

            {/* Golden Knitted Scarf & Hanging End */}
            <mesh position={[0, 0.96, 0.02]} rotation={[Math.PI / 2, 0, 0]} raycast={NOOP_RAYCAST}>
              <torusGeometry args={[0.25, 0.082, 8, 18]} />
              <meshStandardMaterial color="#F59E0B" roughness={0.74} />
            </mesh>
            <mesh position={[0.16, 0.74, 0.25]} rotation={[0.18, 0, -0.14]} raycast={NOOP_RAYCAST}>
              <boxGeometry args={[0.13, 0.34, 0.075]} />
              <meshStandardMaterial color="#D97706" roughness={0.76} />
            </mesh>

            {/* Cozy Chibi Head with Rosy Cheeks & Catchlight Eyes */}
            <group position={[0, 1.19, 0.02]}>
              <mesh raycast={NOOP_RAYCAST}>
                <sphereGeometry args={[0.28, 14, 12]} />
                <meshStandardMaterial color="#FDEBD0" roughness={0.72} />
              </mesh>
              {/* Soft Hair Tufts */}
              <mesh position={[-0.22, 0.04, 0.08]} raycast={NOOP_RAYCAST}>
                <sphereGeometry args={[0.11, 8, 8]} />
                <meshStandardMaterial color="#5C3A21" roughness={0.78} />
              </mesh>
              <mesh position={[0.22, 0.04, 0.08]} raycast={NOOP_RAYCAST}>
                <sphereGeometry args={[0.11, 8, 8]} />
                <meshStandardMaterial color="#5C3A21" roughness={0.78} />
              </mesh>
              {/* Rosy Cheeks */}
              <mesh position={[-0.17, -0.05, 0.21]} scale={[1.2, 0.7, 0.3]} raycast={NOOP_RAYCAST}>
                <sphereGeometry args={[0.055, 8, 6]} />
                <meshBasicMaterial color="#F7A8B8" transparent opacity={0.65} />
              </mesh>
              <mesh position={[0.17, -0.05, 0.21]} scale={[1.2, 0.7, 0.3]} raycast={NOOP_RAYCAST}>
                <sphereGeometry args={[0.055, 8, 6]} />
                <meshBasicMaterial color="#F7A8B8" transparent opacity={0.65} />
              </mesh>
              {/* Glossy Eyes with Catchlights */}
              <mesh position={[-0.105, 0.025, 0.255]} raycast={NOOP_RAYCAST}>
                <sphereGeometry args={[0.04, 8, 6]} />
                <meshBasicMaterial color="#18181B" />
              </mesh>
              <mesh position={[-0.092, 0.04, 0.29]} raycast={NOOP_RAYCAST}>
                <sphereGeometry args={[0.013, 6, 6]} />
                <meshBasicMaterial color="#FFFFFF" />
              </mesh>
              <mesh position={[0.105, 0.025, 0.255]} raycast={NOOP_RAYCAST}>
                <sphereGeometry args={[0.04, 8, 6]} />
                <meshBasicMaterial color="#18181B" />
              </mesh>
              <mesh position={[0.118, 0.04, 0.29]} raycast={NOOP_RAYCAST}>
                <sphereGeometry args={[0.013, 6, 6]} />
                <meshBasicMaterial color="#FFFFFF" />
              </mesh>

              {/* Wide-Brimmed Traveler Hat with Gold Band & Tilted Crown */}
              <group position={[0, 0.16, -0.01]} rotation={[-0.08, 0, 0.04]}>
                <mesh raycast={NOOP_RAYCAST}>
                  <cylinderGeometry args={[0.56, 0.58, 0.055, 18]} />
                  <meshStandardMaterial color="#1E3A8A" roughness={0.76} />
                </mesh>
                <mesh position={[0, 0.08, 0]} raycast={NOOP_RAYCAST}>
                  <cylinderGeometry args={[0.29, 0.31, 0.09, 16]} />
                  <meshStandardMaterial color="#F59E0B" roughness={0.55} />
                </mesh>
                <mesh position={[-0.02, 0.29, -0.03]} rotation={[-0.12, 0, 0.08]} raycast={NOOP_RAYCAST}>
                  <coneGeometry args={[0.31, 0.52, 14]} />
                  <meshStandardMaterial color="#1E3A8A" roughness={0.74} />
                </mesh>
              </group>
            </group>

            {/* Detailed Explorer Backpack + Rolled Blanket */}
            <group position={[0, 0.62, -0.34]}>
              <mesh raycast={NOOP_RAYCAST}>
                <boxGeometry args={[0.42, 0.46, 0.26]} />
                <meshStandardMaterial color="#92400E" roughness={0.82} />
              </mesh>
              {/* Gold Buckle Flap */}
              <mesh position={[0, 0.08, -0.14]} raycast={NOOP_RAYCAST}>
                <boxGeometry args={[0.36, 0.16, 0.04]} />
                <meshStandardMaterial color="#78350F" roughness={0.8} />
              </mesh>
              <mesh position={[0, 0.03, -0.165]} raycast={NOOP_RAYCAST}>
                <boxGeometry args={[0.08, 0.06, 0.02]} />
                <meshStandardMaterial color="#FBBF24" roughness={0.35} metalness={0.5} />
              </mesh>
              {/* Rolled Cream Blanket on Top */}
              <mesh position={[0, 0.31, 0]} rotation={[0, 0, Math.PI / 2]} raycast={NOOP_RAYCAST}>
                <cylinderGeometry args={[0.11, 0.11, 0.48, 12]} />
                <meshStandardMaterial color="#FEF3C7" roughness={0.84} />
              </mesh>
            </group>

            {/* Wooden Walking Staff with Glowing Amber Orb */}
            <group position={[0.46, 0.0, 0.2]}>
              <mesh position={[0, 0.72, 0]} raycast={NOOP_RAYCAST}>
                <cylinderGeometry args={[0.032, 0.038, 1.44, 8]} />
                <meshStandardMaterial color="#6B3F1D" roughness={0.82} />
              </mesh>
              <mesh position={[0, 1.5, 0]} raycast={NOOP_RAYCAST}>
                <sphereGeometry args={[0.11, 12, 10]} />
                <meshBasicMaterial color="#38BDF8" />
              </mesh>
              <mesh position={[0, 1.42, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={NOOP_RAYCAST}>
                <torusGeometry args={[0.095, 0.022, 6, 12]} />
                <meshStandardMaterial color="#F59E0B" roughness={0.4} metalness={0.4} />
              </mesh>
            </group>
          </group>
        )}
        </group>

        {/* Anchored 3D Contextual Navigation Card or subtle Nameplate above Visitor */}
        {isMenuOpen ? (
          <Html
            position={[visitor.position.x, groundY + 2.25, visitor.position.z]}
            center
            zIndexRange={[80, 0]}
            style={{ pointerEvents: "none" }}
          >
            <LandmarkActionMenuCard
              menuId={visitor.id}
              headerIcon={
                isLanternFox ? <RpgLanternFoxIcon size={17} /> : <RpgTravelerIcon size={17} />
              }
              title={visitor.name}
              closeLabel={`Tutup menu ${visitor.name}`}
              onClose={() => onCloseVisitorMenu?.()}
              actionIcon={
                isLanternFox ? <RpgLanternIcon size={15} /> : <RpgMealBowlIcon size={15} />
              }
              actionLabel={isLanternFox ? "Tukar Ikan" : "Tukar Hidangan"}
              actionColorClass={
                isLanternFox
                  ? "bg-amber-600 hover:bg-amber-700 text-white"
                  : "bg-indigo-600 hover:bg-indigo-700 text-white"
              }
              onAction={() => onStartVisitorTrade?.(visitor)}
            />
          </Html>
        ) : (
          <Html
            position={[visitor.position.x, groundY + 2.08, visitor.position.z]}
            center
            zIndexRange={[10, 0]}
            style={{ pointerEvents: "none" }}
          >
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onSelectVisitor(visitor);
              }}
              className="pointer-events-auto cursor-pointer inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[5px] bg-[#FDFBF7] border-2 border-charcoal shadow-[0_2px_0_#18181B] hover:border-juro-orange whitespace-nowrap select-none"
            >
              {isLanternFox ? <RpgLanternFoxIcon size={13} /> : <RpgTravelerIcon size={13} />}
              <span className="font-sans text-[11px] font-bold text-charcoal leading-none">
                {visitor.name}
              </span>
            </button>
          </Html>
        )}
      </>
    );
  }
);
SingleVisitorMesh.displayName = "SingleVisitorMesh";

/**
 * Renders active lightweight low-poly 3D valley visitors (both Rubah Lentera
 * and Pengelana Musim simultaneously during the 2026 year-end event).
 */
export const ValleyVisitor3D: React.FC<ValleyVisitor3DProps> = React.memo(
  ({
    now,
    isPaused = false,
    onSelectVisitor,
    openVisitorMenuId = null,
    onStartVisitorTrade,
    onCloseVisitorMenu,
  }) => {
    const visitors = useMemo(() => getActiveVisitorsForDate(now ?? new Date()), [now]);
    return (
      <>
        {visitors.map((v) => (
          <SingleVisitorMesh
            key={v.id}
            visitor={v}
            isPaused={isPaused}
            isMenuOpen={openVisitorMenuId === v.id}
            onSelectVisitor={onSelectVisitor}
            onStartVisitorTrade={onStartVisitorTrade}
            onCloseVisitorMenu={onCloseVisitorMenu}
          />
        ))}
      </>
    );
  }
);
ValleyVisitor3D.displayName = "ValleyVisitor3D";
