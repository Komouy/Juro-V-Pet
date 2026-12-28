import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { NOOP_RAYCAST } from "../../../components/pet/environment/worldBuilderTypes";

/**
 * Custom 3D Hoodie Katak (Frog Hoodie) full-model costume accessory:
 * vibrant lime-green frog onesie/hoodie wrapping around Juro's pastel pink face
 * with a plush rolled face collar, two protruding bulbous frog eye bumps with glossy
 * pupils and dual specular highlights, a wavy black frog smile on the hood forehead,
 * and cute lime-green frog onesie side paws.
 */
export const FrogHoodieAccessory: React.FC<{ shadowsEnabled?: boolean }> = React.memo(
  ({ shadowsEnabled = false }) => {
    const assets = useMemo(() => {
      // Smooth curved ":3" (w) frog smile resting cleanly on the green hood forehead between the eyes
      const smileCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.34, 0.09, -0.02),
        new THREE.Vector3(-0.18, -0.04, 0.06),
        new THREE.Vector3(0.0, 0.035, 0.095),
        new THREE.Vector3(0.18, -0.04, 0.06),
        new THREE.Vector3(0.34, 0.09, -0.02),
      ]);
      const frogSmileGeo = new THREE.TubeGeometry(smileCurve, 32, 0.038, 10, false);

      return { frogSmileGeo };
    }, []);

    useEffect(() => {
      return () => {
        assets.frogSmileGeo.dispose();
      };
    }, [assets]);

    return (
      <group raycast={NOOP_RAYCAST}>
        {/* === VIBRANT LIME-GREEN FROG HOODIE OUTER SHELL (OPEN IN FRONT FOR PINK FACE) === */}
        <mesh
          position={[0, 0.01, -0.02]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[1.25, 1.18, 1.03]}
          castShadow={shadowsEnabled}
          receiveShadow={shadowsEnabled}
          raycast={NOOP_RAYCAST}
        >
          <sphereGeometry args={[1.0, 40, 26, 0, Math.PI * 2, 0, Math.PI * 0.72]} />
          <meshStandardMaterial
            color="#22D44E"
            roughness={0.56}
            metalness={0.0}
            side={THREE.DoubleSide}
          />
        </mesh>

        {/* === PLUSH ROLLED GREEN HOOD COLLAR FRAMING THE PASTEL PINK FACE === */}
        <mesh
          position={[0, -0.01, 0.68]}
          scale={[0.91, 0.74, 0.92]}
          castShadow={shadowsEnabled}
          receiveShadow={shadowsEnabled}
          raycast={NOOP_RAYCAST}
        >
          <torusGeometry args={[1.0, 0.20, 16, 42]} />
          <meshStandardMaterial color="#34E05E" roughness={0.54} metalness={0.0} />
        </mesh>

        {/* === TWO PROTRUDING BULBOUS FROG EYE BUMPS ON TOP OF HOOD === */}
        {/* Left Frog Eye Bump */}
        <group position={[-0.64, 0.86, 0.20]}>
          <mesh scale={[1.04, 1.0, 0.96]} castShadow={shadowsEnabled} raycast={NOOP_RAYCAST}>
            <sphereGeometry args={[0.37, 22, 16]} />
            <meshStandardMaterial color="#22D44E" roughness={0.54} />
          </mesh>
          {/* Large glossy black frog eye pupil */}
          <mesh position={[-0.02, 0.02, 0.29]} scale={[1.0, 1.0, 0.62]} raycast={NOOP_RAYCAST}>
            <sphereGeometry args={[0.205, 18, 14]} />
            <meshStandardMaterial color="#141416" roughness={0.1} metalness={0.08} />
          </mesh>
          {/* Large bright lower-left white catchlight */}
          <mesh position={[-0.075, -0.025, 0.405]} raycast={NOOP_RAYCAST}>
            <sphereGeometry args={[0.068, 10, 8]} />
            <meshBasicMaterial color="#FFFFFF" />
          </mesh>
          {/* Secondary upper-right catchlight */}
          <mesh position={[0.055, 0.08, 0.40]} raycast={NOOP_RAYCAST}>
            <sphereGeometry args={[0.036, 8, 8]} />
            <meshBasicMaterial color="#FFFFFF" />
          </mesh>
        </group>

        {/* Right Frog Eye Bump */}
        <group position={[0.64, 0.86, 0.20]}>
          <mesh scale={[1.04, 1.0, 0.96]} castShadow={shadowsEnabled} raycast={NOOP_RAYCAST}>
            <sphereGeometry args={[0.37, 22, 16]} />
            <meshStandardMaterial color="#22D44E" roughness={0.54} />
          </mesh>
          <mesh position={[0.02, 0.02, 0.29]} scale={[1.0, 1.0, 0.62]} raycast={NOOP_RAYCAST}>
            <sphereGeometry args={[0.205, 18, 14]} />
            <meshStandardMaterial color="#141416" roughness={0.1} metalness={0.08} />
          </mesh>
          <mesh position={[-0.055, -0.025, 0.405]} raycast={NOOP_RAYCAST}>
            <sphereGeometry args={[0.068, 10, 8]} />
            <meshBasicMaterial color="#FFFFFF" />
          </mesh>
          <mesh position={[0.075, 0.08, 0.40]} raycast={NOOP_RAYCAST}>
            <sphereGeometry args={[0.036, 8, 8]} />
            <meshBasicMaterial color="#FFFFFF" />
          </mesh>
        </group>

        {/* === WAVY BLACK ":3" FROG SMILE ON HOOD FOREHEAD === */}
        <mesh
          geometry={assets.frogSmileGeo}
          position={[0, 0.72, 0.86]}
          rotation={[-0.18, 0, 0]}
          raycast={NOOP_RAYCAST}
        >
          <meshStandardMaterial color="#18181B" roughness={0.38} />
        </mesh>

        {/* === CUTE LIME-GREEN FROG ONESIE SIDE PAWS === */}
        <mesh
          position={[-1.22, -0.22, 0.14]}
          scale={[1.04, 0.94, 0.94]}
          castShadow={shadowsEnabled}
          raycast={NOOP_RAYCAST}
        >
          <sphereGeometry args={[0.175, 14, 12]} />
          <meshStandardMaterial color="#22D44E" roughness={0.56} />
        </mesh>
        <mesh
          position={[1.22, -0.22, 0.14]}
          scale={[1.04, 0.94, 0.94]}
          castShadow={shadowsEnabled}
          raycast={NOOP_RAYCAST}
        >
          <sphereGeometry args={[0.175, 14, 12]} />
          <meshStandardMaterial color="#22D44E" roughness={0.56} />
        </mesh>
      </group>
    );
  }
);
FrogHoodieAccessory.displayName = "FrogHoodieAccessory";
