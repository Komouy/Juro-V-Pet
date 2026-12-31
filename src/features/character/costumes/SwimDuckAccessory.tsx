import React from "react";
import * as THREE from "three";
import { NOOP_RAYCAST } from "../../../components/pet/environment/worldBuilderTypes";

/**
 * Generates a crisp glossy white-and-blue beach swim ring texture with
 * ribbed vinyl seam lines matching the Bebek Renang reference image.
 */
function createSwimRingTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    // Upper half crisp glossy white, lower half vibrant sky/ocean blue
    ctx.fillStyle = "#F8FAFC";
    ctx.fillRect(0, 0, 512, 256);

    // Blue bottom band across the lower outer circumference (V coordinate on torus)
    const blueGrad = ctx.createLinearGradient(0, 128, 0, 256);
    blueGrad.addColorStop(0, "#38BDF8");
    blueGrad.addColorStop(0.3, "#0284C7");
    blueGrad.addColorStop(1, "#0369A1");
    ctx.fillStyle = blueGrad;
    ctx.fillRect(0, 134, 512, 122);

    // Subtle soft inflatable tube rib segments around U
    const ribs = 16;
    for (let i = 0; i < ribs; i++) {
      const x = (i / ribs) * 512;
      ctx.strokeStyle = "rgba(15, 23, 42, 0.12)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 256);
      ctx.stroke();

      ctx.strokeStyle = "rgba(255, 255, 255, 0.28)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 4, 0);
      ctx.lineTo(x + 4, 132);
      ctx.stroke();
    }

    // Crisp dividing seam line between white top and blue bottom
    ctx.fillStyle = "#0284C7";
    ctx.fillRect(0, 130, 512, 6);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a cute scalloped webbed duck flipper wing geometry.
 */
function createDuckFlipperGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.08);
  shape.quadraticCurveTo(0.22, 0.14, 0.44, 0.15);
  shape.quadraticCurveTo(0.50, 0.08, 0.42, 0.04);
  shape.quadraticCurveTo(0.52, 0.0, 0.44, -0.05);
  shape.quadraticCurveTo(0.50, -0.12, 0.40, -0.15);
  shape.quadraticCurveTo(0.20, -0.12, 0, -0.08);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.05,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 3,
    curveSegments: 10,
  });
  geo.center();
  return geo;
}

/**
 * Custom 3D Bebek Renang (Swim Duck) full-model costume accessory:
 * tilted sky-blue mini duck swim cap perched on the pleated yellow bao crown,
 * glossy white-and-blue inflatable swim ring around the belly,
 * webbed yellow duck flipper wings, and a 3D sculpted orange duck beak.
 */
let _sharedSwimDuckAssets: {
  ringTex: THREE.CanvasTexture;
  flipperGeo: THREE.ExtrudeGeometry;
} | null = null;
function getSharedSwimDuckAssets() {
  if (!_sharedSwimDuckAssets) {
    _sharedSwimDuckAssets = {
      ringTex: createSwimRingTexture(),
      flipperGeo: createDuckFlipperGeometry(),
    };
  }
  return _sharedSwimDuckAssets;
}

