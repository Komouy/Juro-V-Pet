import type { CropMutation, SeedId } from "../../data/farmCatalog";

export type BackpackTab = "hats" | "food" | "toys" | "fish" | "crystals" | "farm";

export type BackpackFarmItem =
  | {
      id: string;
      kind: "seed";
      seedId: SeedId;
      name: string;
      qty: number;
      color: string;
    }
  | {
      id: string;
      kind: "crop";
      cropKey: string;
      seedId: SeedId;
      mutation: CropMutation;
      name: string;
      qty: number;
      color: string;
    };

export interface BackpackSlotEntry {
  id: string;
  qty?: number;
  equipped?: boolean;
  name: string;
}
