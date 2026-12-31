/**
 * Generates production-ready Soft-Clay binary `.glb` assets into `public/models/pangsit/`
 * matching Juro Living's silhouette, material roughness, and mobile KB budgets.
 *
 * Any `.glb` exported manually from Blender with the same filename can overwrite
 * these files directly without changing application code.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import * as THREE from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// Minimal Node.js FileReader polyfill for Three.js GLTFExporter binary mode
if (typeof globalThis.FileReader === "undefined") {
  globalThis.FileReader = class NodeFileReader {
    result = null;
    onloadend = null;
    onerror = null;
    async readAsArrayBuffer(blob) {
      try {
        this.result = await blob.arrayBuffer();
        if (this.onloadend) this.onloadend();
      } catch (err) {
        if (this.onerror) this.onerror(err);
      }
    }
    async readAsDataURL(blob) {
      try {
        const buf = Buffer.from(await blob.arrayBuffer());
        this.result = `data:${blob.type || "application/octet-stream"};base64,${buf.toString("base64")}`;
        if (this.onloadend) this.onloadend();
      } catch (err) {
        if (this.onerror) this.onerror(err);
      }
    }
  };
}

function createLatheVesselGeometry(points, segments = 18) {
  const vecs = points.map(([r, y]) => new THREE.Vector2(Math.max(0.0005, r), y));
  const geo = new THREE.LatheGeometry(vecs, segments);
  geo.computeVertexNormals();
  return geo;
}

function mergeBakedParts(parts) {
  const baked = [];
  const mat4 = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const posVec = new THREE.Vector3();
  const scaleVec = new THREE.Vector3();
  const baseColor = new THREE.Color();
  const shadeColor = new THREE.Color();

  for (const part of parts) {
    const g = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry.clone();

    for (const attr of Object.keys(g.attributes)) {
      if (attr !== "position" && attr !== "normal" && attr !== "color") {
        g.deleteAttribute(attr);
      }
    }

    posVec.set(...(part.position ?? [0, 0, 0]));
    euler.set(...(part.rotation ?? [0, 0, 0]));
    quat.setFromEuler(euler);
    scaleVec.set(...(part.scale ?? [1, 1, 1]));
    mat4.compose(posVec, quat, scaleVec);
    g.applyMatrix4(mat4);

    if (!g.attributes.normal) {
      g.computeVertexNormals();
    }

    const posAttr = g.attributes.position;
    if (!g.attributes.color) {
      g.computeBoundingBox();
      const minY = g.boundingBox ? g.boundingBox.min.y : 0;
      const maxY = g.boundingBox ? g.boundingBox.max.y : 1;
      const spanY = Math.max(0.0001, maxY - minY);
      const aoStrength = part.aoStrength ?? 0.16;
      const topHighlight = part.topHighlight ?? 0.08;
      baseColor.set(part.color);

      const colors = new Float32Array(posAttr.count * 3);
      for (let i = 0; i < posAttr.count; i += 1) {
        const t = THREE.MathUtils.clamp((posAttr.getY(i) - minY) / spanY, 0, 1);
        const factor = 1 - aoStrength * (1 - t) * (1 - t) + topHighlight * t * t;
        shadeColor.copy(baseColor).multiplyScalar(factor);
        colors[i * 3] = Math.min(1, shadeColor.r);
        colors[i * 3 + 1] = Math.min(1, shadeColor.g);
        colors[i * 3 + 2] = Math.min(1, shadeColor.b);
      }
      g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    }

    baked.push(g);
  }

  const merged = mergeGeometries(baked, false);
  baked.forEach((g) => g.dispose());
  if (!merged) throw new Error("Gagal menggabungkan geometri Soft-Clay .glb");
  const indexed = mergeVertices(merged, 1e-4);
  merged.dispose();
  indexed.computeBoundingSphere();
  return indexed;
}

/**
 * Iconic plump Juro dumpling silhouette (zero face/eyes/mouth, 11 smooth pleats, flush y=0 base).
 */
