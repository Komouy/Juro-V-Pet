import React, { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { NOOP_RAYCAST } from "../../../components/pet/environment/worldBuilderTypes";

/**
 * Generates a translucent bee wing texture with pale cream-gold membrane
 * and honeycomb-inspired golden vein lines matching the reference model.
 */
function createBeeWingTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.clearRect(0, 0, 256, 256);

    const drawWingPath = () => {
      ctx.beginPath();
      ctx.moveTo(22, 198);
      ctx.bezierCurveTo(18, 128, 72, 34, 178, 26);
      ctx.bezierCurveTo(234, 22, 248, 86, 214, 152);
      ctx.bezierCurveTo(184, 206, 98, 224, 22, 198);
      ctx.closePath();
    };

    // Translucent warm-white membrane fill
    drawWingPath();
    const fillGrad = ctx.createRadialGradient(135, 115, 20, 140, 125, 130);
    fillGrad.addColorStop(0, "rgba(255, 253, 240, 0.55)");
    fillGrad.addColorStop(0.75, "rgba(254, 249, 195, 0.48)");
    fillGrad.addColorStop(1, "rgba(253, 224, 71, 0.65)");
    ctx.fillStyle = fillGrad;
    ctx.fill();

    // Clip interior for crisp golden honeycomb vein network
    ctx.save();
    drawWingPath();
    ctx.clip();

    ctx.strokeStyle = "rgba(234, 179, 8, 0.85)";
    ctx.lineWidth = 4.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // Main structural wing veins
    const veins: Array<Array<[number, number]>> = [
      [[24, 196], [96, 134], [156, 86], [218, 56]],
      [[96, 134], [116, 68], [164, 34]],
      [[96, 134], [166, 140], [218, 118]],
      [[156, 86], [192, 108], [166, 140]],
      [[54, 176], [116, 178], [174, 178]],
      [[116, 178], [142, 140]],
      [[116, 68], [62, 106]],
    ];
    for (const seg of veins) {
      ctx.beginPath();
      ctx.moveTo(seg[0][0], seg[0][1]);
      for (let i = 1; i < seg.length; i++) {
        ctx.lineTo(seg[i][0], seg[i][1]);
      }
      ctx.stroke();
    }
    ctx.restore();

    // Thick golden-cream outer rim
    drawWingPath();
    ctx.strokeStyle = "#FDE047";
    ctx.lineWidth = 10;
    ctx.stroke();
    ctx.strokeStyle = "#FEF9C3";
    ctx.lineWidth = 4;
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a sculpted honey glaze cap with organic wavy dripping edges
 * that wraps snugly over Juro's smooth rounded crown.
 */
function createHoneyGlazeGeometry(): THREE.SphereGeometry {
  // Cover only the upper crown & forehead (above the eye line) with organic wavy honey drips
  const maxPhi = Math.PI * 0.38;
  const geo = new THREE.SphereGeometry(1.0, 48, 22, 0, Math.PI * 2, 0, maxPhi);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const angle = Math.atan2(v.z, v.x);
    const phi = Math.acos(THREE.MathUtils.clamp(v.y, -1, 1));
    const rimT = THREE.MathUtils.clamp((phi - 0.56) / (maxPhi - 0.56), 0, 1);

    // Organic dripping waves along the forehead & temples (stays clearly above the eyes)
    const dripWave =
      Math.sin(angle * 5 + 0.55) * 0.11 +
      Math.cos(angle * 3 - 0.7) * 0.065 +
      Math.sin(angle * 8 + 1.1) * 0.035;

    // Thick glossy syrupy lip near the drip edge
    const syrupyPuff = 1.0 + Math.sin(rimT * Math.PI) * 0.038;

    v.x *= 1.185 * syrupyPuff;
    v.z *= 1.105 * syrupyPuff;
    v.y = v.y * 0.915 - rimT * rimT * (0.09 - dripWave * 0.65);

    pos.setXYZ(i, v.x, v.y, v.z);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Custom 3D Lebah Madu (Honey Bee) full-model costume accessory:
 * glossy dripping golden honey glaze cap, curved orange-brown antennae with bulbous tips,
 * and dual pairs of gently fluttering translucent honeycomb bee wings.
 */
let _sharedHoneyBeeAssets: {
  wingTex: THREE.CanvasTexture;
  glazeGeo: THREE.BufferGeometry;
  leftAntennaGeo: THREE.TubeGeometry;
  rightAntennaGeo: THREE.TubeGeometry;
  dripBeadGeo: THREE.SphereGeometry;
  honeyGlazeMat: THREE.MeshStandardMaterial;
} | null = null;

function getSharedHoneyBeeAssets() {
  if (!_sharedHoneyBeeAssets) {
    const wingTex = createBeeWingTexture();
    const glazeGeo = createHoneyGlazeGeometry();

    const leftAntennaCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.34, 0.74, 0.04),
      new THREE.Vector3(-0.52, 1.02, 0.07),
      new THREE.Vector3(-0.72, 1.24, 0.10),
    ]);
    const rightAntennaCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.34, 0.74, 0.04),
      new THREE.Vector3(0.52, 1.02, 0.07),
      new THREE.Vector3(0.72, 1.24, 0.10),
    ]);

    _sharedHoneyBeeAssets = {
      wingTex,
      glazeGeo,
      leftAntennaGeo: new THREE.TubeGeometry(leftAntennaCurve, 12, 0.046, 8, false),
      rightAntennaGeo: new THREE.TubeGeometry(rightAntennaCurve, 12, 0.046, 8, false),
      dripBeadGeo: new THREE.SphereGeometry(1, 10, 8),
      honeyGlazeMat: new THREE.MeshStandardMaterial({
        color: "#FDE047",
        emissive: "#FACC15",
        emissiveIntensity: 0.2,
        roughness: 0.14,
        metalness: 0.06,
        transparent: true,
        opacity: 0.94,
      }),
    };
  }
  return _sharedHoneyBeeAssets;
}

