import {
  FARM_PLOT_OFFSETS,
  JURO_BED_POS,
  JURO_BENCH_POS,
  JURO_CAMPFIRE_POS,
  JURO_FISHING_PIER_POS,
  JURO_MINE_POS,
  JURO_NOTICE_BOARD_POS,
  JURO_PANGSIT_PORTAL_ENTRY_POS,
  JURO_PANGSIT_PORTAL_POS,
  JURO_SEED_NPC_ENTRY_POS,
  JURO_SEED_NPC_POS,
  JURO_SHOP_POS,
  JURO_TRAMPOLINE_POS,
  JURO_TRAMPOLINE_YELLOW_POS,
  getFarmPlotWorldPos,
  type TrampolineKind,
} from "../../engine/world/worldLandmarks";
import { getActiveVisitorsForDate, type VisitorId } from "../../data/visitorCatalog";

export type NearbyInteractableKind =
  | "shop"
  | "seed_npc"
  | "campfire"
  | "fishing_pier"
  | "mine"
  | "notice_board"
  | "pangsit_portal"
  | "farm_plot"
  | "bed"
  | "bench"
  | "trampoline"
  | "visitor";

export interface NearbyInteractable {
  /** Stable unique ID used for hysteresis & React keying. */
  id: string;
  kind: NearbyInteractableKind;
  label: string;
  accent: "orange" | "sage" | "neutral";
  distance: number;
  plotId?: number;
  trampolineKind?: TrampolineKind;
  visitorId?: VisitorId;
}

export interface ResolveNearbyOptions {
  previousId?: string | null;
  isSleeping?: boolean;
  isSittingOnBench?: boolean;
  isBouncingOnTrampoline?: boolean;
  now?: Date;
}

interface CandidateSpot {
  id: string;
  kind: NearbyInteractableKind;
  label: string;
  accent: "orange" | "sage" | "neutral";
  x: number;
  z: number;
  enterRadius: number;
  exitRadius: number;
  plotId?: number;
  trampolineKind?: TrampolineKind;
  visitorId?: VisitorId;
}

