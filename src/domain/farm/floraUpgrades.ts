import {
  FLORA_KIOSK_TIERS,
  MAX_FLORA_LEVEL,
  type FloraKioskLevel,
  type FloraKioskTier,
} from "../../data/farmCatalog";

export interface FloraUpgradeEvaluation {
  currentTier: FloraKioskTier;
  nextTier: FloraKioskTier | null;
  missingValleyPoints: number;
  missingCoins: number;
  pointsProgressPct: number;
  hasEnoughValleyPoints: boolean;
  hasEnoughCoins: boolean;
  canUpgrade: boolean;
}

export function sanitizeFloraLevel(raw: unknown): FloraKioskLevel {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return 1;
  return Math.max(1, Math.min(MAX_FLORA_LEVEL, Math.floor(raw))) as FloraKioskLevel;
}

export function getFloraTier(level: number): FloraKioskTier {
  const safeLevel = sanitizeFloraLevel(level);
  return FLORA_KIOSK_TIERS.find((t) => t.level === safeLevel) ?? FLORA_KIOSK_TIERS[0];
}

export function getNextFloraTier(level: number): FloraKioskTier | null {
  const safeLevel = sanitizeFloraLevel(level);
  if (safeLevel >= MAX_FLORA_LEVEL) return null;
  return FLORA_KIOSK_TIERS.find((t) => t.level === safeLevel + 1) ?? null;
}

export function evaluateFloraUpgrade(
  currentLevel: number,
  coins: number,
  valleyPoints: number
): FloraUpgradeEvaluation {
  const currentTier = getFloraTier(currentLevel);
  const nextTier = getNextFloraTier(currentTier.level);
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
