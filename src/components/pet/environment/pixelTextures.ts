import * as THREE from "three";

export interface PixelTextureSet {
  grass: THREE.CanvasTexture;
  cobble: THREE.CanvasTexture;
  woodPlank: THREE.CanvasTexture;
  bark: THREE.CanvasTexture;
  foliagePine: THREE.CanvasTexture;
  foliageRound: THREE.CanvasTexture;
  terracottaRoof: THREE.CanvasTexture;
  cafeWall: THREE.CanvasTexture;
  awningStripe: THREE.CanvasTexture;
  stoneBrick: THREE.CanvasTexture;
  sandstoneTile: THREE.CanvasTexture;
  mushroomCap: THREE.CanvasTexture;
  mushroomCapYellow: THREE.CanvasTexture;
  waterPixel: THREE.CanvasTexture;
  waterfallPixel: THREE.CanvasTexture;
  signTunnel: THREE.CanvasTexture;
  signCafe: THREE.CanvasTexture;
  signPost: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  applyAnisotropy: (anisotropy: number) => void;
  dispose: () => void;
}

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r = 4
) {
  if (typeof (ctx as any).roundRect === "function") {
    (ctx as any).roundRect(x, y, w, h, r);
  } else {
    // Universal Canvas 2D fallback for all mobile browsers/WebViews
    const radius = Math.min(r, w / 2, h / 2);
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
  }
}

