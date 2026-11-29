import { create } from "zustand";

export type FloatingFeedbackType =
  | "hunger"
  | "energy"
  | "happy"
  | "clean"
  | "xp"
  | "coins"
  | "affection"
  | "crystal"
  | "custom";

export interface FloatingFeedbackItem {
  id: string;
  text: string;
  type: FloatingFeedbackType;
  colorClass: string;
  iconType?: "food" | "happy" | "clean" | "energy" | "xp" | "coin" | "heart" | "crystal" | "bubble";
  x?: number;
  y?: number;
  createdAt: number;
}

interface FloatingFeedbackState {
  items: FloatingFeedbackItem[];
  triggerFeedback: (item: Omit<FloatingFeedbackItem, "id" | "createdAt">) => void;
  removeItem: (id: string) => void;
  clearAll: () => void;
}

export const useFloatingFeedbackStore = create<FloatingFeedbackState>((set) => ({
  items: [],

  triggerFeedback: (item) => {
    const id = `float-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const newItem: FloatingFeedbackItem = {
      ...item,
      id,
      createdAt: Date.now(),
    };

    set((state) => ({
      // Keep at most 6 recent floaters to avoid visual clutter
      items: [...state.items.slice(-5), newItem],
    }));

    // Auto remove after 1.35 seconds
    setTimeout(() => {
      set((state) => ({
        items: state.items.filter((i) => i.id !== id),
      }));
    }, 1350);
  },

  removeItem: (id) =>
    set((state) => ({
      items: state.items.filter((i) => i.id !== id),
    })),

  clearAll: () => set({ items: [] }),
}));
