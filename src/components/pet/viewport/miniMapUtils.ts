import {
  HALF_WORLD,
  JURO_FARM_POS,
  JURO_SEED_NPC_ENTRY_POS,
  JURO_TRAMPOLINE_POS,
  LANDMARKS,
  WORLD_SIZE,
  clampToCircularWorld,
} from "../../../engine/world/mapTerrain";

export interface MapLandmarkPin {
  id: string;
  label: string;
  target: { x: number; z: number };
  leftPct: number;
  topPct: number;
  color: string;
}

const PIN_LABELS: Record<string, string> = {
  tunnel: "Tambang",
  lounge: "Kasur",
  cafe: "Warung",
  fishing_pier: "Dermaga",
  overlook: "Kursi",
  campfire: "Api Unggun",
  notice_board: "Pesanan",
  pangsit_portal: "Pangsit",
};

/**
 * Converts a client pointer position inside a square map canvas into clamped world coordinates.
 */
export function clientPointToWorld(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number; height: number }
): { x: number; z: number } {
  if (rect.width <= 0 || rect.height <= 0) {
    return { x: 0, z: 0 };
  }
  const u = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  const v = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
  const rawX = u * WORLD_SIZE - HALF_WORLD;
  const rawZ = v * WORLD_SIZE - HALF_WORLD;
  return clampToCircularWorld(rawX, rawZ);
}

/**
 * Builds normalized (%) coordinates for interactive landmark pins shown on the expanded valley map.
 */
export function getMapLandmarkPins(): MapLandmarkPin[] {
  const toPct = (val: number) =>
    Math.max(8, Math.min(92, ((val + HALF_WORLD) / WORLD_SIZE) * 100));

  const pins: MapLandmarkPin[] = LANDMARKS.map((lm) => ({
    id: lm.id,
    label: PIN_LABELS[lm.id] ?? lm.name,
    target: clampToCircularWorld(lm.entryPoint.x, lm.entryPoint.z),
    leftPct: toPct(lm.position.x),
    topPct: toPct(lm.position.z),
    color: lm.color,
  }));

  pins.push({
    id: "trampoline",
    label: "Trampolin",
    target: clampToCircularWorld(JURO_TRAMPOLINE_POS.x, JURO_TRAMPOLINE_POS.z),
    leftPct: toPct(JURO_TRAMPOLINE_POS.x),
    topPct: toPct(JURO_TRAMPOLINE_POS.z),
    color: "#f43f5e",
  });

  pins.push({
    id: "farm",
    label: "Kebun",
    target: clampToCircularWorld(JURO_SEED_NPC_ENTRY_POS.x, JURO_SEED_NPC_ENTRY_POS.z),
    leftPct: toPct(JURO_FARM_POS.x),
    topPct: toPct(JURO_FARM_POS.z),
    color: "#22c55e",
  });

  return pins;
}
