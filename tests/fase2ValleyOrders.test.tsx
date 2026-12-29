// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import {
  buildDailyValleyOrders,
  evaluateOrderRequirements,
  getValleyRankInfo,
  sanitizeValleyOrderState,
} from "../src/domain/economy/valleyOrders";
import { fulfillValleyOrder } from "../src/application/useCases/orderUseCases";
import { useValleyOrderStore } from "../src/stores/valleyOrderStore";
import { useFarmStore } from "../src/stores/farmStore";
import { useGameStore } from "../src/stores/gameStore";
import { useCookingStore } from "../src/stores/cookingStore";
import { usePetStore } from "../src/stores/petStore";
import { useJournalStore } from "../src/stores/journalStore";
import { DEFAULT_CRYSTALS } from "../src/data/economyCatalog";
import { JURO_NOTICE_BOARD_ENTRY_POS } from "../src/engine/world/mapTerrain";
import { resolveLandmarkEntryPoint } from "../src/core/controls/controlIntents";
import { ValleyOrdersPanel } from "../src/components/orders/ValleyOrdersPanel";
import { ShopPage } from "../src/pages/ShopPage";
import { CaregiverJournalModal } from "../src/components/journal/CaregiverJournalModal";

vi.mock("../src/engine/audio/soundEffects", () => ({
  soundEffects: new Proxy(
    {},
    {
      get: () => vi.fn(),
    }
  ),
}));