export const SwimDuckAccessory: React.FC<{ shadowsEnabled?: boolean }> = React.memo(
  ({ shadowsEnabled = false }) => {
    const assets = getSharedSwimDuckAssets();

    return (
      <group raycast={NOOP_RAYCAST}>
        {/* === GLOSSY WHITE & BLUE INFLATABLE SWIM RING === */}
        <mesh
          position={[0, -0.45, 0.02]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[1.04, 0.98, 0.96]}
          castShadow={shadowsEnabled}
          receiveShadow={shadowsEnabled}
          raycast={NOOP_RAYCAST}
        >
          <torusGeometry args={[1.14, 0.29, 18, 44]} />
          <meshStandardMaterial
            map={assets.ringTex}
            roughness={0.22}
            metalness={0.04}
          />
        </mesh>

        {/* === CENTERED SKY-BLUE DUCK SWIM CAP SITTING STRAIGHT ON TOP OF HEAD === */}
        <group position={[0, 0.56, 0.02]} rotation={[0, 0, 0]}>
          {/* Larger sky-blue swim cap dome covering the crown cleanly */}
          <mesh scale={[1.06, 0.92, 1.02]} castShadow={shadowsEnabled} raycast={NOOP_RAYCAST}>
            <sphereGeometry args={[0.68, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.54]} />
            <meshStandardMaterial color="#38BDF8" roughness={0.28} metalness={0.04} />
          </mesh>
          {/* Soft pale-blue rolled swim cap brim hugging the head evenly */}
          <mesh
            position={[0, -0.02, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            scale={[1.06, 1.02, 0.92]}
            raycast={NOOP_RAYCAST}
          >
            <torusGeometry args={[0.68, 0.115, 14, 36]} />
            <meshStandardMaterial color="#BAE6FD" roughness={0.34} />
          </mesh>
          {/* Mini yellow duck face emblem centered on the front of the cap */}
          <group position={[0, 0.15, 0.63]} rotation={[-0.16, 0, 0]}>
            <mesh scale={[1.08, 0.96, 0.64]} raycast={NOOP_RAYCAST}>
              <sphereGeometry args={[0.23, 16, 12]} />
              <meshStandardMaterial color="#FEF08A" roughness={0.46} />
            </mesh>
            <mesh position={[-0.085, 0.045, 0.135]} raycast={NOOP_RAYCAST}>
              <sphereGeometry args={[0.04, 10, 8]} />
              <meshBasicMaterial color="#18181B" />
            </mesh>
            <mesh position={[0.085, 0.045, 0.135]} raycast={NOOP_RAYCAST}>
              <sphereGeometry args={[0.04, 10, 8]} />
              <meshBasicMaterial color="#18181B" />
            </mesh>
            <mesh position={[0, -0.045, 0.155]} scale={[1.38, 0.66, 0.86]} raycast={NOOP_RAYCAST}>
              <sphereGeometry args={[0.086, 12, 8]} />
              <meshStandardMaterial color="#F97316" roughness={0.34} />
            </mesh>
          </group>
        </group>

        {/* === YELLOW WEBBED DUCK FLIPPER WINGS (REPLACING DEFAULT ARMS) === */}
        <mesh
          dispose={null}
          geometry={assets.flipperGeo}
          position={[-1.24, -0.05, 0.06]}
          rotation={[0.06, 0.16, -0.18]}
          scale={[-1, 1, 1]}
          castShadow={shadowsEnabled}
          raycast={NOOP_RAYCAST}
        >
          <meshStandardMaterial color="#FACC15" roughness={0.55} />
        </mesh>
        <mesh
          dispose={null}
          geometry={assets.flipperGeo}
          position={[1.24, -0.05, 0.06]}
          rotation={[0.06, -0.16, 0.18]}
          castShadow={shadowsEnabled}
          raycast={NOOP_RAYCAST}
        >
          <meshStandardMaterial color="#FACC15" roughness={0.55} />
        </mesh>

        {/* === 3D SCULPTED ORANGE DUCK BILL / BEAK === */}
        <group position={[0, -0.08, 1.075]} rotation={[0.08, 0, 0]}>
          {/* Upper duck bill */}
          <mesh position={[0, 0.022, 0.04]} scale={[1.55, 0.68, 1.05]} castShadow={shadowsEnabled} raycast={NOOP_RAYCAST}>
            <sphereGeometry args={[0.115, 16, 12]} />
            <meshStandardMaterial color="#F97316" roughness={0.34} metalness={0.02} />
          </mesh>
          {/* Lower duck bill */}
          <mesh position={[0, -0.032, 0.02]} scale={[1.32, 0.52, 0.88]} raycast={NOOP_RAYCAST}>
            <sphereGeometry args={[0.102, 14, 10]} />
            <meshStandardMaterial color="#EA580C" roughness={0.38} />
          </mesh>
        </group>
      </group>
    );
  }
);
SwimDuckAccessory.displayName = "SwimDuckAccessory";
