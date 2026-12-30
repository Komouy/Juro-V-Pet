import React, { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { SKIN_CATALOG } from "../../data/economyCatalog";
import { buildJuroBodyGeometry } from "../../features/character/juroBodyGeometry";
import { getSharedMouthShapes } from "../../features/character/juroMouthShapes";
import { JuroHeadwear } from "../../features/character/JuroHats";
import { JuroCostumeAccessory } from "../../features/character/JuroCostumeAccessory";
import {
  costumeHidesDefaultMouth,
  costumeReplacesDefaultArms,
} from "../../features/character/costumeRules";

export interface EvolutionJuroPreviewProps {
  level: number;
  activeSkin: string;
  activeHat: string;
}

const JuroPreviewMesh: React.FC<EvolutionJuroPreviewProps> = ({
  level,
  activeSkin,
  activeHat,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Mesh>(null);
  const rightArmRef = useRef<THREE.Mesh>(null);
  const leafUmbrellaRef = useRef<THREE.Group>(null);
  const crownRef = useRef<THREE.Group>(null);
  const propellerRef = useRef<THREE.Group>(null);

  const skinPalette = useMemo(
    () => SKIN_CATALOG.find((s) => s.id === activeSkin) ?? SKIN_CATALOG[0],
    [activeSkin]
  );

  const effectiveHat = skinPalette.hidesHat ? "hat-none" : activeHat;
  const hasHat = Boolean(effectiveHat && effectiveHat !== "hat-none");

  const bodyGeometry = useMemo(
    () =>
      buildJuroBodyGeometry({
        centerColor: skinPalette.centerColor,
        midColor: skinPalette.midColor,
        edgeColor: skinPalette.edgeColor,
        hasHat,
        widthSegments: 28,
        heightSegments: 22,
        modelVariant: skinPalette.modelVariant,
      }),
    [
      skinPalette.centerColor,
      skinPalette.midColor,
      skinPalette.edgeColor,
      skinPalette.modelVariant,
      hasHat,
    ]
  );

  const mouthShapes = useMemo(() => getSharedMouthShapes(), []);

  useEffect(() => {
    return () => {
      bodyGeometry.dispose();
    };
  }, [bodyGeometry]);

  const stageScale = level >= 10 ? 0.96 : level >= 5 ? 0.85 : 0.72;

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (groupRef.current) {
      const breath = Math.sin(t * 2.35);
      const bob = breath * 0.042 + Math.sin(t * 1.15) * 0.012;
      const squash = 1 + breath * 0.024;
      groupRef.current.position.y = bob;
      groupRef.current.rotation.z = Math.sin(t * 1.1) * 0.028;
      groupRef.current.scale.set(
        stageScale / squash,
        stageScale * squash,
        stageScale / squash
      );
    }
    if (leftArmRef.current && rightArmRef.current) {
      const sway = Math.sin(t * 2.35 + 0.5) * 0.032;
      leftArmRef.current.position.y = -0.18 + sway;
      rightArmRef.current.position.y = -0.18 - sway * 0.65;
    }
    if (propellerRef.current) {
      propellerRef.current.rotation.y += 0.14;
    }
  });

  return (
    <group ref={groupRef} scale={stageScale}>
      {/* Exact Sculpted Dumpling (Bao) Juro Body from Home Viewport */}
      <mesh geometry={bodyGeometry}>
        <meshStandardMaterial
          vertexColors
          roughness={0.55}
          metalness={0.0}
          emissive={skinPalette.emissiveColor}
          emissiveIntensity={0.04}
        />
      </mesh>

      {/* Left & Right Tiny Round Dumpling Arms (hidden when costume provides custom wings/paws) */}
      {!costumeReplacesDefaultArms(skinPalette.modelVariant) && (
        <>
          <mesh ref={leftArmRef} position={[-1.08, -0.18, 0.08]} scale={[1.05, 0.98, 0.96]}>
            <sphereGeometry args={[0.175, 16, 14]} />
            <meshStandardMaterial
              color={skinPalette.limbColor}
              roughness={0.66}
              metalness={0.0}
              emissive={skinPalette.emissiveColor}
              emissiveIntensity={0.04}
            />
          </mesh>
          <mesh ref={rightArmRef} position={[1.08, -0.18, 0.08]} scale={[1.05, 0.98, 0.96]}>
            <sphereGeometry args={[0.175, 16, 14]} />
            <meshStandardMaterial
              color={skinPalette.limbColor}
              roughness={0.66}
              metalness={0.0}
              emissive={skinPalette.emissiveColor}
              emissiveIntensity={0.04}
            />
          </mesh>
        </>
      )}

      {/* Exact Awake Eyes with Dual Catchlights */}
      <group position={[-0.39, 0.01, 1.005]} rotation={[0, -0.32, -0.02]}>
        <mesh scale={[1.02, 1.08, 0.56]}>
          <sphereGeometry args={[0.118, 16, 12]} />
          <meshStandardMaterial color="#231814" roughness={0.14} metalness={0.04} />
        </mesh>
        <mesh position={[0.032, 0.04, 0.062]}>
          <sphereGeometry args={[0.03, 10, 8]} />
          <meshBasicMaterial color="#FFFFFF" />
        </mesh>
        <mesh position={[-0.026, -0.038, 0.056]}>
          <sphereGeometry args={[0.013, 8, 8]} />
          <meshBasicMaterial color="#FFFFFF" opacity={0.65} transparent />
        </mesh>
      </group>

      <group position={[0.39, 0.01, 1.005]} rotation={[0, 0.32, 0.02]}>
        <mesh scale={[1.02, 1.08, 0.56]}>
          <sphereGeometry args={[0.118, 16, 12]} />
          <meshStandardMaterial color="#231814" roughness={0.14} metalness={0.04} />
        </mesh>
        <mesh position={[0.032, 0.04, 0.062]}>
          <sphereGeometry args={[0.03, 10, 8]} />
          <meshBasicMaterial color="#FFFFFF" />
        </mesh>
        <mesh position={[-0.026, -0.038, 0.056]}>
          <sphereGeometry args={[0.013, 8, 8]} />
          <meshBasicMaterial color="#FFFFFF" opacity={0.65} transparent />
        </mesh>
      </group>

      {/* Exact Cute Dumpling "w" Mouth (hidden when costume provides a 3D beak) */}
      {!costumeHidesDefaultMouth(skinPalette.modelVariant) && (
        <group position={[0, -0.06, 1.078]} rotation={[0.08, 0, 0]}>
          <mesh>
            <shapeGeometry args={[mouthShapes.mouthShape]} />
            <meshBasicMaterial color="#3B241A" side={THREE.DoubleSide} />
          </mesh>
        </group>
      )}

      {/* Exact Soft Rosy Dumpling Cheek Blush */}
      <group position={[-0.53, -0.1, 0.928]} rotation={[0.14, -0.49, 0]}>
        <mesh scale={[1.38, 0.86, 0.25]}>
          <sphereGeometry args={[0.092, 14, 10]} />
          <meshBasicMaterial color="#F7A8B8" opacity={0.48} transparent depthWrite={false} />
        </mesh>
      </group>
      <group position={[0.53, -0.1, 0.928]} rotation={[0.14, 0.49, 0]}>
        <mesh scale={[1.38, 0.86, 0.25]}>
          <sphereGeometry args={[0.092, 14, 10]} />
          <meshBasicMaterial color="#F7A8B8" opacity={0.48} transparent depthWrite={false} />
        </mesh>
      </group>

      {/* Custom Full-Model Costume Accessory */}
      <JuroCostumeAccessory modelVariant={skinPalette.modelVariant} />

      {/* Exact Reusable 3D Hat (hidden for full-head skins like Cat Cream Cake) */}
      {!skinPalette.hidesHat && (
        <JuroHeadwear
          activeHat={effectiveHat}
          level={level}
          leafUmbrellaRef={leafUmbrellaRef}
          crownRef={crownRef}
          propellerRef={propellerRef}
        />
      )}
    </group>
  );
};

