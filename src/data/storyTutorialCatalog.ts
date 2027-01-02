import {
  JURO_FARM_POS,
  JURO_NOTICE_BOARD_POS,
  JURO_SEED_NPC_POS,
  JURO_SHOP_POS,
  JURO_VISITOR_FOX_POS,
  JURO_VISITOR_TRAVELER_POS,
} from "../engine/world/worldLandmarks";
import { getActiveVisitorsForDate, type VisitorId } from "./visitorCatalog";
import type { SeedId } from "./farmCatalog";

export type StoryTutorialStepId =
  | "first_steps"
  | "meet_flora"
  | "plant_seed"
  | "meet_koko"
  | "meet_visitor"
  | "visit_board";

export type StoryTutorialEventKey =
  | "juro_move_or_pet"
  | "npc_talk:flora"
  | "farm_plant"
  | "npc_talk:koko"
  | "npc_talk:visitor"
  | "open_notice_board";

export type StoryHudHighlightTarget =
  | "stat_bars"
  | "context_action"
  | "minimap"
  | "sidebar"
  | null;

export interface StoryTutorialReward {
  coins?: number;
  diamonds?: number;
  seed?: { seedId: SeedId; qty: number; label: string };
  food?: { foodId: string; qty: number; label: string };
}

export interface StoryTutorialStepSpec {
  id: StoryTutorialStepId;
  eventKey: StoryTutorialEventKey;
  title: string;
  controlHint: string;
  storyLine: string;
  hudHighlight: StoryHudHighlightTarget;
  reward: StoryTutorialReward;
  /** Optional NPC speaker ID targeted by this step */
  targetNpc?: "flora" | "koko" | "active_visitor";
  /** Optional landmark pin ID used when the player taps "Arahkan" */
  navigateKind?: "none" | "flora" | "farm" | "koko" | "active_visitor" | "notice_board";
}

export const STORY_TUTORIAL_STEPS: readonly StoryTutorialStepSpec[] = [
  {
    id: "first_steps",
    eventKey: "juro_move_or_pet",
    title: "Langkah Pertama Bersama Juro",
    controlHint: "Gerakkan Juro atau ketuk dua kali untuk mengusapnya",
    storyLine:
      "Juro baru tiba dari dapur Toko Pangsit. Pantau 4 status di kiri atas dan ajak Juro melangkah.",
    hudHighlight: "stat_bars",
    reward: { coins: 30 },
    navigateKind: "none",
  },
  {
    id: "meet_flora",
    eventKey: "npc_talk:flora",
    title: "Kenalan dengan Bibi Flora",
    controlHint: "Ketuk Bibi Flora atau tombol aksi di kanan bawah",
    storyLine:
      "Bibi Flora melambaikan tangan dari kios benih di tepi kebun untuk menyambut Juro.",
    hudHighlight: "context_action",
    reward: { seed: { seedId: "garlic", qty: 2, label: "Benih Bawang Putih" } },
    targetNpc: "flora",
    navigateKind: "flora",
  },
  {
    id: "plant_seed",
    eventKey: "farm_plant",
    title: "Tanam Benih Pertama",
    controlHint: "Ketuk petak kebun kosong lalu pilih benih",
    storyLine:
      "Coba tanam benih titipan Bibi Flora di bedengan kebun tepat di sebelah kiosnya.",
    hudHighlight: "context_action",
    reward: { coins: 40 },
    navigateKind: "farm",
  },
  {
    id: "meet_koko",
    eventKey: "npc_talk:koko",
    title: "Mampir ke Warung Pak Koko",
    controlHint: "Buka Peta Mini di kanan atas atau berjalan ke timur",
    storyLine:
      "Pak Koko menjaga Warung bekal dan bahan pangsit di sisi timur lembah.",
    hudHighlight: "minimap",
    reward: { coins: 40, food: { foodId: "biscuit", qty: 1, label: "Biskuit Juro" } },
    targetNpc: "koko",
    navigateKind: "koko",
  },
  {
    id: "meet_visitor",
    eventKey: "npc_talk:visitor",
    title: "Sapa Tamu Lembah Hari Ini",
    controlHint: "Temui tamu harian di dekat dermaga atau api unggun",
    storyLine:
      "Setiap hari ada tamu misterius yang singgah membawa barter Berlian dan Ramuan.",
    hudHighlight: "minimap",
    reward: { coins: 50 },
    targetNpc: "active_visitor",
    navigateKind: "active_visitor",
  },
  {
    id: "visit_board",
    eventKey: "open_notice_board",
    title: "Papan Pengumuman & Tombol Cepat",
    controlHint: "Buka Papan Pengumuman; tahan Juro atau klik kanan untuk ekspresi",
    storyLine:
      "Cek Papan Pengumuman untuk Misi Harian dan Pesanan Lembah. Menu kiri menyimpan Pengaturan dan Misi.",
    hudHighlight: "sidebar",
    reward: { coins: 80, diamonds: 1 },
    navigateKind: "notice_board",
  },
] as const;

