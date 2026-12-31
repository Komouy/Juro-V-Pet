import { create } from "zustand";
import { getVisitorDateKey, type VisitorSpec } from "../data/visitorCatalog";
import { sanitizeVisitorTradedDates } from "../domain/validators/saveSanitizers";
import { useGameStore } from "./gameStore";
import { useCookingStore } from "./cookingStore";
import { useValleyOrderStore } from "./valleyOrderStore";
import { useSocialRitualStore } from "./socialRitualStore";
import { resolveVisitorAffinityTier } from "../domain/social/npcDailyEngine";
import { getFishById } from "../engine/fishing/fishCatalog";
import {
  emitFeedback,
  recordActivityProgress,
  recordUnifiedCareAction,
} from "../application/useCases/careUseCases";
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

function pickNextEpicOrLegendaryFishId(): string | null {
  const fish = useGameStore.getState().caughtFish;
  const candidates = Object.entries(fish)
    .filter(([id, e]) => e.count > 0 && isEpicOrLegendaryFish(id))
    .sort(([idA], [idB]) => {
      const fA = getFishById(idA);
      const fB = getFishById(idB);
      const tierA = fA?.rarity === "Epik" ? 0 : 1;
      const tierB = fB?.rarity === "Epik" ? 0 : 1;
      if (tierA !== tierB) return tierA - tierB;
      return (fA?.sellPrice ?? 0) - (fB?.sellPrice ?? 0);
    });
  return candidates[0]?.[0] ?? null;
}

export function peekVisitorOfferItemName(visitor: VisitorSpec): string | null {
  if (visitor.requestKind === "epic_or_legendary_fish") {
    const id = pickNextEpicOrLegendaryFishId();
    return id ? getFishById(id)?.name ?? null : null;
  }
  return useCookingStore.getState().peekLowestValueOwnedDish()?.name ?? null;
}

function consumeOneEpicOrLegendaryFish(): boolean {
  const id = pickNextEpicOrLegendaryFishId();
  if (!id) return false;
  return useGameStore.getState().consumeFish(id);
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

    const currentAffinity = useSocialRitualStore.getState().getVisitorAffinityCount(visitor.id);
    const affinityTier = resolveVisitorAffinityTier(currentAffinity);

    useGameStore.getState().addCrystal("diamond", visitor.rewardDiamonds);
    if (affinityTier.bonusCoins > 0) {
      useGameStore.getState().addCoins(affinityTier.bonusCoins);
    }
    if (affinityTier.bonusValleyPoints > 0) {
      useValleyOrderStore.getState().addValleyPoints(affinityTier.bonusValleyPoints);
    }
    useSocialRitualStore.getState().incrementVisitorAffinity(visitor.id);
    recordActivityProgress("crystal", visitor.rewardDiamonds);

    const nextDates = [...get().tradedDates, tradeKey].slice(-60);
    saveTradedDates(nextDates);
    set({ tradedDates: nextDates });

    soundEffects.playUnlock();
    emitFeedback({
      text:
        affinityTier.bonusCoins > 0
          ? `+${visitor.rewardDiamonds} Berlian · +${affinityTier.bonusCoins} Koin`
          : `+${visitor.rewardDiamonds} Berlian`,
      type: "crystal",
      colorClass: "bg-[#ECFEFF] text-cyan-700",
      iconType: "crystal",
    });
    recordUnifiedCareAction({
      actionType: "interaction",
      fallbackLogType: "interaction",
      description: `Menukar 1 ${visitor.requestLabel.toLowerCase()} dengan ${visitor.name} selaku ${affinityTier.title}.`,
      statChanges: affinityTier.bonusCoins > 0 ? { coins: affinityTier.bonusCoins } : undefined,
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