describe("Fase 2: Papan Pesanan Lembah (Satu Loop Ekonomi Terpadu)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    useFarmStore.getState().resetFarm();
    useCookingStore.getState().resetCooking();
    useGameStore.setState({
      coins: 50,
      crystals: { ...DEFAULT_CRYSTALS },
      caughtFish: {},
      logs: [],
    });
    usePetStore.setState({ xp: 0, level: 1 });
    useJournalStore.setState({
      isJournalOpen: false,
      activeTab: "daily",
      openedViaNoticeBoard: false,
    });
    useValleyOrderStore.getState().resetOrders();
  });

  afterEach(() => {
    cleanup();
  });

  it("generates 3 deterministic daily cross-activity orders and evaluates Valley Rank progression", () => {
    const ordersA = buildDailyValleyOrders("2026-12-29");
    const ordersB = buildDailyValleyOrders("2026-12-29");
    expect(ordersA).toHaveLength(3);
    expect(ordersA).toEqual(ordersB);

    const activities = new Set(
      ordersA.flatMap((o) => o.requirements.map((r) => r.activityLabel))
    );
    expect(activities.size).toBeGreaterThanOrEqual(3);

    expect(getValleyRankInfo(0).currentTier.level).toBe(1);
    expect(getValleyRankInfo(80).currentTier.level).toBe(2);
    expect(getValleyRankInfo(650).currentTier.level).toBe(5);
    expect(getValleyRankInfo(650).progressPct).toBe(100);

    const sanitized = sanitizeValleyOrderState({
      dateKey: "2026-12-29",
      orders: [{ id: ordersA[0].id, completed: true }],
      valleyPoints: 45,
      completedOrdersTotal: 1,
    });
    expect(sanitized.orders[0].completed).toBe(true);
    expect(sanitized.valleyPoints).toBe(45);
  });

  it("prevents partial deduction when supplies are incomplete and fulfills order atomically once complete", () => {
    const order = useValleyOrderStore.getState().orders[0];

    // Supply only the first requirement so the order is incomplete
    const first = order.requirements[0];
    if (first.kind === "dish") {
      useCookingStore.setState({ cookedInventory: { [first.itemId]: first.qty } as never });
    } else if (first.kind === "crop") {
      useFarmStore.setState({
        cropInventory: {
          [`${first.itemId}::normal`]: {
            key: `${first.itemId}::normal`,
            seedId: first.itemId as never,
            mutation: "normal",
            count: first.qty,
          },
        },
      });
    } else if (first.kind === "crystal") {
      useGameStore.getState().addCrystal(first.itemId as never, first.qty);
    } else if (first.kind === "fish") {
      useGameStore.setState({
        caughtFish: { [first.itemId]: { count: first.qty, bestWeight: 1.0 } },
      });
    }

    expect(fulfillValleyOrder(order.id)).toBe(false);
    expect(useGameStore.getState().coins).toBe(50);

    // Now supply all remaining requirements
    for (const req of order.requirements) {
      if (req.kind === "dish") {
        useCookingStore.setState({ cookedInventory: { [req.itemId]: req.qty } as never });
      } else if (req.kind === "crop") {
        useFarmStore.setState({
          cropInventory: {
            [`${req.itemId}::normal`]: {
              key: `${req.itemId}::normal`,
              seedId: req.itemId as never,
              mutation: "normal",
              count: req.qty,
            },
          },
        });
      } else if (req.kind === "crystal") {
        useGameStore.getState().addCrystal(req.itemId as never, req.qty);
      } else if (req.kind === "fish") {
        useGameStore.setState({
          caughtFish: { [req.itemId]: { count: req.qty, bestWeight: 1.5 } },
        });
      }
    }

    expect(fulfillValleyOrder(order.id)).toBe(true);
    expect(useGameStore.getState().coins).toBe(50 + order.rewardCoins);
    expect(useGameStore.getState().crystals.diamond).toBe(order.rewardDiamonds);
    expect(useValleyOrderStore.getState().valleyPoints).toBe(order.rewardValleyPoints);
    expect(useValleyOrderStore.getState().completedOrdersTotal).toBe(1);

    // Requirements consumed cleanly & double-claim prevented
    const postEval = evaluateOrderRequirements(order, {
      cropInventory: useFarmStore.getState().cropInventory,
      caughtFish: useGameStore.getState().caughtFish,
      crystals: useGameStore.getState().crystals,
      cookedInventory: useCookingStore.getState().cookedInventory,
    });
    expect(postEval.canComplete).toBe(false);
    expect(fulfillValleyOrder(order.id)).toBe(false);
  });

  it("renders ValleyOrdersPanel and fulfills a ready order inside UI tabs (Journal & Shop)", () => {
    const order = useValleyOrderStore.getState().orders[0];
    for (const req of order.requirements) {
      if (req.kind === "dish") {
        useCookingStore.setState({ cookedInventory: { [req.itemId]: req.qty } as never });
      } else if (req.kind === "crop") {
        useFarmStore.setState({
          cropInventory: {
            [`${req.itemId}::normal`]: {
              key: `${req.itemId}::normal`,
              seedId: req.itemId as never,
              mutation: "normal",
              count: req.qty,
            },
          },
        });
      } else if (req.kind === "crystal") {
        useGameStore.getState().addCrystal(req.itemId as never, req.qty);
      } else if (req.kind === "fish") {
        useGameStore.setState({
          caughtFish: { [req.itemId]: { count: req.qty, bestWeight: 1.5 } },
        });
      }
    }

    render(<ValleyOrdersPanel />);
    expect(screen.getByText(/Perintis Lembah/i)).toBeTruthy();

    const sendBtn = screen.getAllByRole("button", { name: /^Kirim$/i })[0];
    expect((sendBtn as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(sendBtn);

    expect(screen.getByText(/Terkirim/i)).toBeTruthy();
    expect(useValleyOrderStore.getState().valleyPoints).toBe(order.rewardValleyPoints);

    cleanup();

    // Verify Pesanan tab inside CaregiverJournalModal in preview mode (via HUD button) -> locked
    useJournalStore.getState().openJournal("daily", false);
    render(<CaregiverJournalModal isOpen={true} onClose={vi.fn()} />);
    expect(screen.queryByText(/Mode pratinjau/i)).toBeNull();
    expect(screen.queryByRole("button", { name: /Ke Papan/i })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /^Pesanan$/i }));
    expect(screen.queryByRole("button", { name: /^Kirim$/i })).toBeNull();
    expect(screen.queryByText(/Kirim di Papan/i)).toBeNull();

    cleanup();

    // Verify Pesanan tab is not shown inside ShopPage (belongs exclusively to Papan Pengumuman)
    render(
      <MemoryRouter initialEntries={["/shop"]}>
        <ShopPage />
      </MemoryRouter>
    );
    expect(screen.queryByRole("button", { name: /^Pesanan$/i })).toBeNull();
  });

  it("does not show the send action until all order items are available", () => {
    render(<ValleyOrdersPanel />);
    expect(screen.queryByRole("button", { name: /^Kirim$/i })).toBeNull();
  });

  it("resolves notice_board entry point and allows claiming/sending only when opened via Papan Pengumuman", () => {
    const entry = resolveLandmarkEntryPoint("notice_board");
    expect(entry).toEqual({
      x: JURO_NOTICE_BOARD_ENTRY_POS.x,
      z: JURO_NOTICE_BOARD_ENTRY_POS.z,
    });

    // Complete a daily quest so Klaim button would appear
    const quest = useJournalStore.getState().dailyQuests[0];
    useJournalStore.getState().recordProgress(quest.targetType, quest.targetCount, quest.subType);

    // Opened from HUD preview button -> Claim and "Di Papan" pill both omitted
    useJournalStore.getState().openJournal("daily", false);
    render(
      <CaregiverJournalModal
        isOpen={true}
        onClose={useJournalStore.getState().closeJournal}
      />
    );
    expect(screen.queryByRole("button", { name: /^Klaim$/i })).toBeNull();
    expect(screen.queryByText(/Di Papan/i)).toBeNull();
    cleanup();

    // Opened from 3D Papan Pengumuman -> Claim button enabled & Pesanan interactive
    useJournalStore.getState().openJournal("orders", true);
    expect(useJournalStore.getState().isJournalOpen).toBe(true);
    expect(useJournalStore.getState().activeTab).toBe("orders");
    expect(useJournalStore.getState().openedViaNoticeBoard).toBe(true);

    render(
      <CaregiverJournalModal
        isOpen={true}
        onClose={useJournalStore.getState().closeJournal}
      />
    );
    expect(screen.getByText(/Pesanan Lembah/i)).toBeTruthy();
    expect(screen.getByText(/Poin Lembah/i)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /^Harian$/i }));
    expect(screen.getAllByRole("button", { name: /^Klaim$/i }).length).toBeGreaterThan(0);
  });
});
