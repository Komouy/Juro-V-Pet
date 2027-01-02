// @vitest-environment jsdom
import "fake-indexeddb/auto";
import React from "react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import {
  getFloraDailyDialogue,
  getFloraDailyRequest,
  getFloraQuestSpeech,
  getKokoDailyNote,
  getKokoDailyRequest,
  getKokoQuestSpeech,
  getVisitorDailyDialogue,
  resolveVisitorAffinityTier,
} from "../src/domain/social/npcDailyEngine";
import {
  computeNextRitualStreak,
  getDailyWishForDate,
  pickRitualReactionSpeech,
} from "../src/domain/pet/dailyRitualEngine";
import {
  fulfillFloraDailyRequest,
  fulfillKokoDailyRequest,
  triggerJuroDailyRitual,
} from "../src/application/useCases/socialRitualUseCases";
import { useSocialRitualStore } from "../src/stores/socialRitualStore";
import { useFarmStore } from "../src/stores/farmStore";
import { useGameStore } from "../src/stores/gameStore";
import { useCookingStore } from "../src/stores/cookingStore";
import { useValleyOrderStore } from "../src/stores/valleyOrderStore";
import { useVisitorStore } from "../src/stores/visitorStore";
import { usePetStore } from "../src/stores/petStore";
import { domainEvents } from "../src/core/events/domainEvents";
import { persistenceService } from "../src/services/persistenceService";
import { VISITOR_CATALOG } from "../src/data/visitorCatalog";
import { DEFAULT_CRYSTALS, DEFAULT_FOOD_INVENTORY } from "../src/data/economyCatalog";
import { getLocalDateKey } from "../src/domain/pet/circadianSchedule";
import { SeedShopModal } from "../src/components/farm/SeedShopModal";
import { ShopPage } from "../src/pages/ShopPage";
import { NpcShopDialogueOverlay } from "../src/components/social/NpcShopDialogueOverlay";
import { VisitorTradeModal } from "../src/components/visitors/VisitorTradeModal";
import { StatBars } from "../src/components/pet/viewport/StatBars";

vi.mock("../src/engine/audio/soundEffects", () => ({
  soundEffects: {
    playClick: vi.fn(),
    playPop: vi.fn(),
    playDismiss: vi.fn(),
    playCash: vi.fn(),
    playError: vi.fn(),
    playUnlock: vi.fn(),
    playLevelUp: vi.fn(),
    playEquip: vi.fn(),
    playTab: vi.fn(),
    playToggle: vi.fn(),
  },
}));

