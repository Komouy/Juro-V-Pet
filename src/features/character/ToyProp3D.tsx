import React, { useMemo, useRef, useEffect } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

interface ToyProp3DProps {
  toyId?: string;
}

export const MusicalNote3D: React.FC<{ progress?: number; offset: number }> = React.memo(
  ({ progress = 0, offset }) => {
    const groupRef = useRef<THREE.Group>(null);
    const headMatRef = useRef<THREE.MeshBasicMaterial>(null);
    const stemMatRef = useRef<THREE.MeshBasicMaterial>(null);
    const flagMatRef = useRef<THREE.MeshBasicMaterial>(null);
    const elapsedRef = useRef(progress);

    // Elegant 3D musical note (stem + filled head + flag)
    const noteGeo = useMemo(() => {
      const shape = new THREE.Shape();
      // Note head (tilted oval)
      shape.absellipse(0, 0, 0.05, 0.038, 0, Math.PI * 2, false, Math.PI / 4);

      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.02,
        bevelEnabled: false,
      });
      geo.center();
      return geo;
    }, []);

    useEffect(() => {
      return () => {
        noteGeo.dispose();
      };
    }, [noteGeo]);

    useFrame((_, delta) => {
      elapsedRef.current += delta * 0.8;
      const cycle = (elapsedRef.current + offset) % 1;
      const x = Math.sin(cycle * Math.PI * 2) * 0.18 + (offset - 0.5) * 0.22;
      const y = cycle * 0.75;
      const s = Math.max(0.01, Math.sin(cycle * Math.PI) * 1.1);
      const opacity = (cycle < 0.2 ? cycle / 0.2 : cycle > 0.75 ? (1 - cycle) / 0.25 : 1) * 0.9;

      if (groupRef.current) {
        groupRef.current.position.set(x, y, 0);
        groupRef.current.scale.setScalar(s);
      }
      if (headMatRef.current) headMatRef.current.opacity = opacity;
      if (stemMatRef.current) stemMatRef.current.opacity = opacity;
      if (flagMatRef.current) flagMatRef.current.opacity = opacity;
    });

    return (
      <group ref={groupRef}>
        {/* Note Head */}
        <mesh geometry={noteGeo}>
          <meshBasicMaterial ref={headMatRef} color="#38BDF8" transparent opacity={0.9} />
        </mesh>
        {/* Note Stem */}
        <mesh position={[0.04, 0.065, 0]}>
          <cylinderGeometry args={[0.007, 0.007, 0.12, 8]} />
          <meshBasicMaterial ref={stemMatRef} color="#38BDF8" transparent opacity={0.9} />
        </mesh>
        {/* Note Flag */}
        <mesh position={[0.065, 0.11, 0]} rotation={[0, 0, -0.4]}>
          <boxGeometry args={[0.045, 0.012, 0.015]} />
          <meshBasicMaterial ref={flagMatRef} color="#38BDF8" transparent opacity={0.9} />
        </mesh>
      </group>
    );
  }
);

export const PlayBubble3D: React.FC<{ progress?: number; index: number }> = React.memo(
  ({ progress = 0, index }) => {
    const groupRef = useRef<THREE.Group>(null);
    const shellMatRef = useRef<THREE.MeshStandardMaterial>(null);
    const highlightMatRef = useRef<THREE.MeshBasicMaterial>(null);
    const elapsedRef = useRef(progress);

    useFrame((_, delta) => {
      elapsedRef.current += delta * 0.75;
      const p = elapsedRef.current;
      const cycle = (p + index * 0.125) % 1;
      const angle = index * 0.95 + p * 2.2;
      const radius = 0.22 + (index % 4) * 0.14;
      const x = Math.cos(angle) * radius + (index % 2 === 0 ? 0.18 : -0.18) * cycle;
      const z = Math.sin(angle) * radius + (index % 3 === 0 ? 0.12 : -0.12) * cycle;
      const y = cycle * 1.55;
      const scale = Math.max(0.001, (0.075 + (index % 3) * 0.035) * Math.sin(cycle * Math.PI));
      const opacity = cycle < 0.12 ? cycle / 0.12 : cycle > 0.85 ? (1 - cycle) / 0.15 : 0.82;

      if (groupRef.current) {
        groupRef.current.position.set(x, y, z);
        groupRef.current.scale.setScalar(scale);
      }
      if (shellMatRef.current) shellMatRef.current.opacity = opacity;
      if (highlightMatRef.current) highlightMatRef.current.opacity = opacity * 0.9;
    });

    return (
      <group ref={groupRef}>
        <mesh>
          <sphereGeometry args={[1, 14, 12]} />
          <meshStandardMaterial
            ref={shellMatRef}
            color="#E0F2FE"
            roughness={0.08}
            metalness={0.14}
            transparent
            opacity={0.82}
            emissive={index % 2 === 0 ? "#F472B6" : "#38BDF8"}
            emissiveIntensity={0.25}
          />
        </mesh>
        {/* Highlight Specular Dot */}
        <mesh position={[-0.32, 0.38, 0.65]} scale={0.22}>
          <sphereGeometry args={[1, 8, 8]} />
          <meshBasicMaterial ref={highlightMatRef} color="#FFFFFF" transparent opacity={0.74} />
        </mesh>
      </group>
    );
  }
);

