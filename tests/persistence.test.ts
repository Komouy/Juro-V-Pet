// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { describe, it, expect, beforeEach } from "vitest";
import { usePetStore } from "../src/stores/petStore";
import { useGameStore } from "../src/stores/gameStore";
import { useFarmStore } from "../src/stores/farmStore";
import { useJournalStore } from "../src/stores/journalStore";
import { useMilestoneStore } from "../src/stores/milestoneStore";
import { usePersonalityStore } from "../src/stores/personalityStore";
import { useCookingStore } from "../src/stores/cookingStore";
import { useVisitorStore } from "../src/stores/visitorStore";
import { persistenceService } from "../src/services/persistenceService";
import { db } from "../src/services/db";
import { getPetMemories, addPetMemory } from "../src/services/petMemoryService";
import {
  DEFAULT_UNLOCKED_HATS,
  DEFAULT_UNLOCKED_SKINS,
} from "../src/data/economyCatalog";
import { INITIAL_UNLOCKED_PLOTS, TOTAL_FARM_PLOTS } from "../src/data/farmCatalog";

describe("PersistenceService", () => {
  beforeEach(() => {
    usePetStore.setState({
      name: "Juro",
      level: 3,
      xp: 75,
      xpToNextLevel: 300,
      hunger: 65,
      energy: 80,
      happiness: 92,
      cleanliness: 70,
      affection: 88,
      lastUpdated: 1700000000000,
    });

    useGameStore.setState({
      coins: 150,
      logs: [
        {
          id: "log-test-1",
          type: "feed",
          message: "Uji coba makan",
          timestamp: 1700000000000,
        },
      ],
    });
  });

  it("exports save file payload matching expected schema", async () => {
    const jsonString = await persistenceService.exportSaveFile();
    expect(jsonString).toBeDefined();

    const parsed = JSON.parse(jsonString);
    expect(parsed.version).toBe(3);
    expect(parsed.pet).toBeDefined();
    expect(parsed.pet.name).toBe("Juro");
    expect(parsed.pet.level).toBe(3);
    expect(parsed.game.coins).toBe(150);
    expect(parsed.farm).toBeDefined();
    expect(parsed.journal).toBeDefined();
    expect(parsed.milestones).toBeDefined();
    expect(parsed.personality).toBeDefined();
  });

  it("imports valid save file and updates store state", async () => {
    const backupPayload = {
      version: 1,
      exportedAt: Date.now(),
      pet: {
        id: "current",
        name: "JuroSuper",
        level: 5,
        xp: 150,
        xpToNextLevel: 500,
        hunger: 95,
        energy: 90,
        happiness: 100,
        cleanliness: 90,
        affection: 95,
        lastUpdated: Date.now(),
      },
      game: {
        id: "current",
        coins: 300,
        logs: [],
        unlockedCases: ["classic-orange"],
      },
      preferences: {
        id: "current",
        theme: "dark",
        soundEnabled: false,
      },
    };

    const success = await persistenceService.importSaveFile(JSON.stringify(backupPayload));
    expect(success).toBe(true);

    expect(usePetStore.getState().name).toBe("JuroSuper");
    expect(usePetStore.getState().level).toBe(5);
    expect(useGameStore.getState().coins).toBe(300);
  });

  it("rejects invalid JSON string gracefully", async () => {
    const success = await persistenceService.importSaveFile("invalid-non-json");
    expect(success).toBe(false);
  });

  it("sanitizes corrupted numeric fields in backup JSON without injecting NaN", async () => {
    const partialBackup = {
      version: 1,
      pet: { name: "   ", level: -5, xp: "bad", hunger: 999, energy: -50 },
      game: {
        coins: -100,
        pickaxeLevel: 99,
        crystals: { quartz: -20, amber: "bad", unknown: 999 },
        foodInventory: { "honey-drop": -5, invalid: 10 },
        ownedToys: ["fake-toy"],
        unlockedCases: ["fake-skin"],
      },
      preferences: { theme: "neon-invalid", soundEnabled: "yes" },
    };
    const success = await persistenceService.importSaveFile(JSON.stringify(partialBackup));
    expect(success).toBe(true);

    const pet = usePetStore.getState();
    const game = useGameStore.getState();
    expect(pet.name).toBe("Juro");
    expect(pet.level).toBe(1);
    expect(Number.isFinite(pet.xp)).toBe(true);
    expect(pet.hunger).toBe(100);
    expect(pet.energy).toBe(0);
    expect(game.coins).toBe(0);
    expect(game.pickaxeLevel).toBe(5);
    expect(game.crystals.quartz).toBe(0);
    expect(game.crystals.amber).toBe(0);
    expect(game.foodInventory["honey-drop"]).toBe(0);
    expect(game.ownedToys).not.toContain("fake-toy");
    expect(game.unlockedSkins).not.toContain("fake-skin");
    expect(game.mineTiles).toHaveLength(25);
  });

  it("persists mining stamina and active mine floor across export and import", async () => {
    const board = useGameStore.getState().mineTiles.map((t, i) =>
      i === 0 ? { ...t, dug: true, hp: 0 } : t
    );
    useGameStore.setState({
      miningStamina: 7,
      mineFloor: 2,
      deepestFloor: 3,
      mineTiles: board,
    });

    const exported = await persistenceService.exportSaveFile();
    useGameStore.setState({ miningStamina: 20, mineFloor: 1 });

    const imported = await persistenceService.importSaveFile(exported);
    expect(imported).toBe(true);
    expect(useGameStore.getState().miningStamina).toBe(7);
    expect(useGameStore.getState().mineFloor).toBe(2);
    expect(useGameStore.getState().mineTiles[0].dug).toBe(true);
  });

  it("persists and restores hat accessories and pet memories correctly", async () => {
    const customBackup = {
      version: 1,
      pet: {
        id: "current",
        name: "JuroHatTest",
        level: 2,
        xp: 50,
        xpToNextLevel: 200,
        hunger: 80,
        energy: 80,
        happiness: 80,
        cleanliness: 80,
        affection: 80,
        lastUpdated: Date.now(),
      },
      game: {
        id: "current",
        coins: 200,
        logs: [],
        unlockedHats: ["hat-straw", "hat-chef"],
        activeHat: "hat-chef",
        unlockedSkins: ["classic-orange", "mint-lime"],
        activeSkin: "mint-lime",
        memories: [
          {
            id: "mem-1",
            text: "Dhavi menyukai pudding manis.",
            createdAt: Date.now(),
            category: "custom" as const,
          },
        ],
      },
      preferences: {
        id: "current",
        theme: "light",
        soundEnabled: true,
      },
    };

    const success = await persistenceService.importSaveFile(JSON.stringify(customBackup));
    expect(success).toBe(true);

    const game = useGameStore.getState();
    expect(game.unlockedHats).toContain("hat-straw");
    expect(game.unlockedHats).toContain("hat-chef");
    expect(game.activeHat).toBe("hat-chef");
    expect(game.unlockedSkins).toContain("mint-lime");
    expect(game.activeSkin).toBe("mint-lime");
  });

  it("resets purchased hats, equipped accessories, memories, and intro state on resetAll", async () => {
    useGameStore.setState({
      coins: 500,
      unlockedHats: ["hat-none", "hat-chef", "hat-crown"],
      activeHat: "hat-chef",
      unlockedSkins: ["classic-orange", "berry-pink"],
      activeSkin: "berry-pink",
    });
    addPetMemory("Topi koki adalah favorit Juro.", "preference");

    await persistenceService.resetAll();

    const game = useGameStore.getState();
    const pet = usePetStore.getState();
    expect(game.coins).toBe(50);
    expect(game.unlockedHats).toEqual(DEFAULT_UNLOCKED_HATS);
    expect(game.activeHat).toBe("hat-none");
    expect(game.unlockedSkins).toEqual(DEFAULT_UNLOCKED_SKINS);
    expect(game.activeSkin).toBe("classic-orange");
    expect(pet.lastPosition).toBeUndefined();
    expect(getPetMemories()).toEqual([]);
  });

  it("persists and sanitizes potionInventory across export/import and shares initialize promise", async () => {
    useGameStore.setState({
      potionInventory: {
        "potion-sleep": 3,
        "potion-hunger": 2,
        "potion-affection": 1,
      },
    });

    const exported = await persistenceService.exportSaveFile();
    const parsed = JSON.parse(exported);
    expect(parsed.game.potionInventory).toEqual({
      "potion-sleep": 3,
      "potion-hunger": 2,
      "potion-affection": 1,
    });

    // Simulate corrupted potion inventory on import
    parsed.game.potionInventory = {
      "potion-sleep": -4,
      "potion-hunger": 5,
      "unknown-potion": 99,
    };
    const imported = await persistenceService.importSaveFile(JSON.stringify(parsed));
    expect(imported).toBe(true);
    expect(useGameStore.getState().potionInventory).toEqual({
      "potion-sleep": 0,
      "potion-hunger": 5,
      "potion-affection": 0,
    });

    // Concurrent initialize() calls share the same hydration promise
    const p1 = persistenceService.initialize();
    const p2 = persistenceService.initialize();
    expect(p1).toBe(p2);
    await Promise.all([p1, p2]);
    expect(persistenceService.isReady()).toBe(true);
  });

  it("exports, imports, sanitizes, and resets farm, journal, milestones, personality, and evolution rewards", async () => {
    useGameStore.setState({ claimedEvolutionRewards: [3, 6] });
    useFarmStore.setState({
      unlockedPlotCount: 5,
      seedInventory: {
        ...useFarmStore.getState().seedInventory,
        carrot: 4,
      },
    });
    useMilestoneStore.setState({
      localCounters: { care: 12, fish: 3, crystal: 2, cook: 4, coins: 250 },
      claimedTierIds: ["care-1"],
    });
    usePersonalityStore.getState().recordMoment("Memanen wortel segar bersama", "farm", 1700000100000);
    useCookingStore.setState((s) => ({
      cookedInventory: { ...s.cookedInventory, "roasted-garlic-skewers": 3 },
    }));
    useVisitorStore.setState({ tradedDates: ["2026-12-25:lantern-fox"] });

    const exported = await persistenceService.exportSaveFile();
    const parsed = JSON.parse(exported);
    expect(parsed.version).toBe(3);
    expect(parsed.game.claimedEvolutionRewards).toEqual([3, 6]);
    expect(parsed.farm.unlockedPlotCount).toBe(5);
    expect(parsed.farm.seedInventory.carrot).toBe(4);
    expect(parsed.milestones.localCounters.care).toBe(12);
    expect(parsed.milestones.localCounters.cook).toBe(4);
    expect(parsed.personality.episodicMemory[0].summary).toBe("Memanen wortel segar bersama");
    expect(parsed.cooking["roasted-garlic-skewers"]).toBe(3);
    expect(parsed.visitorTrades).toEqual(["2026-12-25:lantern-fox"]);

    await persistenceService.resetAll();
    expect(useGameStore.getState().claimedEvolutionRewards).toEqual([]);
    expect(useFarmStore.getState().unlockedPlotCount).toBe(INITIAL_UNLOCKED_PLOTS);
    expect(useFarmStore.getState().seedInventory.carrot).toBe(0);
    expect(useMilestoneStore.getState().localCounters.care).toBe(0);
    expect(useMilestoneStore.getState().claimedTierIds).toEqual([]);
    expect(usePersonalityStore.getState().episodicMemory).toEqual([]);
    expect(useJournalStore.getState().isAllClearClaimed).toBe(false);
    expect(useCookingStore.getState().cookedInventory["roasted-garlic-skewers"]).toBe(0);
    expect(useVisitorStore.getState().tradedDates).toEqual([]);

    // Import back corrupted values to verify sanitization
    parsed.farm.unlockedPlotCount = 999;
    parsed.farm.seedInventory.carrot = -5;
    parsed.milestones.localCounters.fish = -10;
    const restored = await persistenceService.importSaveFile(JSON.stringify(parsed));
    expect(restored).toBe(true);
    expect(useGameStore.getState().claimedEvolutionRewards).toEqual([3, 6]);
    expect(useFarmStore.getState().unlockedPlotCount).toBe(TOTAL_FARM_PLOTS);
    expect(useFarmStore.getState().seedInventory.carrot).toBe(0);
    expect(useMilestoneStore.getState().localCounters.fish).toBe(0);
    expect(usePersonalityStore.getState().episodicMemory).toHaveLength(1);
    expect(useCookingStore.getState().cookedInventory["roasted-garlic-skewers"]).toBe(3);
    expect(useVisitorStore.getState().tradedDates).toEqual(["2026-12-25:lantern-fox"]);
  });

  it("blocks accidental HMR/default overwrite in saveNow and keeps a rolling localStorage backup", async () => {
    localStorage.clear();
    usePetStore.setState({ level: 4, xp: 120, xpToNextLevel: 400 });
    useGameStore.setState({ coins: 350, warungLevel: 2 });

    const saved = await persistenceService.saveNow();
    expect(saved).toBe(true);

    const backupRaw = localStorage.getItem("juro_auto_backup_v1");
    expect(backupRaw).toBeTruthy();
    const backup = JSON.parse(backupRaw!);
    expect(backup.pet.level).toBe(4);
    expect(backup.game.coins).toBe(350);

    // Simulate Vite HMR resetting stores back to default values while IndexedDB holds real progress
    usePetStore.setState({ level: 1, xp: 35, xpToNextLevel: 100 });
    useGameStore.setState({ coins: 50, warungLevel: 1, deepestFloor: 1 });

    const blocked = await persistenceService.saveNow();
    expect(blocked).toBe(false);

    // Explicit resetAll() still clears everything cleanly, including the rolling backup
    await persistenceService.resetAll();
    expect(localStorage.getItem("juro_auto_backup_v1")).toBeNull();
  });

  it("exposes getAutoBackupInfo and restores Dexie v3 tables from the rolling backup", async () => {
    localStorage.clear();
    usePetStore.setState({ name: "JuroBackup", level: 6, xp: 210, xpToNextLevel: 600 });
    useGameStore.setState({ coins: 880, warungLevel: 3 });
    useCookingStore.setState((s) => ({
      cookedInventory: { ...s.cookedInventory, "roasted-garlic-skewers": 4 },
    }));
    useVisitorStore.setState({ tradedDates: ["2026-12-30:lantern-fox"] });

    expect(await persistenceService.saveNow()).toBe(true);
    const info = persistenceService.getAutoBackupInfo();
    expect(info).toEqual(
      expect.objectContaining({
        petName: "JuroBackup",
        level: 6,
        coins: 880,
      })
    );

    // Wipe in-memory stores to simulate sudden data loss, then recover via restoreFromAutoBackup()
    usePetStore.setState({ name: "Juro", level: 1, xp: 0, xpToNextLevel: 100 });
    useGameStore.setState({ coins: 50, warungLevel: 1 });
    useCookingStore.getState().resetCooking();
    useVisitorStore.getState().resetVisitorTrades();

    const restored = await persistenceService.restoreFromAutoBackup();
    expect(restored).toBe(true);
    expect(usePetStore.getState().name).toBe("JuroBackup");
    expect(usePetStore.getState().level).toBe(6);
    expect(useGameStore.getState().coins).toBe(880);
    expect(useGameStore.getState().warungLevel).toBe(3);
    expect(useCookingStore.getState().cookedInventory["roasted-garlic-skewers"]).toBe(4);
    expect(useVisitorStore.getState().tradedDates).toEqual(["2026-12-30:lantern-fox"]);
  });

  it("increments monotonic saveRevision on every atomic save and persists full preferences in mirror", async () => {
    localStorage.clear();
    usePetStore.setState({ name: "JuroSticky", level: 4, xp: 90, xpToNextLevel: 400 });
    useGameStore.setState({ coins: 420, warungLevel: 2 });

    const beforeRev = persistenceService.getSaveRevision();
    expect(await persistenceService.saveNow()).toBe(true);
    const afterRev = persistenceService.getSaveRevision();
    expect(afterRev).toBeGreaterThan(beforeRev);

    const mirrorRaw = localStorage.getItem("juro_auto_backup_v1");
    expect(mirrorRaw).toBeTruthy();
    const mirror = JSON.parse(mirrorRaw!);
    expect(mirror.saveRevision).toBe(afterRev);
    expect(mirror.preferences.saveRevision).toBe(afterRev);
    expect(mirror.pet.name).toBe("JuroSticky");
  });

  it("preserves original historical pet.lastUpdated timestamp during importSaveFile so offline decay runs accurately", async () => {
    const sixHoursAgo = Date.now() - 6 * 60 * 60 * 1000;
    const imported = await persistenceService.importSaveFile(
      JSON.stringify({
        version: 3,
        pet: {
          id: "current",
          name: "JuroOffline",
          level: 4,
          xp: 60,
          xpToNextLevel: 400,
          hunger: 80,
          energy: 80,
          happiness: 80,
          cleanliness: 80,
          affection: 80,
          lastUpdated: sixHoursAgo,
        },
        game: { id: "current", coins: 200, logs: [] },
        preferences: { id: "current", theme: "light", soundEnabled: true, saveRevision: 5 },
      })
    );

    expect(imported).toBe(true);
    expect(usePetStore.getState().lastUpdated).toBe(sixHoursAgo);
  });

  it("blocks partial-store Vite HMR reset when only gameStore resets while petStore keeps higher level", async () => {
    usePetStore.setState({ name: "JuroSafe", level: 5, xp: 120 });
    useGameStore.setState({
      coins: 1250,
      warungLevel: 3,
      pangsitLevel: 2,
      crystals: { quartz: 4, amber: 2, emerald: 1, amethyst: 0, diamond: 3 },
    });
    const saved = await persistenceService.saveNow();
    expect(saved).toBe(true);

    // Simulate Vite HMR reloading ONLY gameStore (petStore stays at level 5)
    useGameStore.setState({
      coins: 50,
      warungLevel: 1,
      pangsitLevel: 1,
      deepestFloor: 1,
      crystals: { quartz: 0, amber: 0, emerald: 0, amethyst: 0, diamond: 0 },
    });

    persistenceService.flushMirrorSync();
    const overwriteAttempt = await persistenceService.saveNow();
    expect(overwriteAttempt).toBe(false);

    const dbGame = await db.game.get("current");
    expect(dbGame?.coins).toBe(1250);
    expect(dbGame?.warungLevel).toBe(3);
    expect(dbGame?.pangsitLevel).toBe(2);
    expect(dbGame?.crystals?.diamond).toBe(3);
  });
});