function createSculptedJuroPangsitGeometry(
  baseColor,
  crestColor,
  radius = 0.084,
  widthSegments = 24,
  heightSegments = 16
) {
  const sphere = new THREE.SphereGeometry(1, widthSegments, heightSegments);
  const geo = sphere.index ? sphere.toNonIndexed() : sphere.clone();
  sphere.dispose();

  for (const attr of Object.keys(geo.attributes)) {
    if (attr !== "position" && attr !== "normal") {
      geo.deleteAttribute(attr);
    }
  }

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const v = new THREE.Vector3();

  const cBase = new THREE.Color(baseColor);
  const cMid = new THREE.Color(baseColor).lerp(new THREE.Color(crestColor), 0.42);
  const cCrease = new THREE.Color(crestColor).multiplyScalar(0.84);
  const cHighlight = new THREE.Color(baseColor).lerp(new THREE.Color("#FFFFFF"), 0.14);
  const tempColor = new THREE.Color();
  const pleatCount = 11;

  let minY = Infinity;
  const deformedY = new Float32Array(pos.count);
  const creaseShades = new Float32Array(pos.count);

  for (let i = 0; i < pos.count; i += 1) {
    v.fromBufferAttribute(pos, i);
    const angle = Math.atan2(v.z, v.x);

    v.x *= 1.14;
    v.y *= 0.88;
    v.z *= 1.06;

    if (v.y < -0.44) {
      const flat = (-v.y - 0.44) / 0.44;
      v.y += flat * 0.18;
      v.x *= 1 + flat * 0.05;
      v.z *= 1 + flat * 0.05;
    }

    let creaseShade = 0;
    if (v.y > 0.14) {
      const upperT = THREE.MathUtils.clamp((v.y - 0.14) / 0.74, 0, 1);
      const pinchT = Math.pow(upperT, 1.5);
      const radialPinch = 1.0 - pinchT * 0.64;
      v.x *= radialPinch;
      v.z *= radialPinch;

      const crownRim = Math.exp(-Math.pow((upperT - 0.86) / 0.13, 2)) * 0.19;
      const crownDip = upperT > 0.88 ? (upperT - 0.88) / 0.12 : 0;
      v.y += crownRim - crownDip * 0.1;

      const pleatWave = Math.sin(angle * pleatCount);
      const pleatEnv = Math.sin(upperT * Math.PI) * 0.85 + pinchT * 0.18;
      const pleatDisplace = pleatWave * 0.082 * pleatEnv;
      const r = Math.hypot(v.x, v.z);
      if (r > 0.001) {
        v.x += (v.x / r) * pleatDisplace;
        v.z += (v.z / r) * pleatDisplace;
      }

      if (pleatWave < 0) {
        creaseShade = -pleatWave * pleatEnv * 0.48;
      }
    }

    v.multiplyScalar(radius);
    if (v.y < minY) minY = v.y;
    deformedY[i] = v.y;
    creaseShades[i] = creaseShade;
    pos.setXYZ(i, v.x, v.y, v.z);
  }

  const yShift = -minY;
  const maxSpan = Math.max(0.001, radius * 1.9);
  for (let i = 0; i < pos.count; i += 1) {
    const ny = deformedY[i] + yShift;
    pos.setY(i, ny);

    const hT = THREE.MathUtils.clamp(ny / maxSpan, 0, 1);
    if (hT < 0.35) {
      tempColor.lerpColors(cMid, cBase, hT / 0.35);
    } else if (hT < 0.72) {
      tempColor.lerpColors(cBase, cHighlight, (hT - 0.35) / 0.37);
    } else {
      tempColor.lerpColors(cHighlight, cMid, (hT - 0.72) / 0.28);
    }

    const cs = creaseShades[i];
    if (cs > 0) {
      tempColor.lerp(cCrease, THREE.MathUtils.clamp(cs, 0, 0.85));
    }

    colors[i * 3] = tempColor.r;
    colors[i * 3 + 1] = tempColor.g;
    colors[i * 3 + 2] = tempColor.b;
  }

  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

function buildPangsitRawScene() {
  const scene = new THREE.Scene();
  scene.name = "pangsit-raw";
  const geo = createSculptedJuroPangsitGeometry("#FEF3C7", "#FDE68A", 0.084, 22, 14);
  const indexedGeo = mergeVertices(geo, 1e-4);
  geo.dispose();
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.74,
    metalness: 0.02,
  });
  const mesh = new THREE.Mesh(indexedGeo, mat);
  mesh.name = "pangsit_raw_mesh";
  scene.add(mesh);
  return scene;
}

