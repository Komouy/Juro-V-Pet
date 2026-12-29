export type RitualStepId = "meal" | "fresh" | "bond";

export type DailyWishTrigger =
  | "feed"
  | "bath"
  | "play"
  | "trampoline"
  | "bench"
  | "sleep"
  | "pet";

export interface RitualStepSpec {
  id: RitualStepId;
  label: string;
  shortLabel: string;
  description: string;
  trayShortcut?: "food" | "bath" | "toy";
}

export interface DailyWishSpec {
  id: string;
  trigger: DailyWishTrigger;
  title: string;
  hint: string;
  trayShortcut?: "food" | "bath" | "toy" | "sleep";
  rewardCoins: number;
  rewardXp: number;
  rewardAffection: number;
  speechEarly: string;
  speechMid: string;
  speechMature: string;
}

export const RITUAL_STEPS: RitualStepSpec[] = [
  {
    id: "meal",
    label: "Santapan Hangat",
    shortLabel: "Makan",
    description: "Berikan camilan, panen kebun, ikan, atau masakan.",
    trayShortcut: "food",
  },
  {
    id: "fresh",
    label: "Mandi Segar",
    shortLabel: "Mandi",
    description: "Bersihkan tubuh Juro agar kembali wangi.",
    trayShortcut: "bath",
  },
  {
    id: "bond",
    label: "Waktu Ceria",
    shortLabel: "Ceria",
    description: "Ajak bermain, elus, duduk di bangku, atau istirahat.",
    trayShortcut: "toy",
  },
];

export const FULL_RITUAL_BONUS_COINS = 50;
export const FULL_RITUAL_BONUS_XP = 30;
export const FULL_RITUAL_BONUS_AFFECTION = 10;

export const DAILY_WISH_CATALOG: DailyWishSpec[] = [
  {
    id: "wish-feed",
    trigger: "feed",
    title: "Cicipi camilan hangat",
    hint: "Berikan makanan apa saja kepada Juro",
    trayShortcut: "food",
    rewardCoins: 40,
    rewardXp: 25,
    rewardAffection: 8,
    speechEarly: "Hore, makanan yang Juro mau hari ini! Enak sekali, terima kasih ya.",
    speechMid: "Wah, perut Juro langsung hangat dan senang! Kamu selalu tahu mauku.",
    speechMature: "Terima kasih sudah menyiapkan santapan hari ini. Hangatnya membuat hati Juro tenang.",
  },
  {
    id: "wish-bath",
    trigger: "bath",
    title: "Mandi busa segar",
    hint: "Sabuni dan bilas tubuh Juro hingga bersih",
    trayShortcut: "bath",
    rewardCoins: 40,
    rewardXp: 25,
    rewardAffection: 8,
    speechEarly: "Segar sekali! Tubuh Juro jadi bersih dan wangi hari ini.",
    speechMid: "Busa lembutnya bikin Juro ringan sekali. Ayo jalan-jalan di lembah!",
    speechMature: "Air lembah selalu menyegarkan pikiran. Terima kasih sudah merawat Juro dengan telaten.",
  },
  {
    id: "wish-play",
    trigger: "play",
    title: "Bermain mainan bersama",
    hint: "Ajak Juro bermain dengan mainan dari menu",
    trayShortcut: "toy",
    rewardCoins: 40,
    rewardXp: 25,
    rewardAffection: 8,
    speechEarly: "Asyik banget bermain bersamamu! Juro jadi makin semangat hari ini.",
    speechMid: "Main bersama itu bagian paling seru di lembah. Kapan-kapan main lagi ya!",
    speechMature: "Waktu bermain bersamamu selalu menjadi kenangan hangat bagi Juro.",
  },
  {
    id: "wish-trampoline",
    trigger: "trampoline",
    title: "Melompat di trampolin jamur",
    hint: "Klik trampolin jamur di halaman lembah",
    rewardCoins: 45,
    rewardXp: 25,
    rewardAffection: 8,
    speechEarly: "Lompatannya tinggi sekali! Trampolin jamur ini seru banget hari ini.",
    speechMid: "Dari atas lompatan, seluruh bunga di lembah kelihatan kecil dan lucu!",
    speechMature: "Lompatan ringan di trampolin membuat hari terasa jauh lebih ceria.",
  },
  {
    id: "wish-bench",
    trigger: "bench",
    title: "Duduk santai di bangku bukit",
    hint: "Klik bangku kayu di area bukit lembah",
    rewardCoins: 45,
    rewardXp: 25,
    rewardAffection: 8,
    speechEarly: "Angin di bukit sejuk sekali. Juro senang duduk santai di sini.",
    speechMid: "Pemandangan lembah dari bangku ini tenang banget, enak buat istirahat sebentar.",
    speechMature: "Duduk di bukit sambil mendengar angin membuat Juro bersyukur tinggal bersamamu.",
  },
  {
    id: "wish-sleep",
    trigger: "sleep",
    title: "Istirahat siang di sofa",
    hint: "Arahkan Juro tidur di sofa empuk",
    trayShortcut: "sleep",
    rewardCoins: 40,
    rewardXp: 25,
    rewardAffection: 8,
    speechEarly: "Sofanya empuk sekali... mata Juro jadi tenang dan nyaman.",
    speechMid: "Istirahat sebentar membuat tenaga Juro cepat penuh lagi. Terima kasih ya.",
    speechMature: "Beristirahat dengan tenang di rumah adalah hadiah terbaik hari ini.",
  },
  {
    id: "wish-pet",
    trigger: "pet",
    title: "Elusan lembut di kepala",
    hint: "Ketuk dua kali tubuh Juro untuk mengelus",
    rewardCoins: 40,
    rewardXp: 25,
    rewardAffection: 10,
    speechEarly: "Nyaman sekali dielus seperti ini! Juro sayang sekali padamu.",
    speechMid: "Elusanmu selalu bikin hari Juro terasa hangat dan penuh senyum.",
    speechMature: "Terima kasih atas kasih sayangmu. Dampinganmu berarti besar bagi Juro.",
  },
];
