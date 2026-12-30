import {
  JURO_BED_POS,
  JURO_BENCH_POS,
  JURO_CAMPFIRE_POS,
  JURO_FARM_POS,
  JURO_FISHING_PIER_POS,
  JURO_MINE_POS,
  JURO_NOTICE_BOARD_POS,
  JURO_PANGSIT_PORTAL_POS,
  JURO_SEED_NPC_POS,
  JURO_SHOP_POS,
  JURO_TRAMPOLINE_POS,
  JURO_VISITOR_FOX_POS,
} from "../engine/world/mapTerrain";

export type ValleyTourIconName =
  | "ui_hud"
  | "bed"
  | "trampoline"
  | "overlook"
  | "campfire"
  | "farm"
  | "bibi_flora"
  | "notice_board"
  | "shop"
  | "fishing"
  | "mine"
  | "pangsit_portal"
  | "visitors";

export interface ValleyTourStep {
  id: string;
  title: string;
  hint: string;
  iconName: ValleyTourIconName;
  targetPos: [number, number, number];
  cameraOffset: [number, number, number];
}

/**
 * Guided 3D valley tour pairing concise 1-line tutorials with live visual UI previews
 * of every page, modal, and 3D landmark in the valley.
 */
export const VALLEY_TOUR_STEPS: ValleyTourStep[] = [
  {
    id: "ui_hud",
    title: "HUD, Stat & Evolusi",
    hint: "Pantau Stat Juro (Kenyang, Energi, Senang, Bersih, Sayang), Evolusi, serta ketuk Dompet Koin dan Berlian untuk membuka halaman Top Up.",
    iconName: "ui_hud",
    targetPos: [0, 0.7, 0],
    cameraOffset: [10.0, 9.2, 10.5],
  },
  {
    id: "bed",
    title: "Tempat Tidur Bukit Santai",
    hint: "Ketuk sofa di bukit barat atau pilih Tidur agar Juro beristirahat memulihkan energi.",
    iconName: "bed",
    targetPos: [JURO_BED_POS.x, 1.5, JURO_BED_POS.z],
    cameraOffset: [7.5, 6.2, 6.5],
  },
  {
    id: "trampoline",
    title: "Trampolin Jamur",
    hint: "Ketuk jamur untuk langsung mengajak Juro melompat dan menambah kebahagiaan.",
    iconName: "trampoline",
    targetPos: [JURO_TRAMPOLINE_POS.x, 1.1, JURO_TRAMPOLINE_POS.z],
    cameraOffset: [6.5, 5.8, 7.2],
  },
  {
    id: "overlook",
    title: "Pos Pandang Selatan",
    hint: "Ketuk bangku dekat teleskop agar Juro berjalan dan duduk santai menikmati suasana lembah.",
    iconName: "overlook",
    targetPos: [JURO_BENCH_POS.x, 1.8, JURO_BENCH_POS.z],
    cameraOffset: [-5.5, 5.8, -7.2],
  },
  {
    id: "campfire",
    title: "Api Unggun (Memasak)",
    hint: "Ketuk api unggun lalu tahan dan lepas tombol Kipas Api untuk menjaga panas di zona hijau.",
    iconName: "campfire",
    targetPos: [JURO_CAMPFIRE_POS.x, 0.9, JURO_CAMPFIRE_POS.z],
    cameraOffset: [6.8, 5.4, -6.2],
  },
  {
    id: "farm",
    title: "Kebun Lembah",
    hint: "Ketuk petak tanah untuk menanam benih, menyiram, dan memanen tanaman bernilai tinggi.",
    iconName: "farm",
    targetPos: [JURO_FARM_POS.x, 0.6, JURO_FARM_POS.z],
    cameraOffset: [9.0, 9.5, 11.0],
  },
  {
    id: "bibi_flora",
    title: "Kios Bibi Flora",
    hint: "Penuhi Permintaan Harian, beli benih, jual hasil panen, dan renovasi Kios hingga Lv.4 untuk membuka benih langka.",
    iconName: "bibi_flora",
    targetPos: [JURO_SEED_NPC_POS.x, 1.2, JURO_SEED_NPC_POS.z],
    cameraOffset: [-4.8, 5.4, 7.2],
  },
  {
    id: "notice_board",
    title: "Papan Pengumuman",
    hint: "Ketuk papan kayu di sebelah Bibi Flora untuk mengklaim Misi, Tonggak, dan mengirim Pesanan Lembah.",
    iconName: "notice_board",
    targetPos: [JURO_NOTICE_BOARD_POS.x, 1.2, JURO_NOTICE_BOARD_POS.z],
    cameraOffset: [-4.5, 5.2, 6.8],
  },
  {
    id: "shop",
    title: "Warung Pak Koko",
    hint: "Penuhi Permintaan Pak Koko, belanja kebutuhan Juro, jual kristal, dan renovasi Warung hingga Lv.4.",
    iconName: "shop",
    targetPos: [JURO_SHOP_POS.x + 2.2, 1.2, JURO_SHOP_POS.z - 0.8],
    cameraOffset: [-6.5, 7.2, 9.0],
  },
  {
    id: "fishing",
    title: "Dermaga Memancing",
    hint: "Tahan Lempar Kail hingga zona hijau lalu gulung senar untuk mendapat ikan atau peti Berlian.",
    iconName: "fishing",
    targetPos: [JURO_FISHING_PIER_POS.x, 0.3, JURO_FISHING_PIER_POS.z],
    cameraOffset: [6.5, 6.5, 7.5],
  },
  {
    id: "mine",
    title: "Gerbang Tambang",
    hint: "Masuk ke gua batu dan ketuk petak batu menggunakan Stamina untuk menggali kristal.",
    iconName: "mine",
    targetPos: [JURO_MINE_POS.x - 1.5, 1.2, JURO_MINE_POS.z - 1.5],
    cameraOffset: [8.5, 7.5, 8.5],
  },
  {
    id: "pangsit_portal",
    title: "Portal Toko Pangsit",
    hint: "Masuk lewat gapura di ujung sungai untuk meracik, melipat, memasak, dan menyajikan pangsit ke pelanggan.",
    iconName: "pangsit_portal",
    targetPos: [JURO_PANGSIT_PORTAL_POS.x, 1.5, JURO_PANGSIT_PORTAL_POS.z],
    cameraOffset: [-7.5, 6.2, -7.5],
  },
  {
    id: "visitors",
    title: "Tamu Misterius Lembah",
    hint: "Tukar tangkapan atau hidangan dengan Rubah Lentera dan Pengelana untuk Berlian, serta beli Ramuan di Pengelana Musim.",
    iconName: "visitors",
    targetPos: [JURO_VISITOR_FOX_POS.x, 0.9, JURO_VISITOR_FOX_POS.z],
    cameraOffset: [-6.5, 6.2, -7.2],
  },
];
