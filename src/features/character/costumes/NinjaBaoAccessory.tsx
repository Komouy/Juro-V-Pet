import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { NOOP_RAYCAST } from "../../../components/pet/environment/worldBuilderTypes";

/**
 * Generates a metallic brushed-silver forehead protector plate texture with
 * 6 corner rivets and the bold carved geometric emblem from the reference model.
 */
function createForeheadPlateTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    // Brushed steel gradient
    const grad = ctx.createLinearGradient(0, 0, 256, 128);
    grad.addColorStop(0, "#E2E8F0");
    grad.addColorStop(0.42, "#CBD5E1");
    grad.addColorStop(0.7, "#94A3B8");
    grad.addColorStop(1, "#CBD5E1");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 128);

    // Subtle metallic border bevel
    ctx.strokeStyle = "#64748B";
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 248, 120);

    // 6 side rivets (3 left, 3 right)
    ctx.fillStyle = "#475569";
    for (const rx of [22, 234]) {
      for (const ry of [28, 64, 100]) {
        ctx.beginPath();
        ctx.arc(rx, ry, 7, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Carved black geometric crest emblem in the center
    ctx.strokeStyle = "#18181B";
    ctx.lineWidth = 11;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // Outer frame bracket
    ctx.beginPath();
    ctx.moveTo(92, 96);
    ctx.lineTo(54, 96);
    ctx.lineTo(54, 32);
    ctx.lineTo(202, 32);
    ctx.lineTo(202, 96);
    ctx.lineTo(164, 96);
    ctx.stroke();

    // Inner mountain/chevron peak
    ctx.beginPath();
    ctx.moveTo(96, 84);
    ctx.lineTo(128, 52);
    ctx.lineTo(160, 84);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a beveled 4-point metallic shuriken star geometry.
 */
function createShurikenGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const outer = 0.27;
  const inner = 0.085;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const r = i % 2 === 0 ? outer : inner;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const hole = new THREE.Path();
  hole.absarc(0, 0, 0.036, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.03,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

/**
 * Generates a tapered cloth headband tail geometry.
 */
function createRibbonTailGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.06);
  shape.lineTo(0.54, -0.11);
  shape.lineTo(0.62, 0.09);
  shape.lineTo(0, 0.07);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.04,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  return geo;
}

/**
 * Custom 3D Ninja Bao full-model costume accessory:
 * black forehead headband with brushed-silver emblem plate & side ribbon tails,
 * black waist sash with front knot & hanging tails, tucked metallic shuriken,
 * dark crimson stubby ninja boots, and determined angled eyebrows.
 */
export const NinjaBaoAccessory: React.FC<{ shadowsEnabled?: boolean }> = React.memo(
  ({ shadowsEnabled = false }) => {
    const assets = useMemo(() => {
      const plateTex = createForeheadPlateTexture();
      const shurikenGeo = createShurikenGeometry();
      const tailGeo = createRibbonTailGeometry();

      // Thick snug headband collar sculpted via LatheGeometry so it hugs the bao contour
      const headbandPts: THREE.Vector2[] = [
        new THREE.Vector2(0.95, -0.145),
        new THREE.Vector2(1.035, -0.135),
        new THREE.Vector2(1.01, 0.0),
        new THREE.Vector2(0.955, 0.135),
        new THREE.Vector2(0.88, 0.145),
      ];
      const headbandGeo = new THREE.LatheGeometry(headbandPts, 44);

      return { plateTex, shurikenGeo, tailGeo, headbandGeo };
    }, []);

    useEffect(() => {
      return () => {
        assets.plateTex.dispose();
        assets.shurikenGeo.dispose();
        assets.tailGeo.dispose();
        assets.headbandGeo.dispose();
      };
    }, [assets]);

    return (
      <group raycast={NOOP_RAYCAST}>
        {/* === BLACK NINJA FOREHEAD HEADBAND === */}
        <mesh
          geometry={assets.headbandGeo}
          position={[0, 0.28, 0]}
          scale={[1.095, 1.0, 1.04]}
          castShadow={shadowsEnabled}
          raycast={NOOP_RAYCAST}
        >
          <meshStandardMaterial color="#18181B" roughness={0.78} metalness={0.04} />
        </mesh>

        {/* Brushed Metallic Forehead Protector Plate */}
        <group position={[0, 0.28, 1.03]} rotation={[-0.14, 0, 0]}>
          <mesh scale={[1.0, 1.0, 0.36]} castShadow={shadowsEnabled} raycast={NOOP_RAYCAST}>
            <boxGeometry args={[0.56, 0.25, 0.16]} />
            <meshStandardMaterial color="#94A3B8" roughness={0.32} metalness={0.68} />
          </mesh>
          <mesh position={[0, 0, 0.032]} raycast={NOOP_RAYCAST}>
            <planeGeometry args={[0.53, 0.23]} />
            <meshStandardMaterial
              map={assets.plateTex}
              roughness={0.28}
              metalness={0.55}
            />
          </mesh>
        </group>

        {/* Side Flying Black Headband Ribbon Tails (Right Side +X) */}
        <group position={[1.05, 0.29, -0.02]}>
          <mesh
            geometry={assets.tailGeo}
            rotation={[0.06, -0.25, 0.44]}
            castShadow={shadowsEnabled}
            raycast={NOOP_RAYCAST}
          >
            <meshStandardMaterial color="#18181B" roughness={0.76} />
          </mesh>
          <mesh
            geometry={assets.tailGeo}
            position={[0.02, -0.04, -0.04]}
            rotation={[-0.08, -0.18, -0.14]}
            scale={[0.92, 0.88, 1]}
            castShadow={shadowsEnabled}
            raycast={NOOP_RAYCAST}
          >
            <meshStandardMaterial color="#18181B" roughness={0.76} />
          </mesh>
        </group>

        {/* === BLACK WAIST SASH, FRONT KNOT & HANGING TAILS === */}
        <mesh
          position={[0, -0.44, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[1.045, 0.99, 0.88]}
          raycast={NOOP_RAYCAST}
        >
          <torusGeometry args={[0.97, 0.085, 12, 42]} />
          <meshStandardMaterial color="#18181B" roughness={0.82} />
        </mesh>

        {/* Front Waist Knot & Two Dangling Ends */}
        <group position={[0, -0.45, 1.01]}>
          <mesh raycast={NOOP_RAYCAST}>
            <sphereGeometry args={[0.085, 12, 10]} />
            <meshStandardMaterial color="#18181B" roughness={0.8} />
          </mesh>
          <mesh position={[-0.065, -0.15, 0.02]} rotation={[0.12, 0, -0.28]} raycast={NOOP_RAYCAST}>
            <capsuleGeometry args={[0.036, 0.20, 6, 8]} />
            <meshStandardMaterial color="#18181B" roughness={0.8} />
          </mesh>
          <mesh position={[0.065, -0.15, 0.02]} rotation={[0.12, 0, 0.28]} raycast={NOOP_RAYCAST}>
            <capsuleGeometry args={[0.036, 0.20, 6, 8]} />
            <meshStandardMaterial color="#18181B" roughness={0.8} />
          </mesh>
        </group>

        {/* === METALLIC 4-POINT SHURIKEN TUCKED ON LEFT HIP === */}
        <mesh
          geometry={assets.shurikenGeo}
          position={[-0.96, -0.34, 0.52]}
          rotation={[0.25, -0.78, 0.35]}
          castShadow={shadowsEnabled}
          raycast={NOOP_RAYCAST}
        >
          <meshStandardMaterial color="#94A3B8" roughness={0.26} metalness={0.78} />
        </mesh>

        {/* === DARK CRIMSON STUBBY NINJA BOOTS === */}
        <mesh
          position={[-0.44, -0.73, 0.20]}
          scale={[1.18, 0.72, 1.32]}
          castShadow={shadowsEnabled}
          raycast={NOOP_RAYCAST}
        >
          <sphereGeometry args={[0.21, 14, 12]} />
          <meshStandardMaterial color="#7F1D1D" roughness={0.58} metalness={0.04} />
        </mesh>
        <mesh
          position={[0.44, -0.73, 0.20]}
          scale={[1.18, 0.72, 1.32]}
          castShadow={shadowsEnabled}
          raycast={NOOP_RAYCAST}
        >
          <sphereGeometry args={[0.21, 14, 12]} />
          <meshStandardMaterial color="#7F1D1D" roughness={0.58} metalness={0.04} />
        </mesh>

        {/* === DETERMINED ANGLED NINJA EYEBROWS === */}
        <mesh
          position={[-0.38, 0.12, 1.038]}
          rotation={[0.08, -0.32, Math.PI / 2 - 0.34]}
          raycast={NOOP_RAYCAST}
        >
          <capsuleGeometry args={[0.024, 0.14, 6, 8]} />
          <meshStandardMaterial color="#18181B" roughness={0.5} />
        </mesh>
        <mesh
          position={[0.38, 0.12, 1.038]}
          rotation={[0.08, 0.32, Math.PI / 2 + 0.34]}
          raycast={NOOP_RAYCAST}
        >
          <capsuleGeometry args={[0.024, 0.14, 6, 8]} />
          <meshStandardMaterial color="#18181B" roughness={0.5} />
        </mesh>
      </group>
    );
  }
);
NinjaBaoAccessory.displayName = "NinjaBaoAccessory";
