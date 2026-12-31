import type { StateCreator } from "zustand";
import type { CrystalId } from "../../data/economyCatalog";
import type { WarungLevel } from "../../data/warungUpgradeCatalog";
import type { PangsitShopLevel } from "../../data/pangsitUpgradeCatalog";
import type { MineTile } from "../../engine/mining/mineGenerator";
import { domainEvents } from "../../core/events/domainEvents";

type CoinListener = (amount: number) => void;
const coinListeners = new Set<CoinListener>();

export function emitCoinEarned(amount: number): void {
  if (!Number.isFinite(amount) || amount <= 0) return;
  domainEvents.emit("coin:earned", { amount });
  for (const listener of coinListeners) {
    listener(amount);
  }
}

export function registerCoinListener(listener: CoinListener | null): () => void {
  if (listener === null) {
    coinListeners.clear();
    return () => {};
  }
  coinListeners.add(listener);
  return () => {
    coinListeners.delete(listener);
  };
}

export interface CaughtFishRecord {
  count: number;
  bestWeight: number;
}

export interface ActivityLog {
  id: string;
  type: "feed" | "play" | "sleep" | "clean" | "interaction";
  message: string;
  timestamp: number;
}

export type DigTileResult =
  | { ok: false; reason: "invalid" | "already-dug" | "no-stamina" }
  | { ok: true; outcome: "hit"; tile: MineTile; damage: number }
  | { ok: true; outcome: "empty"; tile: MineTile; damage: number }
  | { ok: true; outcome: "ladder"; tile: MineTile; damage: number }
  | {
      ok: true;
      outcome: "crystal";
      tile: MineTile;
      damage: number;
      crystalId: CrystalId;
      qty: number;
      gotBonus: boolean;
    };

export type ResetFloorResult =
  | { ok: true; floor: number }
  | {
      ok: false;
      reason: "invalid-floor" | "same-floor-unfinished" | "cooldown" | "no-stamina";
      remainingMs?: number;
      cost?: number;
    };

export interface MiningSlice {
  crystals: Record<CrystalId, number>;
  pickaxeLevel: number;
  deepestFloor: number;
  miningStamina: number;
  miningStaminaUpdatedAt: number;
  mineFloor: number;
  mineTiles: MineTile[];
  mineResetCooldownUntil: number;
  addCrystal: (id: CrystalId, amount?: number) => void;
  consumeCrystal: (id: CrystalId, amount?: number) => boolean;
  convertDiamondsToCoins: (diamondCost: number, coinAmount: number) => boolean;
  sellCrystal: (id: CrystalId, amount?: number) => number;
  sellAllCrystals: () => number;
  recordFloorReached: (floor: number) => void;
  syncMiningStamina: (now?: number) => void;
  digMineTile: (tileId: number, now?: number) => DigTileResult;
  descendMineFloor: () => number | null;
  resetMineToFloor: (targetFloor: number, now?: number) => ResetFloorResult;
  upgradePickaxe: () => boolean;
}

export interface FishingSlice {
  caughtFish: Record<string, CaughtFishRecord>;
  addCaughtFish: (fishId: string, weightKg: number) => boolean;
  buyFish: (fishId: string, quantity?: number) => boolean;
  consumeFish: (fishId: string) => boolean;
  sellFish: (fishId: string, amount?: number) => number;
  sellAllFish: () => number;
}

export interface InventorySlice {
  foodInventory: Record<string, number>;
  potionInventory: Record<string, number>;
  pantryInventory: Record<string, number>;
  ownedToys: string[];
  warungLevel: WarungLevel;
  setWarungLevel: (level: number) => void;
  pangsitLevel: PangsitShopLevel;
  setPangsitLevel: (level: number) => void;
  upgradePangsitShop: () => {
    ok: boolean;
    reason?: "max" | "coins";
    newLevel?: PangsitShopLevel;
    cost?: number;
  };
  buyFood: (foodId: string, quantity?: number) => boolean;
  consumeFood: (foodId: string) => boolean;
  buyPantryItem: (pantryId: string, quantity?: number) => boolean;
  consumePantryItem: (pantryId: string, quantity?: number) => boolean;
  buyPotion: (potionId: string) => boolean;
  consumePotion: (potionId: string) => boolean;
  buyToy: (toyId: string) => boolean;
}

export interface WardrobeSlice {
  unlockedSkins: string[];
  activeSkin: string;
  unlockedHats: string[];
  activeHat: string;
  claimedEvolutionRewards: number[];
  unlockSkin: (skinId: string) => boolean;
  equipSkin: (skinId: string) => boolean;
  unlockHat: (hatId: string) => boolean;
  equipHat: (hatId: string) => boolean;
  claimEvolutionReward: (
    stage: 2 | 3,
    currentLevel: number
  ) => { success: boolean; message: string };
}

export interface GameState
  extends MiningSlice,
    FishingSlice,
    InventorySlice,
    WardrobeSlice {
  coins: number;
  logs: ActivityLog[];
  addLog: (type: ActivityLog["type"], message: string) => void;
  addCoins: (amount: number, trackQuest?: boolean) => void;
}

export type GameSliceCreator<T> = StateCreator<GameState, [], [], T>;
