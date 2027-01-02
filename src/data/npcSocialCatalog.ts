import type { SeedId } from "./farmCatalog";
import type { RecipeId } from "./recipeCatalog";
import type { CrystalId } from "./economyCatalog";
import type { VisitorId } from "./visitorCatalog";

export interface FloraDailyRequest {
  id: string;
  title: string;
  seedId: SeedId;
  cropName: string;
  qty: number;
  requiredFloraLevel: 1 | 2 | 3 | 4;
  rewardCoins: number;
  rewardValleyPoints: number;
  bonusSeedId: SeedId;
  bonusSeedName: string;
  bonusSeedQty: number;
}

export type KokoRequestItemKind = "dish" | "fish" | "crystal";

export interface KokoDailyRequest {
  id: string;
  title: string;
  itemKind: KokoRequestItemKind;
  itemId: RecipeId | string | CrystalId;
  itemName: string;
  qty: number;
  rewardCoins: number;
  rewardValleyPoints: number;
  bonusFoodId: string;
  bonusFoodName: string;
  bonusFoodQty: number;
}

export interface VisitorAffinityTier {
  level: number;
  minTrades: number;
  title: string;
  bonusCoins: number;
  bonusValleyPoints: number;
}

export const FLORA_DAILY_DIALOGUES: string[] = [
  "Embun pagi ini lembut sekali, pas buat menyemai bawang di bedengan.",
  "Tanah kebun lagi subur, Bibi senang melihat tunasnya cepat hijau.",
  "Angin dari ladang membawa wangi daun segar sampai ke kios Bibi.",
  "Matahari hari ini hangat, sawi di barisan belakang kelihatan segar.",
  "Bibi baru merapikan bungkusan benih dari lereng timur tadi pagi.",
  "Akar tanaman jadi lebih kuat kalau tiap hari sempat disiram pelan.",
  "Malam nanti langitnya cerah, cocok buat menengok kebun sebentar.",
];

export const FLORA_SHOP_GREETINGS: string[] = [
  "Hai, mampir ke kios Bibi? Mau lihat benih atau ngobrol sebentar?",
  "Halo, kebun sedang adem hari ini. Ada yang lagi dicari di kios Bibi?",
  "Senang kamu mampir. Mau pilih benih segar atau cerita sebentar sama Bibi?",
];

export const FLORA_QUEST_THANK_YOU_LINES: string[] = [
  "Wah, segar sekali. Terima kasih ya, Bibi simpan baik-baik di rak.",
  "Rapi sekali panennya. Makasih banyak sudah bantu kios Bibi.",
  "Ini sangat menolong Bibi hari ini. Kalau sempat, nanti mampir lagi ya.",
];

export const KOKO_SHOP_GREETINGS: string[] = [
  "Halo, silakan mampir ke warung Pak Koko. Mau belanja atau ngobrol dulu?",
  "Hai, rak depan baru Pak Koko rapikan. Mau lihat dagangan atau bantu sebentar?",
  "Senang lihat kamu datang. Mau cari bekal Juro atau ngobrol sama Pak Koko?",
];

export const KOKO_QUEST_THANK_YOU_LINES: string[] = [
  "Sip, pas sekali buat stok warung Pak Koko. Makasih banyak ya!",
  "Wah, ini yang Pak Koko cari dari tadi. Makasih sudah dibantu.",
  "Mantap betul. Warung Pak Koko jadi makin siap buat warga lembah.",
];

