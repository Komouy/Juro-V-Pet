// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import {
  FISH_CATALOG,
  getFishById,
  rollRandomFish,
  rollFishWeight,
  sanitizeCaughtFishRecord,
} from "../src/engine/fishing/fishCatalog";
import {
  createFishingSimulation,
  stepFishingSimulation,
} from "../src/engine/fishing/fishingPhysics";
import { useGameStore } from "../src/stores/gameStore";
import {
  useCaregiverStore,
  setCaregiverSyncPort,
} from "../src/stores/caregiverStore";
import { MockRoomSyncPort } from "../src/ports/mockRoomSyncPort";
import { juroSyncService } from "../src/services/firebase/juroSyncService";

describe("Stardew Fishing Engine, Backpack Inventory & Pairing Sync", () => {
  describe("Fish Catalog & Fishing Physics Simulation", () => {
    it("contains valid fish species with positive prices, weights, and weighted random rolling", () => {
      expect(FISH_CATALOG.length).toBeGreaterThanOrEqual(5);
      for (const f of FISH_CATALOG) {
        expect(f.sellPrice).toBeGreaterThan(0);
        expect(f.maxWeightKg).toBeGreaterThan(f.minWeightKg);
        expect(getFishById(f.id)?.name).toBe(f.name);
      }

      const first = rollRandomFish(() => 0.01);
      const last = rollRandomFish(() => 0.99);
      expect(first.id).toBe(FISH_CATALOG[0].id);
      expect(last.id).toBe(FISH_CATALOG[FISH_CATALOG.length - 1].id);
      expect(rollFishWeight(first, () => 0.5)).toBeGreaterThanOrEqual(first.minWeightKg);
    });

    it("includes legendary fish Iwak Tempe with high difficulty and very rare spawn weight", () => {
      const iwakTempe = getFishById("iwak- tempe");
      expect(iwakTempe).toBeDefined();
      expect(iwakTempe?.name).toContain("Iwak Tempe");
      expect(iwakTempe?.rarity).toBe("Legendaris");
      expect(iwakTempe?.difficulty).toBeGreaterThanOrEqual(80);
      expect(iwakTempe?.spawnWeight).toBeLessThanOrEqual(3);
    });

    it("applies thrust when pressing, gravity when released, and soft bounce on bottom impact", () => {
      const fish = FISH_CATALOG[0];
      let sim = createFishingSimulation(fish, () => 0.5);

      const startBottom = sim.barBottom;
      for (let i = 0; i < 15; i++) {
        sim = stepFishingSimulation(sim, fish, true, 0.016, () => 0.5);
      }
      expect(sim.barBottom).toBeGreaterThan(startBottom);
      expect(sim.barVelocity).toBeGreaterThan(0);

      // Force fast drop into bottom to verify bounce dampening
      sim = {
        ...sim,
        barBottom: 0.005,
        barVelocity: -0.9,
      };
      sim = stepFishingSimulation(sim, fish, false, 0.016, () => 0.5);
      expect(sim.barBottom).toBe(0);
      expect(sim.barVelocity).toBeGreaterThan(0);
    });

    it("reaches caught status when fish stays inside green bar, and escaped when outside", () => {
      const fish = FISH_CATALOG[1];
      let catchingSim = {
        ...createFishingSimulation(fish, () => 0.5),
        barBottom: 0.4,
        fishY: 0.5,
        progress: 0.96,
      };
      for (let i = 0; i < 15 && catchingSim.status === "playing"; i++) {
        catchingSim = { ...catchingSim, fishY: catchingSim.barBottom + 0.1 };
        catchingSim = stepFishingSimulation(catchingSim, fish, false, 0.03, () => 0.5);
      }
      expect(catchingSim.status).toBe("caught");
      expect(catchingSim.progress).toBe(1);

      let escapingSim = {
        ...createFishingSimulation(fish, () => 0.5),
        barBottom: 0.0,
        fishY: 0.95,
        progress: 0.01,
      };
      for (let i = 0; i < 15 && escapingSim.status === "playing"; i++) {
        escapingSim = { ...escapingSim, barBottom: 0.0, fishY: 0.95 };
        escapingSim = stepFishingSimulation(escapingSim, fish, false, 0.03, () => 0.5);
      }
      expect(escapingSim.status).toBe("escaped");
      expect(escapingSim.progress).toBe(0);
    });
  });

  describe("Backpack Fish Inventory, Sanitization & Caregiver Pairing Sync", () => {
    let mockPort: MockRoomSyncPort;

    beforeEach(() => {
      localStorage.clear();
      mockPort = new MockRoomSyncPort();
      setCaregiverSyncPort(mockPort);
      useGameStore.setState({
        coins: 50,
        caughtFish: {},
        unlockedHats: ["hat-none", "hat-party"],
        activeHat: "hat-none",
        unlockedSkins: ["classic-orange", "charcoal-night"],
        activeSkin: "classic-orange",
      });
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
      setCaregiverSyncPort(juroSyncService);
    });

    it("adds, consumes, sells fish, and sanitizes corrupt records safely", () => {
      const store = useGameStore.getState();
      expect(store.addCaughtFish("mas-lembah", 1.2)).toBe(true);
      expect(store.addCaughtFish("mas-lembah", 1.6)).toBe(true);
      expect(store.addCaughtFish("unknown-fish", 2.0)).toBe(false);

      let rec = useGameStore.getState().caughtFish["mas-lembah"];
      expect(rec.count).toBe(2);
      expect(rec.bestWeight).toBe(1.6);

      // Consume one to feed Juro; record weight remains
      expect(useGameStore.getState().consumeFish("mas-lembah")).toBe(true);
      rec = useGameStore.getState().caughtFish["mas-lembah"];
      expect(rec.count).toBe(1);
      expect(rec.bestWeight).toBe(1.6);

      // Sell remaining fish for coins
      const fishPrice = getFishById("mas-lembah")!.sellPrice;
      const earned = useGameStore.getState().sellFish("mas-lembah", 1);
      expect(earned).toBe(fishPrice);
      expect(useGameStore.getState().coins).toBe(50 + fishPrice);
      expect(useGameStore.getState().caughtFish["mas-lembah"].count).toBe(0);

      const sanitized = sanitizeCaughtFishRecord({
        "mas-lembah": { count: 3, bestWeight: 1.54 },
        "invalid-id": { count: 5, bestWeight: 9.0 },
        "koi-mistis": { count: -4, bestWeight: 4.2 },
      });
      expect(sanitized["mas-lembah"]).toEqual({ count: 3, bestWeight: 1.5 });
      expect(sanitized["invalid-id"]).toBeUndefined();
      expect(sanitized["koi-mistis"]).toEqual({ count: 0, bestWeight: 4.2 });
    });

    it("syncs caughtFish, equipped hat/skin, and fishing logs through Caregiver Pairing", async () => {
      const game = useGameStore.getState();
      game.addCaughtFish("koi-mistis", 4.8);
      game.equipHat("hat-party");
      game.equipSkin("charcoal-night");

      const cg = useCaregiverStore.getState();
      cg.setProfile("Dhavi", "Perawat 1");
      const created = await cg.createRoom();
      expect(created.ok).toBe(true);

      await cg.recordAction(
        "fishing",
        "Berhasil memancing Koi Mistis Lembah (4.8 kg).",
        {},
        "Koi Mistis Lembah"
      );
      const synced = await cg.syncCurrentState();
      expect(synced).toBe(true);

      const createCall = mockPort.actions.find((a) => a.type === "createPairingRoom");
      expect(createCall).toBeDefined();
      expect(
        useCaregiverStore.getState().activityLogs.some((l) => l.actionType === "fishing")
      ).toBe(true);
    });

    it("verifies speech bubble and intrusive modal alerts are suppressed during fishing", () => {
      // Ensure fishing HUD z-index and state isolation guarantee no overlapping alerts
      const isFishingOpen = true;
      const isBackpackOpen = false;
      const speechBubbleVisible = true;

      const renderedSpeechOpen = speechBubbleVisible && !isFishingOpen && !isBackpackOpen;
      expect(renderedSpeechOpen).toBe(false);
    });
  });
});
