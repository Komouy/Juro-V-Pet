import React, { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  createSoftBoxGeometry,
  createTaperedLimbGeometry,
  getSharedContactShadowAssets,
  getSharedSoftClayMaterial,
  mergeDioramaParts,
  type DioramaPartSpec,
} from "../../../engine/world/softDioramaKit";
import { NOOP_RAYCAST } from "../../pet/environment/worldBuilderTypes";
import { IngredientModel3D } from "../PangsitProps3D";
import { getSharedInvisibleHitboxMaterial } from "./pangsitShopGeometries";
import type { CounterIngredientToken } from "./pangsitSceneTypes";

interface AquariumSharedAssets {
  frameGeo: THREE.BufferGeometry;
  waterGeo: THREE.BufferGeometry;
  glassGeo: THREE.BufferGeometry;
  fishGeo: THREE.BufferGeometry;
  bubbleGeo: THREE.SphereGeometry;
  waterMat: THREE.MeshStandardMaterial;
  glassMat: THREE.MeshStandardMaterial;
  bubbleMat: THREE.MeshBasicMaterial;
  hitboxGeo: THREE.BoxGeometry;
}

let _aquariumAssets: AquariumSharedAssets | null = null;

function getSharedAquariumAssets(): AquariumSharedAssets {
  if (_aquariumAssets) return _aquariumAssets;

  const temps: THREE.BufferGeometry[] = [];
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    temps.push(g);
    return g;
  };

  const parts: DioramaPartSpec[] = [
    // Soft-clay wooden aquarium base plinth & top rim
    {
      geometry: track(createSoftBoxGeometry(0.92, 0.08, 0.56, 0.025, 2)),
      color: "#6B3A1F",
      position: [0, 0.04, 0],
      aoStrength: 0.22,
    },
    {
      geometry: track(createSoftBoxGeometry(0.92, 0.055, 0.56, 0.02, 2)),
      color: "#6B3A1F",
      position: [0, 0.61, 0],
      aoStrength: 0.16,
      topHighlight: 0.08,
    },
    // Sandy gravel bed inside tank
    {
      geometry: track(createSoftBoxGeometry(0.8, 0.06, 0.44, 0.015, 1)),
      color: "#E7C697",
      position: [0, 0.105, 0],
      aoStrength: 0.14,
    },
  ];

  // 4 corner posts
  const postGeo = track(createSoftBoxGeometry(0.048, 0.54, 0.048, 0.014, 1));
  for (const sx of [-0.42, 0.42]) {
    for (const sz of [-0.24, 0.24]) {
      parts.push({
        geometry: postGeo,
        color: "#5A2F17",
        position: [sx, 0.335, sz],
        aoStrength: 0.2,
      });
    }
  }

  // Smooth river pebbles & tiny green aquatic seaweed tufts
  const pebbleGeo = track(new THREE.SphereGeometry(0.042, 8, 6));
  for (const [px, pz, sc, col] of [
    [-0.24, 0.08, 1.0, "#94A3B8"],
    [-0.14, -0.1, 0.85, "#CBD5E1"],
    [0.2, 0.1, 1.1, "#94A3B8"],
    [0.06, -0.08, 0.78, "#A8A29E"],
  ] as const) {
    parts.push({
      geometry: pebbleGeo,
      color: col,
      position: [px, 0.145, pz],
      scale: [sc * 1.25, sc * 0.65, sc],
      aoStrength: 0.16,
    });
  }

  const kelpGeo = track(createTaperedLimbGeometry(0.014, 0.024, 0.22, 7));
  for (const [kx, kz, rz, col] of [
    [-0.28, -0.12, 0.12, "#16A34A"],
    [-0.23, -0.1, -0.14, "#22C55E"],
    [0.26, -0.12, -0.1, "#15803D"],
    [0.3, -0.09, 0.14, "#22C55E"],
  ] as const) {
    parts.push({
      geometry: kelpGeo,
      color: col,
      position: [kx, 0.23, kz],
      rotation: [0, 0, rz],
      aoStrength: 0.14,
    });
  }

  const frameGeo = mergeDioramaParts(parts);
  temps.forEach((g) => g.dispose());

  // Swimming fish merged 1-draw-call soft-clay geometry (facing +X)
  const fishTemps: THREE.BufferGeometry[] = [];
  const fTrack = <T extends THREE.BufferGeometry>(g: T): T => {
    fishTemps.push(g);
    return g;
  };
  const body = fTrack(new THREE.SphereGeometry(0.062, 12, 9));
  const tail = fTrack(new THREE.ConeGeometry(0.042, 0.075, 5));
  const fin = fTrack(createSoftBoxGeometry(0.042, 0.022, 0.012, 0.004, 1));
  const eye = fTrack(new THREE.SphereGeometry(0.012, 6, 5));
  const fishGeo = mergeDioramaParts([
    { geometry: body, color: "#38BDF8", scale: [1.55, 0.85, 0.62], aoStrength: 0.14, topHighlight: 0.12 },
    { geometry: tail, color: "#0284C7", position: [-0.105, 0, 0], rotation: [0, 0, -Math.PI / 2], aoStrength: 0.14 },
    { geometry: fin, color: "#7DD3FC", position: [-0.005, 0.052, 0], rotation: [0, 0, 0.25], aoStrength: 0.08 },
    { geometry: eye, color: "#1E293B", position: [0.062, 0.014, 0.026], aoStrength: 0 },
    { geometry: eye, color: "#1E293B", position: [0.062, 0.014, -0.026], aoStrength: 0 },
  ]);
  fishTemps.forEach((g) => g.dispose());

  _aquariumAssets = {
    frameGeo,
    waterGeo: new THREE.BoxGeometry(0.79, 0.4, 0.43),
    glassGeo: new THREE.BoxGeometry(0.83, 0.48, 0.47),
    fishGeo,
    bubbleGeo: new THREE.SphereGeometry(0.016, 6, 5),
    waterMat: new THREE.MeshStandardMaterial({
      color: "#38BDF8",
      emissive: "#0284C7",
      emissiveIntensity: 0.18,
      transparent: true,
      opacity: 0.34,
      roughness: 0.15,
      depthWrite: false,
    }),
    glassMat: new THREE.MeshStandardMaterial({
      color: "#E0F2FE",
      transparent: true,
      opacity: 0.16,
      roughness: 0.08,
      metalness: 0.1,
      depthWrite: false,
    }),
    bubbleMat: new THREE.MeshBasicMaterial({
      color: "#F0F9FF",
      transparent: true,
      opacity: 0.65,
    }),
    hitboxGeo: new THREE.BoxGeometry(0.98, 0.72, 0.62),
  };
  return _aquariumAssets;
}