function buildPangsitBowlScene() {
  const scene = new THREE.Scene();
  scene.name = "pangsit-bowl";

  const bowl = createLatheVesselGeometry(
    [
      [0.001, 0.004],
      [0.125, 0.004],
      [0.165, 0.036],
      [0.212, 0.098],
      [0.22, 0.116],
      [0.202, 0.12],
      [0.186, 0.094],
      [0.001, 0.09],
    ],
    18
  );
  const rimBand = new THREE.TorusGeometry(0.211, 0.011, 8, 18);
  const broth = new THREE.CylinderGeometry(0.194, 0.185, 0.014, 16);
  const garnish = new THREE.CylinderGeometry(0.015, 0.015, 0.008, 8);
  const dumplingGeo = createSculptedJuroPangsitGeometry("#FFFBEB", "#FDE68A", 0.062, 14, 10);

  const merged = mergeBakedParts([
    { geometry: bowl, color: "#A94A17", aoStrength: 0.24 },
    { geometry: rimBand, color: "#FAF3E3", position: [0, 0.118, 0], rotation: [Math.PI / 2, 0, 0] },
    { geometry: broth, color: "#FBBF24", position: [0, 0.096, 0], aoStrength: 0.06, topHighlight: 0.12 },
    { geometry: dumplingGeo, color: "#FFFBEB", position: [-0.066, 0.072, 0.028], rotation: [0.06, 0.38, -0.04] },
    { geometry: dumplingGeo, color: "#FFFBEB", position: [0.068, 0.072, -0.014], rotation: [0.06, -0.45, -0.04] },
    { geometry: dumplingGeo, color: "#FFFBEB", position: [-0.004, 0.072, -0.064], rotation: [0.06, 0.12, -0.04] },
    { geometry: garnish, color: "#22C55E", position: [0.012, 0.106, 0.064] },
    { geometry: garnish, color: "#16A34A", position: [-0.032, 0.106, -0.015] },
    { geometry: garnish, color: "#22C55E", position: [0.048, 0.106, 0.052] },
  ]);

  bowl.dispose();
  rimBand.dispose();
  broth.dispose();
  garnish.dispose();
  dumplingGeo.dispose();

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.48,
    metalness: 0.04,
  });
  const mesh = new THREE.Mesh(merged, mat);
  mesh.name = "pangsit_bowl_mesh";
  scene.add(mesh);
  return scene;
}

function buildPangsitPlateScene() {
  const scene = new THREE.Scene();
  scene.name = "pangsit-plate";

  const plate = createLatheVesselGeometry(
    [
      [0.001, 0.004],
      [0.155, 0.004],
      [0.215, 0.028],
      [0.228, 0.038],
      [0.212, 0.041],
      [0.16, 0.02],
      [0.001, 0.018],
    ],
    18
  );
  const ramekin = createLatheVesselGeometry(
    [
      [0.001, 0.0],
      [0.034, 0.0],
      [0.045, 0.034],
      [0.039, 0.036],
      [0.001, 0.026],
    ],
    12
  );
  const sauce = new THREE.CylinderGeometry(0.037, 0.034, 0.008, 12);
  const friedGeo = createSculptedJuroPangsitGeometry("#F59E0B", "#B45309", 0.066, 14, 10);

  const merged = mergeBakedParts([
    { geometry: plate, color: "#FAF3E3", aoStrength: 0.18 },
    { geometry: ramekin, color: "#EFE4CE", position: [0, 0.022, 0.112], aoStrength: 0.18 },
    { geometry: sauce, color: "#DC2626", position: [0, 0.052, 0.112], aoStrength: 0.05 },
    { geometry: friedGeo, color: "#F59E0B", position: [-0.074, 0.022, -0.01], rotation: [0, 0.34, 0] },
    { geometry: friedGeo, color: "#F59E0B", position: [0.074, 0.022, -0.01], rotation: [0, -0.38, 0] },
    { geometry: friedGeo, color: "#F59E0B", position: [0.0, 0.022, -0.076], rotation: [0, 0.05, 0] },
  ]);

  plate.dispose();
  ramekin.dispose();
  sauce.dispose();
  friedGeo.dispose();

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.48,
    metalness: 0.04,
  });
  const mesh = new THREE.Mesh(merged, mat);
  mesh.name = "pangsit_plate_mesh";
  scene.add(mesh);
  return scene;
}

async function exportGlb(scene, outPath) {
  const exporter = new GLTFExporter();
  const arrayBuffer = await exporter.parseAsync(scene, { binary: true });
  mkdirSync(dirname(outPath), { recursive: true });
  const buf = Buffer.from(arrayBuffer);
  writeFileSync(outPath, buf);
  console.log(`[GlbBuild] ${outPath} -> ${(buf.byteLength / 1024).toFixed(1)} KB`);
}

async function main() {
  const root = process.cwd();
  await exportGlb(buildPangsitRawScene(), join(root, "public", "models", "pangsit", "pangsit-raw.glb"));
  await exportGlb(buildPangsitBowlScene(), join(root, "public", "models", "pangsit", "pangsit-bowl.glb"));
  await exportGlb(buildPangsitPlateScene(), join(root, "public", "models", "pangsit", "pangsit-plate.glb"));
}

main().catch((err) => {
  console.error("[GlbBuild] Gagal mengekspor .glb:", err);
  process.exit(1);
});
