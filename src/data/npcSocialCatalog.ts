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
  "Embun pagi hari ini cukup lembap, cocok untuk menyemai stroberi dan wortel segar.",
  "Tanah kebun lembah sedang subur sekali. Jangan lupa siram tunas agar cepat panen.",
  "Angin selatan membawa aroma manis dari ladang. Hasil panen bermutasi sangat diminati warga.",
  "Cahaya siang ini hangat dan merata, waktu terbaik merawat labu di barisan belakang.",
  "Benih langka baru saja tiba dari lereng timur. Periksa rak sebelum restok berikutnya.",
  "Akar tanaman akan tumbuh lebih kuat bila rutin dirawat bersama di kebun lembah.",
  "Malam nanti langit tampak jernih. Tanaman yang ditanam malam hari berpeluang bermutasi cahaya bulan.",
];

export const FLORA_DAILY_REQUESTS: FloraDailyRequest[] = [
  {
    id: "flora-strawberry-jam-supply",
    title: "Pesanan Stroberi Segar",
    seedId: "strawberry",
    cropName: "Stroberi Lembah",
    qty: 2,
    requiredFloraLevel: 1,
    rewardCoins: 75,
    rewardValleyPoints: 20,
    bonusSeedId: "honey-pumpkin",
    bonusSeedName: "Benih Labu",
    bonusSeedQty: 1,
  },
  {
    id: "flora-carrot-bunch",
    title: "Ikatan Wortel Kebun",
    seedId: "carrot",
    cropName: "Wortel Lembah",
    qty: 2,
    requiredFloraLevel: 1,
    rewardCoins: 95,
    rewardValleyPoints: 25,
    bonusSeedId: "melon",
    bonusSeedName: "Benih Melon",
    bonusSeedQty: 1,
  },
  {
    id: "flora-pumpkin-harvest",
    title: "Labu Musim Hangat",
    seedId: "honey-pumpkin",
    cropName: "Labu",
    qty: 1,
    requiredFloraLevel: 2,
    rewardCoins: 130,
    rewardValleyPoints: 30,
    bonusSeedId: "rainbow-mushroom",
    bonusSeedName: "Benih Jamur Pelangi",
    bonusSeedQty: 1,
  },
  {
    id: "flora-melon-sweet",
    title: "Melon Embun Pilihan",
    seedId: "melon",
    cropName: "Melon Embun",
    qty: 1,
    requiredFloraLevel: 3,
    rewardCoins: 165,
    rewardValleyPoints: 35,
    bonusSeedId: "star-flower",
    bonusSeedName: "Benih Bunga Bintang",
    bonusSeedQty: 1,
  },
];

export const KOKO_DAILY_NOTES: string[] = [
  "Banyak pendaki mampir pagi ini mencari hidangan hangat sebelum menuju tambang.",
  "Aroma api unggun dari pinggir lapangan terasa sampai ke etalase warung hari ini.",
  "Stok susu hangat dan camilan baru saja saya tata rapi di rak depan.",
  "Para pemancing berkata arus sungai cukup tenang untuk menangkap nila dan mas segar.",
  "Kristal kuarsa dan amber dari lantai dangkal tetap laku keras untuk lentera lembah.",
  "Semakin rapi warung ini direnovasi, semakin baik pula harga tukar hasil tambangmu.",
  "Terima kasih sudah rutin menjaga Juro dan membantu persediaan warung tetap lengkap.",
];

export const KOKO_DAILY_REQUESTS: KokoDailyRequest[] = [
  {
    id: "koko-strawberry-jam",
    title: "Selai untuk Etalase",
    itemKind: "dish",
    itemId: "strawberry-jam",
    itemName: "Selai Stroberi",
    qty: 1,
    rewardCoins: 90,
    rewardValleyPoints: 25,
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
    rewardCoins: 65,
    rewardValleyPoints: 25,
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
    rewardCoins: 80,
    rewardValleyPoints: 25,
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
    rewardCoins: 110,
    rewardValleyPoints: 30,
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
    rewardCoins: 75,
    rewardValleyPoints: 25,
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
    rewardCoins: 120,
    rewardValleyPoints: 35,
    bonusFoodId: "melon-cubes",
    bonusFoodName: "Potongan Melon Embun",
    bonusFoodQty: 1,
  },
  {
    id: "koko-grilled-fish",
    title: "Bekal Ikan Bakar",
    itemKind: "dish",
    itemId: "grilled-river-fish",
    itemName: "Ikan Bakar",
    qty: 1,
    rewardCoins: 140,
    rewardValleyPoints: 40,
    bonusFoodId: "melon-cubes",
    bonusFoodName: "Potongan Melon Embun",
    bonusFoodQty: 1,
  },
];

export const VISITOR_DAILY_DIALOGUES: Record<VisitorId, string[]> = {
  "lantern-fox": [
    "Lenteraku redup di dekat dermaga. Ikan epik sungai selalu membuat cahayanya kembali jernih.",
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

export const VISITOR_COMPLETED_DIALOGUES: Record<VisitorId, string> = {
  "lantern-fox": "Tangkapan ini indah sekali. Lenteraku kembali terang, sampai jumpa besok.",
  "season-traveler": "Masakan yang sangat menghangatkan badan. Semoga perjalananmu di lembah selalu menyenangkan.",
};

export const VISITOR_AFFINITY_TIERS: VisitorAffinityTier[] = [
  { level: 1, minTrades: 0, title: "Tamu Baru", bonusCoins: 0, bonusValleyPoints: 10 },
  { level: 2, minTrades: 1, title: "Kenalan Lembah", bonusCoins: 25, bonusValleyPoints: 15 },
  { level: 3, minTrades: 3, title: "Sahabat Lembah", bonusCoins: 50, bonusValleyPoints: 20 },
  { level: 4, minTrades: 6, title: "Mitra Setia", bonusCoins: 80, bonusValleyPoints: 25 },
];
