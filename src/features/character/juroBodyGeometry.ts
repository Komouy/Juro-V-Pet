import * as THREE from "three";

export interface JuroBodyGeometryOptions {
  centerColor: string;
  midColor: string;
  edgeColor: string;
  hasHat: boolean;
  widthSegments: number;
  heightSegments: number;
  modelVariant?: string;
}

/**
 * Builds Juro's sculpted dumpling (bao) geometry with 11 soft radial crown pleats,
 * pinched top knot (flattened cleanly when wearing a hat), plump rounded base,
 * and subtle fold shading via vertex colors.
 */
export function buildJuroBodyGeometry({
  centerColor,
  midColor,
  edgeColor,
  hasHat,
  widthSegments,
  heightSegments,
  modelVariant,
}: JuroBodyGeometryOptions): THREE.SphereGeometry {
  // Ensure enough radial segments so dumpling pleats render smoothly on all tiers
  const safeW = Math.max(widthSegments, 36);
  const safeH = Math.max(heightSegments, 28);
  const geo = new THREE.SphereGeometry(1.0, safeW, safeH);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const v = new THREE.Vector3();

  const faceCenter = new THREE.Vector3(0, 0.0, 1.0);
  const cCenter = new THREE.Color(centerColor);
  const cMid = new THREE.Color(midColor);
  const cEdge = new THREE.Color(edgeColor);
  const cCrease = new THREE.Color(edgeColor).multiplyScalar(0.84);
  const tempColor = new THREE.Color();

  const isCatCreamCake = modelVariant === "cat-cream-cake";
  const isSmoothRoundVariant =
    modelVariant === "honey-bee" ||
    modelVariant === "pirate-captain" ||
    modelVariant === "frog-hoodie";
  const forcePleatedBao = modelVariant === "ninja-bao" || modelVariant === "swim-duck";
  const pleatCount = 11;

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);

    const angle = Math.atan2(v.z, v.x);

    // 1. Plump dumpling belly proportions per skin model variant
    if (isCatCreamCake) {
      v.x *= 1.18;
      v.y *= 0.66;
      v.z *= 1.055;
      v.y -= 0.06;
    } else if (modelVariant === "honey-bee") {
      v.x *= 1.14;
      v.y *= 0.87;
      v.z *= 1.06;
    } else if (modelVariant === "frog-hoodie") {
      v.x *= 1.10;
      v.y *= 0.85;
      v.z *= 1.055;
    } else {
      v.x *= 1.12;
      v.y *= 0.90;
      v.z *= 1.06;
    }

    // 2. Smoothly flatten bottom base so Juro rests snugly on the ground / cake base
    if (!isCatCreamCake && v.y < -0.45) {
      const flat = (-v.y - 0.45) / 0.45;
      v.y += flat * 0.14;
      v.x *= 1 + flat * 0.04;
      v.z *= 1 + flat * 0.04;
    }

    let creaseShade = 0;

    // 3. Soft pinched crown & radial pleats
    const showPleats = !isCatCreamCake && !isSmoothRoundVariant && (forcePleatedBao || !hasHat);
    if (showPleats && v.y > 0.16) {
      const upperT = THREE.MathUtils.clamp((v.y - 0.16) / 0.74, 0, 1);
      const pinchT = Math.pow(upperT, 1.55);

      // Taper shoulders inward toward the pinched top knot
      const radialPinch = 1.0 - pinchT * 0.62;
      v.x *= radialPinch;
      v.z *= radialPinch;

      // Lift outer rim of the top knot and add a tiny dimple at the center
      const crownRim = Math.exp(-Math.pow((upperT - 0.86) / 0.13, 2)) * 0.17;
      const crownDip = upperT > 0.88 ? (upperT - 0.88) / 0.12 : 0;
      v.y += crownRim - crownDip * 0.095;

      // 11 soft radial folds tapering smoothly toward the belly and top knot
      const pleatWave = Math.sin(angle * pleatCount);
      const pleatEnv = Math.sin(upperT * Math.PI) * 0.85 + pinchT * 0.15;
      const pleatDisplace = pleatWave * 0.068 * pleatEnv;
      const r = Math.hypot(v.x, v.z);
      if (r > 0.001) {
        v.x += (v.x / r) * pleatDisplace;
        v.z += (v.z / r) * pleatDisplace;
      }

      // Soft ambient shading in fold valleys so pleats stay crisp on mobile GPUs
      if (pleatWave < 0) {
        creaseShade = (-pleatWave) * pleatEnv * 0.52;
      }
    } else if (!isCatCreamCake && (hasHat || modelVariant === "pirate-captain") && v.y > 0.52) {
      // Gently flatten upper dome so hats/bandanas sit flush without clipping
      const topH = (v.y - 0.52) / 0.38;
      v.y -= topH * topH * 0.12;
    }

    pos.setXYZ(i, v.x, v.y, v.z);

    // Soft warm dumpling shading gradient (cream center -> warm beige edge -> shaded creases)
    const distFromFace = v.distanceTo(faceCenter);
    const radialT = THREE.MathUtils.clamp((distFromFace - 0.15) / 1.25, 0, 1);
    const smoothRadial = radialT * radialT * (3 - 2 * radialT);

    const bottomTint = THREE.MathUtils.clamp((-v.y - 0.42) / 0.42, 0, 1);
    const topTint = THREE.MathUtils.clamp((v.y - 0.45) / 0.45, 0, 1);

    const t = THREE.MathUtils.clamp(
      smoothRadial * 0.72 + bottomTint * 0.38 + topTint * 0.48,
      0,
      1
    );

    if (t < 0.5) {
      tempColor.lerpColors(cCenter, cMid, t * 2);
    } else {
      tempColor.lerpColors(cMid, cEdge, (t - 0.5) * 2);
    }

    if (creaseShade > 0) {
      tempColor.lerp(cCrease, THREE.MathUtils.clamp(creaseShade, 0, 0.85));
    }

    colors[i * 3] = tempColor.r;
    colors[i * 3 + 1] = tempColor.g;
    colors[i * 3 + 2] = tempColor.b;
  }

  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  geo.computeBoundingBox();
  return geo;
}
