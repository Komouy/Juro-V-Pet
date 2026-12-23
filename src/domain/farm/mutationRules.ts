import type { CropMutation } from "../../data/farmCatalog";

export interface MutationRollContext {
  isRaining: boolean;
  isNight: boolean;
  rngValue?: number; // deterministic injection for unit tests [0, 1)
}

/**
 * Determines visual & value mutation for a planted crop based on valley weather & time.
 * Golden is rare in all weather; rain favors Dewy; night favors Moonlit.
 */
export function rollCropMutation(ctx: MutationRollContext): CropMutation {
  const r = ctx.rngValue ?? Math.random();

  if (r < 0.08) {
    return "golden";
  }
  if (ctx.isNight && r < 0.34) {
    return "moonlit";
  }
  if (ctx.isRaining && r < 0.42) {
    return "dewy";
  }
  return "normal";
}
