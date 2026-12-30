// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from "vitest";
import { VISITOR_CATALOG } from "../src/data/visitorCatalog";
import { useVisitorStore } from "../src/stores/visitorStore";
import { useCookingStore } from "../src/stores/cookingStore";
import { useGameStore } from "../src/stores/gameStore";
import { useCaregiverStore } from "../src/stores/caregiverStore";
import {
  MAX_ACTION_DESCRIPTION_LENGTH,
  MAX_AVATAR_DATA_URL_LENGTH,
  sanitizeActionDescription,
  sanitizeAvatarDataUrl,
} from "../src/domain/validators/pairingValidators";
import {
  sanitizeCookedInventory,
  sanitizeVisitorTradedDates,
} from "../src/domain/validators/saveSanitizers";
import {
  MAX_CHAT_TEXT_LENGTH,
  MAX_MEMORY_TEXT_LENGTH,
  addChatMessage,
  addPetMemory,
  clearChatHistory,
  clearPetMemories,
  getChatHistory,
  getPetMemories,
} from "../src/services/petMemoryService";

describe("Validation & Persistence Hardening", () => {
  beforeEach(() => {
    localStorage.clear();
    useVisitorStore.getState().resetVisitorTrades();
    useCookingStore.getState().resetCooking();
    useCaregiverStore.getState().resetProfile();
    clearChatHistory();
    clearPetMemories();
    useGameStore.setState({
      coins: 50,
      caughtFish: {},
      crystals: { quartz: 0, amber: 0, emerald: 0, amethyst: 0 },
    });
  });

  it("persists decremented cooked inventory to localStorage after Pengelana Musim trade", () => {
    useCookingStore.getState().hydrateCooking({ "roasted-garlic-skewers": 2 });
    const traveler = VISITOR_CATALOG.find((v) => v.id === "season-traveler")!;
    expect(traveler).toBeDefined();

    const ok = useVisitorStore.getState().tradeWithVisitor(traveler, "2026-12-25");
    expect(ok).toBe(true);
    expect(useCookingStore.getState().cookedInventory["roasted-garlic-skewers"]).toBe(1);

    const persistedRaw = localStorage.getItem("juro_cooked_dishes_v1");
    expect(persistedRaw).toBeTruthy();
    const persisted = JSON.parse(persistedRaw!) as Record<string, number>;
    expect(persisted["roasted-garlic-skewers"]).toBe(1);
  });

  it("retains up to 60 visitor trade keys in localStorage", () => {
    const dates = Array.from({ length: 65 }, (_, i) => {
      const day = String((i % 28) + 1).padStart(2, "0");
      const month = String(Math.floor(i / 28) + 1).padStart(2, "0");
      return `2026-${month}-${day}:lantern-fox`;
    });
    useVisitorStore.getState().hydrateVisitorTrades(dates);
    const persisted = JSON.parse(localStorage.getItem("juro_visitor_trades_v1")!) as string[];
    expect(persisted.length).toBe(60);
  });

  it("consumes common fish before Epic or Legendary fish when cooking grilled-river-fish", () => {
    useGameStore.setState({
      caughtFish: {
        "iwak-tempe": { count: 1, bestWeight: 4.2 },
        "mas-lembah": { count: 1, bestWeight: 1.1 },
      },
    });

    const cooked = useCookingStore.getState().cookRecipe("grilled-river-fish");
    expect(cooked).toBe(true);

    const remainingFish = useGameStore.getState().caughtFish;
    expect(remainingFish["mas-lembah"]?.count).toBe(0);
    expect(remainingFish["mas-lembah"]?.bestWeight).toBe(1.1);
    expect(remainingFish["iwak-tempe"]?.count).toBe(1);
  });

  it("clamps caregiver action descriptions below Firebase RTDB 320-char limit", async () => {
    useCaregiverStore.getState().setProfile("Sari", "Perawat Utama");
    expect(sanitizeActionDescription("  Halo\n\tJuro  ")).toBe("Halo Juro");

    const longMessage = "a".repeat(500);
    expect(sanitizeActionDescription(longMessage).length).toBe(MAX_ACTION_DESCRIPTION_LENGTH);

    await useCaregiverStore.getState().recordAction("message", longMessage);
    const latestLog = useCaregiverStore.getState().activityLogs[0];
    expect(latestLog).toBeDefined();
    expect(latestLog.description.length).toBe(MAX_ACTION_DESCRIPTION_LENGTH);
  });

  it("validates avatar data URLs and preserves existing valid avatar on invalid input", () => {
    useCaregiverStore.getState().setProfile("Budi");
    const validDataUrl = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/";

    expect(sanitizeAvatarDataUrl(validDataUrl)).toBe(validDataUrl);
    expect(sanitizeAvatarDataUrl("javascript:alert(1)")).toBeNull();
    expect(sanitizeAvatarDataUrl("https://example.com/avatar.png")).toBeNull();
    expect(
      sanitizeAvatarDataUrl(`data:image/png;base64,${"A".repeat(MAX_AVATAR_DATA_URL_LENGTH + 10)}`)
    ).toBeNull();

    useCaregiverStore.getState().setAvatarDataUrl(validDataUrl);
    expect(useCaregiverStore.getState().myProfile?.avatarDataUrl).toBe(validDataUrl);

    useCaregiverStore.getState().setAvatarDataUrl("https://evil.example/a.png");
    expect(useCaregiverStore.getState().myProfile?.avatarDataUrl).toBe(validDataUrl);

    useCaregiverStore.getState().setAvatarDataUrl(null);
    expect(useCaregiverStore.getState().myProfile?.avatarDataUrl).toBeNull();
  });

  it("handles corrupted petMemoryService storage safely and clamps oversized entries", () => {
    localStorage.setItem("juro_chat_history_v1", '{"corrupted":true}');
    localStorage.setItem("juro_memories_v1", "12345");

    expect(getChatHistory()).toEqual([]);
    expect(getPetMemories()).toEqual([]);

    const longChat = addChatMessage("user", "x".repeat(400));
    expect(longChat.text.length).toBe(MAX_CHAT_TEXT_LENGTH);

    const longMem = addPetMemory("y".repeat(300), "custom");
    expect(longMem).not.toBeNull();
    expect(longMem!.text.length).toBe(MAX_MEMORY_TEXT_LENGTH);
  });

  it("sanitizes cooked inventory and visitor trade dates against NaN, negatives, and bad keys", () => {
    const cleanCooked = sanitizeCookedInventory({
      "roasted-garlic-skewers": -5,
      "roasted-carrot": Number.NaN,
      "grilled-river-fish": 3.8,
      "unknown-dish": 99,
    });
    expect(cleanCooked["roasted-garlic-skewers"]).toBe(0);
    expect(cleanCooked["roasted-carrot"]).toBe(0);
    expect(cleanCooked["grilled-river-fish"]).toBe(4);
    expect("unknown-dish" in cleanCooked).toBe(false);

    const cleanDates = sanitizeVisitorTradedDates([
      "2026-12-25:lantern-fox",
      "2026-12-25:lantern-fox",
      "invalid-date",
      123,
      "2026-12-26",
    ]);
    expect(cleanDates).toEqual(["2026-12-25:lantern-fox", "2026-12-26"]);
  });
});
