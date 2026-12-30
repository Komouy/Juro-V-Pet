export type DailyQuestCategory = "mining" | "fishing" | "economy" | "activity" | "care";

export type DailyQuestTargetType =
  | "mining_dig"
  | "mining_crystal"
  | "fishing"
  | "earn_coins"
  | "trampoline"
  | "bench"
  | "cook"
  | "feed"
  | "bath";

export interface DailyQuestTemplate {
  id: string;
  category: DailyQuestCategory;
  title: string;
  description: string;
  targetType: DailyQuestTargetType;
  subType?: string;
  targetCount: number;
  rewardCoins: number;
  rewardAffection: number;
  iconName: "pickaxe" | "fish" | "coins" | "footprints" | "utensils" | "droplets" | "flame";
}

export interface ActiveDailyQuest extends DailyQuestTemplate {
  currentCount: number;
  isCompleted: boolean;
  isClaimed: boolean;
}

export const DAILY_QUEST_TEMPLATES: DailyQuestTemplate[] = [
  // 1. Kategori Tambang (Mining)
  {
    id: "template_mine_dig_3",
    category: "mining",
    title: "Gali Lapisan Tambang",
    description: "Gali blok batu di lantai tambang kristal sebanyak 3 kali.",
    targetType: "mining_dig",
    targetCount: 3,
    rewardCoins: 25,
    rewardAffection: 15,
    iconName: "pickaxe",
  },
  {
    id: "template_mine_crystal_any",
    category: "mining",
    title: "Perburuan Kristal",
    description: "Dapatkan 1 kristal jenis apa pun dari tambang bawah tanah.",
    targetType: "mining_crystal",
    targetCount: 1,
    rewardCoins: 30,
    rewardAffection: 20,
    iconName: "pickaxe",
  },
  {
    id: "template_mine_crystal_quartz",
    category: "mining",
    title: "Kilau Kuarsa",
    description: "Dapatkan 1 Kristal Kuarsa dari ekspedisi tambang.",
    targetType: "mining_crystal",
    subType: "quartz",
    targetCount: 1,
    rewardCoins: 30,
    rewardAffection: 20,
    iconName: "pickaxe",
  },
  {
    id: "template_mine_crystal_amber",
    category: "mining",
    title: "Kristal Keemasan",
    description: "Dapatkan 1 Kristal Amber dari ekspedisi tambang.",
    targetType: "mining_crystal",
    subType: "amber",
    targetCount: 1,
    rewardCoins: 35,
    rewardAffection: 20,
    iconName: "pickaxe",
  },

  // 2. Kategori Memancing (Fishing)
  {
    id: "template_fish_any_2",
    category: "fishing",
    title: "Tangkapan Segar",
    description: "Tangkap 2 ekor ikan jenis apa pun di dermaga sungai.",
    targetType: "fishing",
    targetCount: 2,
    rewardCoins: 30,
    rewardAffection: 20,
    iconName: "fish",
  },
  {
    id: "template_fish_mas",
    category: "fishing",
    title: "Ikan Mas Lembah",
    description: "Tangkap 1 ekor Ikan Mas Lembah di dermaga sungai.",
    targetType: "fishing",
    subType: "mas-lembah",
    targetCount: 1,
    rewardCoins: 30,
    rewardAffection: 20,
    iconName: "fish",
  },
  {
    id: "template_fish_nila",
    category: "fishing",
    title: "Ikan Nila Kristal",
    description: "Tangkap 1 ekor Ikan Nila Kristal di arus sungai tenang.",
    targetType: "fishing",
    subType: "nila-kristal",
    targetCount: 1,
    rewardCoins: 35,
    rewardAffection: 20,
    iconName: "fish",
  },

  // 3. Kategori Ekonomi / Koin
  {
    id: "template_earn_coins_30",
    category: "economy",
    title: "Pundi Koin Pengasuh",
    description: "Kumpulkan 30 koin dari hasil jual atau aktivitas lembah.",
    targetType: "earn_coins",
    targetCount: 30,
    rewardCoins: 25,
    rewardAffection: 15,
    iconName: "coins",
  },
  {
    id: "template_earn_coins_60",
    category: "economy",
    title: "Tabungan Makmur",
    description: "Kumpulkan 60 koin dari hasil jerih payah di lembah.",
    targetType: "earn_coins",
    targetCount: 60,
    rewardCoins: 40,
    rewardAffection: 25,
    iconName: "coins",
  },

  // 4. Kategori Aktivitas Lembah (Trampolin & Bangku)
  {
    id: "template_trampoline",
    category: "activity",
    title: "Melompat di Puncak",
    description: "Ajak Juro melompat tinggi di trampolin jamur puncak bukit.",
    targetType: "trampoline",
    targetCount: 1,
    rewardCoins: 25,
    rewardAffection: 20,
    iconName: "footprints",
  },
  {
    id: "template_bench",
    category: "activity",
    title: "Santai di Puncak Bukit",
    description: "Ajak Juro beristirahat santai di bangku puncak bukit.",
    targetType: "bench",
    targetCount: 1,
    rewardCoins: 20,
    rewardAffection: 15,
    iconName: "footprints",
  },
  {
    id: "template_cook_1",
    category: "activity",
    title: "Masak di Api Unggun",
    description: "Masak 1 hidangan di Api Unggun.",
    targetType: "cook",
    targetCount: 1,
    rewardCoins: 30,
    rewardAffection: 20,
    iconName: "flame",
  },

  // 5. Kategori Perawatan (Care)
  {
    id: "template_feed_2",
    category: "care",
    title: "Waktu Santap Siang",
    description: "Suapi Juro dengan makanan lezat sebanyak 2 kali.",
    targetType: "feed",
    targetCount: 2,
    rewardCoins: 25,
    rewardAffection: 20,
    iconName: "utensils",
  },
  {
    id: "template_bath_1",
    category: "care",
    title: "Mandi Busa Bersih",
    description: "Sabuni tubuh pangsit Juro dan bilas air hingga bersih berkilau.",
    targetType: "bath",
    targetCount: 1,
    rewardCoins: 25,
    rewardAffection: 20,
    iconName: "droplets",
  },
];

