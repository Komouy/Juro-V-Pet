import * as THREE from "three";
import {
  JURO_FISHING_PIER_POS,
  JURO_NOTICE_BOARD_POS,
  JURO_TRAMPOLINE_POS,
  JURO_TRAMPOLINE_YELLOW_POS,
  LANDMARKS,
  groundHeightAt,
  walkableHeightAt,
} from "../../../../engine/world/mapTerrain";
import type { WorldBuildContext } from "../worldBuilderTypes";
import type { LandmarkLightingHelpers } from "./landmarkLightingHelpers";
import { buildOverlookAndTrampoline } from "./overlookAndTrampolineBuilder";
import { buildFishingPierAndWoodProps } from "./fishingPierAndPropsBuilder";
import { buildCampfireAndNoticeBoard } from "./campfireAndNoticeBoardBuilder";

/**
 * Orchestrates all valley activity landmarks across focused SRP sub-builders:
 * Overlook & Trampoline, Fishing Pier & Wood Props, Campfire & Notice Board.
 */
export function buildValleyActivityLandmarks(
  ctx: WorldBuildContext,
  helpers: LandmarkLightingHelpers
): void {
  buildOverlookAndTrampoline(ctx, helpers);
  buildFishingPierAndWoodProps(ctx, helpers);
  buildCampfireAndNoticeBoard(ctx, helpers);
}

/**
 * Builds invisible interactive raycast hitboxes for all clickable valley landmarks.
 */
export function buildLandmarkHitboxes(ctx: WorldBuildContext): THREE.Mesh[] {
  const { rootGroup, trackGeo, trackMat } = ctx;
  const landmarkHitboxes: THREE.Mesh[] = [];
  const hitboxMat = trackMat(new THREE.MeshBasicMaterial({ visible: false }));

  for (const lm of LANDMARKS) {
    if (lm.id === "cafe" || lm.id === "tunnel" || lm.id === "campfire") {
      const gy = walkableHeightAt(lm.position.x, lm.position.z);
      const hb = new THREE.Mesh(
        trackGeo(
          new THREE.CylinderGeometry(
            lm.id === "campfire" ? 2.2 : 2.6,
            lm.id === "campfire" ? 2.2 : 2.6,
            lm.id === "campfire" ? 2.4 : 4.2,
            8
          )
        ),
        hitboxMat
      );
      hb.position.set(lm.position.x, gy + (lm.id === "campfire" ? 1.1 : 2.0), lm.position.z);
      hb.userData.landmarkId = lm.id;
      rootGroup.add(hb);
      landmarkHitboxes.push(hb);
    }
  }

  const trampolineSpecs = [
    { spec: JURO_TRAMPOLINE_POS, landmarkId: "trampoline" },
    { spec: JURO_TRAMPOLINE_YELLOW_POS, landmarkId: "trampoline_yellow" },
  ] as const;
  for (const { spec, landmarkId } of trampolineSpecs) {
    const trampGy = groundHeightAt(spec.x, spec.z);
    const trampHb = new THREE.Mesh(
      trackGeo(
        new THREE.CylinderGeometry(
          1.05 * spec.scale,
          1.05 * spec.scale,
          0.58 * spec.scale,
          10
        )
      ),
      hitboxMat
    );
    trampHb.position.set(spec.x, trampGy + 0.36 * spec.scale, spec.z);
    trampHb.userData.landmarkId = landmarkId;
    rootGroup.add(trampHb);
    landmarkHitboxes.push(trampHb);
  }

  const pierHb = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(6.3, 1.5, 2.85)),
    hitboxMat
  );
  pierHb.position.set(
    JURO_FISHING_PIER_POS.x,
    JURO_FISHING_PIER_POS.deckY + 0.45,
    JURO_FISHING_PIER_POS.z
  );
  pierHb.rotation.y = JURO_FISHING_PIER_POS.rotY;
  pierHb.userData.landmarkId = "fishing_pier";
  rootGroup.add(pierHb);
  landmarkHitboxes.push(pierHb);

  const nbGy = groundHeightAt(JURO_NOTICE_BOARD_POS.x, JURO_NOTICE_BOARD_POS.z);
  const noticeBoardHb = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.05, 2.35, 1.15)),
    hitboxMat
  );
  noticeBoardHb.position.set(JURO_NOTICE_BOARD_POS.x, nbGy + 1.15, JURO_NOTICE_BOARD_POS.z);
  noticeBoardHb.rotation.y = JURO_NOTICE_BOARD_POS.rotationY;
  noticeBoardHb.userData.landmarkId = "notice_board";
  rootGroup.add(noticeBoardHb);
  landmarkHitboxes.push(noticeBoardHb);

  return landmarkHitboxes;
}