export interface StoryNpcIntroDialogue {
  greeting: string;
  actionLabel: string;
  afterNote: string;
}

export const STORY_NPC_INTRO_DIALOGUES: Record<
  "flora" | "koko" | VisitorId,
  StoryNpcIntroDialogue
> = {
  flora: {
    greeting:
      "Wah, ada pangsit kecil yang baru datang di lembah! Bibi Flora yang merawat kios benih ini. Nih, Bibi titipkan dua benih bawang putih buat dicoba ditanam di kebun sebelah ya.",
    actionLabel: "Terima Benih",
    afterNote: "Tanah di sebelah kios sedang subur, yuk langsung tanam satu benih.",
  },
  koko: {
    greeting:
      "Halo pendatang baru! Warung Pak Koko sedia makanan, mainan, sampai bahan dasar Toko Pangsit. Ambil satu biskuit ini buat bekal Juro di jalan.",
    actionLabel: "Terima Bekal",
    afterNote: "Kalau koin sudah terkumpul, jangan lupa mampir belanja lagi ya.",
  },
  "lantern-fox": {
    greeting:
      "Lentera di tepi dermaga terasa hangat saat Juro lewat. Aku Rubah Lentera, suka menukar ikan langka lembah dengan Berlian berkilau.",
    actionLabel: "Salam Kenal",
    afterNote: "Kapan pun Juro memancing di dermaga, datang saja ke tempatku.",
  },
  "season-traveler": {
    greeting:
      "Aroma hangat di dekat api unggun membawa tamu baru ternyata. Aku Pengelana Musim, selalu mencari hidangan lembah dan membawa ramuan pilihan.",
    actionLabel: "Salam Kenal",
    afterNote: "Bila nanti sudah memasak hidangan hangat, mampirlah bertukar denganku.",
  },
};

export interface ResolvedStoryTarget {
  x: number;
  z: number;
  beaconY: number;
  label: string;
  visitorId?: VisitorId;
}

/**
 * Resolves the live 3D world position and label for the current story tutorial step.
 * Automatically picks today's active visitor (Rubah Lentera or Pengelana Musim).
 */
export function resolveStoryStepTarget(
  step: StoryTutorialStepSpec,
  date: Date = new Date()
): ResolvedStoryTarget | null {
  switch (step.navigateKind) {
    case "flora":
      return {
        x: JURO_SEED_NPC_POS.x,
        z: JURO_SEED_NPC_POS.z,
        beaconY: 2.35,
        label: "Bibi Flora",
      };
    case "farm":
      return {
        x: JURO_FARM_POS.x,
        z: JURO_FARM_POS.z,
        beaconY: 1.55,
        label: "Kebun Lembah",
      };
    case "koko":
      return {
        x: JURO_SHOP_POS.x,
        z: JURO_SHOP_POS.z,
        beaconY: 2.55,
        label: "Warung Pak Koko",
      };
    case "active_visitor": {
      const activeVisitors = getActiveVisitorsForDate(date);
      const visitor = activeVisitors[0];
      if (!visitor) return null;
      const pos =
        visitor.id === "lantern-fox" ? JURO_VISITOR_FOX_POS : JURO_VISITOR_TRAVELER_POS;
      return {
        x: pos.x,
        z: pos.z,
        beaconY: visitor.id === "lantern-fox" ? 1.95 : 2.2,
        label: visitor.name,
        visitorId: visitor.id,
      };
    }
    case "notice_board":
      return {
        x: JURO_NOTICE_BOARD_POS.x,
        z: JURO_NOTICE_BOARD_POS.z,
        beaconY: 2.35,
        label: "Papan Pengumuman",
      };
    default:
      return null;
  }
}