export const ToyProp3D: React.FC<ToyProp3DProps> = React.memo(
  ({ toyId = "bounce-ball" }) => {
    // 1. Bola Pantul Karet (Cute Small Round Retro Bouncy Rubber Ball)
    if (toyId === "bounce-ball") {
      const ballRadius = 0.082; // Cute pocket-sized radius (proportional to Juro)

      return (
        <group scale={[1, 1, 1]}>
          {/* Main Core Sphere - Perfectly Round */}
          <mesh>
            <sphereGeometry args={[ballRadius, 20, 18]} />
            <meshStandardMaterial
              color="#EF4444"
              roughness={0.14}
              metalness={0.08}
            />
          </mesh>
          {/* Cyan Center Waist Band */}
          <mesh scale={[1.01, 0.36, 1.01]}>
            <sphereGeometry args={[ballRadius, 20, 14]} />
            <meshStandardMaterial
              color="#06B6D4"
              roughness={0.14}
              metalness={0.08}
            />
          </mesh>
          {/* Yellow Center Stripe Band */}
          <mesh scale={[1.02, 0.16, 1.02]}>
            <sphereGeometry args={[ballRadius, 20, 14]} />
            <meshStandardMaterial
              color="#F59E0B"
              roughness={0.14}
              metalness={0.08}
            />
          </mesh>
          {/* Glossy White Catchlight */}
          <mesh position={[-0.026, 0.032, 0.06]} scale={[0.016, 0.016, 0.008]}>
            <sphereGeometry args={[1, 8, 8]} />
            <meshBasicMaterial color="#FFFFFF" />
          </mesh>
        </group>
      );
    }

    // 2. Peniup Gelembung Sabun (Rainbow Bubble Wand)
    if (toyId === "bubble-blower") {
      return (
        <group rotation={[0.2, 0.35, -0.4]} scale={1.2}>
          {/* Wand Handle */}
          <mesh position={[0, -0.16, 0]}>
            <cylinderGeometry args={[0.016, 0.02, 0.32, 12]} />
            <meshStandardMaterial color="#EC4899" roughness={0.3} metalness={0.1} />
          </mesh>
          {/* Wand Handle Grip Ribs */}
          <mesh position={[0, -0.22, 0]}>
            <cylinderGeometry args={[0.023, 0.023, 0.04, 12]} />
            <meshStandardMaterial color="#F43F5E" roughness={0.4} />
          </mesh>
          {/* Wooden Meadow Stand Fixture (keeps wand standing freestanding on grass) */}
          <mesh position={[0, -0.31, 0]}>
            <cylinderGeometry args={[0.065, 0.08, 0.035, 14]} />
            <meshStandardMaterial color="#78350F" roughness={0.7} />
          </mesh>
          {/* Bubble Wand Ring */}
          <mesh position={[0, 0.07, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.072, 0.014, 10, 20]} />
            <meshStandardMaterial
              color="#38BDF8"
              roughness={0.15}
              metalness={0.22}
            />
          </mesh>
          {/* Soap Film Membrane inside Ring */}
          <mesh position={[0, 0.07, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.068, 18]} />
            <meshStandardMaterial
              color="#E0F2FE"
              roughness={0.08}
              metalness={0.12}
              transparent
              opacity={0.55}
              side={THREE.DoubleSide}
            />
          </mesh>
        </group>
      );
    }

    // 3. Gasing Kayu Pelangi (Colorful Spinning Top)
    if (toyId === "spin-top") {
      return (
        <group scale={1.18}>
          {/* Wooden Top Handle Stem */}
          <mesh position={[0, 0.16, 0]}>
            <cylinderGeometry args={[0.024, 0.032, 0.14, 12]} />
            <meshStandardMaterial color="#D97706" roughness={0.45} />
          </mesh>
          {/* Red Upper Crown Disc */}
          <mesh position={[0, 0.075, 0]}>
            <cylinderGeometry args={[0.155, 0.175, 0.048, 20]} />
            <meshStandardMaterial color="#EF4444" roughness={0.25} metalness={0.08} />
          </mesh>
          {/* Bright Yellow Mid Stripe */}
          <mesh position={[0, 0.03, 0]}>
            <cylinderGeometry args={[0.175, 0.15, 0.048, 20]} />
            <meshStandardMaterial color="#FACC15" roughness={0.25} metalness={0.08} />
          </mesh>
          {/* Sky-Blue Lower Taper */}
          <mesh position={[0, -0.025, 0]}>
            <cylinderGeometry args={[0.148, 0.075, 0.07, 20]} />
            <meshStandardMaterial color="#38BDF8" roughness={0.25} metalness={0.08} />
          </mesh>
          {/* Metal Spinning Pivot Tip */}
          <mesh position={[0, -0.09, 0]} rotation={[Math.PI, 0, 0]}>
            <coneGeometry args={[0.07, 0.08, 16]} />
            <meshStandardMaterial color="#94A3B8" roughness={0.22} metalness={0.65} />
          </mesh>
        </group>
      );
    }

    // 4. Boneka Bebek Empuk (Soft Plush Duck Toy)
    if (toyId === "plush-duck") {
      return (
        <group rotation={[0, -0.35, 0]} scale={1.18}>
          {/* Plump Plush Body */}
          <mesh position={[0, -0.03, 0]} scale={[1.12, 0.92, 1.28]}>
            <sphereGeometry args={[0.14, 18, 14]} />
            <meshStandardMaterial color="#FACC15" roughness={0.82} />
          </mesh>
          {/* Round Head */}
          <mesh position={[0, 0.13, 0.06]}>
            <sphereGeometry args={[0.105, 16, 14]} />
            <meshStandardMaterial color="#FDE047" roughness={0.8} />
          </mesh>
          {/* Soft Wings */}
          <mesh position={[-0.14, -0.02, 0]} rotation={[0, 0, 0.25]} scale={[0.45, 0.72, 0.95]}>
            <sphereGeometry args={[0.085, 12, 10]} />
            <meshStandardMaterial color="#EAB308" roughness={0.82} />
          </mesh>
          <mesh position={[0.14, -0.02, 0]} rotation={[0, 0, -0.25]} scale={[0.45, 0.72, 0.95]}>
            <sphereGeometry args={[0.085, 12, 10]} />
            <meshStandardMaterial color="#EAB308" roughness={0.82} />
          </mesh>
          {/* Cute Orange Beak */}
          <mesh position={[0, 0.115, 0.165]} scale={[1.25, 0.65, 1.1]}>
            <sphereGeometry args={[0.042, 12, 10]} />
            <meshStandardMaterial color="#F97316" roughness={0.45} />
          </mesh>
          {/* Button Eyes */}
          <mesh position={[-0.046, 0.155, 0.145]}>
            <sphereGeometry args={[0.016, 8, 8]} />
            <meshStandardMaterial color="#18181B" roughness={0.2} />
          </mesh>
          <mesh position={[0.046, 0.155, 0.145]}>
            <sphereGeometry args={[0.016, 8, 8]} />
            <meshStandardMaterial color="#18181B" roughness={0.2} />
          </mesh>
          {/* Rosy Plush Cheeks */}
          <mesh position={[-0.068, 0.12, 0.132]}>
            <sphereGeometry args={[0.018, 8, 8]} />
            <meshBasicMaterial color="#FB7185" transparent opacity={0.65} />
          </mesh>
          <mesh position={[0.068, 0.12, 0.132]}>
            <sphereGeometry args={[0.018, 8, 8]} />
            <meshBasicMaterial color="#FB7185" transparent opacity={0.65} />
          </mesh>
        </group>
      );
    }

    // 5. Papan Luncur Mini (Retro Wooden Skateboard)
    if (toyId === "mini-skateboard") {
      return (
        <group scale={1.15}>
          {/* Main Maple Wood Deck */}
          <mesh position={[0, 0.04, 0]}>
            <boxGeometry args={[0.56, 0.045, 0.98]} />
            <meshStandardMaterial color="#D97706" roughness={0.48} />
          </mesh>
          {/* Nose & Tail Kicks */}
          <mesh position={[0, 0.072, 0.54]} rotation={[-0.36, 0, 0]}>
            <boxGeometry args={[0.52, 0.042, 0.19]} />
            <meshStandardMaterial color="#EA580C" roughness={0.45} />
          </mesh>
          <mesh position={[0, 0.072, -0.54]} rotation={[0.36, 0, 0]}>
            <boxGeometry args={[0.52, 0.042, 0.19]} />
            <meshStandardMaterial color="#EA580C" roughness={0.45} />
          </mesh>
          {/* Center Grip Stripe */}
          <mesh position={[0, 0.065, 0]}>
            <boxGeometry args={[0.2, 0.008, 0.84]} />
            <meshStandardMaterial color="#FEF08A" roughness={0.6} />
          </mesh>
          {/* Metal Axles & 4 Red Urethane Wheels */}
          {([-0.34, 0.34] as const).map((zPos, axleIdx) => (
            <group key={axleIdx} position={[0, -0.02, zPos]}>
              <mesh rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.02, 0.02, 0.54, 10]} />
                <meshStandardMaterial color="#94A3B8" roughness={0.28} metalness={0.65} />
              </mesh>
              {([-0.26, 0.26] as const).map((xPos, wIdx) => (
                <mesh key={wIdx} position={[xPos, -0.015, 0]} rotation={[0, 0, Math.PI / 2]}>
                  <cylinderGeometry args={[0.062, 0.062, 0.07, 14]} />
                  <meshStandardMaterial color="#EF4444" roughness={0.24} />
                </mesh>
              ))}
            </group>
          ))}
        </group>
      );
    }

    // 6. Radio Nostalgia (Retro Chiptune Radio Player)
    return (
      <group rotation={[0, -0.3, 0]} scale={1.15}>
        {/* Radio Emerald Body */}
        <mesh position={[0, 0, 0]}>
          <boxGeometry args={[0.38, 0.28, 0.22]} />
          <meshStandardMaterial color="#10B981" roughness={0.35} metalness={0.15} />
        </mesh>
        {/* Radio Dark Bottom Base Rim */}
        <mesh position={[0, -0.13, 0]}>
          <boxGeometry args={[0.4, 0.03, 0.24]} />
          <meshStandardMaterial color="#065F46" roughness={0.5} />
        </mesh>
        {/* Left Speaker Mesh Plate */}
        <mesh position={[-0.085, 0.005, 0.112]}>
          <boxGeometry args={[0.15, 0.18, 0.01]} />
          <meshStandardMaterial color="#064E3B" roughness={0.6} />
        </mesh>
        {/* Speaker Acoustic Grille Dots */}
        {[-0.03, 0.03].map((xOffset) =>
          [-0.04, 0, 0.04].map((yOffset) => (
            <mesh
              key={`${xOffset}-${yOffset}`}
              position={[-0.085 + xOffset, 0.005 + yOffset, 0.12]}
            >
              <cylinderGeometry args={[0.01, 0.01, 0.004, 8]} />
              <meshBasicMaterial color="#A7F3D0" />
            </mesh>
          ))
        )}
        {/* Right Tuner / Cassette Window */}
        <mesh position={[0.1, 0.04, 0.112]}>
          <boxGeometry args={[0.12, 0.1, 0.01]} />
          <meshStandardMaterial color="#171717" roughness={0.2} />
        </mesh>
        <mesh position={[0.1, 0.04, 0.118]}>
          <boxGeometry args={[0.09, 0.065, 0.005]} />
          <meshBasicMaterial color="#F59E0B" />
        </mesh>
        {/* Two Knobs below Window */}
        <mesh position={[0.06, -0.055, 0.118]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.02, 0.02, 0.018, 12]} />
          <meshStandardMaterial color="#FBBF24" roughness={0.3} metalness={0.4} />
        </mesh>
        <mesh position={[0.13, -0.055, 0.118]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.02, 0.02, 0.018, 12]} />
          <meshStandardMaterial color="#FBBF24" roughness={0.3} metalness={0.4} />
        </mesh>
        {/* Top Antenna */}
        <mesh position={[-0.14, 0.22, -0.04]} rotation={[0, 0, -0.2]}>
          <cylinderGeometry args={[0.007, 0.009, 0.24, 8]} />
          <meshStandardMaterial color="#D1D5DB" roughness={0.2} metalness={0.8} />
        </mesh>
        {/* Antenna Red Tip Ball */}
        <mesh position={[-0.165, 0.33, -0.04]}>
          <sphereGeometry args={[0.02, 10, 10]} />
          <meshBasicMaterial color="#EF4444" />
        </mesh>
        {/* Carrying Handle */}
        <mesh position={[0, 0.18, 0]} rotation={[0, 0, Math.PI / 2]}>
          <torusGeometry args={[0.09, 0.012, 8, 16, Math.PI]} />
          <meshStandardMaterial color="#065F46" roughness={0.4} />
        </mesh>
      </group>
    );
  }
);
