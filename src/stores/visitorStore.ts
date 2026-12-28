import { create } from "zustand";
import { getVisitorDateKey, type VisitorSpec } from "../data/visitorCatalog";
import { sanitizeVisitorTradedDates } from "../domain/validators/saveSanitizers";
import { useGameStore } from "./gameStore";
import { useCookingStore } from "./cookingStore";
import { getFishById } from "../engine/fishing/fishCatalog";
import { earnCoins, recordUnifiedCareAction } from "../application/useCases/careUseCases";
import { soundEffects } from "../engine/audio/soundEffects";

const VISITOR_STORAGE_KEY = "juro_visitor_trades_v1";

function loadTradedDates(): string[] {
  if (typeof window === "undefined" || typeof localStorage === "undefined") return [];
  try {
    const raw = localStorage.getItem(VISITOR_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === "string").slice(-60)
      : [];
  } catch {
    return [];
  }
}

function saveTradedDates(dates: string[]): void {
  if (typeof window === "undefined" || typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(VISITOR_STORAGE_KEY, JSON.stringify(dates.slice(-60)));
  } catch {
    // ignore storage errors
  }
}

function isEpicOrLegendaryFish(fishId: string): boolean {
  const fish = getFishById(fishId);
  return fish?.rarity === "Epik" || fish?.rarity === "Legendaris";
}

export function countVisitorOfferItems(visitor: VisitorSpec): number {
  if (visitor.requestKind === "epic_or_legendary_fish") {
    const fish = useGameStore.getState().caughtFish;
    return Object.entries(fish).reduce(
      (sum, [id, entry]) => sum + (isEpicOrLegendaryFish(id) ? entry.count : 0),
      0
    );
  }
  const cooked = useCookingStore.getState().cookedInventory;
  return Object.values(cooked).reduce((sum, qty) => sum + qty, 0);
}

function consumeOneEpicOrLegendaryFish(): boolean {
  const game = useGameStore.getState();
  const nextFish = { ...game.caughtFish };
  const targetEntry = Object.entries(nextFish).find(
    ([id, e]) => e.count > 0 && isEpicOrLegendaryFish(id)
  );
  if (!targetEntry) return false;
  const [id, entry] = targetEntry;
  if (entry.count <= 1) delete nextFish[id];
  else nextFish[id] = { ...entry, count: entry.count - 1 };
  useGameStore.setState({ caughtFish: nextFish });
  return true;
}

function consumeOneDish(): boolean {
  return useCookingStore.getState().consumeAnyDish();
}

function getTradeKey(dateKey: string, visitorId?: string): string {
  return visitorId ? `${dateKey}:${visitorId}` : dateKey;
}

export interface VisitorState {
  tradedDates: string[];
  hasTradedToday: (dateKey?: string, visitorId?: string) => boolean;
  tradeWithVisitor: (visitor: VisitorSpec, dateKey?: string) => boolean;
  hydrateVisitorTrades: (raw: unknown) => void;
  resetVisitorTrades: () => void;
}

export const useVisitorStore = create<VisitorState>((set, get) => ({
  tradedDates: loadTradedDates(),

  hasTradedToday: (dateKey = getVisitorDateKey(), visitorId?: string) =>
    get().tradedDates.includes(getTradeKey(dateKey, visitorId)),

  tradeWithVisitor: (visitor, dateKey = getVisitorDateKey()) => {
    const tradeKey = getTradeKey(dateKey, visitor.id);
    if (get().tradedDates.includes(tradeKey)) return false;
    if (countVisitorOfferItems(visitor) < 1) return false;

    const consumed =
      visitor.requestKind === "epic_or_legendary_fish"
        ? consumeOneEpicOrLegendaryFish()
        : consumeOneDish();
    if (!consumed) return false;

    earnCoins(visitor.rewardCoins, `visitor_trade:${visitor.id}`);
    if (visitor.rewardCrystal) {
      useGameStore.getState().addCrystal(
        visitor.rewardCrystal.id,
        visitor.rewardCrystal.amount
      );
    }

    const nextDates = [...get().tradedDates, tradeKey].slice(-60);
    saveTradedDates(nextDates);
    set({ tradedDates: nextDates });

    soundEffects.playUnlock();
    recordUnifiedCareAction({
      actionType: "interaction",
      fallbackLogType: "interaction",
      description: `Menukar 1 ${visitor.requestLabel.toLowerCase()} dengan ${visitor.name}.`,
    });
    return true;
  },

  hydrateVisitorTrades: (raw) => {
    const clean = sanitizeVisitorTradedDates(raw);
    saveTradedDates(clean);
    set({ tradedDates: clean });
  },

  resetVisitorTrades: () => {
    saveTradedDates([]);
    set({ tradedDates: [] });
  },
}));
