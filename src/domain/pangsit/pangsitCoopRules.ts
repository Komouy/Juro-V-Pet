export type PangsitChefActivity =
  | "idle"
  | "mixing"
  | "wrapping"
  | "cooking"
  | "serving";

export type PangsitCoopQuality = "perfect" | "normal" | "poor";

export const COOP_SERVE_BONUS_RATIO = 0.4;
export const COOP_SERVE_MIN_BONUS_COINS = 10;

/**
 * Computes the partner co-op coin bonus (40% rounded up, minimum 10 coins)
 * when a paired caregiver serves an order inside Toko Pangsit.
 */
export function computeCoopPartnerBonus(coinsEarned: number): number {
  if (!Number.isFinite(coinsEarned) || coinsEarned <= 0) return 0;
  return Math.max(
    COOP_SERVE_MIN_BONUS_COINS,
    Math.ceil(coinsEarned * COOP_SERVE_BONUS_RATIO)
  );
}

/**
 * Formal Indonesian short activity label displayed for the paired partner chef.
 */
export function formatChefActivityLabel(activity: PangsitChefActivity): string {
  switch (activity) {
    case "mixing":
      return "Mengaduk";
    case "wrapping":
      return "Melipat";
    case "cooking":
      return "Memasak";
    case "serving":
      return "Menyajikan";
    default:
      return "Siap";
  }
}

/**
 * Tracks processed co-op serve event IDs to guarantee idempotent reward delivery.
 */
export class CoopServeEventDeduplicator {
  private seen = new Set<string>();
  private order: string[] = [];
  private readonly maxEntries: number;

  constructor(maxEntries = 100) {
    this.maxEntries = maxEntries;
  }

  public markAndCheckIsNew(eventId: string | null | undefined): boolean {
    if (!eventId) return false;
    if (this.seen.has(eventId)) return false;
    this.seen.add(eventId);
    this.order.push(eventId);
    while (this.order.length > this.maxEntries) {
      const oldest = this.order.shift();
      if (oldest) this.seen.delete(oldest);
    }
    return true;
  }

  public reset(): void {
    this.seen.clear();
    this.order = [];
  }
}
