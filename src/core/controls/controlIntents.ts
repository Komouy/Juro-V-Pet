import type { VisitorId } from "../../data/visitorCatalog";
import {
  JURO_BED_SLOT_1,
  JURO_BENCH_SLOT_1,
  JURO_CAMPFIRE_ENTRY_POS,
  JURO_FISHING_PIER_POS,
  JURO_MINE_POS,
  JURO_NOTICE_BOARD_ENTRY_POS,
  JURO_PANGSIT_PORTAL_ENTRY_POS,
  JURO_SEED_NPC_ENTRY_POS,
  JURO_SHOP_POS,
  JURO_TRAMPOLINE_POS,
  getFarmPlotWorldPos,
} from "../../engine/world/worldLandmarks";

export type LandmarkInteractionId =
  | "cafe"
  | "mine"
  | "bed"
  | "overlook"
  | "trampoline"
  | "fishing_pier"
  | "campfire"
  | "seed_npc"
  | "notice_board"
  | "pangsit_portal";

export type WalkSource = "ground" | "minimap" | "expanded_map" | "landmark";

export type ControlIntent =
  | {
      type: "walk_to_point";
      x: number;
      z: number;
      source: WalkSource;
    }
  | {
      type: "interact_landmark";
      landmarkId: LandmarkInteractionId;
      immediateMenu?: boolean;
    }
  | {
      type: "interact_visitor";
      visitorId: VisitorId;
      x: number;
      z: number;
    }
  | {
      type: "interact_farm_plot";
      plotId: number;
    }
  | {
      type: "cancel_navigation";
    };

/**
 * Pure domain mapping from a valley landmark or NPC identifier to its safe entry point.
 */
export function resolveLandmarkEntryPoint(
  landmarkId: LandmarkInteractionId
): { x: number; z: number } {
  switch (landmarkId) {
    case "cafe":
      return { x: JURO_SHOP_POS.x, z: JURO_SHOP_POS.z };
    case "mine":
      return { x: JURO_MINE_POS.x, z: JURO_MINE_POS.z };
    case "bed":
      return { x: JURO_BED_SLOT_1.x, z: JURO_BED_SLOT_1.z };
    case "overlook":
      return { x: JURO_BENCH_SLOT_1.x, z: JURO_BENCH_SLOT_1.z };
    case "trampoline":
      return { x: JURO_TRAMPOLINE_POS.x, z: JURO_TRAMPOLINE_POS.z };
    case "fishing_pier":
      return { x: JURO_FISHING_PIER_POS.x, z: JURO_FISHING_PIER_POS.z };
    case "campfire":
      return { x: JURO_CAMPFIRE_ENTRY_POS.x, z: JURO_CAMPFIRE_ENTRY_POS.z };
    case "seed_npc":
      return { x: JURO_SEED_NPC_ENTRY_POS.x, z: JURO_SEED_NPC_ENTRY_POS.z };
    case "notice_board":
      return { x: JURO_NOTICE_BOARD_ENTRY_POS.x, z: JURO_NOTICE_BOARD_ENTRY_POS.z };
    case "pangsit_portal":
      return { x: JURO_PANGSIT_PORTAL_ENTRY_POS.x, z: JURO_PANGSIT_PORTAL_ENTRY_POS.z };
  }
}

/**
 * Pure domain helper resolving the walk destination for any farm plot.
 */
export function resolveFarmPlotEntryPoint(plotId: number): { x: number; z: number } {
  return getFarmPlotWorldPos(plotId);
}
