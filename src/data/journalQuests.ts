export type QuestTargetType = "food" | "bath" | "trampoline" | "fishing" | "mining";

export interface StarterQuest {
  id: string;
  title: string;
  description: string;
  rewardCoins: number;
  rewardAffection: number;
  targetType: QuestTargetType;
  iconName: "utensils" | "droplets" | "footprints" | "fish" | "pickaxe";
}

export const STARTER_QUESTS: StarterQuest[] = [
  {
    id: "quest_food",
    title: "Langkah Pertama: Beri Makan",
    description: "Berikan makanan apa pun kepada Juro untuk memulihkan energinya.",
    rewardCoins: 15,
    rewardAffection: 10,
    targetType: "food",
    iconName: "utensils",
  },
  {
    id: "quest_bath",
    title: "Kebersihan Diri: Mandi Sabun",
    description: "Sabuni tubuh jeli Juro hingga berbusa lalu bilas dengan ember air.",
    rewardCoins: 15,
    rewardAffection: 10,
    targetType: "bath",
    iconName: "droplets",
  },
  {
    id: "quest_trampoline",
    title: "Senam Lembah: Trampolin Jamur",
    description: "Ajak Juro berjalan ke puncak bukit dan melompat di trampolin jamur.",
    rewardCoins: 20,
    rewardAffection: 15,
    targetType: "trampoline",
    iconName: "footprints",
  },
  {
    id: "quest_fishing",
    title: "Hasil Tangkapan: Memancing",
    description: "Kunjungi Dermaga Sungai dan tangkap 1 ikan jenis apa pun.",
    rewardCoins: 25,
    rewardAffection: 20,
    targetType: "fishing",
    iconName: "fish",
  },
  {
    id: "quest_mine",
    title: "Ekspedisi: Tambang Kristal",
    description: "Masuki gua tambang kristal dan gali lantai bawah tanah.",
    rewardCoins: 25,
    rewardAffection: 20,
    targetType: "mining",
    iconName: "pickaxe",
  },
];