/**
 * Interactive 3D Juro model preview rendered on the Evolution page,
 * matching the exact dumpling geometry, palette, arms, eyes, blush, and "w" mouth from Home.
 */
export const EvolutionJuroPreview: React.FC<EvolutionJuroPreviewProps> = ({
  level,
  activeSkin,
  activeHat,
}) => {
  return (
    <div
      className="relative w-full h-44 sm:h-52 rounded-[6px] bg-gradient-to-b from-[#DCEEFB] via-[#EAF4FB] to-[#EFE9DC] border-2 border-charcoal overflow-hidden select-none"
      aria-label="Pratinjau model 3D Juro"
    >
      <Canvas
        dpr={[1, 1.25]}
        shadows={false}
        camera={{ position: [0, 0.42, 3.25], fov: 38 }}
        gl={{ antialias: true, alpha: true, stencil: false, powerPreference: "low-power" }}
      >
        <hemisphereLight args={["#ffffff", "#d8ccb8", 1.1]} />
        <directionalLight position={[3, 4, 4]} intensity={1.05} color="#fff7ed" />
        <directionalLight position={[-3, 2, -2]} intensity={0.45} color="#bfdbfe" />
        <JuroPreviewMesh level={level} activeSkin={activeSkin} activeHat={activeHat} />
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.78, 0]}>
          <circleGeometry args={[1.12, 24]} />
          <meshBasicMaterial color="#18181B" transparent opacity={0.14} />
        </mesh>
        <OrbitControls
          enablePan={false}
          enableZoom={false}
          minPolarAngle={Math.PI * 0.34}
          maxPolarAngle={Math.PI * 0.56}
        />
      </Canvas>
    </div>
  );
};
