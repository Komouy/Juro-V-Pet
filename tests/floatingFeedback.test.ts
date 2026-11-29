import { describe, it, expect, beforeEach, vi } from "vitest";
import { useFloatingFeedbackStore } from "../src/stores/floatingFeedbackStore";

describe("Floating Feedback Store", () => {
  beforeEach(() => {
    useFloatingFeedbackStore.getState().clearAll();
  });

  it("mencatat item feedback baru ke dalam antrean", () => {
    const store = useFloatingFeedbackStore.getState();
    expect(store.items).toHaveLength(0);

    store.triggerFeedback({
      text: "+25 Koin",
      type: "coins",
      colorClass: "bg-amber-100 text-amber-700",
      iconType: "coin",
    });

    const items = useFloatingFeedbackStore.getState().items;
    expect(items).toHaveLength(1);
    expect(items[0].text).toBe("+25 Koin");
    expect(items[0].type).toBe("coins");
    expect(items[0].iconType).toBe("coin");
    expect(typeof items[0].id).toBe("string");
    expect(typeof items[0].createdAt).toBe("number");
  });

  it("membatasi jumlah item melayang maksimal 6 item agar tidak menutupi layar", () => {
    const store = useFloatingFeedbackStore.getState();
    for (let i = 0; i < 12; i++) {
      store.triggerFeedback({
        text: `+${i} XP`,
        type: "xp",
        colorClass: "bg-sky-100 text-sky-700",
        iconType: "xp",
      });
    }

    const items = useFloatingFeedbackStore.getState().items;
    expect(items).toHaveLength(6);
    // Item terakhir harus yang paling baru
    expect(items[items.length - 1].text).toBe("+11 XP");
  });

  it("menghapus item tertentu dengan removeItem", () => {
    const store = useFloatingFeedbackStore.getState();
    store.triggerFeedback({
      text: "+15 Lapar",
      type: "hunger",
      colorClass: "bg-amber-100 text-amber-800",
      iconType: "food",
    });

    const items = useFloatingFeedbackStore.getState().items;
    const targetId = items[0].id;

    store.removeItem(targetId);
    expect(useFloatingFeedbackStore.getState().items).toHaveLength(0);
  });

  it("membersihkan seluruh antrean dengan clearAll", () => {
    const store = useFloatingFeedbackStore.getState();
    store.triggerFeedback({
      text: "+10 Bahagia",
      type: "happy",
      colorClass: "bg-rose-100",
    });
    store.triggerFeedback({
      text: "+5 Bersih",
      type: "clean",
      colorClass: "bg-sky-100",
    });
    expect(useFloatingFeedbackStore.getState().items).toHaveLength(2);

    store.clearAll();
    expect(useFloatingFeedbackStore.getState().items).toHaveLength(0);
  });

  it("menghapus item secara otomatis setelah durasi timeout", () => {
    vi.useFakeTimers();
    const store = useFloatingFeedbackStore.getState();

    store.triggerFeedback({
      text: "+6 Kasih Sayang",
      type: "affection",
      colorClass: "bg-rose-100 text-rose-700",
      iconType: "heart",
    });

    expect(useFloatingFeedbackStore.getState().items).toHaveLength(1);

    // Majukan waktu melewati durasi auto-remove (1350ms)
    vi.advanceTimersByTime(1400);

    expect(useFloatingFeedbackStore.getState().items).toHaveLength(0);
    vi.useRealTimers();
  });
});
