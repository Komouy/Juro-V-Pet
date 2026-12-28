// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import * as THREE from "three";
import {
  BASE_GROUND_Y,
  ISLAND_RADIUS,
  WALKABLE_RADIUS,
  JURO_BED_POS,
  JURO_BENCH_POS,
  JURO_BENCH_SLOT_1,
  JURO_BENCH_SLOT_2,
  JURO_TRAMPOLINE_POS,
  JURO_SHOP_POS,
  JURO_MINE_POS,
  JURO_SEED_NPC_POS,
  JURO_SEED_NPC_ENTRY_POS,
  JURO_VISITOR_FOX_POS,
  JURO_VISITOR_TRAVELER_POS,
  generateWorldProps,
  isInsideObstacle,
  isWaterAt,
  getTerrainHeightAt,
  pickScenicWaypoint,
} from "../src/engine/world/mapTerrain";
import { SpringOscillator3D } from "../src/engine/physics/SpringOscillator";
import { BehaviorStateMachine } from "../src/engine/behavior/BehaviorStateMachine";
import { stepStationaryAndPlayState } from "../src/features/character/navigation/hopMovement";
import { MockRoomSyncPort } from "../src/ports/mockRoomSyncPort";
import {
  useCaregiverStore,
  setCaregiverSyncPort,
  getCaregiverSyncPort,
} from "../src/stores/caregiverStore";
import { juroSyncService } from "../src/services/firebase/juroSyncService";