export const FLORA_DAILY_REQUESTS: FloraDailyRequest[] = [
  {
    id: "flora-garlic-supply",
    title: "Pesanan Bawang Putih Segar",
    seedId: "garlic",
    cropName: "Bawang Putih",
    qty: 2,
    requiredFloraLevel: 1,
    rewardCoins: 72,
    rewardValleyPoints: 30,
    bonusSeedId: "scallion",
    bonusSeedName: "Benih Daun Bawang",
    bonusSeedQty: 1,
  },
  {
    id: "flora-scallion-bundle",
    title: "Ikatan Daun Bawang",
    seedId: "scallion",
    cropName: "Daun Bawang",
    qty: 2,
    requiredFloraLevel: 1,
    rewardCoins: 80,
    rewardValleyPoints: 32,
    bonusSeedId: "carrot",
    bonusSeedName: "Benih Wortel",
    bonusSeedQty: 1,
  },
  {
    id: "flora-carrot-bunch",
    title: "Ikatan Wortel Kebun",
    seedId: "carrot",
    cropName: "Wortel Lembah",
    qty: 2,
    requiredFloraLevel: 1,
    rewardCoins: 100,
    rewardValleyPoints: 35,
    bonusSeedId: "cabbage",
    bonusSeedName: "Benih Sawi Putih",
    bonusSeedQty: 1,
  },
  {
    id: "flora-cabbage-harvest",
    title: "Sawi Putih Pilihan",
    seedId: "cabbage",
    cropName: "Sawi Putih",
    qty: 1,
    requiredFloraLevel: 2,
    rewardCoins: 98,
    rewardValleyPoints: 42,
    bonusSeedId: "ginger",
    bonusSeedName: "Benih Jahe",
    bonusSeedQty: 1,
  },
  {
    id: "flora-ginger-warm",
    title: "Jahe Hangat Dapur",
    seedId: "ginger",
    cropName: "Jahe Hangat",
    qty: 1,
    requiredFloraLevel: 3,
    rewardCoins: 140,
    rewardValleyPoints: 50,
    bonusSeedId: "rainbow-mushroom",
    bonusSeedName: "Benih Jamur Pelangi",
    bonusSeedQty: 1,
  },
  {
    id: "flora-mushroom-basket",
    title: "Keranjang Jamur Pelangi",
    seedId: "rainbow-mushroom",
    cropName: "Jamur Pelangi",
    qty: 1,
    requiredFloraLevel: 3,
    rewardCoins: 242,
    rewardValleyPoints: 55,
    bonusSeedId: "chili",
    bonusSeedName: "Benih Cabai Merah",
    bonusSeedQty: 1,
  },
  {
    id: "flora-chili-spice",
    title: "Cabai Merah Pilihan",
    seedId: "chili",
    cropName: "Cabai Merah",
    qty: 1,
    requiredFloraLevel: 4,
    rewardCoins: 330,
    rewardValleyPoints: 65,
    bonusSeedId: "garlic",
    bonusSeedName: "Benih Bawang Putih",
    bonusSeedQty: 2,
  },
];

export const KOKO_DAILY_NOTES: string[] = [
  "Banyak pendaki mampir pagi ini cari makanan hangat di warung Pak Koko.",
  "Wangi api unggun dari pinggir lapangan sampai juga ke teras warung.",
  "Susu hangat dan camilan baru saja Pak Koko susun rapi di meja depan.",
  "Kata para pemancing, arus sungai lagi tenang buat cari ikan segar.",
  "Kristal kuarsa dan amber masih dicari warga buat hiasan lentera lembah.",
  "Makin ramai yang mampir ke lembah, makin hangat suasana warung Pak Koko.",
  "Makasih ya sudah sering jagain Juro dan mampir ke warung Pak Koko.",
];

export const KOKO_DAILY_REQUESTS: KokoDailyRequest[] = [
  {
    id: "koko-roasted-garlic",
    title: "Bawang Panggang Etalase",
    itemKind: "dish",
    itemId: "roasted-garlic-skewers",
    itemName: "Bawang Panggang Harum",
    qty: 1,
    rewardCoins: 55,
    rewardValleyPoints: 35,
    bonusFoodId: "warm-milk",
    bonusFoodName: "Susu Hangat Murni",
    bonusFoodQty: 1,
  },
  {
    id: "koko-mas-lembah",
    title: "Ikan Mas Dapur Warung",
    itemKind: "fish",
    itemId: "mas-lembah",
    itemName: "Ikan Mas Lembah",
    qty: 1,
    rewardCoins: 52,
    rewardValleyPoints: 35,
    bonusFoodId: "warm-milk",
    bonusFoodName: "Susu Hangat Murni",
    bonusFoodQty: 1,
  },
  {
    id: "koko-quartz-lamp",
    title: "Kuarsa Lentera Toko",
    itemKind: "crystal",
    itemId: "quartz",
    itemName: "Kristal Kuarsa",
    qty: 1,
    rewardCoins: 52,
    rewardValleyPoints: 35,
    bonusFoodId: "melon-cubes",
    bonusFoodName: "Potongan Melon Embun",
    bonusFoodQty: 1,
  },
  {
    id: "koko-roasted-carrot",
    title: "Camilan Wortel Panggang",
    itemKind: "dish",
    itemId: "roasted-carrot",
    itemName: "Wortel Panggang",
    qty: 1,
    rewardCoins: 68,
    rewardValleyPoints: 42,
    bonusFoodId: "melon-cubes",
    bonusFoodName: "Potongan Melon Embun",
    bonusFoodQty: 1,
  },
  {
    id: "koko-nila-kristal",
    title: "Nila Segar Dermaga",
    itemKind: "fish",
    itemId: "nila-kristal",
    itemName: "Ikan Nila Kristal",
    qty: 1,
    rewardCoins: 60,
    rewardValleyPoints: 38,
    bonusFoodId: "warm-milk",
    bonusFoodName: "Susu Hangat Murni",
    bonusFoodQty: 1,
  },
  {
    id: "koko-amber-polish",
    title: "Amber Pajangan Warung",
    itemKind: "crystal",
    itemId: "amber",
    itemName: "Kristal Amber",
    qty: 1,
    rewardCoins: 76,
    rewardValleyPoints: 48,
    bonusFoodId: "melon-cubes",
    bonusFoodName: "Potongan Melon Embun",
    bonusFoodQty: 1,
  },
  {
    id: "koko-cabbage-soup",
    title: "Sup Sawi Penghangat",
    itemKind: "dish",
    itemId: "cabbage-warm-soup",
    itemName: "Sup Sawi Hangat",
    qty: 1,
    rewardCoins: 84,
    rewardValleyPoints: 50,
    bonusFoodId: "warm-milk",
    bonusFoodName: "Susu Hangat Murni",
    bonusFoodQty: 1,
  },
  {
    id: "koko-grilled-fish",
    title: "Bekal Ikan Bakar",
    itemKind: "dish",
    itemId: "grilled-river-fish",
    itemName: "Ikan Bakar",
    qty: 1,
    rewardCoins: 72,
    rewardValleyPoints: 55,
    bonusFoodId: "melon-cubes",
    bonusFoodName: "Potongan Melon Embun",
    bonusFoodQty: 1,
  },
  {
    id: "koko-ginger-tea",
    title: "Teh Jahe Penjaga Warung",
    itemKind: "dish",
    itemId: "ginger-herb-tea",
    itemName: "Teh Jahe Hangat",
    qty: 1,
    rewardCoins: 152,
    rewardValleyPoints: 60,
    bonusFoodId: "warm-milk",
    bonusFoodName: "Susu Hangat Murni",
    bonusFoodQty: 1,
  },
];

