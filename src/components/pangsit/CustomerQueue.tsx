import React from "react";
import {
  getPangsitCustomerById,
  resolvePangsitAffinityTier,
  type PangsitOrderTicket,
} from "../../data/pangsitCustomerCatalog";
import { getRecipeById, type RecipeId } from "../../data/recipeCatalog";
import {
  countAvailableCrop,
  countAvailableFish,
  useCookingStore,
} from "../../stores/cookingStore";
import { useFarmStore } from "../../stores/farmStore";
import { useGameStore } from "../../stores/gameStore";
import { useSocialRitualStore } from "../../stores/socialRitualStore";
import { DishIllustration } from "../cooking/DishIllustration";
import { PangsitMethodBadgeIcon } from "./PangsitIllustration";
import { RpgCoinIcon } from "../ui/JuroRpgIcons";
import { soundEffects } from "../../engine/audio/soundEffects";

export interface CustomerQueueProps {
  tickets: PangsitOrderTicket[];
  nowMs: number;
  activeTicketId: string | null;
  mode: "orders" | "juro";
  isBusyCooking: boolean;
  onSelectTicket: (ticket: PangsitOrderTicket) => void;
  onToggleMode: (mode: "orders" | "juro") => void;
}

export const CustomerQueue: React.FC<CustomerQueueProps> = ({
  tickets,
  nowMs,
  activeTicketId,
  mode,
  isBusyCooking,
  onSelectTicket,
  onToggleMode,
}) => {
  const canCook = useCookingStore((s) => s.canCook);
  const pangsitCustomerStats = useSocialRitualStore((s) => s.pangsitCustomerStats);
  useFarmStore((s) => s.cropInventory);
  useGameStore((s) => s.caughtFish);

  return (
    <div className="flex flex-col gap-2">
      {/* Mode Switcher */}
      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-[9px] bg-[#3B2314]/90 border-2 border-[#3B2314] shadow-[0_3px_0_#241409]">
        <button
          type="button"
          disabled={isBusyCooking}
          onClick={() => {
            soundEffects.playTab();
            onToggleMode("orders");
          }}
          className={`py-1.5 px-2 rounded-[6px] font-sans text-[11px] font-extrabold uppercase tracking-wide transition-colors cursor-pointer disabled:opacity-60 ${
            mode === "orders"
              ? "bg-[#E86A17] text-white border-2 border-[#241409] shadow-[inset_0_2px_0_rgba(255,255,255,0.28)]"
              : "bg-[#FAF3E3] text-[#4F3520] border-2 border-transparent hover:border-[#D98B2B]"
          }`}
        >
          Antrian Pelanggan
        </button>
        <button
          type="button"
          disabled={isBusyCooking}
          onClick={() => {
            soundEffects.playTab();
            onToggleMode("juro");
          }}
          className={`py-1.5 px-2 rounded-[6px] font-sans text-[11px] font-extrabold uppercase tracking-wide transition-colors cursor-pointer disabled:opacity-60 ${
            mode === "juro"
              ? "bg-[#E86A17] text-white border-2 border-[#241409] shadow-[inset_0_2px_0_rgba(255,255,255,0.28)]"
              : "bg-[#FAF3E3] text-[#4F3520] border-2 border-transparent hover:border-[#D98B2B]"
          }`}
        >
          Masak untuk Juro
        </button>
      </div>

      {mode === "orders" && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {tickets.map((ticket) => {
            const customer = getPangsitCustomerById(ticket.customerId);
            const recipe = getRecipeById(ticket.recipeId);
            if (!customer || !recipe) return null;

            const elapsedSec = Math.max(0, (nowMs - ticket.createdAtMs) / 1000);
            const remainingRatio = Math.max(
              0,
              Math.min(1, 1 - elapsedSec / Math.max(1, ticket.patienceSeconds))
            );
            const isSelected = activeTicketId === ticket.ticketId;
            const ready = canCook(recipe.id as RecipeId);
            const affinityTier = resolvePangsitAffinityTier(
              pangsitCustomerStats?.[customer.id]?.servedCount ?? 0
            );

            const barColor =
              remainingRatio > 0.5
                ? "bg-[#16A34A]"
                : remainingRatio > 0.25
                ? "bg-[#F59E0B]"
                : "bg-[#DC2626]";

            return (
              <div
                key={ticket.ticketId}
                data-testid={`pangsit-ticket-${ticket.customerId}`}
                className={`p-2 rounded-[9px] border-2 transition-transform ${
                  isSelected
                    ? "bg-[#FFF7ED] border-[#E86A17] shadow-[0_3px_0_#9A3412]"
                    : "bg-[#FAF3E3] border-[#3B2314] shadow-[0_3px_0_#241409]"
                }`}
              >
                <div className="flex items-center justify-between gap-1.5 mb-1.5">
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-[#2D1A0E] truncate leading-tight">
                      {customer.name}
                    </p>
                    <p className="text-[10px] font-bold text-[#7A593E] truncate">
                      {affinityTier.title}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#5C3D23] shrink-0">
                    <PangsitMethodBadgeIcon method={ticket.preferredMethod} size={13} />
                    {ticket.preferredMethod === "boil" ? "Kuah" : "Goreng"}
                  </span>
                </div>

                {/* Order dish + ingredients */}
                <div className="flex items-center gap-2 mb-1.5">
                  <div className="w-9 h-9 rounded-[7px] bg-[#EFE4CE] border-2 border-[#3B2314]/80 flex items-center justify-center shrink-0">
                    <DishIllustration id={recipe.id} size={26} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-bold text-[#2D1A0E] truncate">
                      {recipe.name}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] font-semibold">
                      {recipe.ingredients.map((ing) => {
                        const have =
                          ing.kind === "any_fish"
                            ? countAvailableFish()
                            : ing.seedId
                            ? countAvailableCrop(ing.seedId)
                            : 0;
                        const ok = have >= ing.qty;
                        return (
                          <span
                            key={`${ticket.ticketId}-${ing.label}`}
                            className={ok ? "text-[#166534]" : "text-[#9A3412]"}
                          >
                            {ing.label} ×{ing.qty}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Visual patience meter (no X/Y ratio) */}
                <div className="w-full h-2 rounded-[4px] bg-[#E5D7BF] border border-[#3B2314] overflow-hidden mb-1.5">
                  <div
                    className={`h-full transition-[width] duration-150 ${barColor}`}
                    style={{ width: `${Math.round(remainingRatio * 100)}%` }}
                  />
                </div>

                <div className="flex items-center justify-between gap-1.5">
                  <span className="inline-flex items-center gap-1 font-mono-hud text-[11px] font-bold text-[#6B4423]">
                    <RpgCoinIcon size={12} />
                    {recipe.sellPrice}
                  </span>

                  <button
                    type="button"
                    disabled={isBusyCooking || !ready}
                    aria-label={isSelected ? "Sedang diproses" : ready ? `Masak ${recipe.name}` : "Bahan belum mencukupi"}
                    title={!ready ? "Bahan belum mencukupi" : undefined}
                    onClick={() => {
                      soundEffects.playClick();
                      onSelectTicket(ticket);
                    }}
                    className={`px-2.5 py-1 rounded-[6px] font-sans text-[10px] font-extrabold uppercase border-2 transition-colors ${
                      isSelected
                        ? "bg-[#15803D] text-white border-[#14532D]"
                        : ready && !isBusyCooking
                        ? "bg-[#E86A17] hover:bg-[#D85E10] text-white border-[#3B2314] shadow-[0_2px_0_#241409] cursor-pointer"
                        : "bg-[#E7DCC7] text-[#8A735B] border-[#3B2314]/40 cursor-not-allowed"
                    }`}
                  >
                    {isSelected ? "Diproses" : ready ? "Masak" : "-"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