/**
 * Small tabletop 3D fish aquarium placed on the front service counter.
 * Renders animated swimming fish when fish stock is available and lets Juro pick fish directly from the tank.
 */
export const FishAquarium3D: React.FC<{
  token: CounterIngredientToken;
  position: [number, number, number];
  isHeld: boolean;
  onPickup: () => void;
}> = React.memo(({ token, position, isHeld, onPickup }) => {
  const assets = useMemo(() => getSharedAquariumAssets(), []);
  const matteMat = useMemo(() => getSharedSoftClayMaterial("matte"), []);
  const shadow = useMemo(() => getSharedContactShadowAssets(), []);

  const fish1Ref = useRef<THREE.Group>(null);
  const fish2Ref = useRef<THREE.Group>(null);
  const fish3Ref = useRef<THREE.Group>(null);
  const bubblesRef = useRef<THREE.Group>(null);

  const visibleFishCount =
    token.isUsed || !token.hasStock
      ? 0
      : Math.max(0, Math.min(3, token.stockCount - (isHeld ? 1 : 0)));

  useFrame((state) => {
    const t = state.clock.elapsedTime;

    const swim = (
      ref: React.RefObject<THREE.Group | null>,
      rx: number,
      rz: number,
      baseY: number,
      speed: number,
      phase: number,
      dir: number
    ) => {
      const g = ref.current;
      if (!g || !g.visible) return;
      const a = t * speed * dir + phase;
      const x = Math.cos(a) * rx;
      const z = Math.sin(a * 1.35) * rz;
      const y = baseY + Math.sin(t * 2.2 + phase) * 0.025;
      const dx = -Math.sin(a) * rx * speed * dir;
      const dz = Math.cos(a * 1.35) * rz * 1.35 * speed * dir;
      g.position.set(x, y, z);
      g.rotation.y = Math.atan2(-dz, dx) + Math.sin(t * 9.5 + phase) * 0.12;
      g.rotation.z = Math.sin(t * 2.2 + phase) * 0.06;
    };

    swim(fish1Ref, 0.24, 0.11, 0.34, 0.85, 0.0, 1);
    swim(fish2Ref, 0.2, 0.09, 0.44, 0.72, 2.2, -1);
    swim(fish3Ref, 0.16, 0.08, 0.26, 0.96, 4.1, 1);

    if (bubblesRef.current) {
      bubblesRef.current.children.forEach((child, idx) => {
        const cycle = (t * 0.55 + idx * 0.33) % 1;
        child.position.y = 0.18 + cycle * 0.34;
        child.scale.setScalar(0.65 + cycle * 0.45);
      });
    }
  });

  return (
    <group position={position}>
      <mesh
        position={[0, 0.003, 0]}
        scale={[0.52, 1, 0.34]}
        geometry={shadow.geometry}
        material={shadow.material}
        dispose={null}
        raycast={NOOP_RAYCAST}
      />

      <mesh
        position={[0, 0.34, 0]}
        geometry={assets.hitboxGeo}
        material={getSharedInvisibleHitboxMaterial()}
        dispose={null}
        userData={{
          pangsitInteract: !token.isUsed
            ? {
                label: token.hasStock ? "Akuarium Ikan" : "Akuarium Ikan Kosong",
                onInteract: () => {
                  if (!token.isUsed) onPickup();
                },
              }
            : null,
        }}
      />

      <mesh geometry={assets.frameGeo} material={matteMat} dispose={null} raycast={NOOP_RAYCAST} />
      <mesh
        position={[0, 0.335, 0]}
        geometry={assets.waterGeo}
        material={assets.waterMat}
        dispose={null}
        raycast={NOOP_RAYCAST}
      />
      <mesh
        position={[0, 0.34, 0]}
        geometry={assets.glassGeo}
        material={assets.glassMat}
        dispose={null}
        raycast={NOOP_RAYCAST}
      />

      <group ref={fish1Ref} visible={visibleFishCount >= 1} scale={0.92}>
        <mesh geometry={assets.fishGeo} material={matteMat} dispose={null} raycast={NOOP_RAYCAST} />
      </group>
      <group ref={fish2Ref} visible={visibleFishCount >= 2} scale={0.78}>
        <mesh geometry={assets.fishGeo} material={matteMat} dispose={null} raycast={NOOP_RAYCAST} />
      </group>
      <group ref={fish3Ref} visible={visibleFishCount >= 3} scale={0.7}>
        <mesh geometry={assets.fishGeo} material={matteMat} dispose={null} raycast={NOOP_RAYCAST} />
      </group>

      <group ref={bubblesRef}>
        {[-0.22, 0.18, -0.04].map((bx, idx) => (
          <mesh
            key={idx}
            position={[bx, 0.25, idx === 1 ? -0.08 : 0.06]}
            geometry={assets.bubbleGeo}
            material={assets.bubbleMat}
            dispose={null}
            raycast={NOOP_RAYCAST}
          />
        ))}
      </group>
    </group>
  );
});
FishAquarium3D.displayName = "FishAquarium3D";