export const HoneyBeeAccessory: React.FC<{ shadowsEnabled?: boolean }> = React.memo(
  ({ shadowsEnabled = false }) => {
    const leftWingsRef = useRef<THREE.Group>(null);
    const rightWingsRef = useRef<THREE.Group>(null);
    const assets = getSharedHoneyBeeAssets();

    useFrame((state) => {
      const flutter = Math.sin(state.clock.elapsedTime * 11.5) * 0.12;
      if (leftWingsRef.current) {
        leftWingsRef.current.rotation.y = 0.36 + flutter;
      }
      if (rightWingsRef.current) {
        rightWingsRef.current.rotation.y = -0.36 - flutter;
      }
    });

    return (
      <group raycast={NOOP_RAYCAST}>
        {/* === GLOSSY DRIPPING GOLDEN HONEY GLAZE CAP (CROWN & FOREHEAD ONLY) === */}
        <mesh
          dispose={null}
          geometry={assets.glazeGeo}
          material={assets.honeyGlazeMat}
          position={[0, 0.06, 0]}
          castShadow={shadowsEnabled}
          raycast={NOOP_RAYCAST}
        />

        {/* Plump honey drip beads resting along the forehead glaze rim (above eye line) */}
        {[
          [-0.92, 0.30, 0.46, 0.088],
          [-0.56, 0.38, 0.80, 0.076],
          [0.06, 0.42, 0.94, 0.072],
          [0.64, 0.34, 0.78, 0.084],
          [0.95, 0.28, 0.44, 0.084],
        ].map(([x, y, z, r], idx) => (
          <mesh
            dispose={null}
            key={`drip-${idx}`}
            position={[x, y, z]}
            scale={[r * 0.92, r * 1.32, r * 0.84]}
            geometry={assets.dripBeadGeo}
            material={assets.honeyGlazeMat}
            raycast={NOOP_RAYCAST}
          />
        ))}

        {/* === CURVED ORANGE-BROWN ANTENNAE WITH BULBOUS TIPS === */}
        <mesh dispose={null} geometry={assets.leftAntennaGeo} castShadow={shadowsEnabled} raycast={NOOP_RAYCAST}>
          <meshStandardMaterial color="#C2410C" roughness={0.44} metalness={0.04} />
        </mesh>
        <mesh
          position={[-0.75, 1.28, 0.11]}
          scale={[1.12, 0.95, 0.96]}
          castShadow={shadowsEnabled}
          raycast={NOOP_RAYCAST}
        >
          <sphereGeometry args={[0.15, 16, 12]} />
          <meshStandardMaterial color="#EA580C" roughness={0.34} metalness={0.05} />
        </mesh>

        <mesh dispose={null} geometry={assets.rightAntennaGeo} castShadow={shadowsEnabled} raycast={NOOP_RAYCAST}>
          <meshStandardMaterial color="#C2410C" roughness={0.44} metalness={0.04} />
        </mesh>
        <mesh
          position={[0.75, 1.28, 0.11]}
          scale={[1.12, 0.95, 0.96]}
          castShadow={shadowsEnabled}
          raycast={NOOP_RAYCAST}
        >
          <sphereGeometry args={[0.15, 16, 12]} />
          <meshStandardMaterial color="#EA580C" roughness={0.34} metalness={0.05} />
        </mesh>

        {/* === DUAL PAIRS OF TRANSLUCENT HONEYCOMB WINGS === */}
        {/* Left Upper + Lower Wing Pair */}
        <group ref={leftWingsRef} position={[-0.92, 0.24, -0.22]} rotation={[0.08, 0.36, 0.12]}>
          <mesh position={[-0.48, 0.36, 0]} scale={[-1, 1, 1]} raycast={NOOP_RAYCAST}>
            <planeGeometry args={[1.02, 1.02]} />
            <meshStandardMaterial
              map={assets.wingTex}
              transparent
              opacity={0.92}
              depthWrite={false}
              side={THREE.DoubleSide}
              roughness={0.22}
            />
          </mesh>
          <mesh
            position={[-0.32, -0.18, -0.02]}
            rotation={[0, 0, 0.55]}
            scale={[-0.58, 0.56, 1]}
            raycast={NOOP_RAYCAST}
          >
            <planeGeometry args={[0.92, 0.92]} />
            <meshStandardMaterial
              map={assets.wingTex}
              transparent
              opacity={0.86}
              depthWrite={false}
              side={THREE.DoubleSide}
              roughness={0.22}
            />
          </mesh>
        </group>

        {/* Right Upper + Lower Wing Pair */}
        <group ref={rightWingsRef} position={[0.92, 0.24, -0.22]} rotation={[0.08, -0.36, -0.12]}>
          <mesh position={[0.48, 0.36, 0]} raycast={NOOP_RAYCAST}>
            <planeGeometry args={[1.02, 1.02]} />
            <meshStandardMaterial
              map={assets.wingTex}
              transparent
              opacity={0.92}
              depthWrite={false}
              side={THREE.DoubleSide}
              roughness={0.22}
            />
          </mesh>
          <mesh
            position={[0.32, -0.18, -0.02]}
            rotation={[0, 0, -0.55]}
            scale={[0.58, 0.56, 1]}
            raycast={NOOP_RAYCAST}
          >
            <planeGeometry args={[0.92, 0.92]} />
            <meshStandardMaterial
              map={assets.wingTex}
              transparent
              opacity={0.86}
              depthWrite={false}
              side={THREE.DoubleSide}
              roughness={0.22}
            />
          </mesh>
        </group>
      </group>
    );
  }
);
HoneyBeeAccessory.displayName = "HoneyBeeAccessory";