function buildCandidates(options: ResolveNearbyOptions): CandidateSpot[] {
  const candidates: CandidateSpot[] = [
    {
      id: "shop",
      kind: "shop",
      label: "Warung",
      accent: "orange",
      x: JURO_SHOP_POS.x,
      z: JURO_SHOP_POS.z,
      enterRadius: 3.6,
      exitRadius: 4.3,
    },
    {
      id: "seed_npc",
      kind: "seed_npc",
      label: "Bibi Flora",
      accent: "sage",
      x: (JURO_SEED_NPC_POS.x + JURO_SEED_NPC_ENTRY_POS.x) * 0.5,
      z: (JURO_SEED_NPC_POS.z + JURO_SEED_NPC_ENTRY_POS.z) * 0.5,
      enterRadius: 3.2,
      exitRadius: 3.9,
    },
    {
      id: "campfire",
      kind: "campfire",
      label: "Masak",
      accent: "orange",
      x: JURO_CAMPFIRE_POS.x,
      z: JURO_CAMPFIRE_POS.z,
      enterRadius: 3.5,
      exitRadius: 4.2,
    },
    {
      id: "fishing_pier",
      kind: "fishing_pier",
      label: "Mancing",
      accent: "orange",
      x: JURO_FISHING_PIER_POS.shoreX,
      z: JURO_FISHING_PIER_POS.shoreZ,
      enterRadius: 3.4,
      exitRadius: 4.1,
    },
    {
      id: "mine",
      kind: "mine",
      label: "Tambang",
      accent: "orange",
      x: JURO_MINE_POS.x,
      z: JURO_MINE_POS.z,
      enterRadius: 3.8,
      exitRadius: 4.5,
    },
    {
      id: "notice_board",
      kind: "notice_board",
      label: "Papan",
      accent: "orange",
      x: JURO_NOTICE_BOARD_POS.x,
      z: JURO_NOTICE_BOARD_POS.z,
      enterRadius: 2.9,
      exitRadius: 3.5,
    },
    {
      id: "pangsit_portal",
      kind: "pangsit_portal",
      label: "Pangsit",
      accent: "orange",
      x: (JURO_PANGSIT_PORTAL_POS.x + JURO_PANGSIT_PORTAL_ENTRY_POS.x) * 0.5,
      z: (JURO_PANGSIT_PORTAL_POS.z + JURO_PANGSIT_PORTAL_ENTRY_POS.z) * 0.5,
      enterRadius: 3.8,
      exitRadius: 4.5,
    },
  ];

  if (!options.isSleeping) {
    candidates.push({
      id: "bed",
      kind: "bed",
      label: "Tidur",
      accent: "neutral",
      x: JURO_BED_POS.x,
      z: JURO_BED_POS.z,
      enterRadius: 3.5,
      exitRadius: 4.2,
    });
  }

  if (!options.isSittingOnBench) {
    candidates.push({
      id: "bench",
      kind: "bench",
      label: "Duduk",
      accent: "neutral",
      x: JURO_BENCH_POS.x,
      z: JURO_BENCH_POS.z,
      enterRadius: 3.3,
      exitRadius: 4.0,
    });
  }

  if (!options.isBouncingOnTrampoline) {
    candidates.push(
      {
        id: "trampoline:red",
        kind: "trampoline",
        label: "Lompat",
        accent: "orange",
        x: JURO_TRAMPOLINE_POS.x,
        z: JURO_TRAMPOLINE_POS.z,
        enterRadius: 2.8,
        exitRadius: 3.4,
        trampolineKind: "red",
      },
      {
        id: "trampoline:yellow",
        kind: "trampoline",
        label: "Lompat",
        accent: "orange",
        x: JURO_TRAMPOLINE_YELLOW_POS.x,
        z: JURO_TRAMPOLINE_YELLOW_POS.z,
        enterRadius: 2.6,
        exitRadius: 3.2,
        trampolineKind: "yellow",
      }
    );
  }

  // Active valley visitors for current date
  const visitors = getActiveVisitorsForDate(options.now);
  for (const v of visitors) {
    candidates.push({
      id: `visitor:${v.id}`,
      kind: "visitor",
      label: v.id === "lantern-fox" ? "Rubah" : "Pengelana",
      accent: "sage",
      x: v.position.x,
      z: v.position.z,
      enterRadius: 3.1,
      exitRadius: 3.8,
      visitorId: v.id,
    });
  }

  // Individual farm plots (tighter radius so Bibi Flora / Notice Board take precedence on the edge)
  for (let plotId = 0; plotId < FARM_PLOT_OFFSETS.length; plotId += 1) {
    const pos = getFarmPlotWorldPos(plotId);
    candidates.push({
      id: `farm_plot:${plotId}`,
      kind: "farm_plot",
      label: "Kebun",
      accent: "sage",
      x: pos.x,
      z: pos.z,
      enterRadius: 1.9,
      exitRadius: 2.35,
      plotId,
    });
  }

  return candidates;
}

/**
 * Resolves the single closest interactable 3D landmark within reach of Juro.
 * Applies enter/exit hysteresis on `previousId` so the right-thumb button never
 * flickers when standing right at a landmark boundary.
 */
export function resolveNearbyInteractable(
  juroX: number,
  juroZ: number,
  options: ResolveNearbyOptions = {}
): NearbyInteractable | null {
  if (!Number.isFinite(juroX) || !Number.isFinite(juroZ)) return null;

  const candidates = buildCandidates(options);
  let best: NearbyInteractable | null = null;
  let bestScore = Number.POSITIVE_INFINITY;

  for (const c of candidates) {
    const dist = Math.hypot(juroX - c.x, juroZ - c.z);
    const maxRadius = options.previousId === c.id ? c.exitRadius : c.enterRadius;
    if (dist > maxRadius) continue;

    // Tiny hysteresis bias keeps the current target steady when two spots tie
    const score = options.previousId === c.id ? dist - 0.18 : dist;
    if (score < bestScore) {
      bestScore = score;
      best = {
        id: c.id,
        kind: c.kind,
        label: c.label,
        accent: c.accent,
        distance: dist,
        plotId: c.plotId,
        trampolineKind: c.trampolineKind,
        visitorId: c.visitorId,
      };
    }
  }

  return best;
}