// ---------------------------------------------------------------------------
// Vegetable Basket Rack (6 distinct baskets for the 6 vegetables)
// ---------------------------------------------------------------------------

const VEGETABLE_BASKET_ACCENTS: Record<string, { weave: string; rim: string; tag: string }> = {
  "crop:garlic": { weave: "#D6B88D", rim: "#8C5A32", tag: "#FFFBEB" },
  "crop:scallion": { weave: "#C8A472", rim: "#3F7D3E", tag: "#22C55E" },
  "crop:carrot": { weave: "#D4A36A", rim: "#C2591A", tag: "#F97316" },
  "crop:cabbage": { weave: "#CBB082", rim: "#4D8B55", tag: "#86EFAC" },
  "crop:ginger": { weave: "#C99F65", rim: "#9A6228", tag: "#F59E0B" },
  "crop:chili": { weave: "#C79663", rim: "#B91C1C", tag: "#EF4444" },
};

let _produceRackGeoCache: THREE.BufferGeometry | null = null;
const _basketGeoCache = new Map<string, THREE.BufferGeometry>();
let _basketHitboxGeoCache: THREE.BoxGeometry | null = null;

function getCachedProduceRackGeo(): THREE.BufferGeometry {
  if (_produceRackGeoCache) return _produceRackGeoCache;
  const temps: THREE.BufferGeometry[] = [];
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    temps.push(g);
    return g;
  };

  const parts: DioramaPartSpec[] = [];
  const uprightBack = track(createSoftBoxGeometry(0.08, 1.48, 0.08, 0.018, 1));
  const uprightFront = track(createSoftBoxGeometry(0.08, 1.24, 0.08, 0.018, 1));
  for (const lz of [-0.94, 0.94]) {
    parts.push(
      { geometry: uprightBack, color: "#6B3A1F", position: [-0.22, 0.74, lz], aoStrength: 0.22 },
      { geometry: uprightFront, color: "#6B3A1F", position: [0.22, 0.62, lz], aoStrength: 0.22 }
    );
  }
  // Two tilted plank shelves supporting the 6 vegetable baskets
  const shelfPlank = track(createSoftBoxGeometry(0.5, 0.055, 1.98, 0.016, 2));
  parts.push(
    {
      geometry: shelfPlank,
      color: "#8E552C",
      position: [0.02, 0.54, 0],
      rotation: [0, 0, -0.18],
      aoStrength: 0.2,
    },
    {
      geometry: shelfPlank,
      color: "#8E552C",
      position: [-0.03, 1.12, 0],
      rotation: [0, 0, -0.18],
      aoStrength: 0.18,
    },
    // Top wooden header rail
    {
      geometry: track(createSoftBoxGeometry(0.1, 0.12, 2.02, 0.02, 2)),
      color: "#5A2F17",
      position: [-0.2, 1.48, 0],
      aoStrength: 0.18,
    }
  );

  _produceRackGeoCache = mergeDioramaParts(parts);
  temps.forEach((g) => g.dispose());
  return _produceRackGeoCache;
}

