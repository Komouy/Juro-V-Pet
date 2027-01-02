export type ForageKind =
  | "dew-mushroom"
  | "chamomile-bloom"
  | "river-shell"
  | "valley-berry";

export interface ForageItemSpec {
  kind: ForageKind;
  name: string;
  rewardCoins: number;
  rewardXp: number;
  rewardAffection: number;
  rewardHunger: number;
  memoryText: string;
  juroLine: string;
}

export interface ForageSpawnSlot {
  id: string;
  x: number;
  z: number;
  kind: ForageKind;
}

export const FORAGE_ITEM_CATALOG: Record<ForageKind, ForageItemSpec> = {
  "dew-mushroom": {
    kind: "dew-mushroom",
    name: "Jamur Embun",
    rewardCoins: 18,
    rewardXp: 6,
    rewardAffection: 2,
    rewardHunger: 0,
    memoryText: "Menemukan Jamur Embun segar di padang lembah.",
    juroLine: "Wah, ada Jamur Embun yang kenyal di rumput!",
  },
  "chamomile-bloom": {
    kind: "chamomile-bloom",
    name: "Bunga Kamomil",
    rewardCoins: 15,
    rewardXp: 5,
    rewardAffection: 5,
    rewardHunger: 0,
    memoryText: "Memetik Bunga Kamomil harum saat berjalan santai.",
    juroLine: "Wangi bunga kamomil ini bikin hati adem sekali.",
  },
  "river-shell": {
    kind: "river-shell",
    name: "Kerang Sungai",
    rewardCoins: 22,
    rewardXp: 6,
    rewardAffection: 2,
    rewardHunger: 0,
    memoryText: "Menemukan Kerang Sungai berkilau lembut di tepian.",
    juroLine: "Lihat, kerang sungainya halus dan lucu bentuknya!",
  },
  "valley-berry": {
    kind: "valley-berry",
    name: "Buah Beri Lembah",
    rewardCoins: 16,
    rewardXp: 5,
    rewardAffection: 2,
    rewardHunger: 6,
    memoryText: "Memetik Buah Beri Lembah manis di tepi jalan setapak.",
    juroLine: "Nyam, beri lembahnya manis dan segar sekali!",
  },
};

/**
 * Safe open-meadow coordinates kept clear of landmarks, river water, and PET_OBSTACLES.
 */
export const FORAGE_SPAWN_SLOTS: readonly ForageSpawnSlot[] = [
  { id: "forage-nw-mushroom", x: -5.2, z: -4.4, kind: "dew-mushroom" },
  { id: "forage-ne-chamomile", x: 5.4, z: -5.8, kind: "chamomile-bloom" },
  { id: "forage-w-berry", x: -6.4, z: 2.6, kind: "valley-berry" },
  { id: "forage-e-chamomile", x: 6.1, z: 4.4, kind: "chamomile-bloom" },
  { id: "forage-sw-mushroom", x: -8.6, z: 9.8, kind: "dew-mushroom" },
  { id: "forage-s-berry", x: 1.6, z: 13.4, kind: "valley-berry" },
  { id: "forage-bank-shell-1", x: 6.6, z: 9.2, kind: "river-shell" },
  { id: "forage-bank-shell-2", x: 6.4, z: 16.2, kind: "river-shell" },
];
