import { create } from "zustand";
import {
  CRYSTAL_CATALOG,
  DEFAULT_CRYSTALS,
  DEFAULT_FOOD_INVENTORY,
  DEFAULT_OWNED_TOYS,
  DEFAULT_POTION_INVENTORY,
  DEFAULT_UNLOCKED_HATS,
  DEFAULT_UNLOCKED_SKINS,
  HAT_CATALOG,
  PICKAXE_TIERS,
  SHOP_FOODS,
  SHOP_TOYS,
  SKIN_CATALOG,
  getCrystalById,
  getPickaxeTier,
  getPotionById,
  type CrystalId,
} from "../data/economyCatalog";
import {
  MAX_MINING_STAMINA,
  MINE_RESET_COOLDOWN_MS,
  MINE_RESET_COST,
  MIN_TILES_DUG_TO_REROLL_SAME_FLOOR,
  STAMINA_REGEN_MS,
  generateMineFloor,
  type MineTile,
} from "../engine/mining/mineGenerator";
import { getFishById } from "../engine/fishing/fishCatalog";
import {
  canAfford,
  parseStrictPositiveInt,
  toPositiveInt,
} from "../domain/validators/economyValidators";

type CoinListener = (amount: number) => void;
const coinListeners = new Set<CoinListener>();

