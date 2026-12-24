import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { NOOP_RAYCAST } from "../../../components/pet/environment/worldBuilderTypes";

/**
 * Generates a crisp high-contrast white skull-and-crossbones pirate emblem texture
 * for the front face of the black captain hat.
 */
function createPirateSkullTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.clearRect(0, 0, 256, 256);

    // Crossbones behind skull
    const drawBone = (x1: number, y1: number, x2: number, y2: number) => {
      ctx.strokeStyle = "#F8FAFC";
      ctx.lineWidth = 22;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.fillStyle = "#F8FAFC";
      for (const [bx, by] of [
        [x1, y1],
        [x2, y2],
      ]) {
        ctx.beginPath();
        ctx.arc(bx - 7, by - 7, 13, 0, Math.PI * 2);
        ctx.arc(bx + 7, by + 7, 13, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    drawBone(44, 186, 212, 108);
    drawBone(44, 108, 212, 186);

    // Skull cranium
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.ellipse(128, 102, 54, 52, 0, 0, Math.PI * 2);
    ctx.fill();

    // Skull jaw & teeth block
    ctx.beginPath();
    ctx.roundRect(96, 136, 64, 42, 14);
    ctx.fill();

    // Dark eye sockets
    ctx.fillStyle = "#18181B";
    ctx.beginPath();
    ctx.ellipse(106, 106, 14, 16, -0.1, 0, Math.PI * 2);
    ctx.ellipse(150, 106, 14, 16, 0.1, 0, Math.PI * 2);
    ctx.fill();

    // Nasal cavity
    ctx.beginPath();
    ctx.moveTo(128, 122);
    ctx.lineTo(120, 138);
    ctx.lineTo(136, 138);
    ctx.closePath();
    ctx.fill();

    // Crisp tooth lines
    ctx.strokeStyle = "#18181B";
    ctx.lineWidth = 4.5;
    for (const tx of [112, 128, 144]) {
      ctx.beginPath();
      ctx.moveTo(tx, 152);
      ctx.lineTo(tx, 174);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates the grand sculpted bicorne pirate captain hat silhouette.
 */
function createPirateHatGeometries(): {
  hatGeo: THREE.ExtrudeGeometry;
  goldTrimGeo: THREE.TubeGeometry;
} {
  const shape = new THREE.Shape();
  shape.moveTo(-1.38, 0.06);
  shape.quadraticCurveTo(-0.98, 0.34, -0.58, 0.72);
  shape.quadraticCurveTo(0.0, 1.04, 0.58, 0.72);
  shape.quadraticCurveTo(0.98, 0.34, 1.38, 0.06);
  shape.quadraticCurveTo(1.14, -0.22, 0.76, -0.24);
  shape.quadraticCurveTo(0.0, -0.14, -0.76, -0.24);
  shape.quadraticCurveTo(-1.14, -0.22, -1.38, 0.06);
  shape.closePath();

  const hatGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.74,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.07,
    bevelSegments: 5,
    curveSegments: 20,
  });

  // Measure centroid before centering so gold trim shares the exact same coordinate frame
  hatGeo.computeBoundingBox();
  const center = new THREE.Vector3();
  hatGeo.boundingBox?.getCenter(center);
  hatGeo.translate(-center.x, -center.y, -center.z);

  // Gently curve the wings backward along Z so it wraps Juro's head organically
  const pos = hatGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const bend = -(x * x) * 0.15;
    pos.setZ(i, z + bend);
  }
  hatGeo.computeVertexNormals();

  // Sample exact upper rim of the same bicorne curves so the golden trim sits flush on the hat edge
  const upperPath = new THREE.CurvePath<THREE.Vector2>();
  upperPath.add(
    new THREE.QuadraticBezierCurve(
      new THREE.Vector2(-1.40, 0.07),
      new THREE.Vector2(-0.98, 0.36),
      new THREE.Vector2(-0.58, 0.74)
    )
  );
  upperPath.add(
    new THREE.QuadraticBezierCurve(
      new THREE.Vector2(-0.58, 0.74),
      new THREE.Vector2(0.0, 1.06),
      new THREE.Vector2(0.58, 0.74)
    )
  );
  upperPath.add(
    new THREE.QuadraticBezierCurve(
      new THREE.Vector2(0.58, 0.74),
      new THREE.Vector2(0.98, 0.36),
      new THREE.Vector2(1.40, 0.07)
    )
  );

  const frontZ = 0.74 + 0.12 - center.z;
  const trimPoints = upperPath.getPoints(28).map((pt) => {
    const x = pt.x - center.x;
    const y = pt.y - center.y + 0.03;
    const z = frontZ - x * x * 0.15;
    return new THREE.Vector3(x, y, z);
  });

  const trimCurve = new THREE.CatmullRomCurve3(trimPoints);
  const goldTrimGeo = new THREE.TubeGeometry(trimCurve, 44, 0.062, 10, false);

  return { hatGeo, goldTrimGeo };
}

/**
 * Custom 3D Bajak Laut (Pirate Captain) full-model costume accessory:
 * red forehead bandana, sculpted black captain hat with golden trim & skull emblem,
 * diagonal black eyepatch strap covering Juro's right-side eye, and cream feet.
 */
export const PirateCaptainAccessory: React.FC<{ shadowsEnabled?: boolean }> = React.memo(
  ({ shadowsEnabled = false }) => {
    const assets = useMemo(() => {
      const skullTex = createPirateSkullTexture();
      const { hatGeo, goldTrimGeo } = createPirateHatGeometries();

      // Diagonal black eyepatch strap hugging the front ellipsoid surface cleanly
      const strapCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.26, 0.42, 0.95),
        new THREE.Vector3(-0.02, 0.23, 1.072),
        new THREE.Vector3(0.20, 0.07, 1.088),
        new THREE.Vector3(0.41, 0.00, 1.045),
        new THREE.Vector3(0.74, -0.01, 0.86),
        new THREE.Vector3(1.06, 0.06, 0.44),
        new THREE.Vector3(1.13, 0.18, -0.08),
      ]);
      const strapGeo = new THREE.TubeGeometry(strapCurve, 32, 0.032, 8, false);

      return { skullTex, hatGeo, goldTrimGeo, strapGeo };
    }, []);

    useEffect(() => {
      return () => {
        assets.skullTex.dispose();
        assets.hatGeo.dispose();
        assets.goldTrimGeo.dispose();
        assets.strapGeo.dispose();
      };
    }, [assets]);

    return (
      <group raycast={NOOP_RAYCAST}>
        {/* === RED PIRATE BANDANA UNDERNEATH HAT === */}
        <group position={[0, 0.34, 0]}>
          {/* Bandana skullcap dome */}
          <mesh scale={[1.155, 0.56, 1.095]} castShadow={shadowsEnabled} raycast={NOOP_RAYCAST}>
            <sphereGeometry args={[1.0, 34, 16, 0, Math.PI * 2, 0, Math.PI * 0.52]} />
            <meshStandardMaterial color="#DC2626" roughness={0.78} metalness={0.02} />
          </mesh>
          {/* Bunched cloth bandana rim hugging the forehead */}
          <mesh
            position={[0, 0.02, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            scale={[1.10, 1.04, 0.92]}
            raycast={NOOP_RAYCAST}
          >
            <torusGeometry args={[0.98, 0.115, 12, 38]} />
            <meshStandardMaterial color="#B91C1C" roughness={0.82} />
          </mesh>
          {/* Bandana back knot tails */}
          <mesh position={[0.14, 0.04, -1.08]} rotation={[0.4, 0.25, -0.35]} raycast={NOOP_RAYCAST}>
            <capsuleGeometry args={[0.055, 0.24, 6, 8]} />
            <meshStandardMaterial color="#DC2626" roughness={0.8} />
          </mesh>
          <mesh position={[-0.10, 0.02, -1.08]} rotation={[0.45, -0.22, 0.3]} raycast={NOOP_RAYCAST}>
            <capsuleGeometry args={[0.05, 0.20, 6, 8]} />
            <meshStandardMaterial color="#B91C1C" roughness={0.8} />
          </mesh>
        </group>

        {/* === GRAND BLACK PIRATE CAPTAIN HAT WITH FLUSH GOLD TRIM & SKULL === */}
        <group position={[0, 0.80, 0.04]} rotation={[0.05, 0, 0]} scale={[0.88, 0.88, 0.88]}>
          {/* Sculpted Black Bicorne Hat Body */}
          <mesh geometry={assets.hatGeo} castShadow={shadowsEnabled} raycast={NOOP_RAYCAST}>
            <meshStandardMaterial color="#18181B" roughness={0.62} metalness={0.06} />
          </mesh>

          {/* Golden-Yellow Curved Rim Trim flush along upper arch */}
          <mesh geometry={assets.goldTrimGeo} raycast={NOOP_RAYCAST}>
            <meshStandardMaterial color="#EAB308" roughness={0.34} metalness={0.42} />
          </mesh>

          {/* White Skull & Crossbones Emblem centered on Front Face */}
          <mesh position={[0, 0.21, 0.55]} rotation={[-0.06, 0, 0]} raycast={NOOP_RAYCAST}>
            <planeGeometry args={[0.66, 0.66]} />
            <meshStandardMaterial
              map={assets.skullTex}
              transparent
              alphaTest={0.08}
              roughness={0.45}
            />
          </mesh>
        </group>

        {/* === DIAGONAL BLACK EYEPATCH STRAP & PAD (COVERING RIGHT EYE +X) === */}
        <mesh geometry={assets.strapGeo} raycast={NOOP_RAYCAST}>
          <meshStandardMaterial color="#18181B" roughness={0.55} />
        </mesh>
        <mesh
          position={[0.405, 0.005, 1.052]}
          rotation={[0, 0.34, 0.04]}
          scale={[1.22, 1.04, 0.42]}
          raycast={NOOP_RAYCAST}
        >
          <sphereGeometry args={[0.165, 16, 12]} />
          <meshStandardMaterial color="#18181B" roughness={0.52} metalness={0.05} />
        </mesh>

        {/* === LITTLE WARM-CREAM FEET === */}
        <mesh
          position={[-0.38, -0.74, 0.22]}
          scale={[1.15, 0.68, 1.25]}
          castShadow={shadowsEnabled}
          raycast={NOOP_RAYCAST}
        >
          <sphereGeometry args={[0.19, 14, 12]} />
          <meshStandardMaterial color="#FDE4C8" roughness={0.68} />
        </mesh>
        <mesh
          position={[0.38, -0.74, 0.22]}
          scale={[1.15, 0.68, 1.25]}
          castShadow={shadowsEnabled}
          raycast={NOOP_RAYCAST}
        >
          <sphereGeometry args={[0.19, 14, 12]} />
          <meshStandardMaterial color="#FDE4C8" roughness={0.68} />
        </mesh>
      </group>
    );
  }
);
PirateCaptainAccessory.displayName = "PirateCaptainAccessory";
