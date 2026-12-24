import type { CrystalId } from "./economyCatalog";

export type MilestoneCategoryId = "care" | "fish" | "crystal" | "cook" | "coins";

export type MilestoneTierRank = 1 | 2 | 3;

export interface MilestoneTierReward {
  coins: number;
  affection?: number;
  crystal?: {
    id: CrystalId;
    amount: number;
  };
}

export interface MilestoneTierSpec {
  id: string;
  trackId: MilestoneCategoryId;
  rank: MilestoneTierRank;
  target: number;
  reward: MilestoneTierReward;
}

export interface MilestoneTrackSpec {
  id: MilestoneCategoryId;
  title: string;
  hint: string;
  iconName: "heart" | "fish" | "pickaxe" | "flame" | "coins";
  unitLabel: string;
  tiers: MilestoneTierSpec[];
}

/**
 * Shared Valley Milestones catalog (supports both Single Player and Co-op Pairing).
 * Actions across care, fishing, mining, and earning coins advance these permanent goals.
 */
export const VALLEY_MILESTONE_TRACKS: MilestoneTrackSpec[] = [
  {
    id: "care",
    title: "Ikatan Lembah",
    hint: "Rawat Juro dengan memberi makan, memandikan, bermain, duduk di pos pandang, atau melompat di trampolin.",
    iconName: "heart",
    unitLabel: "aksi",
    tiers: [
      {
        id: "care_1",
        trackId: "care",
        rank: 1,
        target: 10,
        reward: { coins: 80, affection: 15 },
      },
      {
        id: "care_2",
        trackId: "care",
        rank: 2,
        target: 35,
        reward: { coins: 180, affection: 25, crystal: { id: "amber", amount: 1 } },
      },
      {
        id: "care_3",
        trackId: "care",
        rank: 3,
        target: 100,
        reward: { coins: 400, affection: 40, crystal: { id: "amethyst", amount: 2 } },
      },
    ],
  },
  {
    id: "fish",
    title: "Pemancing Lembah",
    hint: "Tangkap ikan di dermaga sungai untuk menambah progres tonggak ini.",
    iconName: "fish",
    unitLabel: "ikan",
    tiers: [
      {
        id: "fish_1",
        trackId: "fish",
        rank: 1,
        target: 5,
        reward: { coins: 90, affection: 10 },
      },
      {
        id: "fish_2",
        trackId: "fish",
        rank: 2,
        target: 20,
        reward: { coins: 220, crystal: { id: "emerald", amount: 1 } },
      },
      {
        id: "fish_3",
        trackId: "fish",
        rank: 3,
        target: 50,
        reward: { coins: 450, crystal: { id: "amethyst", amount: 2 } },
      },
    ],
  },
  {
    id: "crystal",
    title: "Penambang Lembah",
    hint: "Gali batu dan kumpulkan kristal di tambang bawah tanah.",
    iconName: "pickaxe",
    unitLabel: "kristal",
    tiers: [
      {
        id: "crystal_1",
        trackId: "crystal",
        rank: 1,
        target: 10,
        reward: { coins: 100 },
      },
      {
        id: "crystal_2",
        trackId: "crystal",
        rank: 2,
        target: 35,
        reward: { coins: 240, crystal: { id: "emerald", amount: 1 } },
      },
      {
        id: "crystal_3",
        trackId: "crystal",
        rank: 3,
        target: 80,
        reward: { coins: 500, crystal: { id: "amethyst", amount: 2 } },
      },
    ],
  },
  {
    id: "cook",
    title: "Dapur Lembah",
    hint: "Masak hidangan di Api Unggun dari hasil kebun atau ikan.",
    iconName: "flame",
    unitLabel: "masakan",
    tiers: [
      {
        id: "cook_1",
        trackId: "cook",
        rank: 1,
        target: 3,
        reward: { coins: 85, affection: 15 },
      },
      {
        id: "cook_2",
        trackId: "cook",
        rank: 2,
        target: 10,
        reward: { coins: 200, crystal: { id: "amber", amount: 1 } },
      },
      {
        id: "cook_3",
        trackId: "cook",
        rank: 3,
        target: 25,
        reward: { coins: 420, crystal: { id: "emerald", amount: 2 } },
      },
    ],
  },
  {
    id: "coins",
    title: "Kemakmuran Lembah",
    hint: "Kumpulkan koin dari menjual kristal, menjual ikan, atau klaim hadiah misi.",
    iconName: "coins",
    unitLabel: "koin",
    tiers: [
      {
        id: "coins_1",
        trackId: "coins",
        rank: 1,
        target: 250,
        reward: { coins: 60, affection: 10 },
      },
      {
        id: "coins_2",
        trackId: "coins",
        rank: 2,
        target: 1000,
        reward: { coins: 200, crystal: { id: "amber", amount: 2 } },
      },
      {
        id: "coins_3",
        trackId: "coins",
        rank: 3,
        target: 3000,
        reward: { coins: 500, crystal: { id: "amethyst", amount: 2 } },
      },
    ],
  },
];

export function findMilestoneTier(tierId: string): MilestoneTierSpec | null {
  for (const track of VALLEY_MILESTONE_TRACKS) {
    for (const tier of track.tiers) {
      if (tier.id === tierId) return tier;
    }
  }
  return null;
}

export function getActiveTierForTrack(
  track: MilestoneTrackSpec,
  claimedTierIds: string[]
): MilestoneTierSpec {
  for (const tier of track.tiers) {
    if (!claimedTierIds.includes(tier.id)) {
      return tier;
    }
  }
  return track.tiers[track.tiers.length - 1];
}