function emitCoinEarned(amount: number): void {
  if (!Number.isFinite(amount) || amount <= 0) return;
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

interface GameState {
  coins: number;
  logs: ActivityLog[];
  crystals: Record<CrystalId, number>;
  caughtFish: Record<string, CaughtFishRecord>;
  foodInventory: Record<string, number>;
  potionInventory: Record<string, number>;
  ownedToys: string[];
  unlockedSkins: string[];
  activeSkin: string;
  unlockedHats: string[];
  activeHat: string;
  pickaxeLevel: number;
  deepestFloor: number;
  claimedEvolutionRewards: number[];

  // Persisted Mining State (anti-refresh / anti-reset-spam)
  miningStamina: number;
  miningStaminaUpdatedAt: number;
  mineFloor: number;
  mineTiles: MineTile[];
  mineResetCooldownUntil: number;

  // Core actions
  addLog: (type: ActivityLog["type"], message: string) => void;
  addCoins: (amount: number, trackQuest?: boolean) => void;

  // Mining & Crystal Market actions
  addCrystal: (id: CrystalId, amount?: number) => void;
  sellCrystal: (id: CrystalId, amount?: number) => number;
  sellAllCrystals: () => number;
  recordFloorReached: (floor: number) => void;
  syncMiningStamina: (now?: number) => void;
  digMineTile: (tileId: number, now?: number) => DigTileResult;
  descendMineFloor: () => number | null;
  resetMineToFloor: (targetFloor: number, now?: number) => ResetFloorResult;

  // Fishing & Fish Inventory actions
  addCaughtFish: (fishId: string, weightKg: number) => boolean;
  consumeFish: (fishId: string) => boolean;
  sellFish: (fishId: string, amount?: number) => number;
  sellAllFish: () => number;

  // Shop & Inventory actions
  buyFood: (foodId: string, quantity?: number) => boolean;
  consumeFood: (foodId: string) => boolean;
  buyPotion: (potionId: string) => boolean;
  consumePotion: (potionId: string) => boolean;
  buyToy: (toyId: string) => boolean;
  upgradePickaxe: () => boolean;

  // Collection Skins & Hats actions
  unlockSkin: (skinId: string) => boolean;
  equipSkin: (skinId: string) => boolean;
  unlockHat: (hatId: string) => boolean;
  equipHat: (hatId: string) => boolean;
  claimEvolutionReward: (
    stage: 2 | 3,
    currentLevel: number
  ) => { success: boolean; message: string };
}

export const useGameStore = create<GameState>((set, get) => ({
  coins: 50,
  logs: [
    {
      id: "log-1",
      type: "interaction",
      message: "Juro baru saja bangun dan menyapa Anda dengan riang.",
      timestamp: Date.now() - 1000 * 60 * 5,
    },
  ],
  crystals: { ...DEFAULT_CRYSTALS },
  caughtFish: {},
  foodInventory: { ...DEFAULT_FOOD_INVENTORY },
  potionInventory: { ...DEFAULT_POTION_INVENTORY },
  ownedToys: [...DEFAULT_OWNED_TOYS],
  unlockedSkins: [...DEFAULT_UNLOCKED_SKINS],
  activeSkin: "classic-orange",
  unlockedHats: [...DEFAULT_UNLOCKED_HATS],
  activeHat: "hat-none",
  pickaxeLevel: 1,
  deepestFloor: 1,
  claimedEvolutionRewards: [],
  miningStamina: MAX_MINING_STAMINA,
  miningStaminaUpdatedAt: Date.now(),
  mineFloor: 1,
  mineTiles: generateMineFloor(1),
  mineResetCooldownUntil: 0,

  addLog: (type, message) =>
    set((s) => ({
      logs: [
        {
          id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          type,
          message,
          timestamp: Date.now(),
        },
        ...s.logs.slice(0, 19),
      ],
    })),

  addCoins: (amount, trackQuest = true) => {
    if (!Number.isFinite(amount) || amount === 0) return;
    set((s) => ({ coins: Math.max(0, s.coins + amount) }));
    if (trackQuest && amount > 0) {
      emitCoinEarned(amount);
    }
  },

  addCrystal: (id, amount = 1) => {
    const qty = parseStrictPositiveInt(amount);
    if (qty === null) return;
    if (!CRYSTAL_CATALOG.some((c) => c.id === id)) return;
    set((s) => ({
      crystals: {
        ...s.crystals,
        [id]: (s.crystals[id] ?? 0) + qty,
      },
    }));
  },

  sellCrystal: (id, amount = 1) => {
    const requested = toPositiveInt(amount);
    if (requested <= 0) return 0;

    const state = get();
    const owned = state.crystals[id] ?? 0;
    const sellQty = Math.min(owned, requested);
    if (sellQty <= 0) return 0;

    const crystal = getCrystalById(id);
    const earned = sellQty * crystal.sellPrice;

    set((s) => ({
      coins: s.coins + earned,
      crystals: {
        ...s.crystals,
        [id]: Math.max(0, (s.crystals[id] ?? 0) - sellQty),
      },
    }));

    emitCoinEarned(earned);
    return earned;
  },

  sellAllCrystals: () => {
    const state = get();
    let totalEarned = 0;

    for (const c of CRYSTAL_CATALOG) {
      const qty = state.crystals[c.id] ?? 0;
      totalEarned += qty * c.sellPrice;
    }

    if (totalEarned <= 0) return 0;

    set((s) => ({
      coins: s.coins + totalEarned,
      crystals: { ...DEFAULT_CRYSTALS },
    }));

    emitCoinEarned(totalEarned);
    return totalEarned;
  },

  recordFloorReached: (floor) =>
    set((s) => ({
      deepestFloor: Math.max(s.deepestFloor, floor),
    })),

  syncMiningStamina: (now = Date.now()) => {
    const state = get();
    if (state.miningStamina >= MAX_MINING_STAMINA) {
      if (state.miningStamina > MAX_MINING_STAMINA || state.miningStaminaUpdatedAt > now) {
        set({
          miningStamina: MAX_MINING_STAMINA,
          miningStaminaUpdatedAt: now,
        });
      }
      return;
    }

    // Guard against system clock shifting backwards
    if (state.miningStaminaUpdatedAt > now) {
      set({ miningStaminaUpdatedAt: now });
      return;
    }

    const elapsed = now - state.miningStaminaUpdatedAt;
    const gained = Math.floor(elapsed / STAMINA_REGEN_MS);
    if (gained <= 0) return;

    const nextStamina = Math.min(MAX_MINING_STAMINA, state.miningStamina + gained);
    const nextUpdatedAt =
      nextStamina >= MAX_MINING_STAMINA
        ? now
        : state.miningStaminaUpdatedAt + gained * STAMINA_REGEN_MS;

    set({
      miningStamina: nextStamina,
      miningStaminaUpdatedAt: nextUpdatedAt,
    });
  },

  digMineTile: (tileId, now = Date.now()) => {
    // Always sync time-based regeneration first
    get().syncMiningStamina(now);
    const state = get();
    const tile = state.mineTiles[tileId];
    if (!tile) return { ok: false, reason: "invalid" };
    if (tile.dug) return { ok: false, reason: "already-dug" };
    if (state.miningStamina < 1) return { ok: false, reason: "no-stamina" };

    const pickaxe = getPickaxeTier(state.pickaxeLevel);
    const nextHp = Math.max(0, tile.hp - pickaxe.power);
    const broken = nextHp === 0;

    // Start regen timer when dropping from full; preserve partial progress when already regenerating
    const nextStamina = state.miningStamina - 1;
    const nextUpdatedAt =
      state.miningStamina >= MAX_MINING_STAMINA ? now : state.miningStaminaUpdatedAt;

    if (!broken) {
      const updatedTile: MineTile = { ...tile, hp: nextHp };
      set((s) => ({
        miningStamina: nextStamina,
        miningStaminaUpdatedAt: nextUpdatedAt,
        mineTiles: s.mineTiles.map((t) => (t.id === tileId ? updatedTile : t)),
      }));
      return { ok: true, outcome: "hit", tile: updatedTile, damage: pickaxe.power };
    }

    const brokenTile: MineTile = {
      ...tile,
      hp: 0,
      dug: true,
      collected: tile.reward.kind === "crystal",
    };

    if (tile.reward.kind === "crystal") {
      const crystalId = tile.reward.crystalId;
      const gotBonus = Math.random() < pickaxe.bonusChance;
      const qty = gotBonus ? 2 : 1;

      set((s) => ({
        miningStamina: nextStamina,
        miningStaminaUpdatedAt: nextUpdatedAt,
        crystals: {
          ...s.crystals,
          [crystalId]: (s.crystals[crystalId] ?? 0) + qty,
        },
        mineTiles: s.mineTiles.map((t) => (t.id === tileId ? brokenTile : t)),
      }));

      return {
        ok: true,
        outcome: "crystal",
        tile: brokenTile,
        damage: pickaxe.power,
        crystalId,
        qty,
        gotBonus,
      };
    }

    set((s) => ({
      miningStamina: nextStamina,
      miningStaminaUpdatedAt: nextUpdatedAt,
      mineTiles: s.mineTiles.map((t) => (t.id === tileId ? brokenTile : t)),
    }));

    if (tile.reward.kind === "ladder") {
      return { ok: true, outcome: "ladder", tile: brokenTile, damage: pickaxe.power };
    }

    return { ok: true, outcome: "empty", tile: brokenTile, damage: pickaxe.power };
  },

  descendMineFloor: () => {
    const state = get();
    const hasRevealedLadder = state.mineTiles.some(
      (t) => t.dug && t.reward.kind === "ladder"
    );
    if (!hasRevealedLadder) return null;

    const nextFloor = state.mineFloor + 1;
    set((s) => ({
      mineFloor: nextFloor,
      deepestFloor: Math.max(s.deepestFloor, nextFloor),
      mineTiles: generateMineFloor(nextFloor),
    }));
    return nextFloor;
  },

  resetMineToFloor: (targetFloor, now = Date.now()) => {
    get().syncMiningStamina(now);
    const state = get();

    if (targetFloor < 1 || targetFloor > state.deepestFloor) {
      return { ok: false, reason: "invalid-floor" };
    }

    // Prevent rerolling the exact same floor before genuinely exploring it
    if (targetFloor === state.mineFloor) {
      const dugCount = state.mineTiles.filter((t) => t.dug).length;
      if (dugCount < MIN_TILES_DUG_TO_REROLL_SAME_FLOOR) {
        return { ok: false, reason: "same-floor-unfinished" };
      }
    }

    if (now < state.mineResetCooldownUntil) {
      return {
        ok: false,
        reason: "cooldown",
        remainingMs: state.mineResetCooldownUntil - now,
      };
    }

    if (state.miningStamina < MINE_RESET_COST) {
      return {
        ok: false,
        reason: "no-stamina",
        cost: MINE_RESET_COST,
      };
    }

    const nextStamina = state.miningStamina - MINE_RESET_COST;
    const nextUpdatedAt =
      state.miningStamina >= MAX_MINING_STAMINA ? now : state.miningStaminaUpdatedAt;

    set({
      miningStamina: nextStamina,
      miningStaminaUpdatedAt: nextUpdatedAt,
      mineFloor: targetFloor,
      mineTiles: generateMineFloor(targetFloor),
      mineResetCooldownUntil: now + MINE_RESET_COOLDOWN_MS,
    });

    return { ok: true, floor: targetFloor };
  },

  buyFood: (foodId, quantity = 1) => {
    const qty = parseStrictPositiveInt(quantity);
    if (qty === null) return false;
    const item = SHOP_FOODS.find((f) => f.id === foodId);
    if (!item) return false;

    const totalCost = item.price * qty;
    const state = get();
    if (!canAfford(state.coins, totalCost)) return false;

    set((s) => ({
      coins: s.coins - totalCost,
      foodInventory: {
        ...s.foodInventory,
        [foodId]: (s.foodInventory[foodId] ?? 0) + qty,
      },
    }));
    return true;
  },

  consumeFood: (foodId) => {
    const state = get();
    const currentStock = state.foodInventory[foodId] ?? 0;
    if (currentStock <= 0) return false;

    set((s) => ({
      foodInventory: {
        ...s.foodInventory,
        [foodId]: Math.max(0, (s.foodInventory[foodId] ?? 0) - 1),
      },
    }));
    return true;
  },

  buyToy: (toyId) => {
    const toy = SHOP_TOYS.find((t) => t.id === toyId);
    if (!toy) return false;

    const state = get();
    if (state.ownedToys.includes(toyId)) return false;
    if (state.coins < toy.price) return false;

    set((s) => ({
      coins: s.coins - toy.price,
      ownedToys: [...s.ownedToys, toyId],
    }));
    return true;
  },

  upgradePickaxe: () => {
    const state = get();
    const nextTier = PICKAXE_TIERS.find((p) => p.level === state.pickaxeLevel + 1);
    if (!nextTier) return false;
    if (state.coins < nextTier.price) return false;

    set((s) => ({
      coins: s.coins - nextTier.price,
      pickaxeLevel: nextTier.level,
    }));
    return true;
  },

  buyPotion: (potionId) => {
    const potion = getPotionById(potionId);
    if (!potion) return false;
    const state = get();
    if (!canAfford(state.coins, potion.price)) return false;

    set((s) => ({
      coins: s.coins - potion.price,
      potionInventory: {
        ...s.potionInventory,
        [potionId]: (s.potionInventory[potionId] ?? 0) + 1,
      },
    }));
    return true;
  },

  consumePotion: (potionId) => {
    const potion = getPotionById(potionId);
    if (!potion) return false;
    const state = get();
    const qty = state.potionInventory[potionId] ?? 0;
    if (qty <= 0) return false;

    set((s) => ({
      potionInventory: {
        ...s.potionInventory,
        [potionId]: Math.max(0, (s.potionInventory[potionId] ?? 0) - 1),
      },
    }));
    return true;
  },

  unlockSkin: (skinId) => {
    const skin = SKIN_CATALOG.find((s) => s.id === skinId);
    if (!skin) return false;

    const state = get();
    if (state.unlockedSkins.includes(skinId)) return false;

    // Evolution / fishing reward skins must be unlocked via their dedicated flow
    if ((skin.isEvolutionReward || skin.isFishingReward) && !skin.crystalCost) return false;

    if (skin.crystalCost) {
      const { crystalId, amount } = skin.crystalCost;
      const owned = state.crystals[crystalId] ?? 0;
      if (owned < amount) return false;

      set((s) => ({
        crystals: {
          ...s.crystals,
          [crystalId]: Math.max(0, (s.crystals[crystalId] ?? 0) - amount),
        },
        unlockedSkins: [...s.unlockedSkins, skinId],
        activeSkin: skinId,
        activeHat: "hat-none",
      }));
      return true;
    }

    set((s) => ({
      unlockedSkins: [...s.unlockedSkins, skinId],
      activeSkin: skinId,
      activeHat: "hat-none",
    }));
    return true;
  },

  equipSkin: (skinId) => {
    const state = get();
    if (!state.unlockedSkins.includes(skinId)) return false;
    set({
      activeSkin: skinId,
      activeHat: "hat-none",
    });
    return true;
  },

  unlockHat: (hatId) => {
    const hat = HAT_CATALOG.find((h) => h.id === hatId);
    if (!hat) return false;

    const state = get();
    if (state.unlockedHats.includes(hatId)) return false;

    if (state.coins < hat.price) return false;

    const activeSkinInfo = SKIN_CATALOG.find((s) => s.id === state.activeSkin);
    const shouldResetCostumeSkin = hatId !== "hat-none" && Boolean(activeSkinInfo?.hidesHat);

    if (hat.crystalCost) {
      const { crystalId, amount } = hat.crystalCost;
      const owned = state.crystals[crystalId] ?? 0;
      if (owned < amount) return false;

      set((s) => ({
        coins: s.coins - hat.price,
        crystals: {
          ...s.crystals,
          [crystalId]: Math.max(0, (s.crystals[crystalId] ?? 0) - amount),
        },
        unlockedHats: [...s.unlockedHats, hatId],
        activeHat: hatId,
        ...(shouldResetCostumeSkin ? { activeSkin: "classic-orange" } : {}),
      }));
      return true;
    }

    set((s) => ({
      coins: s.coins - hat.price,
      unlockedHats: [...s.unlockedHats, hatId],
      activeHat: hatId,
      ...(shouldResetCostumeSkin ? { activeSkin: "classic-orange" } : {}),
    }));
    return true;
  },

  equipHat: (hatId) => {
    const state = get();
    if (!state.unlockedHats.includes(hatId)) return false;
    const activeSkinInfo = SKIN_CATALOG.find((s) => s.id === state.activeSkin);
    const shouldResetCostumeSkin = hatId !== "hat-none" && Boolean(activeSkinInfo?.hidesHat);
    set({
      activeHat: hatId,
      ...(shouldResetCostumeSkin ? { activeSkin: "classic-orange" } : {}),
    });
    return true;
  },

  claimEvolutionReward: (stage, currentLevel) => {
    const state = get();
    if (state.claimedEvolutionRewards.includes(stage)) {
      return { success: false, message: "Hadiah evolusi tahap ini sudah diklaim sebelumnya." };
    }

    if (stage === 2) {
      if (currentLevel < 5) {
        return { success: false, message: "Juro belum mencapai Level 5 untuk membuka hadiah ini." };
      }
      const newSkinId = "sakura-petal";
      const nextSkins = state.unlockedSkins.includes(newSkinId)
        ? state.unlockedSkins
        : [...state.unlockedSkins, newSkinId];
      set({
        coins: state.coins + 250,
        unlockedSkins: nextSkins,
        claimedEvolutionRewards: [...state.claimedEvolutionRewards, 2],
      });
      get().addLog("interaction", "Mengklaim hadiah evolusi tahap 2: Warna Sakura Jeli dan 250 Koin.");
      return { success: true, message: "Berhasil mengklaim Warna Sakura Jeli dan 250 Koin!" };
    }

    if (stage === 3) {
      if (currentLevel < 10) {
        return { success: false, message: "Juro belum mencapai Level 10 untuk membuka hadiah ini." };
      }
      const newHatId = "hat-crown";
      const nextHats = state.unlockedHats.includes(newHatId)
        ? state.unlockedHats
        : [...state.unlockedHats, newHatId];
      const prevAmethyst = state.crystals["amethyst"] ?? 0;
      set({
        coins: state.coins + 500,
        crystals: {
          ...state.crystals,
          amethyst: prevAmethyst + 2,
        },
        unlockedHats: nextHats,
        claimedEvolutionRewards: [...state.claimedEvolutionRewards, 3],
      });
      get().addLog(
        "interaction",
        "Mengklaim hadiah evolusi tahap 3: Topi Mahkota Mulia, 2 Kristal Ametis, dan 500 Koin."
      );
      return {
        success: true,
        message: "Berhasil mengklaim Topi Mahkota Mulia, 2 Kristal Ametis, dan 500 Koin!",
      };
    }

    return { success: false, message: "Tahap evolusi tidak valid." };
  },

  addCaughtFish: (fishId, weightKg) => {
    const fish = getFishById(fishId);
    if (!fish || !Number.isFinite(weightKg) || weightKg <= 0) return false;

    const cleanWeight = Math.round(weightKg * 10) / 10;
    const firstFishingSkinId = "cat-cream-cake";
    const shouldGrantSkin = !get().unlockedSkins.includes(firstFishingSkinId);

    set((s) => {
      const prev = s.caughtFish[fishId];
      return {
        caughtFish: {
          ...s.caughtFish,
          [fishId]: {
            count: (prev?.count ?? 0) + 1,
            bestWeight: Math.max(prev?.bestWeight ?? 0, cleanWeight),
          },
        },
        ...(shouldGrantSkin && !s.unlockedSkins.includes(firstFishingSkinId)
          ? { unlockedSkins: [...s.unlockedSkins, firstFishingSkinId] }
          : {}),
      };
    });
    return true;
  },

  consumeFish: (fishId) => {
    const state = get();
    const rec = state.caughtFish[fishId];
    if (!rec || rec.count <= 0) return false;

    set((s) => {
      const cur = s.caughtFish[fishId];
      if (!cur || cur.count <= 0) return s;
      return {
        caughtFish: {
          ...s.caughtFish,
          [fishId]: {
            count: Math.max(0, cur.count - 1),
            bestWeight: cur.bestWeight,
          },
        },
      };
    });
    return true;
  },

  sellFish: (fishId, amount = 1) => {
    const requested = toPositiveInt(amount);
    if (requested <= 0) return 0;

    const fish = getFishById(fishId);
    if (!fish) return 0;

    const state = get();
    const rec = state.caughtFish[fishId];
    const owned = rec?.count ?? 0;
    const sellQty = Math.min(owned, requested);
    if (sellQty <= 0) return 0;

    const earned = sellQty * fish.sellPrice;
    set((s) => {
      const cur = s.caughtFish[fishId];
      return {
        coins: s.coins + earned,
        caughtFish: {
          ...s.caughtFish,
          [fishId]: {
            count: Math.max(0, (cur?.count ?? 0) - sellQty),
            bestWeight: cur?.bestWeight ?? 0,
          },
        },
      };
    });
    emitCoinEarned(earned);
    return earned;
  },

  sellAllFish: () => {
    const state = get();
    let totalEarned = 0;
    const nextCaught: Record<string, CaughtFishRecord> = {};

    for (const [id, rec] of Object.entries(state.caughtFish)) {
      const fish = getFishById(id);
      if (fish && rec && rec.count > 0) {
        totalEarned += rec.count * fish.sellPrice;
        nextCaught[id] = { count: 0, bestWeight: rec.bestWeight };
      } else if (rec) {
        // Preserve unrecognized or already-empty records without wiping them
        nextCaught[id] = { ...rec };
      }
    }

    if (totalEarned <= 0) return 0;

    set((s) => ({
      coins: s.coins + totalEarned,
      caughtFish: nextCaught,
    }));
    emitCoinEarned(totalEarned);
    return totalEarned;
  },
}));
