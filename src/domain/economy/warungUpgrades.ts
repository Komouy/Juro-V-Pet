import {
  MAX_WARUNG_LEVEL,
  WARUNG_UPGRADE_TIERS,
  type WarungLevel,
  type WarungUpgradeTier,
} from "../../data/warungUpgradeCatalog";
import type { CrystalId } from "../../data/economyCatalog";

export interface WarungUpgradeEvaluation {
  currentTier: WarungUpgradeTier;
  nextTier: WarungUpgradeTier | null;
  missingValleyPoints: number;
  missingCoins: number;
  pointsProgressPct: number;
  hasEnoughValleyPoints: boolean;
  hasEnoughCoins: boolean;
  canUpgrade: boolean;
}

export function sanitizeWarungLevel(raw: unknown): WarungLevel {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return 1;
  return Math.max(1, Math.min(MAX_WARUNG_LEVEL, Math.floor(raw))) as WarungLevel;
}

export function getWarungTier(level: number): WarungUpgradeTier {
  const safeLevel = sanitizeWarungLevel(level);
  return WARUNG_UPGRADE_TIERS.find((t) => t.level === safeLevel) ?? WARUNG_UPGRADE_TIERS[0];
}

export function getNextWarungTier(level: number): WarungUpgradeTier | null {
  const safeLevel = sanitizeWarungLevel(level);
  if (safeLevel >= MAX_WARUNG_LEVEL) return null;
  return WARUNG_UPGRADE_TIERS.find((t) => t.level === safeLevel + 1) ?? null;
}

export function evaluateWarungUpgrade(
  currentLevel: number,
  coins: number,
  valleyPoints: number
): WarungUpgradeEvaluation {
  const currentTier = getWarungTier(currentLevel);
  const nextTier = getNextWarungTier(currentTier.level);
  const safeCoins = Math.max(0, Number.isFinite(coins) ? coins : 0);
  const safePoints = Math.max(0, Math.floor(Number.isFinite(valleyPoints) ? valleyPoints : 0));

  if (!nextTier) {
    return {
      currentTier,
      nextTier: null,
      missingValleyPoints: 0,
      missingCoins: 0,
      pointsProgressPct: 100,
      hasEnoughValleyPoints: true,
      hasEnoughCoins: true,
      canUpgrade: false,
    };
  }

  const missingValleyPoints = Math.max(0, nextTier.requiredValleyPoints - safePoints);
  const missingCoins = Math.max(0, nextTier.coinCost - safeCoins);
  const span = Math.max(1, nextTier.requiredValleyPoints - currentTier.requiredValleyPoints);
  const gained = Math.max(0, safePoints - currentTier.requiredValleyPoints);
  const pointsProgressPct = Math.min(100, Math.round((gained / span) * 100));
  const hasEnoughValleyPoints = missingValleyPoints === 0;
  const hasEnoughCoins = missingCoins === 0;

  return {
    currentTier,
    nextTier,
    missingValleyPoints,
    missingCoins,
    pointsProgressPct,
    hasEnoughValleyPoints,
    hasEnoughCoins,
    canUpgrade: hasEnoughValleyPoints && hasEnoughCoins,
  };
}

export function getEffectiveConsumablePrice(basePrice: number, warungLevel: number): number {
  const tier = getWarungTier(warungLevel);
  if (tier.consumableDiscountPct <= 0) return basePrice;
  return Math.max(1, Math.round(basePrice * (1 - tier.consumableDiscountPct / 100)));
}

export function getEffectiveCrystalSellPrice(
  crystalId: CrystalId,
  baseSellPrice: number,
  warungLevel: number
): number {
  if (crystalId === "diamond") return baseSellPrice;
  const tier = getWarungTier(warungLevel);
  if (tier.crystalSellBonusPct <= 0) return baseSellPrice;
  return Math.round(baseSellPrice * (1 + tier.crystalSellBonusPct / 100));
}
