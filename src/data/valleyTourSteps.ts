import {
  JURO_BED_POS,
  JURO_CAMPFIRE_POS,
  JURO_FARM_POS,
  JURO_FISHING_PIER_POS,
  JURO_MINE_POS,
  JURO_SHOP_POS,
  JURO_TRAMPOLINE_POS,
} from "../engine/world/mapTerrain";

export type ValleyTourIconName =
  | "bed"
  | "trampoline"
  | "campfire"
  | "farm"
  | "shop"
  | "fishing"
  | "mine";

export interface ValleyTourStep {
  id: string;
  title: string;
  hint: string;
  iconName: ValleyTourIconName;
  targetPos: [number, number, number];
  cameraOffset: [number, number, number];
}

/**
 * 7-stop guided 3D camera tour shown once after the first-time intro animation.
 */
export const VALLEY_TOUR_STEPS: ValleyTourStep[] = [
  {
    id: "bed",
    title: "Tempat Tidur",
    hint: "Istirahatkan Juro untuk memulihkan energi.",
    iconName: "bed",
    targetPos: [JURO_BED_POS.x, 1.5, JURO_BED_POS.z],
    cameraOffset: [7.5, 6.2, 6.5],
  },
  {
    id: "trampoline",
    title: "Trampolin Jamur",
    hint: "Ajak Juro melompat agar semakin ceria.",
    iconName: "trampoline",
    targetPos: [JURO_TRAMPOLINE_POS.x, 1.1, JURO_TRAMPOLINE_POS.z],
    cameraOffset: [6.5, 5.8, 7.2],
  },
  {
    id: "campfire",
    title: "Api Unggun",
    hint: "Masak hasil kebun dan ikan menjadi hidangan bernutrisi tinggi.",
    iconName: "campfire",
    targetPos: [JURO_CAMPFIRE_POS.x, 0.9, JURO_CAMPFIRE_POS.z],
    cameraOffset: [6.8, 5.4, -6.2],
  },
  {
    id: "farm",
    title: "Kebun Lembah",
    hint: "Beli benih dari Bibi Flora, tanam, dan panen.",
    iconName: "farm",
    targetPos: [JURO_FARM_POS.x, 0.6, JURO_FARM_POS.z],
    cameraOffset: [9.0, 9.5, 11.0],
  },
  {
    id: "shop",
    title: "Warung",
    hint: "Beli makanan, mainan, aksesoris, dan ramuan.",
    iconName: "shop",
    targetPos: [JURO_SHOP_POS.x + 2.2, 1.2, JURO_SHOP_POS.z - 0.8],
    cameraOffset: [-6.5, 7.2, 9.0],
  },
  {
    id: "fishing",
    title: "Dermaga Memancing",
    hint: "Tangkap ikan untuk dijual atau dimakan Juro.",
    iconName: "fishing",
    targetPos: [JURO_FISHING_PIER_POS.x, 0.3, JURO_FISHING_PIER_POS.z],
    cameraOffset: [6.5, 6.5, 7.5],
  },
  {
    id: "mine",
    title: "Gerbang Tambang",
    hint: "Gali batu untuk mendapatkan kristal berharga.",
    iconName: "mine",
    targetPos: [JURO_MINE_POS.x - 1.5, 1.2, JURO_MINE_POS.z - 1.5],
    cameraOffset: [8.5, 7.5, 8.5],
  },
];
