import * as THREE from "three";

interface CloudPuffSpec {
  x: number;
  y: number;
  rx: number;
  ry: number;
}

const CLOUD_VARIANTS: readonly CloudPuffSpec[][] = [
  // Variant 0: Classic balanced storybook cumulus
  [
    { x: 0.5, y: 0.63, rx: 0.36, ry: 0.16 },
    { x: 0.28, y: 0.57, rx: 0.18, ry: 0.19 },
    { x: 0.5, y: 0.45, rx: 0.24, ry: 0.27 },
    { x: 0.72, y: 0.56, rx: 0.18, ry: 0.19 },
    { x: 0.6, y: 0.36, rx: 0.15, ry: 0.17 },
  ],
  // Variant 1: Wide stretched valley cloud
  [
    { x: 0.5, y: 0.65, rx: 0.42, ry: 0.14 },
    { x: 0.23, y: 0.59, rx: 0.16, ry: 0.16 },
    { x: 0.4, y: 0.49, rx: 0.2, ry: 0.22 },
    { x: 0.62, y: 0.47, rx: 0.22, ry: 0.24 },
    { x: 0.79, y: 0.58, rx: 0.14, ry: 0.16 },
  ],
  // Variant 2: Tall puffy cumulus cluster
  [
    { x: 0.5, y: 0.64, rx: 0.34, ry: 0.16 },
    { x: 0.31, y: 0.55, rx: 0.17, ry: 0.2 },
    { x: 0.49, y: 0.39, rx: 0.22, ry: 0.28 },
    { x: 0.69, y: 0.54, rx: 0.17, ry: 0.2 },
    { x: 0.39, y: 0.42, rx: 0.13, ry: 0.16 },
  ],
];

function drawSingleCloudTexture(
  puffs: readonly CloudPuffSpec[],
  width = 256,
  height = 128
): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.clearRect(0, 0, width, height);

  // Soft base silhouette
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  for (let i = 0; i < puffs.length; i++) {
    const p = puffs[i];
    ctx.moveTo((p.x + p.rx) * width, p.y * height);
    ctx.ellipse(p.x * width, p.y * height, p.rx * width, p.ry * height, 0, 0, Math.PI * 2);
  }
  ctx.fill();

  // Bake subtle underside depth gradient inside the cloud alpha mask
  ctx.globalCompositeOperation = "source-atop";
  const grad = ctx.createLinearGradient(0, height * 0.18, 0, height * 0.82);
  grad.addColorStop(0, "rgba(255, 255, 255, 1)");
  grad.addColorStop(0.62, "rgba(241, 245, 249, 0.96)");
  grad.addColorStop(1, "rgba(203, 213, 225, 0.95)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Reset composite mode
  ctx.globalCompositeOperation = "source-over";

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates 3 reusable 2D storybook cloud sprite textures on offscreen canvases.
 * Safe in non-DOM test/SSR environments (returns an empty array).
 */
export function createCloudSpriteTextures(): THREE.CanvasTexture[] {
  if (typeof document === "undefined") return [];
  const textures: THREE.CanvasTexture[] = [];
  for (let i = 0; i < CLOUD_VARIANTS.length; i++) {
    const tex = drawSingleCloudTexture(CLOUD_VARIANTS[i]);
    if (tex) textures.push(tex);
  }
  return textures;
}
