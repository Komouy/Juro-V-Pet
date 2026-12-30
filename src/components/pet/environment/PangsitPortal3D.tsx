import React, { useEffect, useMemo, useRef } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import {
  JURO_PANGSIT_PORTAL_POS,
  groundHeightAt,
} from "../../../engine/world/mapTerrain";
import { WorldOverlay } from "../viewport/WorldOverlay";
import { LandmarkActionMenuCard } from "../viewport/LandmarkActionMenuCard";
import { RpgFoodIcon, RpgSkilletIcon } from "../../ui/JuroRpgIcons";
import { NOOP_RAYCAST } from "./worldBuilderTypes";

export interface PangsitPortal3DProps {
  isPaused?: boolean;
  isMenuOpen: boolean;
  shadowsEnabled?: boolean;
  onSelectPortal: () => void;
  onEnterPortal: () => void;
  onCloseMenu: () => void;
}

function createPortalSignTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 112;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#3B2314";
    ctx.fillRect(0, 0, 512, 112);
    ctx.strokeStyle = "#F59E0B";
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, 496, 96);
    ctx.fillStyle = "#FFFBEB";
    ctx.font = "bold 46px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("TOKO PANGSIT", 256, 58);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Grand upright wooden gate portal standing at the end of the river, facing directly
 * toward Gerbang Tambang. WorldOverlay is rendered as a sibling outside the rotated
 * group so the floating label and contextual menu card never suffer double transform.
 */