describe("Spatial Invariants & Architectural Port Verification", () => {
  describe("World & Landmark Spatial Invariants", () => {
    it("ensures all landmark positions are strictly within walkable island boundaries", () => {
      const landmarks = [
        { name: "Bed", pos: JURO_BED_POS },
        { name: "Bench", pos: JURO_BENCH_POS },
        { name: "Bench Slot 1", pos: JURO_BENCH_SLOT_1 },
        { name: "Bench Slot 2", pos: JURO_BENCH_SLOT_2 },
        { name: "Trampoline", pos: JURO_TRAMPOLINE_POS },
        { name: "Shop", pos: JURO_SHOP_POS },
        { name: "Mine", pos: JURO_MINE_POS },
      ];

      for (const lm of landmarks) {
        const distFromCenter = Math.hypot(lm.pos.x, lm.pos.z);
        expect(
          distFromCenter,
          `${lm.name} at (${lm.pos.x}, ${lm.pos.z}) exceeds walkable radius ${WALKABLE_RADIUS}`
        ).toBeLessThanOrEqual(WALKABLE_RADIUS);
        expect(distFromCenter).toBeLessThan(ISLAND_RADIUS);
      }
    });

    it("verifies landmark heights align consistently with terrain elevation", () => {
      const bedGround = getTerrainHeightAt(JURO_BED_POS.x, JURO_BED_POS.z);
      expect(bedGround).toBeGreaterThanOrEqual(1.8);

      const benchGround = getTerrainHeightAt(JURO_BENCH_POS.x, JURO_BENCH_POS.z);
      expect(benchGround).toBeGreaterThanOrEqual(BASE_GROUND_Y - 0.1);

      const trampolineGround = getTerrainHeightAt(JURO_TRAMPOLINE_POS.x, JURO_TRAMPOLINE_POS.z);
      expect(trampolineGround).toBeGreaterThanOrEqual(BASE_GROUND_Y - 0.1);
    });

    it("ensures scenic wander waypoints never spawn inside solid obstacles", () => {
      for (let i = 0; i < 20; i++) {
        const wp = pickScenicWaypoint();
        expect(Math.hypot(wp.x, wp.z)).toBeLessThanOrEqual(WALKABLE_RADIUS);

        // A scenic wander target should not land directly inside non-passable obstacles
        const insideSolidObstacle = isInsideObstacle(wp.x, wp.z, 0.35, false);
        expect(insideSolidObstacle).toBe(false);
      }
    });

    it("keeps Bibi Flora front entry path and valley visitors clear of obstacles and clipping trees", () => {
      expect(Math.hypot(JURO_SEED_NPC_ENTRY_POS.x, JURO_SEED_NPC_ENTRY_POS.z)).toBeLessThanOrEqual(
        WALKABLE_RADIUS
      );
      expect(isWaterAt(JURO_SEED_NPC_ENTRY_POS.x, JURO_SEED_NPC_ENTRY_POS.z)).toBe(false);
      expect(isInsideObstacle(JURO_SEED_NPC_ENTRY_POS.x, JURO_SEED_NPC_ENTRY_POS.z, 0.35)).toBe(
        false
      );

      const { trees } = generateWorldProps();
      for (const tree of trees) {
        expect(Math.hypot(tree.x - JURO_SEED_NPC_POS.x, tree.z - JURO_SEED_NPC_POS.z)).toBeGreaterThanOrEqual(5.0);
        expect(Math.hypot(tree.x - JURO_VISITOR_FOX_POS.x, tree.z - JURO_VISITOR_FOX_POS.z)).toBeGreaterThanOrEqual(2.5);
        expect(Math.hypot(tree.x - JURO_VISITOR_TRAVELER_POS.x, tree.z - JURO_VISITOR_TRAVELER_POS.z)).toBeGreaterThanOrEqual(2.5);
      }
    });

    it("drives lively vertical bouncing and squash-and-stretch on mushroom trampoline even in happy state", () => {
      const spring = new SpringOscillator3D({
        position: new THREE.Vector3(JURO_TRAMPOLINE_POS.x, JURO_TRAMPOLINE_POS.surfaceY + 0.85, JURO_TRAMPOLINE_POS.z),
      });
      const group = new THREE.Group();
      const fsm = new BehaviorStateMachine();

      // Test airborne phase (e.g. t = 0.23 where sin(t * 6.8) > 0)
      const airScale = stepStationaryAndPlayState({
        t: 0.23,
        delta: 0.016,
        currGroundY: 0,
        restY: 0.85,
        currentState: "happy",
        isSleepy: false,
        motionScale: 1.0,
        currentBottomOffset: 0.85,
        fsm,
        spring,
        groupRef: { current: group },
        fetchBallRef: { current: { stage: "idle", ballX: 0, ballY: 0, ballZ: 0, targetX: 0, targetZ: 0, timer: 0 } },
        currentToyBeingPlayed: null,
        myBedSlot: { x: -15, z: 4 },
        myBenchSlot: null,
        isSittingOnBench: false,
        isBouncingOnTrampoline: true,
        isBlowingBubbles: false,
      });

      expect(airScale.y).toBeGreaterThan(1.0); // Stretched vertically in the air
      expect(airScale.x).toBeLessThan(1.0); // Slimmed horizontally
      expect(spring.position.y).toBeGreaterThan(JURO_TRAMPOLINE_POS.surfaceY + 0.85); // High above surface

      // Test impact & squash phase (e.g. t = 0.70 where sin(t * 6.8) < 0)
      const impactScale = stepStationaryAndPlayState({
        t: 0.70,
        delta: 0.016,
        currGroundY: 0,
        restY: 0.85,
        currentState: "happy",
        isSleepy: false,
        motionScale: 1.0,
        currentBottomOffset: 0.85,
        fsm,
        spring,
        groupRef: { current: group },
        fetchBallRef: { current: { stage: "idle", ballX: 0, ballY: 0, ballZ: 0, targetX: 0, targetZ: 0, timer: 0 } },
        currentToyBeingPlayed: null,
        myBedSlot: { x: -15, z: 4 },
        myBenchSlot: null,
        isSittingOnBench: false,
        isBouncingOnTrampoline: true,
        isBlowingBubbles: false,
      });

      expect(impactScale.y).toBeLessThan(1.0); // Squashed vertically on impact
      expect(impactScale.x).toBeGreaterThan(1.0); // Spread out horizontally
      expect(spring.position.x).toBeCloseTo(JURO_TRAMPOLINE_POS.x, 3);
      expect(spring.position.z).toBeCloseTo(JURO_TRAMPOLINE_POS.z, 3);
    });
  });

  describe("Hexagonal IRoomSyncPort Decoupled Injection", () => {
    let mockPort: MockRoomSyncPort;

    beforeEach(() => {
      localStorage.clear();
      mockPort = new MockRoomSyncPort();
      setCaregiverSyncPort(mockPort);
      useCaregiverStore.setState({
        myProfile: null,
        partnerProfile: null,
        activityLogs: [],
        activeRoomCode: null,
        hasRegisteredName: false,
        pairingStatus: "idle",
        errorMessage: null,
      });
    });

    afterEach(() => {
      // Restore default service
      setCaregiverSyncPort(juroSyncService);
    });

    it("allows replacing sync port with MockRoomSyncPort seamlessly", () => {
      expect(getCaregiverSyncPort()).toBe(mockPort);
    });

    it("creates a pairing room using the injected mock port without contacting Firebase", async () => {
      const store = useCaregiverStore.getState();
      store.setProfile("Budi", "Ayah Juro");

      const res = await store.createRoom();
      expect(res.ok).toBe(true);
      expect(res.roomCode).toMatch(/^JURO-\d{4}$/);

      const state = useCaregiverStore.getState();
      expect(state.activeRoomCode).toBe(res.roomCode);
      expect(state.pairingStatus).toBe("paired");

      // Verify mock recorded the action
      expect(mockPort.actions.some((a) => a.type === "createPairingRoom")).toBe(true);
    });

    it("joins an existing room through the mock port and subscribes to events", async () => {
      const store = useCaregiverStore.getState();
      store.setProfile("Siti", "Ibu Juro");

      // Host creates room first
      const hostPort = mockPort;
      const hostRes = await hostPort.createPairingRoom(
        { id: "host-1", name: "Host", roleTitle: "Pengasuh 1" },
        { name: "Juro", level: 1, hunger: 100 } as any
      );
      expect(hostRes.ok).toBe(true);

      // Siti joins
      const joinRes = await store.joinRoom(hostRes.roomCode!);
      expect(joinRes.ok).toBe(true);

      const state = useCaregiverStore.getState();
      expect(state.activeRoomCode).toBe(hostRes.roomCode);
      expect(state.partnerProfile?.name).toBe("Host");
      expect(mockPort.actions.some((a) => a.type === "joinPairingRoom")).toBe(true);
    });

    it("records care actions via the port and dispatches to mock store", async () => {
      const store = useCaregiverStore.getState();
      store.setProfile("Andi", "Kakak Juro");

      const createRes = await store.createRoom();
      expect(createRes.ok).toBe(true);

      await store.recordAction(
        "feed",
        "Andi memberi Juro Madu Hangat",
        { hunger: 20 },
        "Madu Hangat"
      );

      expect(mockPort.actions.some((a) => a.type === "pushCareAction")).toBe(true);
      expect(useCaregiverStore.getState().activityLogs.length).toBeGreaterThanOrEqual(1);
    });
  });
});
