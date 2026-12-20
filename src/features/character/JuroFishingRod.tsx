import React from "react";
import * as THREE from "three";
import { type JuroSkin } from "../../data/economyCatalog";

/**
 * Resting tilt of the rod shaft inside the hand pivot group (radians).
 * Positive X tilts the rod FORWARD (+Y -> +Z) over the river,
 * Negative Z angles the rod slightly OUTWARD (+Y -> +X) away from Juro's body.
 */
const ROD_TILT_X = 0.88;
const ROD_TILT_Z = -0.12;
const ROD_TIP_LOCAL_Y = 1.91;

// Exact tip coordinates in `rodRef` local space after applying R = Rx(ROD_TILT_X) * Rz(ROD_TILT_Z)
const TIP_X = -ROD_TIP_LOCAL_Y * Math.sin(ROD_TILT_Z);
const TIP_Y_AFTER_Z = ROD_TIP_LOCAL_Y * Math.cos(ROD_TILT_Z);
const TIP_Y = TIP_Y_AFTER_Z * Math.cos(ROD_TILT_X);
const TIP_Z = TIP_Y_AFTER_Z * Math.sin(ROD_TILT_X);

/** Resting Y coordinate of the bobber in `rodRef` local space (aligns with river surface). */
export const FISHING_BOBBER_BASE_Y = -0.92;
const LINE_LENGTH = TIP_Y - FISHING_BOBBER_BASE_Y;
const LINE_CENTER_Y = (TIP_Y + FISHING_BOBBER_BASE_Y) / 2;

export interface JuroFishingRodProps {
  rodRef: React.RefObject<THREE.Group | null>;
  bobberRef: React.RefObject<THREE.Group | null>;
  lineRef: React.RefObject<THREE.Mesh | null>;
  skinPalette: JuroSkin;
  visible?: boolean;
}

/**
 * 3D Fishing Rod model held by Juro on the left side (+X) while fishing on the river pier.
 * Positioned outside Juro's body silhouette so neither the rod nor line clips into the slime.
 */
