import { describe, it, expect } from "vitest";
import {
  BASE_GROUND_Y,
  ISLAND_RADIUS,
  MAP_OBSTACLES,
  TREE_RING_MAX_RADIUS,
  WALKABLE_RADIUS,
  WATER_FLOAT_SURFACE_Y,
  JURO_BED_POS,
  JURO_BENCH_POS,
  JURO_BENCH_SLOT_1,
  JURO_BENCH_SLOT_2,
  JURO_CAMPFIRE_ENTRY_POS,
  JURO_CAMPFIRE_POS,
  JURO_TRAMPOLINE_POS,
  JURO_FISHING_PIER_POS,
  JURO_PIER_LANTERN_POS,
  JURO_SEED_NPC_POS,
  JURO_NOTICE_BOARD_POS,
  JURO_NOTICE_BOARD_ENTRY_POS,
  STUMP_SPECS,
  VALLEY_LANTERN_POSTS,
  FARM_ROT_Y,
  LANDMARKS,
  WATERFALL_MOUTH,
  distanceToCanalAxis,
  distanceToTrail,
  getTerrainHeightAt,
  getBridgeElevation,
  isWaterAt,
  isInsideObstacle,
  resolveHorizontalCollisions,
  pickScenicWaypoint,
  generateWorldProps,
} from "../src/engine/world/mapTerrain";
import { findPath, getGlobalNavGrid } from "../src/engine/world/pathfinding";
import { resolveLandmarkSurfaceY } from "../src/features/character/navigation/walkPlanner";

