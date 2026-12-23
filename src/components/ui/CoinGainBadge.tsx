import React from "react";
import { RpgCoinIcon } from "./JuroRpgIcons";

export interface CoinGainEvent {
  id: number;
  amount: number;
}

export interface CoinGainBadgeProps {
  event: CoinGainEvent | null;
}

/**
 * Minimalist floating coin-gain indicator shown briefly after selling crystals or fish.
 */
export const CoinGainBadge: React.FC<CoinGainBadgeProps> = ({ event }) => {
  if (!event || event.amount <= 0) return null;

  return (
    <span
      key={event.id}
      role="status"
      aria-live="polite"
      aria-label={`Mendapat ${event.amount} koin`}
      className="animate-coin-gain pointer-events-none select-none absolute -bottom-6 left-1/2 -translate-x-1/2 z-40 inline-flex items-center gap-1 px-2 py-0.5 rounded-[4px] bg-emerald-600 text-white border-2 border-charcoal shadow-[0_2px_0_#18181B] font-mono-hud text-[11px] font-bold leading-none whitespace-nowrap"
    >
      <RpgCoinIcon size={12} />
      <span>{event.amount}</span>
    </span>
  );
};
