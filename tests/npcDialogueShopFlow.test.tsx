// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import {
  FLORA_DAILY_DIALOGUES,
  FLORA_QUEST_THANK_YOU_LINES,
  FLORA_SHOP_GREETINGS,
  KOKO_DAILY_NOTES,
  KOKO_QUEST_THANK_YOU_LINES,
  KOKO_SHOP_GREETINGS,
  VISITOR_BARTER_SPEECH,
  VISITOR_COMPLETED_DIALOGUES,
  VISITOR_SHOP_GREETINGS,
} from "../src/data/npcSocialCatalog";
import {
  getRotatingFloraQuest,
  getRotatingKokoQuest,
} from "../src/domain/social/npcDailyEngine";
import {
  createEmptyDailyRitualState,
  mergeSocialRitualStates,
} from "../src/domain/pet/dailyRitualEngine";
import {
  fulfillFloraRotatingQuest,
  fulfillKokoRotatingQuest,
} from "../src/application/useCases/socialRitualUseCases";
import { useSocialRitualStore } from "../src/stores/socialRitualStore";
import { useFarmStore } from "../src/stores/farmStore";
import { useCookingStore } from "../src/stores/cookingStore";
import { useGameStore } from "../src/stores/gameStore";
import { useValleyOrderStore } from "../src/stores/valleyOrderStore";
import { useVisitorStore } from "../src/stores/visitorStore";
import { DEFAULT_CRYSTALS, DEFAULT_FOOD_INVENTORY } from "../src/data/economyCatalog";
import { getLocalDateKey } from "../src/domain/pet/circadianSchedule";
import { NpcShopDialogueOverlay } from "../src/components/social/NpcShopDialogueOverlay";

vi.mock("../src/engine/audio/soundEffects", () => ({
  soundEffects: {
    playClick: vi.fn(),
    playPop: vi.fn(),
    playDismiss: vi.fn(),
    playCash: vi.fn(),
    playUnlock: vi.fn(),
    playWarning: vi.fn(),
    playError: vi.fn(),
  },
}));