describe("Terrain & Object Collision Hull System", () => {
  it("includes all essential props, landmarks, sofa bed, and fences in MAP_OBSTACLES", () => {
    expect(MAP_OBSTACLES.length).toBeGreaterThanOrEqual(18);

    // Bed backrest, full mattress span & bedside nightstand at Bukit Santai
    const bedFrameNodes = MAP_OBSTACLES.filter((o) => o.tag === "bed-frame");
    expect(bedFrameNodes.length).toBeGreaterThanOrEqual(8);

    const nightstand = MAP_OBSTACLES.find((o) => Math.hypot(o.x - -15.35, o.z - 1.35) < 0.1);
    expect(nightstand).toBeDefined();
    expect(nightstand?.tag).toBeUndefined();

    // Bench on Pos Pandang Selatan
    const bench = MAP_OBSTACLES.find((o) => Math.hypot(o.x - 3.0, o.z - 24.1) < 0.1);
    expect(bench).toBeDefined();

    // Shop at WARUNG
    const shop = MAP_OBSTACLES.find((o) => Math.hypot(o.x - 16.5, o.z - 0.7) < 0.1);
    expect(shop).toBeDefined();

    // Mine at Gerbang Terowongan
    const mine = MAP_OBSTACLES.find((o) => Math.hypot(o.x - -14.2, o.z - -14.2) < 0.1);
    expect(mine).toBeDefined();

    // Lantern at Pos Pandang Selatan (moved away from front of bench/sign)
    const lanternPosPandang = MAP_OBSTACLES.find((o) => Math.hypot(o.x - 6.4, o.z - 23.7) < 0.1);
    expect(lanternPosPandang).toBeDefined();
  });

  it("calculates terrain height on Bukit Santai terrace matching hill elevation", () => {
    const bedGroundY = getTerrainHeightAt(JURO_BED_POS.x, JURO_BED_POS.z);
    expect(bedGroundY).toBeGreaterThanOrEqual(2.0);
  });

  it("treats sofa bed mattress as solid obstacle when awake, but allows access when sleeping", () => {
    // When awake: walking into bed center or edges is blocked
    const awakeCol = resolveHorizontalCollisions(
      JURO_BED_POS.x,
      JURO_BED_POS.z,
      2.1,
      0.65,
      false,
      false
    );
    expect(awakeCol.hitObstacle).toBe(true);
    expect(Math.hypot(awakeCol.x - JURO_BED_POS.x, awakeCol.z - JURO_BED_POS.z)).toBeGreaterThan(0.4);

    // Side edges of mattress are also blocked cleanly
    expect(resolveHorizontalCollisions(-15.35, 2.6, 2.1, 0.65, false, false).hitObstacle).toBe(true);
    expect(resolveHorizontalCollisions(-15.35, 5.4, 2.1, 0.65, false, false).hitObstacle).toBe(true);

    // Bedside nightstand stays solid even when heading to bed
    expect(resolveHorizontalCollisions(-15.35, 1.35, 2.1, 0.65, false, true).hitObstacle).toBe(true);

    // When sleeping: can rest on the mattress
    const sleepCol = resolveHorizontalCollisions(
      JURO_BED_POS.x,
      JURO_BED_POS.z,
      2.3,
      0.38,
      false,
      true
    );
    expect(sleepCol.x).toBeCloseTo(JURO_BED_POS.x, 2);
    expect(sleepCol.z).toBeCloseTo(JURO_BED_POS.z, 2);
  });

  it("treats park bench as solid obstacle while wandering, but allows Juro to sit on it", () => {
    // When wandering normally, walking directly into bench is blocked
    const wanderCol = resolveHorizontalCollisions(
      JURO_BENCH_POS.x,
      JURO_BENCH_POS.z,
      1.75,
      0.38,
      false,
      false,
      false
    );
    expect(wanderCol.hitObstacle).toBe(true);

    // When sitting on bench: can occupy the bench seat position
    const sitCol = resolveHorizontalCollisions(
      JURO_BENCH_POS.x,
      JURO_BENCH_POS.z,
      JURO_BENCH_POS.seatY,
      0.38,
      false,
      false,
      true
    );
    expect(sitCol.x).toBeCloseTo(JURO_BENCH_POS.x, 2);
    expect(sitCol.z).toBeCloseTo(JURO_BENCH_POS.z, 2);

    // 2-player bench seats (Slot 1 & Slot 2) allow both pets to sit without collision repulsion
    const sitSlot1 = resolveHorizontalCollisions(
      JURO_BENCH_SLOT_1.x,
      JURO_BENCH_SLOT_1.z,
      JURO_BENCH_SLOT_1.seatY,
      0.38,
      false,
      false,
      true
    );
    expect(sitSlot1.x).toBeCloseTo(JURO_BENCH_SLOT_1.x, 2);
    expect(sitSlot1.z).toBeCloseTo(JURO_BENCH_SLOT_1.z, 2);

    const sitSlot2 = resolveHorizontalCollisions(
      JURO_BENCH_SLOT_2.x,
      JURO_BENCH_SLOT_2.z,
      JURO_BENCH_SLOT_2.seatY,
      0.38,
      false,
      false,
      true
    );
    expect(sitSlot2.x).toBeCloseTo(JURO_BENCH_SLOT_2.x, 2);
    expect(sitSlot2.z).toBeCloseTo(JURO_BENCH_SLOT_2.z, 2);
  });

  it("allows Juro to float and walk freely on canal and pond water without sinking", () => {
    const pondCenter = { x: 9.5, z: 9.5 };
    expect(isWaterAt(pondCenter.x, pondCenter.z)).toBe(true);
    expect(getTerrainHeightAt(pondCenter.x, pondCenter.z)).toBeCloseTo(WATER_FLOAT_SURFACE_Y, 3);

    const resolved = resolveHorizontalCollisions(
      pondCenter.x,
      pondCenter.z,
      BASE_GROUND_Y,
      0.38,
      false,
      false
    );
    expect(resolved.hitObstacle).toBe(false);
    expect(isWaterAt(resolved.x, resolved.z)).toBe(true);
  });

  it("confirms the wooden footbridge is removed and its canal crossing is open water", () => {
    const oldBridgeCenter = { x: -3.2, z: -3.2 };
    expect(getBridgeElevation(oldBridgeCenter.x, oldBridgeCenter.z)).toBeNull();
    expect(isWaterAt(oldBridgeCenter.x, oldBridgeCenter.z)).toBe(true);
    expect(getTerrainHeightAt(oldBridgeCenter.x, oldBridgeCenter.z)).toBeCloseTo(
      WATER_FLOAT_SURFACE_Y,
      3
    );
  });

  it("routes Juro directly across the water canal to reach the opposite bank", () => {
    const navGrid = getGlobalNavGrid();
    const westBank = { x: -15.0, z: 4.0 }; // Bukit Santai lounge
    const eastBank = { x: 13.4, z: -0.6 }; // WARUNG plaza

    const path = findPath(navGrid, westBank, eastBank);
    expect(path.length).toBeGreaterThan(0);

    // Sample segments along the smoothed path to confirm crossing open water directly
    const chain = [westBank, ...path];
    let crossesWater = false;
    for (let i = 0; i < chain.length - 1; i++) {
      for (let s = 0; s <= 10; s++) {
        const t = s / 10;
        const sx = chain[i].x + (chain[i + 1].x - chain[i].x) * t;
        const sz = chain[i].z + (chain[i + 1].z - chain[i].z) * t;
        if (isWaterAt(sx, sz)) {
          crossesWater = true;
          break;
        }
      }
      if (crossesWater) break;
    }
    expect(crossesWater).toBe(true);

    // Direct target inside lotus pond is reachable cleanly
    const pondPath = findPath(navGrid, eastBank, { x: 9.5, z: 9.5 });
    expect(pondPath.length).toBeGreaterThan(0);
    const end = pondPath[pondPath.length - 1];
    expect(isWaterAt(end.x, end.z)).toBe(true);
  });

  it("treats mushroom trampoline as solid obstacle when wandering, but allows Juro onto it when bouncing", () => {
    // When wandering normally, walking directly into trampoline is blocked
    const wanderCol = resolveHorizontalCollisions(
      JURO_TRAMPOLINE_POS.x,
      JURO_TRAMPOLINE_POS.z,
      BASE_GROUND_Y,
      0.38,
      false,
      false,
      false,
      false
    );
    expect(wanderCol.hitObstacle).toBe(true);

    // When bouncing on trampoline: can occupy the trampoline position
    const bounceCol = resolveHorizontalCollisions(
      JURO_TRAMPOLINE_POS.x,
      JURO_TRAMPOLINE_POS.z,
      JURO_TRAMPOLINE_POS.surfaceY,
      0.38,
      false,
      false,
      false,
      true
    );
    expect(bounceCol.x).toBeCloseTo(JURO_TRAMPOLINE_POS.x, 2);
    expect(bounceCol.z).toBeCloseTo(JURO_TRAMPOLINE_POS.z, 2);
  });

  it("picks scenic waypoints that never spawn inside obstacles", () => {
    for (let i = 0; i < 25; i++) {
      const pt = pickScenicWaypoint();
      expect(isInsideObstacle(pt.x, pt.z, 0.1)).toBe(false);
    }
  });

  it("ensures procedurally placed trees never stack on each other", () => {
    const { trees } = generateWorldProps();
    expect(trees.length).toBeGreaterThan(40);

    for (let i = 0; i < trees.length; i++) {
      for (let j = i + 1; j < trees.length; j++) {
        const d = Math.hypot(trees[i].x - trees[j].x, trees[i].z - trees[j].z);
        expect(d).toBeGreaterThanOrEqual(2.4);
      }
    }
  });

  it("frames the circular island edge with trees and clamps movement inside WALKABLE_RADIUS", () => {
    const { trees, rocks } = generateWorldProps();
    let perimeterTreeCount = 0;

    for (const t of trees) {
      const r = Math.hypot(t.x, t.z);
      expect(r).toBeLessThanOrEqual(TREE_RING_MAX_RADIUS);
      expect(r).toBeLessThan(ISLAND_RADIUS);
      if (r >= 24.5) perimeterTreeCount++;
    }

    for (const rock of rocks) {
      expect(Math.hypot(rock.x, rock.z)).toBeLessThanOrEqual(TREE_RING_MAX_RADIUS);
    }

    expect(perimeterTreeCount).toBeGreaterThanOrEqual(30);

    // Corner outside circular walkable radius gets clamped cleanly onto the circle
    const outsideCol = resolveHorizontalCollisions(25.5, 25.5, BASE_GROUND_Y);
    expect(Math.hypot(outsideCol.x, outsideCol.z)).toBeLessThanOrEqual(WALKABLE_RADIUS + 0.001);
  });

  it("places enlarged mushroom trampoline clear of both sandy trail and river canal", () => {
    const trailDist = distanceToTrail(JURO_TRAMPOLINE_POS.x, JURO_TRAMPOLINE_POS.z);
    const canalDist = distanceToCanalAxis(JURO_TRAMPOLINE_POS.x, JURO_TRAMPOLINE_POS.z).dist;

    expect(isWaterAt(JURO_TRAMPOLINE_POS.x, JURO_TRAMPOLINE_POS.z)).toBe(false);
    expect(trailDist).toBeGreaterThanOrEqual(3.2);
    expect(canalDist).toBeGreaterThanOrEqual(5.5);
  });

  it("prevents Juro from clipping into trees, rocks, WARUNG corners, and bridge side railings", () => {
    const { trees, rocks } = generateWorldProps();
    const innerTree = trees.find((t) => Math.hypot(t.x, t.z) <= 22);
    expect(innerTree).toBeDefined();
    if (innerTree) {
      expect(isInsideObstacle(innerTree.x, innerTree.z, 0.2)).toBe(true);
      const col = resolveHorizontalCollisions(innerTree.x, innerTree.z, BASE_GROUND_Y, 0.5);
      expect(col.hitObstacle).toBe(true);
      expect(Math.hypot(col.x - innerTree.x, col.z - innerTree.z)).toBeGreaterThanOrEqual(
        0.48 * innerTree.scale + 0.45
      );
    }

    const innerRock = rocks.find((r) => Math.hypot(r.x, r.z) <= 22);
    expect(innerRock).toBeDefined();
    if (innerRock) {
      expect(isInsideObstacle(innerRock.x, innerRock.z, 0.2)).toBe(true);
      const col = resolveHorizontalCollisions(innerRock.x, innerRock.z, BASE_GROUND_Y, 0.5);
      expect(col.hitObstacle).toBe(true);
    }

    // WARUNG front counter & corner
    expect(resolveHorizontalCollisions(15.26, 2.85, BASE_GROUND_Y, 0.5).hitObstacle).toBe(true);
    expect(resolveHorizontalCollisions(13.59, 1.33, BASE_GROUND_Y, 0.5).hitObstacle).toBe(true);

    // Moved riverside lanterns act as solid obstacles, while old bridge spot is clear open water
    expect(resolveHorizontalCollisions(-7.9, 2.9, BASE_GROUND_Y, 0.5).hitObstacle).toBe(true);
    expect(resolveHorizontalCollisions(2.72, -16.59, BASE_GROUND_Y, 0.5).hitObstacle).toBe(true);
    expect(isInsideObstacle(-3.2, -3.2, 0.35)).toBe(false);
  });

  it("removes the old round pond, flows river continuously to waterfall mouth, and supports fishing pier deck", () => {
    // Old round pond bulges away from the meandering river channel are dry land
    expect(isWaterAt(5.5, 11.5)).toBe(false);
    expect(isWaterAt(13.5, 6.0)).toBe(false);

    // River ends cleanly on dry land inside the island (no waterfall cliff edge)
    const mouthR = Math.hypot(WATERFALL_MOUTH.x, WATERFALL_MOUTH.z);
    expect(mouthR).toBeLessThan(ISLAND_RADIUS);
    expect(
      isWaterAt(
        WATERFALL_MOUTH.x + WATERFALL_MOUTH.dirX * 3.8,
        WATERFALL_MOUTH.z + WATERFALL_MOUTH.dirZ * 3.8
      )
    ).toBe(false);

    // Fishing pier sits inside walkable island perimeter and elevates Juro cleanly on its deck
    expect(Math.hypot(JURO_FISHING_PIER_POS.x, JURO_FISHING_PIER_POS.z)).toBeLessThanOrEqual(WALKABLE_RADIUS);
    expect(isInsideObstacle(JURO_FISHING_PIER_POS.x, JURO_FISHING_PIER_POS.z, 0.35)).toBe(false);
    const pierDeckY = resolveLandmarkSurfaceY(
      JURO_FISHING_PIER_POS.x,
      JURO_FISHING_PIER_POS.z,
      -0.4,
      "idle",
      false,
      false
    );
    expect(pierDeckY).toBeCloseTo(JURO_FISHING_PIER_POS.deckY, 3);
  });

  it("places Papan Pengumuman aligned straight beside Bibi Flora with solid collision and clear front entry", () => {
    expect(LANDMARKS.some((lm) => lm.id === "notice_board")).toBe(true);
    expect(JURO_NOTICE_BOARD_POS.rotationY).toBe(FARM_ROT_Y);
    expect(
      Math.hypot(
        JURO_NOTICE_BOARD_POS.x - JURO_SEED_NPC_POS.x,
        JURO_NOTICE_BOARD_POS.z - JURO_SEED_NPC_POS.z
      )
    ).toBeCloseTo(2.95, 1);
    expect(isWaterAt(JURO_NOTICE_BOARD_POS.x, JURO_NOTICE_BOARD_POS.z)).toBe(false);
    expect(isWaterAt(JURO_NOTICE_BOARD_ENTRY_POS.x, JURO_NOTICE_BOARD_ENTRY_POS.z)).toBe(false);

    // Notice board frame/posts block walking through it, while entry spot stays open
    expect(
      resolveHorizontalCollisions(
        JURO_NOTICE_BOARD_POS.x,
        JURO_NOTICE_BOARD_POS.z,
        BASE_GROUND_Y,
        0.5
      ).hitObstacle
    ).toBe(true);
    expect(
      isInsideObstacle(JURO_NOTICE_BOARD_ENTRY_POS.x, JURO_NOTICE_BOARD_ENTRY_POS.z, 0.45)
    ).toBe(false);
  });

  it("keeps tree stump and fishing pier lantern obstacles synchronized with their visual specs", () => {
    for (const stump of STUMP_SPECS) {
      const obs = MAP_OBSTACLES.find(
        (o) => Math.hypot(o.x - stump.x, o.z - stump.z) < 0.01
      );
      expect(obs).toBeDefined();
      expect(resolveHorizontalCollisions(stump.x, stump.z, BASE_GROUND_Y, 0.4).hitObstacle).toBe(
        true
      );
    }

    // Stale phantom stump coordinate beside the overlook telescope is no longer an obstacle
    expect(MAP_OBSTACLES.some((o) => Math.hypot(o.x - 0.8, o.z - 22.8) < 0.1)).toBe(false);

    // All valley lantern posts stay on dry ground and match their MAP_OBSTACLES entries 1:1
    for (const lantern of Object.values(VALLEY_LANTERN_POSTS)) {
      const obs = MAP_OBSTACLES.find(
        (o) => Math.hypot(o.x - lantern.x, o.z - lantern.z) < 0.01
      );
      expect(obs).toBeDefined();
      expect(obs?.radius).toBe(lantern.radius);
      expect(obs?.topY).toBe(lantern.topY);
      expect(isWaterAt(lantern.x, lantern.z)).toBe(false);
      expect(
        resolveHorizontalCollisions(lantern.x, lantern.z, BASE_GROUND_Y, 0.4).hitObstacle
      ).toBe(true);
    }

    const dx = JURO_PIER_LANTERN_POS.x - JURO_FISHING_PIER_POS.x;
    const dz = JURO_PIER_LANTERN_POS.z - JURO_FISHING_PIER_POS.z;
    const localX =
      dx * Math.cos(JURO_FISHING_PIER_POS.rotY) - dz * Math.sin(JURO_FISHING_PIER_POS.rotY);
    expect(Math.abs(localX)).toBeGreaterThan(3.0);

    // Stale pre-shift pier lantern obstacle coordinate is gone
    expect(MAP_OBSTACLES.some((o) => Math.hypot(o.x - 15.65, o.z - 20.35) < 0.1)).toBe(false);
  });

  it("keeps campfire entryPoint in LANDMARKS aligned with JURO_CAMPFIRE_ENTRY_POS on clear dry ground", () => {
    const campfireLm = LANDMARKS.find((lm) => lm.id === "campfire");
    expect(campfireLm).toBeDefined();
    expect(campfireLm?.position).toEqual({ x: JURO_CAMPFIRE_POS.x, z: JURO_CAMPFIRE_POS.z });
    expect(campfireLm?.entryPoint).toEqual({
      x: JURO_CAMPFIRE_ENTRY_POS.x,
      z: JURO_CAMPFIRE_ENTRY_POS.z,
    });
    expect(isWaterAt(JURO_CAMPFIRE_ENTRY_POS.x, JURO_CAMPFIRE_ENTRY_POS.z)).toBe(false);
    expect(
      isInsideObstacle(JURO_CAMPFIRE_ENTRY_POS.x, JURO_CAMPFIRE_ENTRY_POS.z, 0.45)
    ).toBe(false);
  });
});
