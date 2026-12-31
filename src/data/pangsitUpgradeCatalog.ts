export type PangsitShopLevel = 1 | 2 | 3 | 4;

export const MAX_PANGSIT_LEVEL: PangsitShopLevel = 4;

export interface PangsitUpgradeTier {
  level: PangsitShopLevel;
  name: string;
  coinCost: number;
  /** Pengali durasi rebus/goreng (< 1 berarti lebih cepat matang). */
  cookSpeedMultiplier: number;
  /** Lebar zona matang sempurna (0..1 pada progress masak). */
  perfectZoneWidth: number;
  /** Bonus persentase tip koin untuk sajian sempurna/normal. */
  tipBonusPct: number;
  unlockSummary: string;
  visualSummary: string;
}

export const PANGSIT_UPGRADE_TIERS: readonly PangsitUpgradeTier[] = [
  {
    level: 1,
    name: "Gerobak Pangsit Juro",
    coinCost: 0,
    cookSpeedMultiplier: 1.0,
    perfectZoneWidth: 0.22,
    tipBonusPct: 0,
    unlockSummary: "Pangsit Kuah Bawang & Goreng Renyah",
    visualSummary: "Meja konter kayu hangat dengan panci kaldu dan wajan goreng dasar.",
  },
  {
    level: 2,
    name: "Kios Pangsit Hangat",
    coinCost: 450,
    cookSpeedMultiplier: 0.88,
    perfectZoneWidth: 0.27,
    tipBonusPct: 8,
    unlockSummary: "Buka Pangsit Kuah Ikan Segar",
    visualSummary: "Tambahan lentera kertas gantung, rak bumbu rapi, dan uap kaldu lebih mantap.",
  },
  {
    level: 3,
    name: "Kedai Pangsit Ramai",
    coinCost: 1100,
    cookSpeedMultiplier: 0.76,
    perfectZoneWidth: 0.32,
    tipBonusPct: 16,
    unlockSummary: "Buka Pangsit Goreng Ikan Emas",
    visualSummary: "Tirai kain noren kedai, papan menu kayu berbingkai, dan alat masak tembaga.",
  },
  {
    level: 4,
    name: "Kedai Pangsit Legendaris",
    coinCost: 2200,
    cookSpeedMultiplier: 0.65,
    perfectZoneWidth: 0.38,
    tipBonusPct: 25,
    unlockSummary: "Buka Pangsit Kuah Rempah Lembah",
    visualSummary: "Lampu gantung kuningan, lencana koki pangsit, dan konter kayu mahoni.",
  },
] as const;

export function sanitizePangsitLevel(raw: unknown): PangsitShopLevel {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return 1;
  return Math.max(1, Math.min(MAX_PANGSIT_LEVEL, Math.floor(raw))) as PangsitShopLevel;
}

export function getPangsitTier(level: number): PangsitUpgradeTier {
  const safe = sanitizePangsitLevel(level);
  return PANGSIT_UPGRADE_TIERS.find((t) => t.level === safe) ?? PANGSIT_UPGRADE_TIERS[0];
}

export function getNextPangsitTier(level: number): PangsitUpgradeTier | null {
  const safe = sanitizePangsitLevel(level);
  if (safe >= MAX_PANGSIT_LEVEL) return null;
  return PANGSIT_UPGRADE_TIERS.find((t) => t.level === safe + 1) ?? null;
}

export interface PangsitUpgradeEvaluation {
  currentTier: PangsitUpgradeTier;
  nextTier: PangsitUpgradeTier | null;
  missingCoins: number;
  canUpgrade: boolean;
}

export function evaluatePangsitUpgrade(
  currentLevel: number,
  coins: number
): PangsitUpgradeEvaluation {
  const currentTier = getPangsitTier(currentLevel);
  const nextTier = getNextPangsitTier(currentTier.level);
  const safeCoins = Math.max(0, Number.isFinite(coins) ? coins : 0);

  if (!nextTier) {
    return {
      currentTier,
      nextTier: null,
      missingCoins: 0,
      canUpgrade: false,
    };
  }

  const missingCoins = Math.max(0, nextTier.coinCost - safeCoins);
  return {
    currentTier,
    nextTier,
    missingCoins,
    canUpgrade: missingCoins === 0,
  };
}