export const JuroFishingRod: React.FC<JuroFishingRodProps> = ({
  rodRef,
  bobberRef,
  lineRef,
  skinPalette,
  visible = false,
}) => {
  return (
    <group ref={rodRef} position={[1.18, -0.08, 0.28]} visible={visible}>
      {/* Juro's Slime Hand / Nub holding the rod — cleanly outside left side (+X) */}
      <mesh position={[0, 0, 0]} castShadow>
        <sphereGeometry args={[0.12, 12, 10]} />
        <meshStandardMaterial
          color={skinPalette.colorA}
          roughness={0.22}
          metalness={0.08}
          emissive={skinPalette.colorA}
          emissiveIntensity={0.12}
        />
      </mesh>

      {/* Rod Shaft Group (Tilted forward over the river and outward away from Juro's body) */}
      <group position={[0.0, 0.02, 0.0]} rotation={[ROD_TILT_X, 0, ROD_TILT_Z]}>
        {/* Cork / Wood Grip Handle */}
        <mesh position={[0, 0.12, 0]} castShadow>
          <cylinderGeometry args={[0.024, 0.028, 0.28, 8]} />
          <meshStandardMaterial color="#854D0E" roughness={0.65} metalness={0.05} />
        </mesh>
        {/* Grip End Cap */}
        <mesh position={[0, -0.02, 0]}>
          <cylinderGeometry args={[0.028, 0.028, 0.03, 8]} />
          <meshStandardMaterial color="#18181B" roughness={0.5} />
        </mesh>

        {/* Brass Fishing Reel */}
        <group position={[0.038, 0.18, 0.02]}>
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.046, 0.046, 0.038, 10]} />
            <meshStandardMaterial color="#D97706" roughness={0.3} metalness={0.7} />
          </mesh>
          {/* Reel Spool Line Core */}
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.036, 0.036, 0.04, 8]} />
            <meshStandardMaterial color="#FEF08A" roughness={0.8} />
          </mesh>
          {/* Crank Arm & Handle */}
          <mesh position={[0.026, 0.022, 0]} rotation={[0, 0, 0.5]}>
            <cylinderGeometry args={[0.007, 0.007, 0.055, 6]} />
            <meshStandardMaterial color="#475569" roughness={0.4} metalness={0.6} />
          </mesh>
          <mesh position={[0.032, 0.042, 0]}>
            <sphereGeometry args={[0.012, 6, 6]} />
            <meshStandardMaterial color="#78350F" roughness={0.5} />
          </mesh>
        </group>

        {/* Lower Bamboo Shaft */}
        <mesh position={[0, 0.62, 0]} castShadow>
          <cylinderGeometry args={[0.018, 0.024, 0.76, 8]} />
          <meshStandardMaterial color="#A16207" roughness={0.45} metalness={0.1} />
        </mesh>

        {/* Bamboo Segment Rings */}
        {[0.38, 0.62, 0.86].map((yPos, i) => (
          <mesh key={`bamboo-ring-${i}`} position={[0, yPos, 0]}>
            <torusGeometry args={[0.022 - i * 0.002, 0.004, 6, 12]} />
            <meshStandardMaterial color="#713F12" roughness={0.5} />
          </mesh>
        ))}

        {/* Upper Tapered Flexible Bamboo Shaft */}
        <mesh position={[0, 1.45, 0]} castShadow>
          <cylinderGeometry args={[0.008, 0.018, 0.92, 8]} />
          <meshStandardMaterial color="#CA8A04" roughness={0.4} metalness={0.12} />
        </mesh>

        {/* Metallic Guide Eyelets */}
        {[0.5, 0.9, 1.35, 1.88].map((yPos, i) => (
          <mesh key={`eyelet-${i}`} position={[0.018 - i * 0.003, yPos, 0]} rotation={[0, 0, Math.PI / 2]}>
            <torusGeometry args={[0.012, 0.0025, 4, 10]} />
            <meshStandardMaterial color="#E2E8F0" roughness={0.2} metalness={0.8} />
          </mesh>
        ))}

        {/* Tip Top Ring */}
        <mesh position={[0, ROD_TIP_LOCAL_Y, 0]}>
          <sphereGeometry args={[0.012, 6, 6]} />
          <meshStandardMaterial color="#D97706" roughness={0.3} metalness={0.7} />
        </mesh>
      </group>

      {/* Translucent Fishing Line hanging vertically from the rod tip down to the bobber */}
      <mesh ref={lineRef} position={[TIP_X, LINE_CENTER_Y + 0.02, TIP_Z]}>
        <cylinderGeometry args={[0.003, 0.003, LINE_LENGTH, 4]} />
        <meshBasicMaterial color="#E0F2FE" transparent opacity={0.8} />
      </mesh>

      {/* Classic Red & White Fishing Bobber (Floating on water surface in front of Juro) */}
      <group ref={bobberRef} position={[TIP_X, FISHING_BOBBER_BASE_Y, TIP_Z]}>
          {/* Top Red Hemisphere */}
          <mesh position={[0, 0.022, 0]}>
            <sphereGeometry args={[0.042, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color="#EF4444" roughness={0.25} />
          </mesh>
          {/* Bottom White Hemisphere */}
          <mesh position={[0, 0.022, 0]}>
            <sphereGeometry args={[0.042, 10, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
            <meshStandardMaterial color="#F8FAFC" roughness={0.3} />
          </mesh>
          {/* Middle Dividing Band */}
          <mesh position={[0, 0.022, 0]}>
            <torusGeometry args={[0.043, 0.004, 6, 12]} />
            <meshBasicMaterial color="#18181B" />
          </mesh>
          {/* Bobber Antenna Stem */}
          <mesh position={[0, 0.07, 0]}>
            <cylinderGeometry args={[0.004, 0.004, 0.075, 6]} />
            <meshStandardMaterial color="#F59E0B" roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.11, 0]}>
            <sphereGeometry args={[0.008, 6, 6]} />
            <meshStandardMaterial color="#EF4444" roughness={0.2} />
          </mesh>

          {/* Water Surface Ripple Ring around Bobber */}
          <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.048, 0.082, 12]} />
            <meshBasicMaterial color="#BAE6FD" transparent opacity={0.55} side={THREE.DoubleSide} />
          </mesh>
        </group>
    </group>
  );
};