function getCachedVegetableBasketGeo(cropKey: string): THREE.BufferGeometry {
  const hit = _basketGeoCache.get(cropKey);
  if (hit) return hit;

  const theme = VEGETABLE_BASKET_ACCENTS[cropKey] ?? {
    weave: "#C8A472",
    rim: "#7C4A27",
    tag: "#FAF3E3",
  };

  const temps: THREE.BufferGeometry[] = [];
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    temps.push(g);
    return g;
  };

  const parts: DioramaPartSpec[] = [
    // Basket bottom
    {
      geometry: track(createSoftBoxGeometry(0.42, 0.04, 0.52, 0.014, 1)),
      color: theme.weave,
      position: [0, 0.02, 0],
      aoStrength: 0.24,
    },
    // Left/right (Z) walls
    {
      geometry: track(createSoftBoxGeometry(0.44, 0.2, 0.042, 0.014, 1)),
      color: theme.weave,
      position: [0, 0.11, -0.25],
      aoStrength: 0.2,
    },
    {
      geometry: track(createSoftBoxGeometry(0.44, 0.2, 0.042, 0.014, 1)),
      color: theme.weave,
      position: [0, 0.11, 0.25],
      aoStrength: 0.2,
    },
    // Back (-X) and Front (+X, slightly lower so produce is clearly visible) walls
    {
      geometry: track(createSoftBoxGeometry(0.042, 0.22, 0.52, 0.014, 1)),
      color: theme.weave,
      position: [-0.21, 0.12, 0],
      aoStrength: 0.22,
    },
    {
      geometry: track(createSoftBoxGeometry(0.042, 0.15, 0.52, 0.014, 1)),
      color: theme.weave,
      position: [0.21, 0.085, 0],
      aoStrength: 0.18,
    },
    // Colored woven hollow rim frame (4 open edge strips so basket interior stays open)
    {
      geometry: track(createSoftBoxGeometry(0.46, 0.036, 0.048, 0.012, 1)),
      color: theme.rim,
      position: [0, 0.205, -0.25],
      aoStrength: 0.14,
    },
    {
      geometry: track(createSoftBoxGeometry(0.46, 0.036, 0.048, 0.012, 1)),
      color: theme.rim,
      position: [0, 0.205, 0.25],
      aoStrength: 0.14,
    },
    {
      geometry: track(createSoftBoxGeometry(0.048, 0.036, 0.54, 0.012, 1)),
      color: theme.rim,
      position: [-0.21, 0.215, 0],
      aoStrength: 0.14,
    },
    {
      geometry: track(createSoftBoxGeometry(0.048, 0.036, 0.54, 0.012, 1)),
      color: theme.rim,
      position: [0.21, 0.155, 0],
      aoStrength: 0.14,
    },
    {
      geometry: track(createSoftBoxGeometry(0.024, 0.068, 0.2, 0.008, 1)),
      color: theme.tag,
      position: [0.232, 0.095, 0],
      aoStrength: 0.06,
    },
  ];

  const built = mergeDioramaParts(parts);
  temps.forEach((g) => g.dispose());
  _basketGeoCache.set(cropKey, built);
  return built;
}