export const VISITOR_DAILY_DIALOGUES: Record<VisitorId, string[]> = {
  "lantern-fox": [
    "Lenteraku redup di dekat dermaga. Ikan legendaris sungai selalu membuat cahayanya kembali jernih.",
    "Arus lembah malam ini membawa riak perak. Aku mencari tangkapan terbaik untuk koleksi sungai.",
    "Setiap sisik ikan langka menyimpan cerita dari hulu bukit yang jarang dikunjungi.",
    "Dermaga ini terasa jauh lebih damai dibanding hutan kabut di seberang bukit.",
    "Jika kamu menangkap koi mistis atau pelangi, bawalah padaku sebelum lentera padam.",
    "Terima kasih sudah menjaga sungai lembah tetap bersih bagi para penghuni air.",
  ],
  "season-traveler": [
    "Perjalanan melintasi tiga bukit cukup melelahkan. Sepiring hidangan hangat pasti memulihkan tenaga.",
    "Angin musim ini membawa kabar dari lembah utara. Masakan api unggun di sini terkenal sangat lezat.",
    "Aku mencatat resep rumahan dari setiap tempat yang kusinggahi dalam jurnal perjalanan.",
    "Cahaya api unggun lembah selalu mudah dikenali bahkan dari balik kabut senja.",
    "Hidangan sederhana yang dimasak dengan telaten selalu terasa lebih istimewa di perjalanan.",
    "Persediaan ranselku sudah menipis, satu hidangan buatanmu akan sangat berarti hari ini.",
  ],
};

export const VISITOR_SHOP_GREETINGS: Record<VisitorId, string[]> = {
  "lantern-fox": [
    "Halo, lentera di dermaga masih hangat. Mau lihat ikan atau barter tangkapan?",
    "Malam tenang sekali di tepi sungai. Mau beli ikan segar atau tukar sama Rubah?",
  ],
  "season-traveler": [
    "Halo, habis melintasi bukit utara. Mau lihat ramuan atau barter bekal hangat?",
    "Api unggun di sini hangat sekali. Mau cek ramuan atau tukar hidangan?",
  ],
};

export const VISITOR_BARTER_SPEECH: Record<VisitorId, string> = {
  "lantern-fox": "Ada satu ikan legendaris dari sungai? Tukar dengan berlian terang ini.",
  "season-traveler": "Ada satu hidangan hangat buat bekal? Tukar dengan kristal zamrud ini.",
};

export const VISITOR_COMPLETED_DIALOGUES: Record<VisitorId, string> = {
  "lantern-fox": "Tangkapan ini indah sekali. Lentera kembali terang, sampai jumpa besok.",
  "season-traveler": "Masakan yang sangat menghangatkan badan. Semoga perjalanan di lembah selalu menyenangkan.",
};

export const VISITOR_AFFINITY_TIERS: VisitorAffinityTier[] = [
  { level: 1, minTrades: 0, title: "Tamu Baru", bonusCoins: 0, bonusValleyPoints: 10 },
  { level: 2, minTrades: 1, title: "Kenalan Lembah", bonusCoins: 20, bonusValleyPoints: 15 },
  { level: 3, minTrades: 3, title: "Sahabat Lembah", bonusCoins: 40, bonusValleyPoints: 20 },
  { level: 4, minTrades: 6, title: "Mitra Setia", bonusCoins: 65, bonusValleyPoints: 25 },
];