describe("Alur Dialog RPG Bibi Flora & Warung Pak Koko + Misi Bergulir Tanpa Batas", () => {
  const today = getLocalDateKey();

  beforeEach(() => {
    localStorage.clear();
    useSocialRitualStore.getState().resetSocialRitual(today);
    useFarmStore.getState().resetFarm();
    useCookingStore.getState().resetCooking();
    useVisitorStore.getState().resetVisitorTrades();
    useValleyOrderStore.getState().resetOrders(today);
    useGameStore.setState({
      coins: 150,
      crystals: { ...DEFAULT_CRYSTALS },
      caughtFish: {},
      foodInventory: { ...DEFAULT_FOOD_INVENTORY },
      warungLevel: 1,
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("menampilkan 3 pilihan (Buka Toko, Mengobrol, Pergi) dan meneruskan aksi dengan benar", () => {
    const onOpenShop = vi.fn();
    const onClose = vi.fn();

    render(
      <NpcShopDialogueOverlay
        npcId="flora"
        onOpenShop={onOpenShop}
        onClose={onClose}
      />
    );

    expect(screen.getByTestId("npc-dialogue-open-shop").textContent).toMatch(/Buka Toko/i);
    expect(screen.getByTestId("npc-dialogue-chat").textContent).toMatch(/Mengobrol/i);
    expect(screen.getByTestId("npc-dialogue-leave").textContent).toMatch(/Pergi/i);

    fireEvent.click(screen.getByTestId("npc-dialogue-open-shop"));
    expect(onOpenShop).toHaveBeenCalledWith("flora");

    fireEvent.click(screen.getByTestId("npc-dialogue-leave"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("memutar misi Bibi Flora tanpa batas di cabang Mengobrol dan menambah poin upgrade", () => {
    const q0 = getRotatingFloraQuest(today, 1, 0);
    const q1 = getRotatingFloraQuest(today, 1, 1);
    expect(q0.id).not.toBe(q1.id);

    // Beri stok untuk 2 misi berturut-turut
    useFarmStore.setState({
      cropInventory: {
        [`${q0.seedId}:normal`]: {
          key: `${q0.seedId}:normal`,
          seedId: q0.seedId,
          mutation: "normal",
          count: q0.qty + 2,
        },
        [`${q1.seedId}:normal`]: {
          key: `${q1.seedId}:normal`,
          seedId: q1.seedId,
          mutation: "normal",
          count: q1.qty + 2,
        },
      },
    });

    render(
      <NpcShopDialogueOverlay npcId="flora" onOpenShop={vi.fn()} onClose={vi.fn()} />
    );
    fireEvent.click(screen.getByTestId("npc-dialogue-chat"));

    // Selesaikan misi pertama lewat tombol Serahkan
    fireEvent.click(screen.getByTestId("npc-quest-fulfill-btn"));
    expect(useSocialRitualStore.getState().getNpcQuestCount("flora")).toBe(1);
    expect(useValleyOrderStore.getState().valleyPoints).toBe(q0.rewardValleyPoints);

    // Misi langsung bergulir ke misi kedua dan bisa langsung diserahkan lagi
    fireEvent.click(screen.getByTestId("npc-quest-fulfill-btn"));
    expect(useSocialRitualStore.getState().getNpcQuestCount("flora")).toBe(2);
    expect(useValleyOrderStore.getState().valleyPoints).toBe(
      q0.rewardValleyPoints + q1.rewardValleyPoints
    );
  });

  it("memutar misi Pak Koko tanpa batas dan menggabungkan progres npcQuestCounts secara monotonik", () => {
    const k0 = getRotatingKokoQuest(today, 0);
    const k1 = getRotatingKokoQuest(today, 1);
    expect(k0.id).not.toBe(k1.id);

    const stockItem = (req: ReturnType<typeof getRotatingKokoQuest>) => {
      if (req.itemKind === "dish") {
        useCookingStore.setState((s) => ({
          cookedInventory: { ...s.cookedInventory, [req.itemId]: req.qty },
        }));
      } else if (req.itemKind === "fish") {
        useGameStore.setState((s) => ({
          caughtFish: { ...s.caughtFish, [req.itemId]: { count: req.qty, bestWeight: 1.2 } },
        }));
      } else {
        useGameStore.setState((s) => ({
          crystals: { ...s.crystals, [req.itemId]: req.qty },
        }));
      }
    };

    stockItem(k0);
    const r0 = fulfillKokoRotatingQuest(today);
    expect(r0.ok).toBe(true);
    expect(useSocialRitualStore.getState().getNpcQuestCount("koko")).toBe(1);

    stockItem(k1);
    const r1 = fulfillKokoRotatingQuest(today);
    expect(r1.ok).toBe(true);
    expect(useSocialRitualStore.getState().getNpcQuestCount("koko")).toBe(2);
    expect(useValleyOrderStore.getState().valleyPoints).toBe(
      k0.rewardValleyPoints + k1.rewardValleyPoints
    );

    // Uji merge monotonik untuk Pairing Zone 2
    const local = {
      ...createEmptyDailyRitualState(today),
      npcQuestCounts: { flora: 3, koko: 1 },
    };
    const remote = {
      ...createEmptyDailyRitualState(today),
      npcQuestCounts: { flora: 1, koko: 5 },
    };
    const merged = mergeSocialRitualStates(local, remote, today);
    expect(merged.changed).toBe(true);
    expect(merged.state.npcQuestCounts).toEqual({ flora: 3, koko: 5 });

    // Juga cek fulfillFloraRotatingQuest gagal aman jika stok kosong
    const fail = fulfillFloraRotatingQuest(today);
    expect(fail.ok).toBe(false);
    expect(fail.reason).toBe("insufficient_items");
  });

  it("menjaga gaya bicara alami Bibi Flora & Pak Koko bebas istilah sistem dan bebas bingkai modal UI", () => {
    const systemTerms = /\b(poin|katalog|restok|renovasimu|level|upgrade|bermutasi)\b/i;

    for (const line of [
      ...FLORA_DAILY_DIALOGUES,
      ...FLORA_SHOP_GREETINGS,
      ...FLORA_QUEST_THANK_YOU_LINES,
    ]) {
      expect(line).not.toMatch(systemTerms);
      expect(line).not.toMatch(/\b(aku|saya)\b/i);
    }

    for (const line of [
      ...KOKO_DAILY_NOTES,
      ...KOKO_SHOP_GREETINGS,
      ...KOKO_QUEST_THANK_YOU_LINES,
    ]) {
      expect(line).not.toMatch(systemTerms);
      expect(line).not.toMatch(/\b(aku|saya)\b/i);
    }

    // Pastikan balon bicara tidak memakai backdrop modal gelap, badge level, atau bar progres
    const { container } = render(
      <NpcShopDialogueOverlay npcId="flora" onOpenShop={vi.fn()} onClose={vi.fn()} />
    );
    const bubble = screen.getByTestId("npc-shop-dialogue");
    expect(bubble.className).not.toContain("fixed inset-0");
    expect(container.querySelector('[aria-label="Progres poin upgrade toko"]')).toBeNull();
    expect(bubble.textContent).not.toMatch(/Lv\.\d+/i);
  });

  it("mendukung balon bicara 3D untuk Rubah Lentera & Pengelana Musim lengkap dengan barter di dalam balon", () => {
    const systemTerms = /\b(poin|katalog|restok|renovasimu|level|upgrade|bermutasi)\b/i;
    for (const line of [
      ...VISITOR_SHOP_GREETINGS["lantern-fox"],
      ...VISITOR_SHOP_GREETINGS["season-traveler"],
      VISITOR_BARTER_SPEECH["lantern-fox"],
      VISITOR_BARTER_SPEECH["season-traveler"],
      VISITOR_COMPLETED_DIALOGUES["lantern-fox"],
      VISITOR_COMPLETED_DIALOGUES["season-traveler"],
    ]) {
      expect(line).not.toMatch(systemTerms);
      expect(line).not.toMatch(/\b(aku|saya)\b/i);
    }

    // 1) Rubah Lentera: barter ikan legendaris -> dapat berlian
    useGameStore.setState({
      caughtFish: { "iwak-tempe": { count: 1, bestWeight: 3.1 } },
    });
    const onOpenFoxShop = vi.fn();
    const { unmount: unmountFox } = render(
      <NpcShopDialogueOverlay
        npcId="lantern-fox"
        onOpenShop={onOpenFoxShop}
        onClose={vi.fn()}
      />
    );
    fireEvent.click(screen.getByTestId("npc-dialogue-open-shop"));
    expect(onOpenFoxShop).toHaveBeenCalledWith("lantern-fox");
    fireEvent.click(screen.getByTestId("npc-dialogue-chat"));
    fireEvent.click(screen.getByTestId("npc-quest-fulfill-btn"));
    expect(useGameStore.getState().crystals.diamond).toBe(3);
    expect(screen.getByText("Selesai")).toBeTruthy();
    unmountFox();

    // 2) Pengelana Musim: barter hidangan -> dapat kristal zamrud (bukan berlian)
    useCookingStore.setState({
      cookedInventory: { "roasted-garlic-skewers": 1 },
    });
    render(
      <NpcShopDialogueOverlay
        npcId="season-traveler"
        onOpenShop={vi.fn()}
        onClose={vi.fn()}
      />
    );
    fireEvent.click(screen.getByTestId("npc-dialogue-chat"));
    fireEvent.click(screen.getByTestId("npc-quest-fulfill-btn"));
    expect(useGameStore.getState().crystals.emerald).toBe(2);
    expect(useGameStore.getState().crystals.diamond).toBe(3);
    expect(screen.getByText("Selesai")).toBeTruthy();
  });
});