function getSharedBasketHitboxGeo(): THREE.BoxGeometry {
  if (!_basketHitboxGeoCache) {
    _basketHitboxGeoCache = new THREE.BoxGeometry(0.52, 0.42, 0.58);
  }
  return _basketHitboxGeoCache;
}

const VegetableBasketSlot3D: React.FC<{
  token: CounterIngredientToken;
  position: [number, number, number];
  isHeld: boolean;
  isOrderHinted: boolean;
  onPickup: () => void;
}> = React.memo(({ token, position, isHeld, isOrderHinted, onPickup }) => {
  const liftRef = useRef<THREE.Group>(null);
  const basketGeo = useMemo(() => getCachedVegetableBasketGeo(token.key), [token.key]);
  const matteMat = useMemo(() => getSharedSoftClayMaterial("matte"), []);
  const hitboxGeo = useMemo(() => getSharedBasketHitboxGeo(), []);

  useFrame((_, delta) => {
    if (!liftRef.current) return;
    const targetY = !token.isUsed && !isHeld && token.hasStock && isOrderHinted ? 0.03 : 0;
    const alpha = 1 - Math.exp(-Math.min(delta, 0.05) * 12);
    liftRef.current.position.y += (targetY - liftRef.current.position.y) * alpha;
  });

  const showProduce = !token.isUsed && !isHeld && token.hasStock;

  return (
    <group position={position} rotation={[0, 0, -0.18]}>
      <mesh
        position={[0.02, 0.16, 0]}
        geometry={hitboxGeo}
        material={getSharedInvisibleHitboxMaterial()}
        dispose={null}
        userData={{
          pangsitInteract: !token.isUsed
            ? {
                label: token.hasStock ? `Keranjang ${token.label}` : `${token.label} Habis`,
                onInteract: () => {
                  if (!token.isUsed) onPickup();
                },
              }
            : null,
        }}
      />

      <mesh geometry={basketGeo} material={matteMat} dispose={null} raycast={NOOP_RAYCAST} />

      {showProduce && (
        <group ref={liftRef} position={[0, 0.055, 0]}>
          <group position={[-0.02, 0, -0.11]} rotation={[0, 0.35, 0]} scale={0.78}>
            <IngredientModel3D ingredientKey={token.key} showShadow={false} />
          </group>
          <group position={[0.03, 0.01, 0.1]} rotation={[0, -0.42, 0]} scale={0.78}>
            <IngredientModel3D ingredientKey={token.key} showShadow={false} />
          </group>
        </group>
      )}
    </group>
  );
});
VegetableBasketSlot3D.displayName = "VegetableBasketSlot3D";