function makeSoftCanvas(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
  repeatX = 1,
  repeatY = 1,
  clamp = false,
  pixelated = false
): THREE.CanvasTexture {
  if (typeof document === "undefined") {
    return new THREE.CanvasTexture(new Image() as any);
  }
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingEnabled = !pixelated;
  draw(ctx);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = pixelated ? THREE.NearestFilter : THREE.LinearFilter;
  tex.minFilter = pixelated ? THREE.NearestFilter : THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = !pixelated;
  tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

export function createPixelTextureSet(): PixelTextureSet {
  const created: THREE.CanvasTexture[] = [];
  const track = (t: THREE.CanvasTexture) => {
    created.push(t);
    return t;
  };

  // 1. Soft sunlit pastel meadow (clean, airy, zero muddy dark noise)
  const grass = track(
    makeSoftCanvas(
      128,
      128,
      (ctx) => {
        ctx.fillStyle = "#f8fbf2";
        ctx.fillRect(0, 0, 128, 128);
        // Very subtle warm/pastel speckles (blended with vertex colors!)
        ctx.fillStyle = "rgba(218, 236, 198, 0.45)";
        for (let i = 0; i < 45; i++) {
          const x = (i * 53) % 120;
          const y = (i * 89) % 120;
          ctx.beginPath();
          ctx.ellipse(x + 4, y + 4, 6, 3, 0.2, 0, Math.PI * 2);
          ctx.fill();
        }
        // Soft pastel tiny daisies
        ctx.fillStyle = "rgba(255, 250, 224, 0.85)";
        ctx.beginPath();
        ctx.arc(28, 34, 2, 0, Math.PI * 2);
        ctx.arc(88, 96, 2, 0, Math.PI * 2);
        ctx.fill();
      },
      14,
      14
    )
  );

  // Single tiny 1x1 stub shared by unused legacy slots (cobble, waterPixel, waterfallPixel, signPost, contactShadow)
  const unusedStub = track(
    makeSoftCanvas(1, 1, () => {}, 1, 1, true, true)
  );
  const cobble = unusedStub;

  // 3. Warm honey-oak timber planks
  const woodPlank = track(
    makeSoftCanvas(
      64,
      64,
      (ctx) => {
        ctx.fillStyle = "#b4743f";
        ctx.fillRect(0, 0, 64, 64);
        for (let row = 0; row < 4; row++) {
          const y = row * 16;
          ctx.fillStyle = row % 2 === 0 ? "#cc8a52" : "#c17f48";
          ctx.fillRect(0, y + 1, 64, 13);
          ctx.fillStyle = "#dba06a";
          ctx.fillRect(0, y + 2, 64, 3);
          ctx.fillStyle = "#8b5428";
          ctx.fillRect(0, y + 14, 64, 2);
        }
      },
      2,
      2
    )
  );

  // 4. Smooth warm walnut tree bark
  const bark = track(
    makeSoftCanvas(64, 64, (ctx) => {
      ctx.fillStyle = "#8f6748";
      ctx.fillRect(0, 0, 64, 64);
      ctx.fillStyle = "#a27856";
      ctx.fillRect(8, 0, 12, 64);
      ctx.fillRect(36, 0, 10, 64);
      ctx.fillStyle = "#785337";
      ctx.fillRect(24, 0, 6, 64);
      ctx.fillRect(52, 0, 6, 64);
    })
  );

  // 5. Soft layered cedar-sage pine foliage
  const foliagePine = track(
    makeSoftCanvas(64, 64, (ctx) => {
      const grad = ctx.createLinearGradient(0, 0, 0, 64);
      grad.addColorStop(0, "#5d9c66");
      grad.addColorStop(1, "#3f784c");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 64, 64);
      ctx.fillStyle = "rgba(154, 206, 144, 0.24)";
      ctx.beginPath();
      ctx.arc(20, 20, 14, 0, Math.PI * 2);
      ctx.arc(48, 38, 12, 0, Math.PI * 2);
      ctx.fill();
    })
  );

  // 6. Soft sunlit sage broadleaf foliage
  const foliageRound = track(
    makeSoftCanvas(64, 64, (ctx) => {
      const grad = ctx.createLinearGradient(0, 0, 0, 64);
      grad.addColorStop(0, "#8cc272");
      grad.addColorStop(1, "#5e9956");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 64, 64);
      ctx.fillStyle = "rgba(210, 236, 166, 0.26)";
      ctx.beginPath();
      ctx.arc(24, 18, 14, 0, Math.PI * 2);
      ctx.arc(46, 32, 11, 0, Math.PI * 2);
      ctx.fill();
    })
  );

  // 7. Soft pastel terracotta roof
  const terracottaRoof = track(
    makeSoftCanvas(
      64,
      64,
      (ctx) => {
        ctx.fillStyle = "#e06c4b";
        ctx.fillRect(0, 0, 64, 64);
        for (let row = 0; row < 4; row++) {
          const y = row * 16;
          ctx.fillStyle = "#ee8260";
          ctx.fillRect(0, y + 1, 64, 10);
          ctx.fillStyle = "#c45536";
          ctx.fillRect(0, y + 13, 64, 3);
        }
      },
      2,
      2
    )
  );

  // 8. Soft cream cafe wall
  const cafeWall = track(
    makeSoftCanvas(64, 64, (ctx) => {
      ctx.fillStyle = "#fbf0da";
      ctx.fillRect(0, 0, 64, 64);
      ctx.fillStyle = "#b4743f";
      ctx.fillRect(0, 54, 64, 10);
    })
  );

  // 9. Pastel coral & cream striped awning
  const awningStripe = track(
    makeSoftCanvas(
      64,
      64,
      (ctx) => {
        for (let x = 0; x < 64; x += 16) {
          ctx.fillStyle = (x / 16) % 2 === 0 ? "#eb6b56" : "#fff7e6";
          ctx.fillRect(x, 0, 16, 64);
        }
      },
      2,
      1
    )
  );

  // 10. Soft warm slate stone brick
  const stoneBrick = track(
    makeSoftCanvas(
      64,
      64,
      (ctx) => {
        ctx.fillStyle = "#8b93a1";
        ctx.fillRect(0, 0, 64, 64);
        for (let row = 0; row < 4; row++) {
          const y = row * 16;
          const off = (row % 2) * 16;
          for (let x = -16; x < 64; x += 32) {
            ctx.fillStyle = "#a4acb8";
            ctx.beginPath();
            drawRoundRect(ctx, x + off + 2, y + 2, 28, 12, 3);
            ctx.fill();
          }
        }
      },
      2,
      2
    )
  );

  // 11. Warm sandstone courtyard tiles
  const sandstoneTile = track(
    makeSoftCanvas(
      64,
      64,
      (ctx) => {
        ctx.fillStyle = "#f3dcb0";
        ctx.fillRect(0, 0, 64, 64);
        ctx.strokeStyle = "#dfbe86";
        ctx.lineWidth = 2;
        ctx.strokeRect(2, 2, 28, 28);
        ctx.strokeRect(34, 2, 28, 28);
        ctx.strokeRect(2, 34, 28, 28);
        ctx.strokeRect(34, 34, 28, 28);
      },
      3,
      3
    )
  );

  // 12. Soft coral-red mushroom cap with cream spots
  const mushroomCap = track(
    makeSoftCanvas(64, 64, (ctx) => {
      const grad = ctx.createLinearGradient(0, 0, 0, 64);
      grad.addColorStop(0, "#f26b5e");
      grad.addColorStop(1, "#d94d43");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 64, 64);

      ctx.fillStyle = "#fff5e0";
      const spots = [
        [14, 16, 7],
        [42, 14, 8],
        [26, 36, 6],
        [52, 42, 6],
        [10, 48, 5],
      ] as const;
      for (const [cx, cy, r] of spots) {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    })
  );

  // 12b. Soft honey-yellow mushroom cap with cream spots (twin trampoline)
  const mushroomCapYellow = track(
    makeSoftCanvas(64, 64, (ctx) => {
      const grad = ctx.createLinearGradient(0, 0, 0, 64);
      grad.addColorStop(0, "#f8d354");
      grad.addColorStop(1, "#df9f24");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 64, 64);

      ctx.fillStyle = "#fff8e6";
      const spots = [
        [16, 15, 7],
        [44, 18, 7],
        [28, 37, 6],
        [50, 45, 6],
        [12, 48, 5],
      ] as const;
      for (const [cx, cy, r] of spots) {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    })
  );

  // Legacy waterPixel/waterfallPixel slots reuse unusedStub (zero extra Canvas2D/VRAM)
  const waterPixel = unusedStub;
  const waterfallPixel = unusedStub;

  // 14. Signs (keep crisp retro legibility)
  const signTunnel = track(
    makeSoftCanvas(
      256,
      64,
      (ctx) => {
        ctx.fillStyle = "#473629";
        ctx.fillRect(0, 0, 256, 64);
        ctx.strokeStyle = "#f2c15a";
        ctx.lineWidth = 5;
        ctx.strokeRect(4, 4, 248, 56);
        ctx.fillStyle = "#ffe599";
        ctx.font = "bold 30px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("TAMBANG", 128, 34);
      },
      1,
      1,
      true,
      false
    )
  );

  const signCafe = track(
    makeSoftCanvas(
      256,
      64,
      (ctx) => {
        ctx.fillStyle = "#633926";
        ctx.fillRect(0, 0, 256, 64);
        ctx.strokeStyle = "#fae8cb";
        ctx.lineWidth = 5;
        ctx.strokeRect(4, 4, 248, 56);
        ctx.fillStyle = "#ffdf9e";
        ctx.font = "bold 28px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("WARUNG", 128, 34);
      },
      1,
      1,
      true,
      false
    )
  );

  // Legacy signPost & contactShadow slots reuse unusedStub (zero extra Canvas2D/VRAM)
  const signPost = unusedStub;
  const contactShadow = unusedStub;

  return {
    grass,
    cobble,
    woodPlank,
    bark,
    foliagePine,
    foliageRound,
    terracottaRoof,
    cafeWall,
    awningStripe,
    stoneBrick,
    sandstoneTile,
    mushroomCap,
    mushroomCapYellow,
    waterPixel,
    waterfallPixel,
    signTunnel,
    signCafe,
    signPost,
    contactShadow,
    applyAnisotropy: (anisotropy: number) => {
      const clamped = Math.max(1, Math.min(16, anisotropy));
      for (const tex of created) {
        if (tex === unusedStub) continue;
        if (tex.anisotropy !== clamped) {
          tex.anisotropy = clamped;
          tex.needsUpdate = true;
        }
      }
    },
    dispose: () => {
      for (const tex of created) {
        tex.dispose();
      }
    },
  };
}