/**
 * Mendapatkan string tanggal hari ini dalam format YYYY-MM-DD waktu lokal.
 */
export function getTodayDateString(d: Date = new Date()): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Menghasilkan hash numerik deterministik sederhana dari string tanggal.
 */
function hashDateString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

/**
 * Menghasilkan set tepat 3 misi harian aktif yang bervariasi untuk tanggal tertentu.
 * (1 ekspedisi tambang/ikan, 1 aktivitas lembah/perawatan, 1 ekonomi koin).
 */
export function generateDailyQuests(dateStr: string): ActiveDailyQuest[] {
  const seed = hashDateString(dateStr);

  const miningPool = DAILY_QUEST_TEMPLATES.filter((t) => t.category === "mining");
  const fishingPool = DAILY_QUEST_TEMPLATES.filter((t) => t.category === "fishing");
  const economyPool = DAILY_QUEST_TEMPLATES.filter((t) => t.category === "economy");
  const valleyPool = DAILY_QUEST_TEMPLATES.filter((t) => t.category === "activity" || t.category === "care");

  // Slot 1: Rotasi antara Tambang dan Memancing berdasarkan seed genap/ganjil
  const isMiningDay = (seed % 2) === 0;
  const expeditionTemplate = isMiningDay
    ? miningPool[(seed >> 1) % miningPool.length]
    : fishingPool[(seed >> 1) % fishingPool.length];

  // Slot 2: Aktivitas Lembah atau Perawatan Juro (Trampolin, Bangku, Makan, Mandi)
  const valleyTemplate = valleyPool[(seed >> 2) % valleyPool.length];

  // Slot 3: Misi Ekonomi / Koin
  const economyTemplate = economyPool[(seed >> 3) % economyPool.length];

  const selectedTemplates = [
    expeditionTemplate,
    valleyTemplate,
    economyTemplate,
  ];

  return selectedTemplates.map((t) => ({
    ...t,
    currentCount: 0,
    isCompleted: false,
    isClaimed: false,
  }));
}