const VEGETABLE_SLOT_ORDER = [
  "crop:garlic",
  "crop:scallion",
  "crop:carrot",
  "crop:cabbage",
  "crop:ginger",
  "crop:chili",
] as const;

const VEGETABLE_SLOT_POSITIONS: ReadonlyArray<[number, number, number]> = [
  // Top tier (3 baskets)
  [-0.02, 1.15, -0.62],
  [-0.02, 1.15, 0.0],
  [-0.02, 1.15, 0.62],
  // Bottom tier (3 baskets, stepped slightly forward)
  [0.03, 0.57, -0.62],
  [0.03, 0.57, 0.0],
  [0.03, 0.57, 0.62],
];

/**
 * 2-tier wooden market produce rack along the left wall of Toko Pangsit,
 * holding 6 distinct woven baskets — one per vegetable type.
 */
export const VegetableBasketRack3D: React.FC<{
  tokens: CounterIngredientToken[];
  position: [number, number, number];
  heldIngredientKey: string | null;
  highlightedIngredientKeys?: ReadonlySet<string>;
  onClickIngredient: (token: CounterIngredientToken) => void;
}> = React.memo(
  ({ tokens, position, heldIngredientKey, highlightedIngredientKeys, onClickIngredient }) => {
    const rackGeo = useMemo(() => getCachedProduceRackGeo(), []);
    const matteMat = useMemo(() => getSharedSoftClayMaterial("matte"), []);
    const shadow = useMemo(() => getSharedContactShadowAssets(), []);

    const tokenByKey = useMemo(() => {
      const map = new Map<string, CounterIngredientToken>();
      for (const t of tokens) map.set(t.key, t);
      return map;
    }, [tokens]);

    return (
      <group position={position}>
        <mesh
          position={[0, 0.008, 0]}
          scale={[0.42, 1, 1.12]}
          geometry={shadow.geometry}
          material={shadow.material}
          dispose={null}
          raycast={NOOP_RAYCAST}
        />

        <mesh geometry={rackGeo} material={matteMat} dispose={null} raycast={NOOP_RAYCAST} />

        {VEGETABLE_SLOT_ORDER.map((cropKey, idx) => {
          const token = tokenByKey.get(cropKey);
          if (!token) return null;
          const slotPos = VEGETABLE_SLOT_POSITIONS[idx] ?? [0, 0.6, 0];
          return (
            <VegetableBasketSlot3D
              key={cropKey}
              token={token}
              position={slotPos}
              isHeld={heldIngredientKey === token.key}
              isOrderHinted={Boolean(highlightedIngredientKeys?.has(token.key))}
              onPickup={() => onClickIngredient(token)}
            />
          );
        })}
      </group>
    );
  }
);
VegetableBasketRack3D.displayName = "VegetableBasketRack3D";
