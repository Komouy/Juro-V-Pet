import {
  CRYSTAL_CATALOG,
  DEFAULT_CRYSTALS,
  PICKAXE_TIERS,
  getCrystalById,
  getPickaxeTier,
} from "../../data/economyCatalog";
import {
  MAX_MINING_STAMINA,
  MINE_RESET_COOLDOWN_MS,
  MINE_RESET_COST,
  MIN_TILES_DUG_TO_REROLL_SAME_FLOOR,
  STAMINA_REGEN_MS,
  generateMineFloor,
  type MineTile,
} from "../../engine/mining/mineGenerator";
import {
  parseStrictPositiveInt,
  toPositiveInt,
} from "../../domain/validators/economyValidators";
import { getEffectiveCrystalSellPrice } from "../../domain/economy/warungUpgrades";
import { emitCoinEarned, type GameSliceCreator, type MiningSlice } from "./types";

export const createMiningSlice: GameSliceCreator<MiningSlice> = (set, get) => ({
  crystals: { ...DEFAULT_CRYSTALS },
  pickaxeLevel: 1,
  deepestFloor: 1,
  miningStamina: MAX_MINING_STAMINA,
  miningStaminaUpdatedAt: Date.now(),
  mineFloor: 1,
  mineTiles: generateMineFloor(1),
  mineResetCooldownUntil: 0,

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

  consumeCrystal: (id, amount = 1) => {
    const qty = parseStrictPositiveInt(amount);
    if (qty === null) return false;
    const owned = get().crystals[id] ?? 0;
    if (owned < qty) return false;
    set((s) => ({
      crystals: {
        ...s.crystals,
        [id]: Math.max(0, (s.crystals[id] ?? 0) - qty),
      },
    }));
    return true;
  },

  convertDiamondsToCoins: (diamondCost, coinAmount) => {
    const cost = parseStrictPositiveInt(diamondCost);
    const reward = parseStrictPositiveInt(coinAmount);
    if (cost === null || reward === null) return false;
    let applied = false;
    set((s) => {
      const ownedDiamonds = s.crystals.diamond ?? 0;
      if (ownedDiamonds < cost) return s;
      applied = true;
      return {
        coins: s.coins + reward,
        crystals: {
          ...s.crystals,
          diamond: Math.max(0, ownedDiamonds - cost),
        },
      };
    });
    if (!applied) return false;
    emitCoinEarned(reward);
    return true;
  },

  sellCrystal: (id, amount = 1) => {
    const requested = toPositiveInt(amount);
    if (requested <= 0) return 0;

    const state = get();
    const owned = state.crystals[id] ?? 0;
    const sellQty = Math.min(owned, requested);
    if (sellQty <= 0) return 0;

    const crystal = getCrystalById(id);
    const unitPrice = getEffectiveCrystalSellPrice(id, crystal.sellPrice, state.warungLevel);
    const earned = sellQty * unitPrice;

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
      if (c.id === "diamond") continue;
      const qty = state.crystals[c.id] ?? 0;
      totalEarned += qty * getEffectiveCrystalSellPrice(c.id, c.sellPrice, state.warungLevel);
    }

    if (totalEarned <= 0) return 0;

    set((s) => ({
      coins: s.coins + totalEarned,
      crystals: {
        ...DEFAULT_CRYSTALS,
        diamond: s.crystals.diamond ?? 0,
      },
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
    get().syncMiningStamina(now);
    const state = get();
    const tile = state.mineTiles[tileId];
    if (!tile) return { ok: false, reason: "invalid" };
    if (tile.dug) return { ok: false, reason: "already-dug" };
    if (state.miningStamina < 1) return { ok: false, reason: "no-stamina" };

    const pickaxe = getPickaxeTier(state.pickaxeLevel);
    const nextHp = Math.max(0, tile.hp - pickaxe.power);
    const broken = nextHp === 0;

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
});
