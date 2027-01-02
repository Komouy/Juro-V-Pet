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
  JURO_TRAMPOLINE_YELLOW_POS,
  JURO_FISHING_PIER_POS,
  JURO_FISHING_PIER_SLOT_1,
  JURO_FISHING_PIER_SLOT_2,
  JURO_SHOP_POS,
  JURO_MINE_POS,
  JURO_SEED_NPC_POS,
  JURO_SEED_NPC_ENTRY_POS,
  JURO_PANGSIT_PORTAL_POS,
  JURO_PANGSIT_PORTAL_ENTRY_POS,
  JURO_VISITOR_FOX_POS,
  JURO_VISITOR_TRAVELER_POS,
  JURO_NOTICE_BOARD_POS,
  JURO_NOTICE_BOARD_ENTRY_POS,
  FARM_PLOT_OFFSETS,
  getFarmPlotWorldPos,
  generateWorldProps,
  isInsideObstacle,
  isWaterAt,
  getTerrainHeightAt,
  pickScenicWaypoint,
} from "../src/engine/world/mapTerrain";
import { SpringOscillator3D } from "../src/engine/physics/SpringOscillator";
import { BehaviorStateMachine } from "../src/engine/behavior/BehaviorStateMachine";
import {
  stepStationaryAndPlayState,
  stepWanderLocomotion,
} from "../src/features/character/navigation/hopMovement";
import { resolveLandmarkSurfaceY } from "../src/features/character/navigation/walkPlanner";
import { buildLandmarkHitboxes } from "../src/components/pet/environment/landmarks/valleyActivitiesBuilder";
import type { WorldBuildContext } from "../src/components/pet/environment/worldBuilderTypes";
import { useValleyOrderStore } from "../src/stores/valleyOrderStore";
import { useMilestoneStore } from "../src/stores/milestoneStore";
import { useGameStore } from "../src/stores/gameStore";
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
        { name: "Fishing Pier", pos: JURO_FISHING_PIER_POS },
        { name: "Fishing Pier Slot 1", pos: JURO_FISHING_PIER_SLOT_1 },
        { name: "Fishing Pier Slot 2", pos: JURO_FISHING_PIER_SLOT_2 },
        { name: "Trampoline", pos: JURO_TRAMPOLINE_POS },
        { name: "Trampoline Yellow", pos: JURO_TRAMPOLINE_YELLOW_POS },
        { name: "Shop", pos: JURO_SHOP_POS },
        { name: "Mine", pos: JURO_MINE_POS },
        { name: "Pangsit Portal Entry", pos: JURO_PANGSIT_PORTAL_ENTRY_POS },
      ];

      expect(Math.hypot(JURO_PANGSIT_PORTAL_POS.x, JURO_PANGSIT_PORTAL_POS.z)).toBeLessThan(
        ISLAND_RADIUS
      );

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

      const yellowTrampolineGround = getTerrainHeightAt(
        JURO_TRAMPOLINE_YELLOW_POS.x,
        JURO_TRAMPOLINE_YELLOW_POS.z
      );
      expect(yellowTrampolineGround).toBeGreaterThanOrEqual(BASE_GROUND_Y - 0.1);
      expect(isWaterAt(JURO_TRAMPOLINE_YELLOW_POS.x, JURO_TRAMPOLINE_YELLOW_POS.z)).toBe(false);
    });

    it("creates aligned raycast hitboxes for both red and yellow mushroom trampolines", () => {
      const rootGroup = new THREE.Group();
      const disposables: Array<{ dispose: () => void }> = [];
      const ctx = {
        rootGroup,
        trackGeo: <T extends THREE.BufferGeometry>(g: T): T => {
          disposables.push(g);
          return g;
        },
        trackMat: <T extends THREE.Material>(m: T): T => {
          disposables.push(m);
          return m;
        },
      } as unknown as WorldBuildContext;

      try {
        const hitboxes = buildLandmarkHitboxes(ctx);
        const redHb = hitboxes.find((h) => h.userData.landmarkId === "trampoline");
        const yellowHb = hitboxes.find((h) => h.userData.landmarkId === "trampoline_yellow");

        expect(redHb).toBeDefined();
        expect(yellowHb).toBeDefined();
        expect(redHb?.position.x).toBeCloseTo(JURO_TRAMPOLINE_POS.x, 3);
        expect(redHb?.position.z).toBeCloseTo(JURO_TRAMPOLINE_POS.z, 3);
        expect(yellowHb?.position.x).toBeCloseTo(JURO_TRAMPOLINE_YELLOW_POS.x, 3);
        expect(yellowHb?.position.z).toBeCloseTo(JURO_TRAMPOLINE_YELLOW_POS.z, 3);
        expect(yellowHb?.position.y).toBeCloseTo(
          getTerrainHeightAt(JURO_TRAMPOLINE_YELLOW_POS.x, JURO_TRAMPOLINE_YELLOW_POS.z) +
            0.36 * JURO_TRAMPOLINE_YELLOW_POS.scale,
          3
        );
      } finally {
        for (const d of disposables) d.dispose();
        rootGroup.clear();
      }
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
      expect(isWaterAt(JURO_PANGSIT_PORTAL_POS.x, JURO_PANGSIT_PORTAL_POS.z)).toBe(false);
      expect(isWaterAt(JURO_PANGSIT_PORTAL_ENTRY_POS.x, JURO_PANGSIT_PORTAL_ENTRY_POS.z)).toBe(
        false
      );
      expect(
        isInsideObstacle(JURO_PANGSIT_PORTAL_ENTRY_POS.x, JURO_PANGSIT_PORTAL_ENTRY_POS.z, 0.35)
      ).toBe(false);

      const { trees } = generateWorldProps();
      for (const tree of trees) {
        expect(Math.hypot(tree.x - JURO_SEED_NPC_POS.x, tree.z - JURO_SEED_NPC_POS.z)).toBeGreaterThanOrEqual(5.0);
        expect(Math.hypot(tree.x - JURO_PANGSIT_PORTAL_POS.x, tree.z - JURO_PANGSIT_PORTAL_POS.z)).toBeGreaterThanOrEqual(4.4);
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

    it("preserves walking heading on arrival and in idle instead of turning back to face the camera", () => {
      const spring = new SpringOscillator3D(new THREE.Vector3(2, 0.85, -2));
      const group = new THREE.Group();
      const walkingYaw = -Math.PI * 0.75;
      group.rotation.y = walkingYaw;

      const fsm = new BehaviorStateMachine("wander");
      fsm.wanderTarget.set(2, 0, -2);

      stepWanderLocomotion({
        t: 1.0,
        delta: 0.016,
        currGroundY: 0,
        restY: 0.85,
        storeState: "wander",
        isSleepy: false,
        motionScale: 1.0,
        currentPetScale: 1.0,
        currentBottomOffset: 0.85,
        fsm,
        spring,
        groupRef: { current: group },
        jumpRef: {
          current: {
            active: false,
            elapsed: 0,
            duration: 0.5,
            startX: 0,
            startY: 0,
            startZ: 0,
            endX: 0,
            endY: 0,
            endZ: 0,
            peakY: 0,
          },
        },
        waypointQueueRef: { current: [] },
        lastFsmWanderRef: { current: new THREE.Vector3(2, 0, -2) },
        myBedSlot: { x: -15, z: 4 },
        isSittingOnBench: false,
        isBouncingOnTrampoline: false,
      });

      expect(group.rotation.y).toBeCloseTo(walkingYaw, 4);

      fsm.transitionTo("idle", true);
      stepStationaryAndPlayState({
        t: 2.0,
        delta: 0.016,
        currGroundY: 0,
        restY: 0.85,
        currentState: "idle",
        isSleepy: false,
        motionScale: 1.0,
        currentBottomOffset: 0.85,
        fsm,
        spring,
        groupRef: { current: group },
        fetchBallRef: {
          current: { stage: "idle", ballX: 0, ballY: 0, ballZ: 0, targetX: 0, targetZ: 0, timer: 0 },
        },
        currentToyBeingPlayed: null,
        myBedSlot: { x: -15, z: 4 },
        isSittingOnBench: false,
        isBouncingOnTrampoline: false,
        isBlowingBubbles: false,
      });

      expect(group.rotation.y).toBeCloseTo(walkingYaw, 4);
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

    it("keeps wide dual fishing pier slots separated and elevated on the deck", () => {
      const slotDist = Math.hypot(
        JURO_FISHING_PIER_SLOT_1.x - JURO_FISHING_PIER_SLOT_2.x,
        JURO_FISHING_PIER_SLOT_1.z - JURO_FISHING_PIER_SLOT_2.z
      );
      expect(slotDist).toBeGreaterThanOrEqual(3.0);

      const groundY1 = getTerrainHeightAt(JURO_FISHING_PIER_SLOT_1.x, JURO_FISHING_PIER_SLOT_1.z);
      const groundY2 = getTerrainHeightAt(JURO_FISHING_PIER_SLOT_2.x, JURO_FISHING_PIER_SLOT_2.z);

      expect(
        resolveLandmarkSurfaceY(
          JURO_FISHING_PIER_SLOT_1.x,
          JURO_FISHING_PIER_SLOT_1.z,
          groundY1,
          "idle",
          false,
          false
        )
      ).toBeCloseTo(JURO_FISHING_PIER_POS.deckY, 3);

      expect(
        resolveLandmarkSurfaceY(
          JURO_FISHING_PIER_SLOT_2.x,
          JURO_FISHING_PIER_SLOT_2.z,
          groundY2,
          "idle",
          false,
          false
        )
      ).toBeCloseTo(JURO_FISHING_PIER_POS.deckY, 3);
    });

    it("syncs shared orders, milestones, potions, and live landmark flags in pairing mode without clobbering personal coins", async () => {
      useValleyOrderStore.getState().resetOrders();
      useMilestoneStore.getState().resetMilestones();
      useGameStore.setState({ coins: 320, activeSkin: "classic", activeHat: "straw_hat" });

      const store = useCaregiverStore.getState();
      store.setProfile("Sinta", "Mama Juro");
      const createRes = await store.createRoom();
      expect(createRes.ok).toBe(true);
      const roomCode = createRes.roomCode!;

      // Simulasikan progres pesanan dan tonggak dari pasangan melalui callback port
      const myId = useCaregiverStore.getState().myProfile!.id;
      const callbacks = mockPort.activeCallbacks.get(`${roomCode}:${myId}`);
      expect(callbacks).toBeDefined();

      const currentOrders = useValleyOrderStore.getState();
      const firstOrderId = currentOrders.orders[0]?.id;
      expect(firstOrderId).toBeTruthy();

      callbacks!.onJuroStateSync({
        name: "Juro",
        level: 4,
        xp: 40,
        hunger: 80,
        energy: 85,
        happiness: 90,
        cleanliness: 88,
        affection: 75,
        currentState: "idle",
        lastUpdated: Date.now(),
        updatedByCaregiverId: "partner-caregiver-1",
        potionInventory: { ramuan_energi: 3 },
        valleyOrders: {
          dateKey: currentOrders.dateKey,
          valleyPoints: 120,
          completedOrdersTotal: 2,
          orders: currentOrders.orders.map((order, idx) =>
            idx === 0 ? { ...order, completed: true } : order
          ),
        },
        claimedMilestoneTiers: ["care_1"],
        unlockedSkins: ["classic", "pink_blossom"],
        unlockedHats: ["straw_hat"],
      });

      expect(useValleyOrderStore.getState().valleyPoints).toBe(120);
      expect(useValleyOrderStore.getState().completedOrdersTotal).toBe(2);
      expect(useValleyOrderStore.getState().orders[0]?.completed).toBe(true);
      expect(useMilestoneStore.getState().claimedTierIds).toContain("care_1");
      expect(useGameStore.getState().coins).toBe(320);
      expect(useGameStore.getState().activeSkin).toBe("classic");
      expect(useGameStore.getState().activeHat).toBe("straw_hat");

      // Pastikan status aktivitas landmark lokal ikut terkirim ke pasangan
      mockPort.actions.length = 0;
      useCaregiverStore.getState().setLocalLandmarkActivity({ isFishing: true });
      await useCaregiverStore.getState().syncMyPetToCloud();

      const lastPetSync = [...mockPort.actions]
        .reverse()
        .find((action) => action.type === "syncMyPet");
      expect(lastPetSync).toBeDefined();
      expect(
        (lastPetSync!.payload as { petState?: { isFishing?: boolean } }).petState?.isFishing
      ).toBe(true);

      useCaregiverStore.getState().disconnectRoom();
      useValleyOrderStore.getState().resetOrders();
      useMilestoneStore.getState().resetMilestones();
    });
  });

  describe("World Juro Landmark Spacing & Farm Plot Clearance", () => {
    it("keeps all farm plots, Notice Board, Bibi Flora, Warung, and Pangsit Portal cleanly spaced and obstacle-free", () => {
      // Farm plots must not be inside water or solid obstacles (fences only surround perimeter)
      for (let i = 0; i < FARM_PLOT_OFFSETS.length; i++) {
        const wp = getFarmPlotWorldPos(i);
        expect(isWaterAt(wp.x, wp.z)).toBe(false);
        expect(isInsideObstacle(wp.x, wp.z, 0.25)).toBe(false);
      }

      // Notice Board entry point must be clear and separated from Bibi Flora kiosk
      expect(isInsideObstacle(JURO_NOTICE_BOARD_ENTRY_POS.x, JURO_NOTICE_BOARD_ENTRY_POS.z, 0.35)).toBe(false);
      expect(
        Math.hypot(
          JURO_SEED_NPC_POS.x - JURO_NOTICE_BOARD_POS.x,
          JURO_SEED_NPC_POS.z - JURO_NOTICE_BOARD_POS.z
        )
      ).toBeGreaterThanOrEqual(2.5);

      // Warung entry point and Pangsit Portal entry point must be well separated
      expect(
        Math.hypot(
          JURO_SHOP_POS.x - JURO_PANGSIT_PORTAL_POS.x,
          JURO_SHOP_POS.z - JURO_PANGSIT_PORTAL_POS.z
        )
      ).toBeGreaterThanOrEqual(10);
    });
  });
});
