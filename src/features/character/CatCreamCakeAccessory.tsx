import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { NOOP_RAYCAST } from "../../components/pet/environment/worldBuilderTypes";

/**
 * Generates a realistic baked sponge cake bun texture: warm toasted amber-gold
 * gradient at the crown/edges fading smoothly to soft honey-cream across the belly.
 */
function createBakedBunTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    grad.addColorStop(0.0, "#DD8E3A");
    grad.addColorStop(0.28, "#ECA54D");
    grad.addColorStop(0.62, "#F6C272");
    grad.addColorStop(0.86, "#FCE0A8");
    grad.addColorStop(1.0, "#F5B865");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle soft sponge pore speckles for tactile baked bread feel
    for (let i = 0; i < 420; i++) {
      const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
      const y = (Math.sin(i * 78.233) * 43758.5453) % 1;
      const px = Math.abs(x) * canvas.width;
      const py = Math.abs(y) * canvas.height;
      const r = 0.7 + (i % 3) * 0.45;
      ctx.fillStyle = i % 2 === 0 ? "rgba(180,102,28,0.065)" : "rgba(255,245,220,0.08)";
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a realistic strawberry cross-section texture with crimson rind,
 * juicy coral-red flesh, radiating pale pink-white veins, and cream center core.
 */
function createStrawberrySliceTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 160;
  canvas.height = 192;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const cx = canvas.width / 2;
    const cy = canvas.height / 2 + 4;

    // Heart/teardrop strawberry slice silhouette
    const drawBerryPath = (scaleX: number, scaleY: number, offsetY = 0) => {
      ctx.beginPath();
      ctx.moveTo(cx, cy - 82 * scaleY + offsetY);
      ctx.bezierCurveTo(
        cx + 68 * scaleX,
        cy - 78 * scaleY + offsetY,
        cx + 76 * scaleX,
        cy + 18 * scaleY + offsetY,
        cx,
        cy + 86 * scaleY + offsetY
      );
      ctx.bezierCurveTo(
        cx - 76 * scaleX,
        cy + 18 * scaleY + offsetY,
        cx - 68 * scaleX,
        cy - 78 * scaleY + offsetY,
        cx,
        cy - 82 * scaleY + offsetY
      );
      ctx.closePath();
    };

    // Deep crimson outer rind
    drawBerryPath(0.97, 0.97);
    const rindGrad = ctx.createRadialGradient(cx, cy - 8, 10, cx, cy, 88);
    rindGrad.addColorStop(0.0, "#F98B7E");
    rindGrad.addColorStop(0.62, "#E84534");
    rindGrad.addColorStop(0.88, "#C9241B");
    rindGrad.addColorStop(1.0, "#9E1912");
    ctx.fillStyle = rindGrad;
    ctx.fill();

    // Inner juicy flesh
    drawBerryPath(0.82, 0.84, 2);
    const fleshGrad = ctx.createRadialGradient(cx, cy - 6, 6, cx, cy + 4, 68);
    fleshGrad.addColorStop(0.0, "#FFF2EC");
    fleshGrad.addColorStop(0.32, "#FFD2C6");
    fleshGrad.addColorStop(0.7, "#F57463");
    fleshGrad.addColorStop(1.0, "#DC3428");
    ctx.fillStyle = fleshGrad;
    ctx.fill();

    // Radiating pale star veins typical of fresh cut strawberries
    ctx.save();
    drawBerryPath(0.8, 0.82, 2);
    ctx.clip();
    ctx.strokeStyle = "rgba(255, 240, 234, 0.72)";
    ctx.lineWidth = 4.2;
    ctx.lineCap = "round";
    for (let i = 0; i < 10; i++) {
      const angle = (i / 10) * Math.PI * 2 - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 4);
      ctx.lineTo(cx + Math.cos(angle) * 58, cy + Math.sin(angle) * 68);
      ctx.stroke();
    }
    ctx.restore();

    // Cream teardrop core center
    ctx.beginPath();
    ctx.ellipse(cx, cy - 4, 16, 26, 0, 0, Math.PI * 2);
    const coreGrad = ctx.createRadialGradient(cx, cy - 6, 2, cx, cy - 4, 24);
    coreGrad.addColorStop(0, "#FFFDF9");
    coreGrad.addColorStop(0.65, "#FFE6DD");
    coreGrad.addColorStop(1, "rgba(255,214,200,0)");
    ctx.fillStyle = coreGrad;
    ctx.fill();

    // Tiny pale seeds near the outer rim
    ctx.fillStyle = "#FBE39D";
    for (let i = 0; i < 14; i++) {
      const t = (i / 14) * Math.PI * 2;
      const sx = cx + Math.cos(t) * 54;
      const sy = cy + Math.sin(t) * 60 + 2;
      ctx.beginPath();
      ctx.ellipse(sx, sy, 1.8, 3.0, t + Math.PI / 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a realistic glossy red whole strawberry texture with evenly distributed golden seeds.
 */
function createWholeBerryTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 192;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    grad.addColorStop(0.0, "#F04A42");
    grad.addColorStop(0.42, "#DF2B24");
    grad.addColorStop(0.85, "#B91C17");
    grad.addColorStop(1.0, "#991512");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Staggered golden seeds across berry body
    const rows = 7;
    const cols = 12;
    for (let r = 1; r < rows; r++) {
      const y = (r / rows) * canvas.height;
      const offset = r % 2 === 0 ? 0.5 : 0;
      for (let c = 0; c < cols; c++) {
        const x = ((c + offset) / cols) * canvas.width;
        // Subtle dimple behind seed
        ctx.fillStyle = "rgba(110, 12, 10, 0.45)";
        ctx.beginPath();
        ctx.ellipse(x, y, 2.8, 4.0, 0, 0, Math.PI * 2);
        ctx.fill();
        // Seed highlight
        ctx.fillStyle = "#FCD87A";
        ctx.beginPath();
        ctx.ellipse(x, y, 1.5, 2.6, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a soft rounded triangular cat ear geometry with beveled edges so ears
 * blend smoothly into the golden sponge cake bun like the reference screenshot.
 */
function createRoundedCatEarGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.26, -0.05);
  shape.quadraticCurveTo(-0.22, 0.24, -0.06, 0.42);
  shape.quadraticCurveTo(0.0, 0.47, 0.06, 0.42);
  shape.quadraticCurveTo(0.22, 0.24, 0.26, -0.05);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.16,
    bevelEnabled: true,
    bevelThickness: 0.075,
    bevelSize: 0.055,
    bevelSegments: 5,
    curveSegments: 10,
  });
  geo.center();
  return geo;
}

/**
 * Generates a plump, sculpted whipped cream swirl tier with soft vertical piping flutes.
 */
function createCreamSwirlTierGeometry(
  outerR: number,
  height: number,
  fluteCount: number,
  fluteAmp: number
): THREE.SphereGeometry {
  const geo = new THREE.SphereGeometry(1, 32, 14);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const angle = Math.atan2(v.z, v.x);
    const radialFactor = Math.hypot(v.x, v.z);
    // Subtle spiral fluted piping ridges
    const spiralWave = Math.sin(angle * fluteCount + v.y * 2.2) * fluteAmp * radialFactor;
    v.x *= outerR * (1 + spiralWave);
    v.z *= outerR * (1 + spiralWave);
    v.y *= height;
    // Slightly flatten bottom so tiers stack tightly
    if (v.y < 0) v.y *= 0.65;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Custom 3D cat strawberry cream cake costume overlay for Juro's
 * "cat-cream-cake" dumpling skin.
 */
export const CatCreamCakeAccessory: React.FC<{ shadowsEnabled?: boolean }> = React.memo(
  ({ shadowsEnabled = false }) => {
    const assets = useMemo(() => {
      const bunTex = createBakedBunTexture();
      const sliceTex = createStrawberrySliceTexture();
      const berryTex = createWholeBerryTexture();
      const earGeo = createRoundedCatEarGeometry();

      // Smooth curved cat "w" mouth using TubeGeometry for crisp bakery-icing look
      const mouthCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.14, 0.015, 0),
        new THREE.Vector3(-0.075, -0.025, 0.014),
        new THREE.Vector3(0.0, 0.008, 0.018),
        new THREE.Vector3(0.075, -0.025, 0.014),
        new THREE.Vector3(0.14, 0.015, 0),
      ]);
      const catMouthGeo = new THREE.TubeGeometry(mouthCurve, 20, 0.016, 8, false);

      // Whole top strawberry lathe silhouette
      const berryPts: THREE.Vector2[] = [
        new THREE.Vector2(0.0, 0.27),
        new THREE.Vector2(0.07, 0.24),
        new THREE.Vector2(0.145, 0.16),
        new THREE.Vector2(0.20, 0.05),
        new THREE.Vector2(0.215, -0.06),
        new THREE.Vector2(0.185, -0.15),
        new THREE.Vector2(0.10, -0.19),
        new THREE.Vector2(0.0, -0.20),
      ];
      const topBerryGeo = new THREE.LatheGeometry(berryPts, 24);

      // 3 stacked fluted whipped cream tiers
      const creamTier1 = createCreamSwirlTierGeometry(0.46, 0.21, 9, 0.09);
      const creamTier2 = createCreamSwirlTierGeometry(0.36, 0.19, 8, 0.10);
      const creamTier3 = createCreamSwirlTierGeometry(0.25, 0.16, 7, 0.11);

      return {
        bunTex,
        sliceTex,
        berryTex,
        earGeo,
        catMouthGeo,
        topBerryGeo,
        creamTier1,
        creamTier2,
        creamTier3,
      };
    }, []);

    useEffect(() => {
      return () => {
        assets.bunTex.dispose();
        assets.sliceTex.dispose();
        assets.berryTex.dispose();
        assets.earGeo.dispose();
        assets.catMouthGeo.dispose();
        assets.topBerryGeo.dispose();
        assets.creamTier1.dispose();
        assets.creamTier2.dispose();
        assets.creamTier3.dispose();
      };
    }, [assets]);

    return (
      <group raycast={NOOP_RAYCAST}>
        {/* === BOTTOM GOLDEN SPONGE CAKE BUN (wide plump sandwich base) === */}
        <group position={[0, -0.58, 0.01]}>
          <mesh
            scale={[1.24, 0.34, 1.15]}
            receiveShadow={shadowsEnabled}
            raycast={NOOP_RAYCAST}
          >
            <sphereGeometry args={[1.0, 36, 16]} />
            <meshStandardMaterial map={assets.bunTex} roughness={0.76} metalness={0.0} />
          </mesh>
          {/* Rounded toasted outer lip */}
          <mesh
            position={[0, 0.04, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            scale={[1.18, 1.09, 0.56]}
            raycast={NOOP_RAYCAST}
          >
            <torusGeometry args={[0.98, 0.135, 12, 36]} />
            <meshStandardMaterial map={assets.bunTex} roughness={0.74} metalness={0.0} />
          </mesh>
        </group>

        {/* === TOP GOLDEN CAT SPONGE CAKE BUN === */}
        <group position={[0, 0.25, 0.01]}>
          {/* Main broad low-profile sponge cake cap */}
          <mesh
            scale={[1.27, 0.56, 1.17]}
            castShadow={shadowsEnabled}
            receiveShadow={shadowsEnabled}
            raycast={NOOP_RAYCAST}
          >
            <sphereGeometry args={[1.0, 36, 20, 0, Math.PI * 2, 0, Math.PI * 0.56]} />
            <meshStandardMaterial map={assets.bunTex} roughness={0.70} metalness={0.0} />
          </mesh>

          {/* Plump overhang rim hugging over the cream layer */}
          <mesh
            position={[0, -0.02, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            scale={[1.20, 1.10, 0.62]}
            raycast={NOOP_RAYCAST}
          >
            <torusGeometry args={[0.99, 0.13, 12, 36]} />
            <meshStandardMaterial map={assets.bunTex} roughness={0.72} metalness={0.0} />
          </mesh>

          {/* Sculpted Smooth Rounded Cat Ears (Left & Right) */}
          <mesh
            geometry={assets.earGeo}
            position={[-0.64, 0.44, 0.04]}
            rotation={[0.06, 0.12, 0.32]}
            castShadow={shadowsEnabled}
            raycast={NOOP_RAYCAST}
          >
            <meshStandardMaterial map={assets.bunTex} roughness={0.70} />
          </mesh>
          <mesh
            geometry={assets.earGeo}
            position={[0.64, 0.44, 0.04]}
            rotation={[0.06, -0.12, -0.32]}
            castShadow={shadowsEnabled}
            raycast={NOOP_RAYCAST}
          >
            <meshStandardMaterial map={assets.bunTex} roughness={0.70} />
          </mesh>

          {/* Cute Cocoa Cat Face curving flush across the front of the golden bun */}
          <group position={[0, 0.25, 0.995]} rotation={[-0.44, 0, 0]}>
            {/* Dot Eyes */}
            <mesh position={[-0.24, 0.02, 0.025]} raycast={NOOP_RAYCAST}>
              <sphereGeometry args={[0.042, 12, 10]} />
              <meshBasicMaterial color="#4A2B18" />
            </mesh>
            <mesh position={[0.24, 0.02, 0.025]} raycast={NOOP_RAYCAST}>
              <sphereGeometry args={[0.042, 12, 10]} />
              <meshBasicMaterial color="#4A2B18" />
            </mesh>

            {/* Smooth Rounded "w" Smile */}
            <mesh geometry={assets.catMouthGeo} position={[0, 0.0, 0.04]} raycast={NOOP_RAYCAST}>
              <meshBasicMaterial color="#4A2B18" />
            </mesh>

            {/* Left 3 Whiskers hugging the curve */}
            <group position={[-0.46, 0.0, -0.075]} rotation={[0.08, -0.40, 0]}>
              <mesh position={[0, 0.065, 0]} rotation={[0, 0, Math.PI / 2 - 0.16]} raycast={NOOP_RAYCAST}>
                <capsuleGeometry args={[0.013, 0.24, 4, 8]} />
                <meshBasicMaterial color="#4A2B18" />
              </mesh>
              <mesh position={[-0.02, 0.0, 0.012]} rotation={[0, 0, Math.PI / 2]} raycast={NOOP_RAYCAST}>
                <capsuleGeometry args={[0.013, 0.26, 4, 8]} />
                <meshBasicMaterial color="#4A2B18" />
              </mesh>
              <mesh position={[0, -0.065, 0]} rotation={[0, 0, Math.PI / 2 + 0.16]} raycast={NOOP_RAYCAST}>
                <capsuleGeometry args={[0.013, 0.24, 4, 8]} />
                <meshBasicMaterial color="#4A2B18" />
              </mesh>
            </group>

            {/* Right 3 Whiskers hugging the curve */}
            <group position={[0.46, 0.0, -0.075]} rotation={[0.08, 0.40, 0]}>
              <mesh position={[0, 0.065, 0]} rotation={[0, 0, Math.PI / 2 + 0.16]} raycast={NOOP_RAYCAST}>
                <capsuleGeometry args={[0.013, 0.24, 4, 8]} />
                <meshBasicMaterial color="#4A2B18" />
              </mesh>
              <mesh position={[0.02, 0.0, 0.012]} rotation={[0, 0, Math.PI / 2]} raycast={NOOP_RAYCAST}>
                <capsuleGeometry args={[0.013, 0.26, 4, 8]} />
                <meshBasicMaterial color="#4A2B18" />
              </mesh>
              <mesh position={[0, -0.065, 0]} rotation={[0, 0, Math.PI / 2 - 0.16]} raycast={NOOP_RAYCAST}>
                <capsuleGeometry args={[0.013, 0.24, 4, 8]} />
                <meshBasicMaterial color="#4A2B18" />
              </mesh>
            </group>
          </group>

          {/* 3-Tier Stacked Ruffled Whipped Cream Swirl */}
          <mesh
            geometry={assets.creamTier1}
            position={[0, 0.56, 0.0]}
            castShadow={shadowsEnabled}
            raycast={NOOP_RAYCAST}
          >
            <meshStandardMaterial color="#FFF6E8" roughness={0.62} metalness={0.0} />
          </mesh>
          <mesh
            geometry={assets.creamTier2}
            position={[0, 0.72, 0.0]}
            castShadow={shadowsEnabled}
            raycast={NOOP_RAYCAST}
          >
            <meshStandardMaterial color="#FFF9F0" roughness={0.60} metalness={0.0} />
          </mesh>
          <mesh
            geometry={assets.creamTier3}
            position={[0, 0.87, 0.0]}
            raycast={NOOP_RAYCAST}
          >
            <meshStandardMaterial color="#FFFDF8" roughness={0.58} metalness={0.0} />
          </mesh>

          {/* Glossy Whole Red Strawberry with Seed Texture perched on top */}
          <mesh
            geometry={assets.topBerryGeo}
            position={[0, 1.07, 0.0]}
            rotation={[0.04, 0.3, -0.05]}
            castShadow={shadowsEnabled}
            raycast={NOOP_RAYCAST}
          >
            <meshStandardMaterial
              map={assets.berryTex}
              roughness={0.28}
              metalness={0.02}
            />
          </mesh>
        </group>

        {/* === REALISTIC STRAWBERRY SLICES TUCKED INTO CREAM FILLING === */}
        {/* Front-Left Slice */}
        <group position={[-0.94, -0.14, 0.56]} rotation={[0.06, -0.88, -0.26]}>
          <mesh scale={[1.0, 1.0, 0.34]} raycast={NOOP_RAYCAST}>
            <sphereGeometry args={[0.31, 18, 12]} />
            <meshStandardMaterial color="#D92920" roughness={0.35} />
          </mesh>
          <mesh position={[0, 0, 0.112]} raycast={NOOP_RAYCAST}>
            <planeGeometry args={[0.58, 0.68]} />
            <meshStandardMaterial
              map={assets.sliceTex}
              transparent
              alphaTest={0.08}
              roughness={0.26}
              metalness={0.02}
            />
          </mesh>
        </group>

        {/* Front-Right Slice */}
        <group position={[0.94, -0.14, 0.56]} rotation={[0.06, 0.88, 0.26]}>
          <mesh scale={[1.0, 1.0, 0.34]} raycast={NOOP_RAYCAST}>
            <sphereGeometry args={[0.31, 18, 12]} />
            <meshStandardMaterial color="#D92920" roughness={0.35} />
          </mesh>
          <mesh position={[0, 0, 0.112]} raycast={NOOP_RAYCAST}>
            <planeGeometry args={[0.58, 0.68]} />
            <meshStandardMaterial
              map={assets.sliceTex}
              transparent
              alphaTest={0.08}
              roughness={0.26}
              metalness={0.02}
            />
          </mesh>
        </group>

        {/* Rear-Left Peeking Slice (for 360 rotation richness) */}
        <group position={[-1.08, -0.14, -0.34]} rotation={[0.04, -1.92, -0.18]}>
          <mesh scale={[0.92, 0.96, 0.32]} raycast={NOOP_RAYCAST}>
            <sphereGeometry args={[0.27, 16, 10]} />
            <meshStandardMaterial color="#D92920" roughness={0.35} />
          </mesh>
          <mesh position={[0, 0, 0.095]} raycast={NOOP_RAYCAST}>
            <planeGeometry args={[0.50, 0.58]} />
            <meshStandardMaterial
              map={assets.sliceTex}
              transparent
              alphaTest={0.08}
              roughness={0.28}
            />
          </mesh>
        </group>

        {/* Rear-Right Peeking Slice */}
        <group position={[1.08, -0.14, -0.34]} rotation={[0.04, 1.92, 0.18]}>
          <mesh scale={[0.92, 0.96, 0.32]} raycast={NOOP_RAYCAST}>
            <sphereGeometry args={[0.27, 16, 10]} />
            <meshStandardMaterial color="#D92920" roughness={0.35} />
          </mesh>
          <mesh position={[0, 0, 0.095]} raycast={NOOP_RAYCAST}>
            <planeGeometry args={[0.50, 0.58]} />
            <meshStandardMaterial
              map={assets.sliceTex}
              transparent
              alphaTest={0.08}
              roughness={0.28}
            />
          </mesh>
        </group>
      </group>
    );
  }
);
CatCreamCakeAccessory.displayName = "CatCreamCakeAccessory";
