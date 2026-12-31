export type WarungLevel = 1 | 2 | 3 | 4;

export const MAX_WARUNG_LEVEL: WarungLevel = 4;

export interface WarungUpgradeTier {
  level: WarungLevel;
  name: string;
  coinCost: number;
  requiredValleyPoints: number;
  requiredRankTitle: string;
  crystalSellBonusPct: number;
  consumableDiscountPct: number;
  visualSummary: string;
}

export const WARUNG_UPGRADE_TIERS: WarungUpgradeTier[] = [
  {
    level: 1,
    name: "Warung Perintis",
    coinCost: 0,
    requiredValleyPoints: 0,
    requiredRankTitle: "Perintis Lembah",
    crystalSellBonusPct: 0,
    consumableDiscountPct: 0,
    visualSummary: "Bangunan kedai dasar dengan kanopi terakota dan rak kayu",
  },
  {
    level: 2,
    name: "Warung Rindang",
    coinCost: 750,
    requiredValleyPoints: 80,
    requiredRankTitle: "Sahabat Niaga",
    crystalSellBonusPct: 8,
    consumableDiscountPct: 5,
    visualSummary: "Pot bunga kayu di teras depan dan sepasang lentera gantung kanopi",
  },
  {
    level: 3,
    name: "Warung Niaga Makmur",
    coinCost: 1650,
    requiredValleyPoints: 200,
    requiredRankTitle: "Pemasok Andalan",
    crystalSellBonusPct: 16,
    consumableDiscountPct: 10,
    visualSummary: "Papan menu kayu, tong hasil bumi, bendera kanopi, dan lis papan emas",
  },
  {
    level: 4,
    name: "Warung Agung Lembah",
    coinCost: 3200,
    requiredValleyPoints: 380,
    requiredRankTitle: "Lembah Sejahtera",
    crystalSellBonusPct: 25,
    consumableDiscountPct: 15,
    visualSummary: "Menara puncak emas, karpet sambutan teras, dan lencana saudagar Pak Koko",
  },
];
