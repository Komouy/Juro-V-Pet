import {
  getFarmPlotWorldPos,
  groundHeightAt,
  JURO_BED_POS,
  JURO_CAMPFIRE_POS,
  JURO_FISHING_PIER_POS,
  JURO_MINE_POS,
  JURO_PANGSIT_PORTAL_ENTRY_POS,
  JURO_PANGSIT_PORTAL_POS,
  JURO_SEED_NPC_ENTRY_POS,
  JURO_SEED_NPC_POS,
  JURO_SHOP_POS,
  JURO_TRAMPOLINE_POS,
  JURO_TRAMPOLINE_YELLOW_POS,
  type TrampolineKind,
} from "../../../engine/world/mapTerrain";

export type ProximityLandmarkId =
  | "warung"
  | "bibi_flora"
  | "trampoline"
  | "campfire"
  | "fishing_pier"
  | "farm"
  | "pangsit_portal"
  | "mine"
  | "bed";

export interface ProximityLandmarkMatch {
  id: ProximityLandmarkId;
  key: string;
  anchor: [number, number, number];
  trampolineKind?: TrampolineKind;
  farmPlotId?: number;
}

export interface ResolveProximityOptions {
  isFishingOnPier?: boolean;
  selectedFarmPlotId?: number | null;
}

function minDistToPoints(
  x: number,
  z: number,
  points: ReadonlyArray<{ x: number; z: number }>
): number {
  let best = Infinity;
  for (const pt of points) {
    const d = Math.hypot(x - pt.x, z - pt.z);
    if (d < best) best = d;
  }
  return best;
}

/**
 * Pure proximity resolver with hysteresis so only the single closest landmark
 * shows its 3D navigation card when Juro is truly close to that object.
 */
