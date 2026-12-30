export type OrderRequirementKind = "crop" | "fish" | "crystal" | "dish";

export interface ValleyOrderRequirement {
  kind: OrderRequirementKind;
  itemId: string;
  qty: number;
  label: string;
  activityLabel: "Kebun" | "Memancing" | "Menambang" | "Memasak";
}

export interface ValleyOrderTemplate {
  id: string;
  slot: 0 | 1 | 2;
  requesterName: string;
  requesterRole: string;
  title: string;
  requirements: ValleyOrderRequirement[];
  rewardCoins: number;
  rewardDiamonds: number;
  rewardValleyPoints: number;
  rewardXp: number;
}

export interface ValleyRankTier {
  level: number;
  title: string;
  minPoints: number;
}

export const VALLEY_RANK_TIERS: ValleyRankTier[] = [
  { level: 1, title: "Perintis Lembah", minPoints: 0 },
  { level: 2, title: "Sahabat Niaga", minPoints: 80 },
  { level: 3, title: "Pemasok Andalan", minPoints: 200 },
  { level: 4, title: "Lembah Sejahtera", minPoints: 380 },
  { level: 5, title: "Lembah Gemilang", minPoints: 620 },
];

export const VALLEY_ORDER_POOL: ValleyOrderTemplate[] = [
  // Slot 0: Pagi & Bahan Segar
  {
    id: "ord-morning-jam-quartz",
    slot: 0,
    requesterName: "Pak Koko",
    requesterRole: "Penjaga Warung",
    title: "Paket Sarapan Hangat",
    requirements: [
      { kind: "dish", itemId: "roasted-garlic-skewers", qty: 1, label: "Bawang Panggang Harum", activityLabel: "Memasak" },
      { kind: "crystal", itemId: "quartz", qty: 1, label: "Kristal Kuarsa", activityLabel: "Menambang" },
    ],
    rewardCoins: 100,
    rewardDiamonds: 1,
    rewardValleyPoints: 25,
    rewardXp: 25,
  },
  {
    id: "ord-roast-amber",
    slot: 0,
    requesterName: "Pak Koko",
    requesterRole: "Penjaga Warung",
    title: "Wortel Bara Tambang",
    requirements: [
      { kind: "dish", itemId: "roasted-carrot", qty: 1, label: "Wortel Panggang", activityLabel: "Memasak" },
      { kind: "crystal", itemId: "amber", qty: 1, label: "Kristal Amber", activityLabel: "Menambang" },
    ],
    rewardCoins: 130,
    rewardDiamonds: 1,
    rewardValleyPoints: 30,
    rewardXp: 30,
  },
  {
    id: "ord-flora-basket",
    slot: 0,
    requesterName: "Bibi Flora",
    requesterRole: "Penjual Benih",
    title: "Keranjang Hasil Lembah",
    requirements: [
      { kind: "crop", itemId: "garlic", qty: 2, label: "Bawang Putih", activityLabel: "Kebun" },
      { kind: "fish", itemId: "mas-lembah", qty: 1, label: "Ikan Mas Lembah", activityLabel: "Memancing" },
    ],
    rewardCoins: 125,
    rewardDiamonds: 1,
    rewardValleyPoints: 25,
    rewardXp: 25,
  },

  // Slot 1: Sungai & Ekspedisi
  {
    id: "ord-fox-catfish-amber",
    slot: 1,
    requesterName: "Rubah Lentera",
    requesterRole: "Pengunjung Dermaga",
    title: "Bekal Penjaga Dermaga",
    requirements: [
      { kind: "fish", itemId: "lele-jeram", qty: 1, label: "Lele Jeram Sungai", activityLabel: "Memancing" },
      { kind: "crystal", itemId: "amber", qty: 1, label: "Kristal Amber", activityLabel: "Menambang" },
    ],
    rewardCoins: 140,
    rewardDiamonds: 2,
    rewardValleyPoints: 35,
    rewardXp: 35,
  },
  {
    id: "ord-traveler-grill-carrot",
    slot: 1,
    requesterName: "Pengelana Musim",
    requesterRole: "Pengunjung Api Unggun",
    title: "Santapan Hangat Senja",
    requirements: [
      { kind: "dish", itemId: "grilled-river-fish", qty: 1, label: "Ikan Bakar", activityLabel: "Memasak" },
      { kind: "crop", itemId: "carrot", qty: 2, label: "Wortel Lembah", activityLabel: "Kebun" },
    ],
    rewardCoins: 175,
    rewardDiamonds: 1,
    rewardValleyPoints: 35,
    rewardXp: 35,
  },
  {
    id: "ord-koko-tilapia-emerald",
    slot: 1,
    requesterName: "Pak Koko",
    requesterRole: "Penjaga Warung",
    title: "Pesanan Zamrud Sungai",
    requirements: [
      { kind: "fish", itemId: "nila-kristal", qty: 1, label: "Ikan Nila Kristal", activityLabel: "Memancing" },
      { kind: "crystal", itemId: "emerald", qty: 1, label: "Kristal Zamrud", activityLabel: "Menambang" },
    ],
    rewardCoins: 155,
    rewardDiamonds: 2,
    rewardValleyPoints: 40,
    rewardXp: 40,
  },

  // Slot 2: Jamuan Istimewa Lembah
  {
    id: "ord-skewer-emerald",
    slot: 2,
    requesterName: "Pengelana Musim",
    requesterRole: "Pengunjung Api Unggun",
    title: "Jamuan Malam Lembah",
    requirements: [
      { kind: "dish", itemId: "valley-feast-skewer", qty: 1, label: "Sate Sayur Lembah", activityLabel: "Memasak" },
      { kind: "crystal", itemId: "emerald", qty: 1, label: "Kristal Zamrud", activityLabel: "Menambang" },
    ],
    rewardCoins: 225,
    rewardDiamonds: 2,
    rewardValleyPoints: 55,
    rewardXp: 50,
  },
  {
    id: "ord-pumpkin-rainbow",
    slot: 2,
    requesterName: "Rubah Lentera",
    requesterRole: "Pengunjung Dermaga",
    title: "Hidangan Cahaya Pelangi",
    requirements: [
      { kind: "dish", itemId: "cabbage-warm-soup", qty: 1, label: "Sup Sawi Hangat", activityLabel: "Memasak" },
      { kind: "fish", itemId: "pelangi-air-terjun", qty: 1, label: "Ikan Pelangi Air Terjun", activityLabel: "Memancing" },
    ],
    rewardCoins: 260,
    rewardDiamonds: 3,
    rewardValleyPoints: 65,
    rewardXp: 60,
  },
  {
    id: "ord-ginger-amethyst",
    slot: 2,
    requesterName: "Bibi Flora",
    requesterRole: "Penjual Benih",
    title: "Pesta Rempah & Ametis",
    requirements: [
      { kind: "dish", itemId: "ginger-herb-tea", qty: 1, label: "Wedang Jahe Hangat", activityLabel: "Memasak" },
      { kind: "crystal", itemId: "amethyst", qty: 1, label: "Kristal Ametis", activityLabel: "Menambang" },
    ],
    rewardCoins: 360,
    rewardDiamonds: 3,
    rewardValleyPoints: 75,
    rewardXp: 70,
  },
];
