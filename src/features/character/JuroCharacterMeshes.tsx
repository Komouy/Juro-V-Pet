import React from "react";
import type { ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import type { FoodItem, ToyItem } from "../../types/pet";
import type { JuroSkin } from "../../data/economyCatalog";
import { FoodProp3D, HeartPop3D } from "./FoodProp3D";
import { ToyProp3D, MusicalNote3D, PlayBubble3D } from "./ToyProp3D";
import { JuroHeadwear } from "./JuroHats";
import { JuroCostumeAccessory } from "./JuroCostumeAccessory";
import {
  costumeHidesDefaultMouth,
  costumeReplacesDefaultArms,
} from "./costumeRules";
import { JuroFishingRod } from "./JuroFishingRod";
import { JuroCaregiverNameplate } from "./JuroCaregiverNameplate";
import { JuroEmoteBubble } from "./JuroEmoteBubble";
import type { ActivePetEmote } from "../../domain/pet/emoteEngine";
import type { JuroMouthShapes } from "./juroMouthShapes";
import {
  SOAP_BUBBLES_DATA,
  WATER_DROPS_DATA,
  Z_OFFSETS,
  type JuroVisualRefs,
} from "./juroTypes";
import { NOOP_RAYCAST } from "../../components/pet/environment/worldBuilderTypes";

const MUD_SPOTS_DATA: Array<{
  pos: [number, number, number];
  rot: [number, number, number];
  scale: [number, number, number];
  radius: number;
  color: string;
}> = [
  // Area bahu / sekitar lipatan bawah (hindari area simpul puncak & topi)
  { pos: [-0.46, 0.48, 0.66], rot: [0.6, -0.35, 0.25], scale: [1.25, 0.34, 0.95], radius: 0.095, color: "#5C3419" },
  { pos: [0.48, 0.46, 0.64], rot: [0.55, 0.38, -0.28], scale: [1.1, 0.32, 0.9], radius: 0.09, color: "#4E2A12" },
  // Pipi luar & samping (jauh dari mata dan perona pipi)
  { pos: [-0.84, 0.14, 0.56], rot: [0.15, -0.75, 0.25], scale: [1.05, 0.85, 0.32], radius: 0.115, color: "#5C3419" },
  { pos: [-0.76, -0.22, 0.64], rot: [-0.12, -0.68, -0.2], scale: [0.9, 0.62, 0.3], radius: 0.085, color: "#4E2A12" },
  { pos: [0.85, 0.14, 0.54], rot: [0.18, 0.76, -0.22], scale: [1.1, 0.82, 0.32], radius: 0.11, color: "#6B3D1F" },
  { pos: [0.78, -0.24, 0.60], rot: [-0.14, 0.66, 0.18], scale: [0.95, 0.68, 0.3], radius: 0.09, color: "#45240E" },
  // Bagian bawah perut kiri & kanan
  { pos: [-0.54, -0.44, 0.76], rot: [0.55, -0.42, 0.18], scale: [1.22, 0.36, 0.84], radius: 0.095, color: "#5C3419" },
  { pos: [0.56, -0.42, 0.74], rot: [0.52, 0.44, -0.2], scale: [1.16, 0.34, 0.8], radius: 0.09, color: "#4E2A12" },
  { pos: [-0.28, -0.52, 0.82], rot: [0.68, -0.2, 0.1], scale: [0.82, 0.3, 0.62], radius: 0.058, color: "#6B3D1F" },
  { pos: [0.32, -0.48, 0.84], rot: [0.65, 0.24, -0.12], scale: [0.76, 0.28, 0.58], radius: 0.052, color: "#45240E" },
  // Sisi belakang & punggung
  { pos: [0.28, 0.22, -0.88], rot: [-0.35, 0.32, 0], scale: [1.2, 0.42, 0.9], radius: 0.12, color: "#5C3419" },
  { pos: [-0.48, -0.14, -0.86], rot: [-0.15, -0.48, 0.2], scale: [1.12, 0.62, 0.42], radius: 0.11, color: "#4E2A12" },
];

const CRUMB_PALETTES: Record<string, [string, string, string, string]> = {
  "melon-cubes": ["#34D399", "#10B981", "#A7F3D0", "#ECFDF5"],
  "honey-drop": ["#FBBF24", "#FDE047", "#F59E0B", "#FEF3C7"],
  biscuit: ["#D97706", "#F59E0B", "#FBBF24", "#FDE68A"],
  "warm-milk": ["#FFFBEB", "#FFFFFF", "#FEF3C7", "#F8FAFC"],
  "french-fries": ["#FACC15", "#EAB308", "#FEF08A", "#DC2626"],
  "fizz-soda": ["#FB923C", "#FDBA74", "#FEF08A", "#FFF7ED"],
  "cheese-burger": ["#FACC15", "#78350F", "#22C55E", "#EA580C"],
  "boba-milk-tea": ["#3B2314", "#E7C697", "#B45309", "#FFFBEB"],
  default: ["#F97316", "#FB923C", "#F97316", "#FED7AA"],
};

interface JuroCharacterMeshesProps {
  refs: JuroVisualRefs;
  outerBodyGeometry: THREE.BufferGeometry;
  skinPalette: JuroSkin;
  mouthShapes: JuroMouthShapes;
  activeHat: string;
  level: number;
  usePhysicalMaterial: boolean;
  shadowsEnabled: boolean;
  isCurrentlyEating: boolean;
  currentFoodBeingEaten: FoodItem | null;
  isPlayingToy: boolean;
  currentToyBeingPlayed: ToyItem | null;
  isFishingOnPier?: boolean;
  caregiverNameplate?: {
    petName: string;
    caregiverName: string;
    isOnline: boolean;
  } | null;
  activeEmote?: ActivePetEmote | null;
  sleepZTexture: THREE.Texture | null;
  softShadowTexture: THREE.Texture | null;
  dizzyEyeTexture: THREE.Texture | null;
  dizzyMouthTexture: THREE.Texture | null;
  dizzyStarTexture: THREE.Texture | null;
  onPointerOver: (e: ThreeEvent<PointerEvent>) => void;
  onPointerOut: () => void;
  onPointerDown: (e: ThreeEvent<PointerEvent>) => void;
  onClick: (e: ThreeEvent<MouseEvent>) => void;
}

/**
 * Pure 3D scene graph for Juro's body, facial expressions, headwear,
 * bath particles, contact shadow, and world toys.
 */
export const JuroCharacterMeshes: React.FC<JuroCharacterMeshesProps> = React.memo(({
  refs,
  outerBodyGeometry,
  skinPalette,
  mouthShapes,
  activeHat,
  level,
  usePhysicalMaterial,
  shadowsEnabled,
  isCurrentlyEating,
  currentFoodBeingEaten,
  isPlayingToy,
  currentToyBeingPlayed,
  isFishingOnPier = false,
  caregiverNameplate = null,
  activeEmote = null,
  sleepZTexture,
  softShadowTexture,
  dizzyEyeTexture,
  dizzyMouthTexture,
  dizzyStarTexture,
  onPointerOver,
  onPointerOut,
  onPointerDown,
  onClick,
}) => {
  const crumbColors = CRUMB_PALETTES[currentFoodBeingEaten?.id ?? ""] ?? CRUMB_PALETTES.default;

  return (
    <>
      <group
        ref={refs.groupRef}
        position={[0, -0.1, 0]}
        rotation={[0, -Math.PI * 0.75, 0]}
      >
        {/* Invisible Comfortable Hitbox (Radius 1.85) — handles all pointer raycasting cleanly */}
        <mesh
          position={[0, 0.48, 0]}
          raycast={isFishingOnPier ? NOOP_RAYCAST : THREE.Mesh.prototype.raycast}
          onPointerOver={onPointerOver}
          onPointerOut={onPointerOut}
          onPointerDown={onPointerDown}
          onClick={onClick}
        >
          <sphereGeometry args={[1.85, 14, 10]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} side={THREE.DoubleSide} />
        </mesh>

        {/* Main Sculpted Dumpling (Bao) Body */}
        <mesh
          ref={refs.bodyMeshRef}
          geometry={outerBodyGeometry}
          castShadow={shadowsEnabled}
          receiveShadow={false}
          raycast={NOOP_RAYCAST}
        >
          {usePhysicalMaterial ? (
            <meshPhysicalMaterial
              vertexColors={true}
              roughness={0.76}
              metalness={0.0}
              clearcoat={0.04}
              clearcoatRoughness={0.82}
              sheen={0.85}
              sheenRoughness={0.78}
              sheenColor={skinPalette.centerColor}
              emissive={skinPalette.midColor}
              emissiveIntensity={0.16}
            />
          ) : (
            <meshStandardMaterial
              vertexColors={true}
              roughness={0.78}
              metalness={0.0}
              emissive={skinPalette.midColor}
              emissiveIntensity={0.16}
            />
          )}
        </mesh>

        {/* Left & Right Tiny Round Dumpling Arms (hidden when costume provides custom wings/paws) */}
        {!costumeReplacesDefaultArms(skinPalette.modelVariant) && (
          <>
            <mesh
              ref={refs.leftArmRef}
              position={[-1.08, -0.18, 0.08]}
              scale={[1.05, 0.98, 0.96]}
              castShadow={shadowsEnabled}
              raycast={NOOP_RAYCAST}
            >
              <sphereGeometry args={[0.175, 16, 14]} />
              <meshStandardMaterial
                color={skinPalette.limbColor}
                roughness={0.76}
                metalness={0.0}
                emissive={skinPalette.midColor}
                emissiveIntensity={0.16}
              />
            </mesh>
            <mesh
              ref={refs.rightArmRef}
              position={[1.08, -0.18, 0.08]}
              scale={[1.05, 0.98, 0.96]}
              castShadow={shadowsEnabled}
              raycast={NOOP_RAYCAST}
            >
              <sphereGeometry args={[0.175, 16, 14]} />
              <meshStandardMaterial
                color={skinPalette.limbColor}
                roughness={0.76}
                metalness={0.0}
                emissive={skinPalette.midColor}
                emissiveIntensity={0.16}
              />
            </mesh>
          </>
        )}

        {/* === AWAKE EYES === */}
        <group ref={refs.leftEyeRef} position={[-0.39, 0.01, 1.005]} rotation={[0, -0.32, -0.02]}>
          <mesh scale={[1.02, 1.08, 0.56]} raycast={NOOP_RAYCAST}>
            <sphereGeometry args={[0.118, 16, 12]} />
            <meshStandardMaterial color="#2B1E18" roughness={0.18} metalness={0.02} />
          </mesh>
          <mesh ref={refs.leftCatchlightRef} position={[0.032, 0.040, 0.062]} raycast={NOOP_RAYCAST}>
            <sphereGeometry args={[0.030, 10, 8]} />
            <meshBasicMaterial color="#FFFFFF" />
          </mesh>
          <mesh ref={refs.leftSubCatchlightRef} position={[-0.026, -0.038, 0.056]} raycast={NOOP_RAYCAST}>
            <sphereGeometry args={[0.013, 8, 8]} />
            <meshBasicMaterial color="#FFFFFF" opacity={0.65} transparent />
          </mesh>
        </group>

        <group ref={refs.rightEyeRef} position={[0.39, 0.01, 1.005]} rotation={[0, 0.32, 0.02]}>
          <mesh scale={[1.02, 1.08, 0.56]} raycast={NOOP_RAYCAST}>
            <sphereGeometry args={[0.118, 16, 12]} />
            <meshStandardMaterial color="#2B1E18" roughness={0.18} metalness={0.02} />
          </mesh>
          <mesh ref={refs.rightCatchlightRef} position={[0.032, 0.040, 0.062]} raycast={NOOP_RAYCAST}>
            <sphereGeometry args={[0.030, 10, 8]} />
            <meshBasicMaterial color="#FFFFFF" />
          </mesh>
          <mesh ref={refs.rightSubCatchlightRef} position={[-0.026, -0.038, 0.056]} raycast={NOOP_RAYCAST}>
            <sphereGeometry args={[0.013, 8, 8]} />
            <meshBasicMaterial color="#FFFFFF" opacity={0.65} transparent />
          </mesh>
        </group>

        {/* === DIZZY SPINNING SPIRAL EYES === */}
        <group ref={refs.dizzyEyesGroupRef} visible={false}>
          {dizzyEyeTexture && (
            <>
              <mesh ref={refs.dizzyLeftEyeRef} position={[-0.39, 0.01, 1.035]} rotation={[0, -0.32, 0]} raycast={NOOP_RAYCAST}>
                <planeGeometry args={[0.26, 0.26]} />
                <meshBasicMaterial map={dizzyEyeTexture} transparent depthWrite={false} />
              </mesh>
              <mesh ref={refs.dizzyRightEyeRef} position={[0.39, 0.01, 1.035]} rotation={[0, 0.32, 0]} raycast={NOOP_RAYCAST}>
                <planeGeometry args={[0.26, 0.26]} />
                <meshBasicMaterial map={dizzyEyeTexture} transparent depthWrite={false} />
              </mesh>
            </>
          )}
        </group>

        {/* === SLEEPING CLOSED EYELIDS === */}
        <group ref={refs.sleepEyesRef} visible={false}>
          <mesh position={[-0.39, 0.04, 1.028]} rotation={[0, -0.32, Math.PI + 0.06]} raycast={NOOP_RAYCAST}>
            <torusGeometry args={[0.092, 0.022, 12, 24, Math.PI]} />
            <meshStandardMaterial color="#2A1C16" roughness={0.35} />
          </mesh>
          <mesh position={[0.39, 0.04, 1.028]} rotation={[0, 0.32, Math.PI - 0.06]} raycast={NOOP_RAYCAST}>
            <torusGeometry args={[0.092, 0.022, 12, 24, Math.PI]} />
            <meshStandardMaterial color="#2A1C16" roughness={0.35} />
          </mesh>
        </group>

        {/* === HAPPY SMILING CRESCENT EYELIDS === */}
        <group ref={refs.petEyesRef} visible={false}>
          <mesh position={[-0.39, -0.02, 1.028]} rotation={[0, -0.32, -0.05]} raycast={NOOP_RAYCAST}>
            <torusGeometry args={[0.096, 0.024, 12, 24, Math.PI]} />
            <meshStandardMaterial color="#2A1C16" roughness={0.35} />
          </mesh>
          <mesh position={[0.39, -0.02, 1.028]} rotation={[0, 0.32, 0.05]} raycast={NOOP_RAYCAST}>
            <torusGeometry args={[0.096, 0.024, 12, 24, Math.PI]} />
            <meshStandardMaterial color="#2A1C16" roughness={0.35} />
          </mesh>
        </group>

        {/* === MOUTHS (positioned flush in front of dumpling surface z ~= 1.057) === */}
        <group
          ref={refs.mouthGroupRef}
          position={[0, -0.06, 1.078]}
          rotation={[0.08, 0, 0]}
          scale={costumeHidesDefaultMouth(skinPalette.modelVariant) ? 0.001 : 1}
        >
          <mesh raycast={NOOP_RAYCAST}>
            <shapeGeometry args={[mouthShapes.mouthShape]} />
            <meshBasicMaterial color="#3B241A" side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[0, 0.008, 0.006]} visible={false} raycast={NOOP_RAYCAST}>
            <shapeGeometry args={[mouthShapes.tongueShape]} />
            <meshBasicMaterial color="#FB7185" side={THREE.DoubleSide} />
          </mesh>
        </group>

        <group ref={refs.hungryMouthGroupRef} position={[0, -0.06, 1.078]} rotation={[0.08, 0, 0]} visible={false}>
          <mesh raycast={NOOP_RAYCAST}>
            <shapeGeometry args={[mouthShapes.hungryMouthShape]} />
            <meshBasicMaterial color="#3B241A" side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[0, -0.028, 0.003]} scale={[1.25, 0.62, 1]} raycast={NOOP_RAYCAST}>
            <circleGeometry args={[0.024, 16, 0, Math.PI]} />
            <meshBasicMaterial color="#FB7185" side={THREE.DoubleSide} />
          </mesh>
        </group>

        <group ref={refs.poutMouthGroupRef} position={[0, -0.06, 1.078]} rotation={[0.08, 0, 0]} visible={false}>
          <mesh raycast={NOOP_RAYCAST}>
            <shapeGeometry args={[mouthShapes.poutMouthShape]} />
            <meshBasicMaterial color="#3B241A" side={THREE.DoubleSide} />
          </mesh>
        </group>

        <group ref={refs.flatMouthGroupRef} position={[0, -0.06, 1.078]} rotation={[0.08, 0, 0]} visible={false}>
          <mesh raycast={NOOP_RAYCAST}>
            <shapeGeometry args={[mouthShapes.flatMouthShape]} />
            <meshBasicMaterial color="#3B241A" side={THREE.DoubleSide} />
          </mesh>
        </group>

        <group ref={refs.sleepyMouthGroupRef} position={[0, -0.06, 1.078]} rotation={[0.08, 0, 0]} visible={false}>
          <mesh raycast={NOOP_RAYCAST}>
            <shapeGeometry args={[mouthShapes.sleepyMouthShape]} />
            <meshBasicMaterial color="#3B241A" side={THREE.DoubleSide} />
          </mesh>
        </group>

        {dizzyMouthTexture && (
          <mesh ref={refs.dizzyMouthRef} position={[0, -0.065, 1.074]} rotation={[0.08, 0, 0]} visible={false} raycast={NOOP_RAYCAST}>
            <planeGeometry args={[0.28, 0.14]} />
            <meshBasicMaterial map={dizzyMouthTexture} transparent depthWrite={false} />
          </mesh>
        )}

        {/* === ORBITING DIZZY STARS HALO === */}
        <group ref={refs.dizzyHaloRef} position={[0, 1.18, 0.05]} visible={false}>
          <mesh rotation={[Math.PI / 2, 0, 0]} raycast={NOOP_RAYCAST}>
            <torusGeometry args={[0.66, 0.015, 8, 32]} />
            <meshBasicMaterial color="#FDE047" transparent opacity={0.45} depthWrite={false} />
          </mesh>
          {dizzyStarTexture &&
            [0, 1, 2].map((idx) => (
              <sprite
                key={idx}
                ref={(el) => {
                  refs.dizzyStarRefs.current[idx] = el;
                }}
                raycast={NOOP_RAYCAST}
              >
                <spriteMaterial map={dizzyStarTexture} transparent depthWrite={false} opacity={1} />
              </sprite>
            ))}
        </group>

        {/* === SLEEPING BREATHING MOUTH + BUBBLE === */}
        <group ref={refs.sleepMouthGroupRef} position={[0, -0.075, 1.072]} rotation={[0.09, 0, 0]} visible={false}>
          <mesh raycast={NOOP_RAYCAST}>
            <circleGeometry args={[0.044, 20]} />
            <meshBasicMaterial color="#3B241A" />
          </mesh>
          <mesh position={[0, -0.011, 0.003]} raycast={NOOP_RAYCAST}>
            <circleGeometry args={[0.026, 16]} />
            <meshBasicMaterial color="#FB7185" />
          </mesh>
        </group>

        <mesh ref={refs.sleepBubbleRef} position={[0.06, -0.06, 1.15]} visible={false} raycast={NOOP_RAYCAST}>
          <sphereGeometry args={[0.088, 16, 14]} />
          <meshStandardMaterial
            color="#E0F2FE"
            roughness={0.08}
            metalness={0.1}
            transparent
            opacity={0.62}
            emissive="#BAE6FD"
            emissiveIntensity={0.2}
          />
          <mesh position={[-0.025, 0.03, 0.072]} raycast={NOOP_RAYCAST}>
            <sphereGeometry args={[0.018, 8, 8]} />
            <meshBasicMaterial color="#FFFFFF" />
          </mesh>
        </mesh>

        {/* === SOFT ROSY DUMPLING CHEEK BLUSH === */}
        <group ref={refs.leftCheekGroupRef} position={[-0.53, -0.10, 0.928]} rotation={[0.14, -0.49, 0]}>
          <mesh scale={[1.38, 0.86, 0.25]} raycast={NOOP_RAYCAST}>
            <sphereGeometry args={[0.092, 14, 10]} />
            <meshBasicMaterial ref={refs.leftCheekMatRef} color="#F7A8B8" opacity={0.48} transparent depthWrite={false} />
          </mesh>
        </group>

        <group ref={refs.rightCheekGroupRef} position={[0.53, -0.10, 0.928]} rotation={[0.14, 0.49, 0]}>
          <mesh scale={[1.38, 0.86, 0.25]} raycast={NOOP_RAYCAST}>
            <sphereGeometry args={[0.092, 14, 10]} />
            <meshBasicMaterial ref={refs.rightCheekMatRef} color="#F7A8B8" opacity={0.48} transparent depthWrite={false} />
          </mesh>
        </group>

        {/* Detailed Sculpted 3D Food Prop */}
        {isCurrentlyEating && (
          <group ref={refs.foodPropRef} position={[0, -0.14, 1.48]}>
            <FoodProp3D foodId={currentFoodBeingEaten?.id} />
            <group ref={refs.crumbsGroupRef} visible={false}>
              <mesh position={[0.16, 0.09, 0.05]} raycast={NOOP_RAYCAST}>
                <sphereGeometry args={[0.024, 8, 8]} />
                <meshBasicMaterial color={crumbColors[0]} />
              </mesh>
              <mesh position={[-0.14, 0.1, 0.06]} raycast={NOOP_RAYCAST}>
                <sphereGeometry args={[0.022, 8, 8]} />
                <meshBasicMaterial color={crumbColors[1]} />
              </mesh>
              <mesh position={[0.1, -0.09, 0.07]} raycast={NOOP_RAYCAST}>
                <sphereGeometry args={[0.025, 8, 8]} />
                <meshBasicMaterial color={crumbColors[2]} />
              </mesh>
              <mesh position={[-0.09, -0.08, 0.06]} raycast={NOOP_RAYCAST}>
                <sphereGeometry args={[0.02, 8, 8]} />
                <meshBasicMaterial color={crumbColors[3]} />
              </mesh>
            </group>
          </group>
        )}

        {/* 3D Fishing Rod Prop (Held while fishing at river pier) */}
        <JuroFishingRod
          rodRef={refs.fishingRodRef}
          bobberRef={refs.fishingBobberRef}
          lineRef={refs.fishingLineRef}
          skinPalette={skinPalette}
          visible={isFishingOnPier}
        />

        {/* Emotion & Status Overlays (saliva drip mesh removed to prevent face clipping) */}
        <group ref={refs.salivaDripRef} visible={false} />

        {/* Sweat drop mesh removed to prevent visual clipping on Juro's temple */}
        <group ref={refs.sweatDropRef} visible={false} />

        <group ref={refs.angerSteamGroupRef} visible={false}>
          {([-0.45, 0.45] as const).map((xPos, idx) => (
            <group key={idx} position={[xPos, 0.95, 0.15]}>
              <mesh raycast={NOOP_RAYCAST}>
                <sphereGeometry args={[0.068, 12, 12]} />
                <meshBasicMaterial color="#FFFFFF" transparent opacity={0.85} />
              </mesh>
              <mesh position={[idx === 0 ? -0.035 : 0.035, 0.052, 0]} raycast={NOOP_RAYCAST}>
                <sphereGeometry args={[0.048, 10, 10]} />
                <meshBasicMaterial color="#FFFFFF" transparent opacity={0.75} />
              </mesh>
              <mesh position={[idx === 0 ? 0.032 : -0.032, 0.045, 0]} raycast={NOOP_RAYCAST}>
                <sphereGeometry args={[0.04, 10, 10]} />
                <meshBasicMaterial color="#FFFFFF" transparent opacity={0.7} />
              </mesh>
            </group>
          ))}
        </group>

        <group ref={refs.sighCloudRef} position={[0.12, -0.02, 1.05]} visible={false}>
          <mesh raycast={NOOP_RAYCAST}>
            <sphereGeometry args={[0.052, 12, 12]} />
            <meshBasicMaterial color="#F3F4F6" transparent opacity={0.7} />
          </mesh>
          <mesh position={[0.038, 0.02, 0]} raycast={NOOP_RAYCAST}>
            <sphereGeometry args={[0.036, 10, 10]} />
            <meshBasicMaterial color="#F3F4F6" transparent opacity={0.65} />
          </mesh>
          <mesh position={[-0.032, 0.015, 0]} raycast={NOOP_RAYCAST}>
            <sphereGeometry args={[0.03, 10, 10]} />
            <meshBasicMaterial color="#F3F4F6" transparent opacity={0.6} />
          </mesh>
        </group>

        <group ref={refs.mudGroupRef} visible={false}>
          {MUD_SPOTS_DATA.map((spot, idx) => (
            <mesh key={`mud-${idx}`} position={spot.pos} rotation={spot.rot} scale={spot.scale} raycast={NOOP_RAYCAST}>
              <sphereGeometry args={[spot.radius, 10, 10]} />
              <meshStandardMaterial color={spot.color} roughness={0.88} metalness={0.02} />
            </mesh>
          ))}
        </group>

        <group ref={refs.dustGroupRef} visible={false}>
          {[0, 1, 2].map((idx) => (
            <mesh
              key={idx}
              ref={(el) => {
                refs.dustSpeckRefs.current[idx] = el;
              }}
              raycast={NOOP_RAYCAST}
            >
              <sphereGeometry args={[0.016, 6, 6]} />
              <meshBasicMaterial color="#1C1917" />
            </mesh>
          ))}
        </group>

        <group ref={refs.heartBubbleRef} position={[0, 1.0, 0.35]} visible={false}>
          <HeartPop3D />
        </group>

        <group ref={refs.zzzGroupRef} visible={false}>
          {sleepZTexture &&
            Z_OFFSETS.map((_, idx) => (
              <sprite
                key={idx}
                ref={(el) => {
                  refs.zSpriteRefs.current[idx] = el;
                }}
                raycast={NOOP_RAYCAST}
              >
                <spriteMaterial map={sleepZTexture} transparent depthWrite={false} opacity={0.9} />
              </sprite>
            ))}
        </group>

        <JuroCostumeAccessory
          modelVariant={skinPalette.modelVariant}
          shadowsEnabled={shadowsEnabled}
        />

        {!skinPalette.hidesHat && (
          <JuroHeadwear
            activeHat={activeHat}
            level={level}
            leafUmbrellaRef={refs.leafUmbrellaRef}
            crownRef={refs.crownRef}
            propellerRef={refs.propellerRef}
          />
        )}

        {caregiverNameplate && (
          <JuroCaregiverNameplate
            petName={caregiverNameplate.petName}
            caregiverName={caregiverNameplate.caregiverName}
            isOnline={caregiverNameplate.isOnline}
            hatId={activeHat}
            hasHat={Boolean(activeHat && activeHat !== "hat-none")}
          />
        )}

        <JuroEmoteBubble
          emote={activeEmote}
          hatId={activeHat}
          hasHat={Boolean(activeHat && activeHat !== "hat-none")}
        />

        <instancedMesh
          ref={refs.soapFoamInstRef}
          args={[undefined, undefined, SOAP_BUBBLES_DATA.length]}
          visible={false}
          frustumCulled={false}
          raycast={NOOP_RAYCAST}
        >
          <sphereGeometry args={[1, 10, 8]} />
          <meshStandardMaterial
            color="#F0F9FF"
            roughness={0.12}
            metalness={0.05}
            transparent
            opacity={0.88}
            emissive="#E0F2FE"
            emissiveIntensity={0.22}
          />
        </instancedMesh>

        <instancedMesh
          ref={refs.waterDropsInstRef}
          args={[undefined, undefined, WATER_DROPS_DATA.length]}
          visible={false}
          frustumCulled={false}
          raycast={NOOP_RAYCAST}
        >
          <sphereGeometry args={[1, 8, 6]} />
          <meshStandardMaterial
            color="#38BDF8"
            roughness={0.08}
            metalness={0.1}
            transparent
            opacity={0.82}
            emissive="#7DD3FC"
            emissiveIntensity={0.3}
          />
        </instancedMesh>
      </group>

      {/* Soft Contact Shadow */}
      <mesh
        ref={refs.shadowRef}
        position={[0, -0.912, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        raycast={NOOP_RAYCAST}
      >
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial
          map={softShadowTexture ?? undefined}
          color={softShadowTexture ? "#FFFFFF" : "#1C1410"}
          transparent
          opacity={0.85}
          depthWrite={false}
        />
      </mesh>

      {/* 3D World Toy Prop */}
      {isPlayingToy && currentToyBeingPlayed && (
        <group ref={refs.worldToyRef} visible={false}>
          <group ref={refs.worldToyMeshRef}>
            <ToyProp3D toyId={currentToyBeingPlayed.id} />
          </group>
          {currentToyBeingPlayed.id === "music-box" && (
            <>
              <MusicalNote3D offset={0} />
              <MusicalNote3D offset={0.33} />
              <MusicalNote3D offset={0.66} />
            </>
          )}
          {currentToyBeingPlayed.id === "bubble-blower" && (
            <>
              {[0, 1, 2, 3, 4, 5, 6, 7].map((idx) => (
                <PlayBubble3D key={idx} index={idx} />
              ))}
            </>
          )}
        </group>
      )}

      {isPlayingToy && currentToyBeingPlayed && (
        <mesh
          ref={refs.worldToyShadowRef}
          position={[0, 0, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          visible={false}
          raycast={NOOP_RAYCAST}
        >
          <planeGeometry args={[0.22, 0.22]} />
          <meshBasicMaterial
            map={softShadowTexture ?? undefined}
            color={softShadowTexture ? "#FFFFFF" : "#1C1410"}
            transparent
            opacity={0.35}
            depthWrite={false}
          />
        </mesh>
      )}
    </>
  );
});