export function resolveNearestProximityLandmark(
  pos: { x: number; z: number },
  currentKey: string | null,
  unlockedPlotCount: number,
  options: ResolveProximityOptions = {}
): ProximityLandmarkMatch | null {
  const { isFishingOnPier = false, selectedFarmPlotId = null } = options;

  let bestMatch: ProximityLandmarkMatch | null = null;
  let bestDist = Infinity;

  const consider = (
    match: ProximityLandmarkMatch,
    dist: number,
    enterRadius: number,
    exitRadius: number
  ) => {
    const threshold = currentKey === match.key ? exitRadius : enterRadius;
    if (dist <= threshold && dist < bestDist) {
      bestDist = dist;
      bestMatch = match;
    }
  };

  // 1. Warung
  const warungDist = minDistToPoints(pos.x, pos.z, [
    JURO_SHOP_POS,
    { x: 14.2, z: 1.7 },
    { x: 16.5, z: 0.7 },
  ]);
  consider(
    {
      id: "warung",
      key: "warung",
      anchor: [13.6, groundHeightAt(13.6, 0.2) + 3.4, 0.2],
    },
    warungDist,
    4.8,
    5.6
  );

  // 2. Bibi Flora
  const floraDist = minDistToPoints(pos.x, pos.z, [
    JURO_SEED_NPC_ENTRY_POS,
    JURO_SEED_NPC_POS,
  ]);
  consider(
    {
      id: "bibi_flora",
      key: "bibi_flora",
      anchor: [
        JURO_SEED_NPC_POS.x,
        groundHeightAt(JURO_SEED_NPC_POS.x, JURO_SEED_NPC_POS.z) + 3.55,
        JURO_SEED_NPC_POS.z,
      ],
    },
    floraDist,
    3.9,
    4.6
  );

  // 3. Trampolin (Merah & Kuning)
  const redTrampDist = Math.hypot(
    pos.x - JURO_TRAMPOLINE_POS.x,
    pos.z - JURO_TRAMPOLINE_POS.z
  );
  const yellowTrampDist = Math.hypot(
    pos.x - JURO_TRAMPOLINE_YELLOW_POS.x,
    pos.z - JURO_TRAMPOLINE_YELLOW_POS.z
  );
  const isYellowCloser = yellowTrampDist < redTrampDist;
  const trampTarget = isYellowCloser
    ? JURO_TRAMPOLINE_YELLOW_POS
    : JURO_TRAMPOLINE_POS;
  consider(
    {
      id: "trampoline",
      key: "trampoline",
      trampolineKind: isYellowCloser ? "yellow" : "red",
      anchor: [
        trampTarget.x,
        groundHeightAt(trampTarget.x, trampTarget.z) + 2.4,
        trampTarget.z,
      ],
    },
    Math.min(redTrampDist, yellowTrampDist),
    3.6,
    4.3
  );

  // 4. Api Unggun
  const campfireDist = Math.hypot(
    pos.x - JURO_CAMPFIRE_POS.x,
    pos.z - JURO_CAMPFIRE_POS.z
  );
  consider(
    {
      id: "campfire",
      key: "campfire",
      anchor: [
        JURO_CAMPFIRE_POS.x,
        groundHeightAt(JURO_CAMPFIRE_POS.x, JURO_CAMPFIRE_POS.z) + 2.35,
        JURO_CAMPFIRE_POS.z,
      ],
    },
    campfireDist,
    4.0,
    4.8
  );

  // 5. Tempat Mancing (Dermaga Sungai)
  if (!isFishingOnPier) {
    const pierDist = minDistToPoints(pos.x, pos.z, [
      JURO_FISHING_PIER_POS,
      { x: JURO_FISHING_PIER_POS.shoreX, z: JURO_FISHING_PIER_POS.shoreZ },
    ]);
    consider(
      {
        id: "fishing_pier",
        key: "fishing_pier",
        anchor: [
          JURO_FISHING_PIER_POS.x,
          JURO_FISHING_PIER_POS.deckY + 2.25,
          JURO_FISHING_PIER_POS.z,
        ],
      },
      pierDist,
      4.0,
      4.8
    );
  }

  // 6. Farm / Kebun Lembah (petak terbuka terdekat)
  if (selectedFarmPlotId === null && unlockedPlotCount > 0) {
    let nearestPlotId = 0;
    let nearestPlotDist = Infinity;
    let nearestPlotPos = getFarmPlotWorldPos(0);
    for (let i = 0; i < unlockedPlotCount; i++) {
      const p = getFarmPlotWorldPos(i);
      const d = Math.hypot(pos.x - p.x, pos.z - p.z);
      if (d < nearestPlotDist) {
        nearestPlotDist = d;
        nearestPlotId = i;
        nearestPlotPos = p;
      }
    }
    consider(
      {
        id: "farm",
        key: `farm-${nearestPlotId}`,
        farmPlotId: nearestPlotId,
        anchor: [
          nearestPlotPos.x,
          groundHeightAt(nearestPlotPos.x, nearestPlotPos.z) + 2.05,
          nearestPlotPos.z,
        ],
      },
      nearestPlotDist,
      3.2,
      3.9
    );
  }

  // 7. Portal Toko Pangsit
  const portalDist = minDistToPoints(pos.x, pos.z, [
    JURO_PANGSIT_PORTAL_ENTRY_POS,
    JURO_PANGSIT_PORTAL_POS,
  ]);
  consider(
    {
      id: "pangsit_portal",
      key: "pangsit_portal",
      anchor: [
        JURO_PANGSIT_PORTAL_POS.x,
        groundHeightAt(JURO_PANGSIT_PORTAL_POS.x, JURO_PANGSIT_PORTAL_POS.z) + 4.3,
        JURO_PANGSIT_PORTAL_POS.z,
      ],
    },
    portalDist,
    4.5,
    5.3
  );

  // 8. Tambang
  const mineDist = minDistToPoints(pos.x, pos.z, [
    JURO_MINE_POS,
    { x: -14.2, z: -14.2 },
  ]);
  consider(
    {
      id: "mine",
      key: "mine",
      anchor: [-12.2, groundHeightAt(-12.2, -12.2) + 3.15, -12.2],
    },
    mineDist,
    4.8,
    5.6
  );

  // 9. Tempat Tidur (Sofa Bukit Santai)
  const bedDist = minDistToPoints(pos.x, pos.z, [
    JURO_BED_POS,
    { x: -11.5, z: 4.0 },
  ]);
  consider(
    {
      id: "bed",
      key: "bed",
      anchor: [JURO_BED_POS.x, JURO_BED_POS.y + 2.25, JURO_BED_POS.z],
    },
    bedDist,
    4.2,
    5.0
  );

  return bestMatch;
}