describe("Fase 4: Sosial NPC & Ritme Harian Juro", () => {
  const today = getLocalDateKey();

  beforeEach(() => {
    localStorage.clear();
    useSocialRitualStore.getState().resetSocialRitual(today);
    useFarmStore.getState().resetFarm();
    useCookingStore.getState().resetCooking();
    useVisitorStore.getState().resetVisitorTrades();
    useValleyOrderStore.getState().resetOrders(today);
    useGameStore.setState({
      coins: 100,
      crystals: { ...DEFAULT_CRYSTALS },
      caughtFish: {},
      foodInventory: { ...DEFAULT_FOOD_INVENTORY },
      warungLevel: 1,
    });
    usePetStore.setState({
      level: 3,
      xp: 0,
      xpToNextLevel: 100,
      affection: 50,
      hunger: 70,
      energy: 75,
      happiness: 80,
      cleanliness: 80,
      currentState: "idle",
    });
  });

  afterEach(() => {
    cleanup();
    domainEvents.clear();
    vi.restoreAllMocks();
  });

  it("rotates Bibi Flora dialogue in RPG overlay, keeps SeedShopModal clean, and fulfills daily crop request without X/Y ratios", () => {
    const req = getFloraDailyRequest(today, 1);
    expect(getFloraDailyDialogue(today)).toBe(getFloraDailyDialogue(today));

    const { unmount } = render(<SeedShopModal isOpen={true} onClose={vi.fn()} />);
    expect(screen.queryByRole("button", { name: "Catatan Bibi Flora" })).toBeNull();
    expect(document.body.textContent ?? "").not.toMatch(/\d+\s*\/\s*\d+/);
    unmount();

    // Open in-world 3D speech bubble and choose Mengobrol
    const { unmount: unmountDlg } = render(
      <NpcShopDialogueOverlay npcId="flora" onOpenShop={vi.fn()} onClose={vi.fn()} />
    );
    fireEvent.click(screen.getByTestId("npc-dialogue-chat"));
    expect(screen.getByText(getFloraQuestSpeech(req))).toBeTruthy();
    expect(screen.getByTestId("npc-quest-fulfill-btn").textContent).toBe("-");
    expect(document.body.textContent ?? "").not.toMatch(/\d+\s*\/\s*\d+/);
    unmountDlg();

    // Provide enough harvested crop of the requested seed
    useFarmStore.setState((s) => ({
      cropInventory: {
        ...s.cropInventory,
        [`${req.seedId}:normal`]: {
          key: `${req.seedId}:normal`,
          seedId: req.seedId,
          mutation: "normal",
          count: req.qty,
        },
      },
    }));
    render(<NpcShopDialogueOverlay npcId="flora" onOpenShop={vi.fn()} onClose={vi.fn()} />);
    fireEvent.click(screen.getByTestId("npc-dialogue-chat"));
    expect(screen.getByRole("button", { name: /^Serahkan$/i })).toBeTruthy();
    cleanup();

    const prevBonusSeed = useFarmStore.getState().seedInventory[req.bonusSeedId] ?? 0;
    const res = fulfillFloraDailyRequest(today);
    expect(res.ok).toBe(true);
    expect(res.coinsEarned).toBe(req.rewardCoins);
    expect(res.valleyPointsEarned).toBe(req.rewardValleyPoints);
    expect(useGameStore.getState().coins).toBe(100 + req.rewardCoins);
    expect(useValleyOrderStore.getState().valleyPoints).toBe(req.rewardValleyPoints);
    expect(useFarmStore.getState().seedInventory[req.bonusSeedId]).toBe(
      prevBonusSeed + req.bonusSeedQty
    );

    // Cannot fulfill legacy one-shot daily request twice on the same day
    expect(fulfillFloraDailyRequest(today).ok).toBe(false);
  });

  it("moves Pak Koko quest into RPG dialogue Mengobrol while keeping ShopPage catalog clean", () => {
    const req = getKokoDailyRequest(today);
    if (req.itemKind === "dish") {
      useCookingStore.setState((s) => ({
        cookedInventory: { ...s.cookedInventory, [req.itemId]: 0 },
      }));
    } else if (req.itemKind === "fish") {
      useGameStore.setState((s) => ({
        caughtFish: { ...s.caughtFish, [req.itemId]: { count: 0, bestWeight: 0 } },
      }));
    } else {
      useGameStore.setState((s) => ({
        crystals: { ...s.crystals, [req.itemId]: 0 },
      }));
    }

    const { unmount: unmountShop } = render(
      <MemoryRouter initialEntries={["/shop"]}>
        <ShopPage />
      </MemoryRouter>
    );

    expect(screen.queryByText("Pak Koko · Penjaga Warung")).toBeNull();
    expect(screen.queryByRole("button", { name: /^Pesanan$/i })).toBeNull();
    unmountShop();

    const { rerender } = render(
      <NpcShopDialogueOverlay npcId="koko" onOpenShop={vi.fn()} onClose={vi.fn()} />
    );
    fireEvent.click(screen.getByTestId("npc-dialogue-chat"));
    expect(screen.getByText(getKokoQuestSpeech(req))).toBeTruthy();
    expect(getKokoDailyNote(today)).toBeTruthy();
    expect(screen.getByTestId("npc-quest-fulfill-btn").textContent).toBe("-");

    // Stock the exact requested item
    if (req.itemKind === "dish") {
      useCookingStore.setState((s) => ({
        cookedInventory: { ...s.cookedInventory, [req.itemId]: req.qty },
      }));
    } else if (req.itemKind === "fish") {
      useGameStore.setState({
        caughtFish: { [req.itemId]: { count: req.qty, bestWeight: 1.4 } },
      });
    } else {
      useGameStore.setState((s) => ({
        crystals: { ...s.crystals, [req.itemId]: req.qty },
      }));
    }
    rerender(<NpcShopDialogueOverlay npcId="koko" onOpenShop={vi.fn()} onClose={vi.fn()} />);
    expect(screen.getByRole("button", { name: /^Serahkan$/i })).toBeTruthy();

    const prevFood = useGameStore.getState().foodInventory[req.bonusFoodId] ?? 0;
    const res = fulfillKokoDailyRequest(today);
    expect(res.ok).toBe(true);
    expect(useGameStore.getState().coins).toBe(100 + req.rewardCoins);
    expect(useValleyOrderStore.getState().valleyPoints).toBe(req.rewardValleyPoints);
    expect(useGameStore.getState().foodInventory[req.bonusFoodId]).toBe(
      prevFood + req.bonusFoodQty
    );
  });

  it("displays visitor daily dialogue and affinity tier while granting bonus coins and valley points on trade", () => {
    const fox = VISITOR_CATALOG.find((v) => v.id === "lantern-fox")!;
    expect(resolveVisitorAffinityTier(0).title).toBe("Tamu Baru");
    expect(resolveVisitorAffinityTier(1).title).toBe("Kenalan Lembah");
    expect(resolveVisitorAffinityTier(3).title).toBe("Sahabat Lembah");
    expect(resolveVisitorAffinityTier(6).title).toBe("Mitra Setia");

    useSocialRitualStore.setState((s) => ({
      visitorAffinity: { ...s.visitorAffinity, "lantern-fox": 1 },
    }));

    const { unmount } = render(<VisitorTradeModal visitor={fox} onClose={vi.fn()} />);
    expect(screen.getByText("Kenalan Lembah")).toBeTruthy();
    expect(screen.queryByText(getVisitorDailyDialogue("lantern-fox", today, false))).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Catatan Rubah Lentera" }));
    expect(screen.getByText(getVisitorDailyDialogue("lantern-fox", today, false))).toBeTruthy();
    unmount();

    useGameStore.setState({
      caughtFish: { "iwak-tempe": { count: 1, bestWeight: 3.2 } },
    });

    const ok = useVisitorStore.getState().tradeWithVisitor(fox, today);
    expect(ok).toBe(true);
    expect(useGameStore.getState().crystals.diamond).toBe(fox.rewardDiamonds);
    expect(useGameStore.getState().coins).toBe(120); // 100 base + 20 Kenalan Lembah bonus
    expect(useValleyOrderStore.getState().valleyPoints).toBe(15);
    expect(useSocialRitualStore.getState().getVisitorAffinityCount("lantern-fox")).toBe(2);
  });

  it("tracks Juro daily rituals, wish speech by level, streak, StatBars UI, export/import, and pairing merge", async () => {
    const wish = getDailyWishForDate(today);
    const spokenLines: string[] = [];
    const unsub = domainEvents.on("pet:ritual_speech", ({ text }) => spokenLines.push(text));

    expect(pickRitualReactionSpeech(wish, 2)).toBe(wish.speechEarly);
    expect(pickRitualReactionSpeech(wish, 7)).toBe(wish.speechMid);
    expect(pickRitualReactionSpeech(wish, 12)).toBe(wish.speechMature);
    expect(computeNextRitualStreak(2, "2026-12-28", "2026-12-29")).toBe(3);
    expect(computeNextRitualStreak(4, "2026-12-20", "2026-12-29")).toBe(1);

    // Complete all 3 ritual pillars + today's wish
    triggerJuroDailyRitual("feed", today);
    triggerJuroDailyRitual("bath", today);
    triggerJuroDailyRitual("play", today);
    if (!useSocialRitualStore.getState().wishCompleted) {
      triggerJuroDailyRitual(wish.trigger, today);
    }

    unsub();

    const state = useSocialRitualStore.getState();
    expect(state.completedSteps.sort()).toEqual(["bond", "fresh", "meal"]);
    expect(state.wishCompleted).toBe(true);
    expect(state.ritualStreak).toBe(1);
    expect(spokenLines).toEqual([wish.speechEarly]);
    expect(useGameStore.getState().coins).toBeGreaterThan(100);

    // Verify StatBars popover stays minimal with the 5 stats and zero Ritme Harian / .rotate-45 / X/Y ratios
    const { container } = render(
      <MemoryRouter>
        <StatBars
          name="Juro"
          level={3}
          hunger={80}
          energy={80}
          happiness={80}
          cleanliness={80}
          affection={80}
          currentState="idle"
          showStatDetails={true}
          onToggleStatDetails={vi.fn()}
          onOpenTray={vi.fn()}
        />
      </MemoryRouter>
    );
    expect(screen.queryByText("Ritme Harian")).toBeNull();
    expect(screen.queryByText("Keinginan Juro")).toBeNull();
    expect(screen.queryByText("Senang")).toBeNull();
    expect(screen.getByText("Kenyang")).toBeTruthy();
    expect(screen.getByText("Energi")).toBeTruthy();
    expect(screen.getByText("Bersih")).toBeTruthy();
    expect(screen.getByText("Sayang")).toBeTruthy();
    expect(container.querySelector(".rotate-45")).toBeNull();
    expect(container.textContent ?? "").not.toMatch(/\d+\s*\/\s*\d+/);

    // Verify Pairing monotonic merge
    useSocialRitualStore.getState().mergeRemoteSocialRitual({
      dateKey: today,
      completedSteps: ["meal"],
      wishCompleted: false,
      allStepsBonusGranted: false,
      ritualStreak: 5,
      lastFullRitualDate: today,
      completedNpcRequests: [`${today}:flora`],
      visitorAffinity: { "lantern-fox": 4, "season-traveler": 2 },
    });
    expect(useSocialRitualStore.getState().ritualStreak).toBe(5);
    expect(useSocialRitualStore.getState().completedNpcRequests).toContain(`${today}:flora`);
    expect(useSocialRitualStore.getState().getVisitorAffinityCount("lantern-fox")).toBe(4);

    // Verify export/import roundtrip
    const exported = await persistenceService.exportSaveFile();
    await persistenceService.resetAll();
    expect(useSocialRitualStore.getState().ritualStreak).toBe(0);

    const importedOk = await persistenceService.importSaveFile(exported);
    expect(importedOk).toBe(true);
    expect(useSocialRitualStore.getState().ritualStreak).toBe(5);
    expect(useSocialRitualStore.getState().getVisitorAffinityCount("lantern-fox")).toBe(4);
    expect(useSocialRitualStore.getState().hasCompletedNpcRequest("flora", today)).toBe(true);
  });

  it("exclusively sells stat potions via Pengelana Musim while keeping Rubah Lentera focused on barter", () => {
    useGameStore.setState({ coins: 400, potionInventory: { "potion-sleep": 0, "potion-hunger": 0, "potion-affection": 0 } });
    const fox = VISITOR_CATALOG.find((v) => v.id === "lantern-fox")!;
    const traveler = VISITOR_CATALOG.find((v) => v.id === "season-traveler")!;

    const { unmount: unmountFox } = render(<VisitorTradeModal visitor={fox} onClose={vi.fn()} />);
    expect(screen.queryByRole("button", { name: /Ramuan/i })).toBeNull();
    unmountFox();

    render(<VisitorTradeModal visitor={traveler} onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /Ramuan/i }));
    expect(screen.getByText("Ramuan Tidur")).toBeTruthy();
    expect(screen.getByText("Ramuan Kenyang")).toBeTruthy();
    expect(screen.getByText("Ramuan Kasih Sayang")).toBeTruthy();

    // Buy Ramuan Tidur (240 coins) directly from Pengelana Musim
    fireEvent.click(screen.getByRole("button", { name: "240" }));
    expect(useGameStore.getState().potionInventory["potion-sleep"]).toBe(1);
    expect(useGameStore.getState().coins).toBe(160);
  });
});