export const PangsitPortal3D: React.FC<PangsitPortal3DProps> = React.memo(
  ({
    isPaused = false,
    isMenuOpen,
    shadowsEnabled = false,
    onSelectPortal,
    onEnterPortal,
    onCloseMenu,
  }) => {
    const leftLanternRef = useRef<THREE.Group>(null);
    const rightLanternRef = useRef<THREE.Group>(null);
    const shimmerMatRef = useRef<THREE.MeshBasicMaterial>(null);
    const pointerDownRef = useRef<{ x: number; y: number; time: number } | null>(null);

    const groundY = useMemo(
      () => groundHeightAt(JURO_PANGSIT_PORTAL_POS.x, JURO_PANGSIT_PORTAL_POS.z),
      []
    );

    const signTexture = useMemo(() => createPortalSignTexture(), []);
    useEffect(() => {
      return () => {
        signTexture.dispose();
        if (typeof document !== "undefined") {
          document.body.style.cursor = "auto";
        }
      };
    }, [signTexture]);

    useFrame((state) => {
      if (isPaused) return;
      const t = state.clock.elapsedTime;
      const sway = Math.sin(t * 1.8) * 0.07;
      if (leftLanternRef.current) leftLanternRef.current.rotation.z = sway;
      if (rightLanternRef.current) rightLanternRef.current.rotation.z = -sway;
      if (shimmerMatRef.current) {
        shimmerMatRef.current.opacity = 0.42 + Math.sin(t * 2.5) * 0.1;
      }
    });

    const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      pointerDownRef.current = {
        x: e.nativeEvent.clientX,
        y: e.nativeEvent.clientY,
        time: Date.now(),
      };
    };

    const handleClick = (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation();
      if (pointerDownRef.current) {
        const dx = e.nativeEvent.clientX - pointerDownRef.current.x;
        const dy = e.nativeEvent.clientY - pointerDownRef.current.y;
        if (Math.hypot(dx, dy) > 24 || Date.now() - pointerDownRef.current.time > 1200) {
          return;
        }
      }
      onSelectPortal();
    };

    return (
      <>
        <group
          position={[JURO_PANGSIT_PORTAL_POS.x, groundY, JURO_PANGSIT_PORTAL_POS.z]}
          rotation={[0, JURO_PANGSIT_PORTAL_POS.rotationY, 0]}
        >
          {/* Deep solid stone terrace foundation so portal never looks tilted or floating */}
          <mesh position={[0, -0.18, 0]} receiveShadow={shadowsEnabled} raycast={NOOP_RAYCAST}>
            <boxGeometry args={[6.8, 0.72, 2.8]} />
            <meshStandardMaterial color="#A89B87" roughness={0.92} />
          </mesh>
          <mesh position={[0, 0.24, 0]} receiveShadow={shadowsEnabled} raycast={NOOP_RAYCAST}>
            <boxGeometry args={[6.1, 0.18, 2.2]} />
            <meshStandardMaterial color="#C8BBA7" roughness={0.88} />
          </mesh>

          {/* Left & Right Grand Vermilion-Wood Pillars */}
          {[-2.32, 2.32].map((px, idx) => (
            <group key={idx} position={[px, 0, 0]}>
              <mesh position={[0, 0.52, 0]} raycast={NOOP_RAYCAST}>
                <boxGeometry args={[0.82, 0.52, 0.82]} />
                <meshStandardMaterial color="#57534E" roughness={0.88} />
              </mesh>
              <mesh position={[0, 2.82, 0]} castShadow={shadowsEnabled} raycast={NOOP_RAYCAST}>
                <cylinderGeometry args={[0.26, 0.3, 4.6, 12]} />
                <meshStandardMaterial color="#8B3A1D" roughness={0.78} />
              </mesh>
              {/* Gold decorative collar band near top of pillar */}
              <mesh position={[0, 4.42, 0]} raycast={NOOP_RAYCAST}>
                <cylinderGeometry args={[0.31, 0.31, 0.18, 12]} />
                <meshStandardMaterial color="#EAB308" metalness={0.35} roughness={0.42} />
              </mesh>
            </group>
          ))}

          {/* Main Lower Crossbeam & Upper Header Beam */}
          <mesh position={[0, 4.88, 0]} castShadow={shadowsEnabled} raycast={NOOP_RAYCAST}>
            <boxGeometry args={[6.3, 0.44, 0.58]} />
            <meshStandardMaterial color="#5C2812" roughness={0.78} />
          </mesh>
          <mesh position={[0, 5.42, 0]} castShadow={shadowsEnabled} raycast={NOOP_RAYCAST}>
            <boxGeometry args={[6.85, 0.34, 0.72]} />
            <meshStandardMaterial color="#4A1F0E" roughness={0.8} />
          </mesh>

          {/* Grand Sweeping Terracotta Gabled Roof */}
          <mesh
            position={[0, 6.02, 0.62]}
            rotation={[0.38, 0, 0]}
            castShadow={shadowsEnabled}
            raycast={NOOP_RAYCAST}
          >
            <boxGeometry args={[7.6, 0.24, 1.92]} />
            <meshStandardMaterial color="#C84B31" roughness={0.74} />
          </mesh>
          <mesh
            position={[0, 6.02, -0.62]}
            rotation={[-0.38, 0, 0]}
            castShadow={shadowsEnabled}
            raycast={NOOP_RAYCAST}
          >
            <boxGeometry args={[7.6, 0.24, 1.92]} />
            <meshStandardMaterial color="#B5412A" roughness={0.74} />
          </mesh>
          {/* Golden Roof Ridge Beam */}
          <mesh position={[0, 6.46, 0]} raycast={NOOP_RAYCAST}>
            <boxGeometry args={[7.82, 0.26, 0.38]} />
            <meshStandardMaterial color="#E09F3E" metalness={0.25} roughness={0.5} />
          </mesh>

          {/* Double-Sided Signboard ("TOKO PANGSIT") visible clearly from both sides */}
          <mesh position={[0, 4.88, 0.34]} raycast={NOOP_RAYCAST}>
            <planeGeometry args={[3.5, 0.76]} />
            <meshBasicMaterial map={signTexture} />
          </mesh>
          <mesh position={[0, 4.88, -0.34]} rotation={[0, Math.PI, 0]} raycast={NOOP_RAYCAST}>
            <planeGeometry args={[3.5, 0.76]} />
            <meshBasicMaterial map={signTexture} />
          </mesh>

          {/* Large Warm Glowing Portal Doorway inside archway */}
          <mesh position={[0, 2.52, 0]} raycast={NOOP_RAYCAST}>
            <planeGeometry args={[4.12, 4.38]} />
            <meshBasicMaterial
              ref={shimmerMatRef}
              color="#FDBA74"
              transparent
              opacity={0.46}
              side={THREE.DoubleSide}
            />
          </mesh>
          <mesh position={[0, 2.52, 0.02]} raycast={NOOP_RAYCAST}>
            <planeGeometry args={[3.45, 3.85]} />
            <meshBasicMaterial
              color="#FEF08A"
              transparent
              opacity={0.22}
              side={THREE.DoubleSide}
            />
          </mesh>

          {/* Large Swaying Warm Paper Lanterns */}
          <group ref={leftLanternRef} position={[-2.95, 4.68, 0.26]}>
            <mesh position={[0, -0.45, 0]} raycast={NOOP_RAYCAST}>
              <sphereGeometry args={[0.32, 12, 10]} />
              <meshStandardMaterial
                color="#FEF08A"
                emissive="#F97316"
                emissiveIntensity={0.75}
                roughness={0.35}
              />
            </mesh>
          </group>
          <group ref={rightLanternRef} position={[2.95, 4.68, 0.26]}>
            <mesh position={[0, -0.45, 0]} raycast={NOOP_RAYCAST}>
              <sphereGeometry args={[0.32, 12, 10]} />
              <meshStandardMaterial
                color="#FEF08A"
                emissive="#F97316"
                emissiveIntensity={0.75}
                roughness={0.35}
              />
            </mesh>
          </group>

          {/* Generous Clickable Hitbox covering entire grand portal */}
          <mesh
            position={[0, 3.15, 0]}
            onPointerDown={handlePointerDown}
            onClick={handleClick}
            onPointerOver={() => {
              if (typeof document !== "undefined") document.body.style.cursor = "pointer";
            }}
            onPointerOut={() => {
              if (typeof document !== "undefined") document.body.style.cursor = "auto";
            }}
          >
            <boxGeometry args={[6.6, 6.4, 2.4]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        </group>

        {/* Anchored 3D Label / Contextual Menu Card (sibling outside group to prevent double transform) */}
        <WorldOverlay
          id="pangsit-portal-overlay"
          position={[
            JURO_PANGSIT_PORTAL_POS.x,
            groundY + (isMenuOpen ? 2.55 : 6.95),
            JURO_PANGSIT_PORTAL_POS.z,
          ]}
          zIndex={isMenuOpen ? 82 : 16}
        >
          {isMenuOpen ? (
            <LandmarkActionMenuCard
              menuId="pangsit-portal"
              headerIcon={<RpgSkilletIcon size={17} />}
              title="Toko Pangsit"
              closeLabel="Tutup menu toko pangsit"
              onClose={onCloseMenu}
              actionIcon={<RpgFoodIcon size={15} />}
              actionLabel="Masuk Kedai"
              actionColorClass="bg-[#E86A17] hover:bg-[#D85E10] text-white"
              onAction={onEnterPortal}
            />
          ) : (
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onSelectPortal();
              }}
              className="pointer-events-auto cursor-pointer inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] bg-[#FAF3E3] border-2 border-[#3B2314] shadow-[0_2px_0_#241409] hover:border-[#E86A17] whitespace-nowrap select-none"
            >
              <RpgSkilletIcon size={13} />
              <span className="font-sans text-[11px] font-extrabold text-[#2D1A0E] leading-none">
                Toko Pangsit
              </span>
            </button>
          )}
        </WorldOverlay>
      </>
    );
  }
);
PangsitPortal3D.displayName = "PangsitPortal3D";
