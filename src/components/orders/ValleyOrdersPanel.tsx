import React, { useEffect, useState } from "react";
import {
  evaluateOrderRequirements,
  getValleyRankInfo,
  type ValleyInventorySnapshot,
} from "../../domain/economy/valleyOrders";
import { fulfillValleyOrder } from "../../application/useCases/orderUseCases";
import { useCookingStore } from "../../stores/cookingStore";
import { useFarmStore } from "../../stores/farmStore";
import { useGameStore } from "../../stores/gameStore";
import { useValleyOrderStore } from "../../stores/valleyOrderStore";
import {
  RpgCoinIcon,
  RpgDiamondIcon,
  RpgFishIcon,
  RpgPickaxeIcon,
  RpgQuestScrollIcon,
  RpgSkilletIcon,
  RpgSproutIcon,
} from "../ui/JuroRpgIcons";
import type { ValleyOrderRequirement } from "../../data/valleyOrdersCatalog";

const ActivityIcon: React.FC<{ activity: ValleyOrderRequirement["activityLabel"] }> = ({
  activity,
}) => {
  switch (activity) {
    case "Kebun":
      return <RpgSproutIcon size={13} className="shrink-0" />;
    case "Memancing":
      return <RpgFishIcon size={13} className="shrink-0" />;
    case "Menambang":
      return <RpgPickaxeIcon size={13} className="shrink-0" />;
    case "Memasak":
      return <RpgSkilletIcon size={13} className="shrink-0" />;
  }
};

export interface ValleyOrdersPanelProps {
  onOrderCompleted?: () => void;
  readOnly?: boolean;
}

/**
 * Shared Valley Order Board unifying Kebun, Memancing, Menambang, and Memasak
 * into daily multi-source orders rewarding Coins, Diamonds, and Valley Prosperity Points.
 */
export const ValleyOrdersPanel: React.FC<ValleyOrdersPanelProps> = ({
  onOrderCompleted,
  readOnly = false,
}) => {
  const orders = useValleyOrderStore((s) => s.orders);
  const valleyPoints = useValleyOrderStore((s) => s.valleyPoints);
  const completedOrdersTotal = useValleyOrderStore((s) => s.completedOrdersTotal);
  const refreshOrdersForDate = useValleyOrderStore((s) => s.refreshOrdersForDate);

  const cropInventory = useFarmStore((s) => s.cropInventory);
  const caughtFish = useGameStore((s) => s.caughtFish);
  const crystals = useGameStore((s) => s.crystals);
  const cookedInventory = useCookingStore((s) => s.cookedInventory);

  const [justCompletedId, setJustCompletedId] = useState<string | null>(null);

  useEffect(() => {
    refreshOrdersForDate();
  }, [refreshOrdersForDate]);

  const inventorySnapshot: ValleyInventorySnapshot = {
    cropInventory,
    caughtFish,
    crystals,
    cookedInventory,
  };

  const rank = getValleyRankInfo(valleyPoints);

  const handleFulfill = (orderId: string) => {
    if (readOnly) return;
    const ok = fulfillValleyOrder(orderId);
    if (!ok) return;
    setJustCompletedId(orderId);
    onOrderCompleted?.();
    setTimeout(() => {
      setJustCompletedId((cur) => (cur === orderId ? null : cur));
    }, 450);
  };

  return (
    <div className="space-y-3">
      {/* Compact Valley Prosperity Strip */}
      <div className="p-2.5 rounded-[8px] bg-[#EAE0CC] dark:bg-[#1A1C23] border-2 border-[#3E2411] dark:border-[#3F424E] shadow-[inset_0_2px_0_rgba(255,255,255,0.5)]">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-[6px] bg-juro-orange text-white border-2 border-[#3E2411] shadow-[0_2px_0_#241409] flex flex-col items-center justify-center shrink-0 select-none">
            <span className="font-mono-hud text-[8px] font-bold uppercase leading-none">
              LV
            </span>
            <span className="font-mono-hud text-sm font-bold leading-tight">
              {rank.currentTier.level}
            </span>
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-2">
              <div className="font-sans text-xs font-bold uppercase text-[#2D1A0E] dark:text-white truncate">
                {rank.currentTier.title}
              </div>
              <div className="font-mono-hud text-[11px] font-semibold text-[#5C3D23] dark:text-neutral-400 shrink-0 tabular-nums">
                {rank.valleyPoints} Poin Lembah · {completedOrdersTotal} Selesai
              </div>
            </div>
            <div
              role="progressbar"
              aria-label="Perkembangan Kemakmuran Lembah"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={rank.progressPct}
              className="relative mt-1.5 w-full h-2.5 rounded-[3px] bg-[#FDFBF7] dark:bg-[#09090B] border-2 border-[#3E2411] overflow-hidden"
            >
              <div
                className="h-full bg-juro-orange transition-all duration-300"
                style={{ width: `${rank.progressPct}%` }}
              />
              <span aria-hidden="true" className="ui-bar-gloss pointer-events-none absolute inset-x-0 top-0 h-1/2 opacity-55" />
            </div>
          </div>
        </div>
      </div>

      {/* Daily Cross-Activity Order Tickets */}
      <div className="space-y-2.5">
        {orders.map((order) => {
          const evalRes = evaluateOrderRequirements(order, inventorySnapshot);
          const isJustDone = justCompletedId === order.id;

          return (
            <div
              key={order.id}
              data-testid={`valley-order-${order.id}`}
              className={`ui-shelf-card p-3 rounded-[8px] border-2 transition-colors ${
                isJustDone ? "animate-quest-pop" : ""
              } ${
                order.completed
                  ? "bg-[#EAE0CC]/70 dark:bg-[#09090B] border-[#8B5A2B]/35 dark:border-[#232328] opacity-80"
                  : evalRes.canComplete
                  ? "bg-[#FFF5E9] dark:bg-[#231B16] border-juro-orange shadow-[0_3px_0_#C2410C]"
                  : "bg-[#FDFBF7] dark:bg-[#121216] border-[#8B5A2B]/55 dark:border-[#232328] shadow-[0_3px_0_#3E2411]"
              }`}
            >
              {/* Ticket Header: Title + Unboxed Reward Totals */}
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <RpgQuestScrollIcon size={14} className="shrink-0 text-juro-orange" />
                    <h3 className="font-sans text-xs font-bold uppercase text-charcoal dark:text-white">
                      {order.title}
                    </h3>
                  </div>
                  <p className="font-sans text-[11px] font-medium text-neutral-600 dark:text-neutral-400 mt-0.5">
                    {order.requesterName}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0 pt-0.5 font-mono-hud text-[11px] font-bold tabular-nums">
                  <span className="inline-flex items-center gap-1 text-charcoal dark:text-neutral-100">
                    <RpgCoinIcon size={12} />
                    {order.rewardCoins}
                  </span>
                  {order.rewardDiamonds > 0 && (
                    <span className="inline-flex items-center gap-1 text-cyan-700 dark:text-cyan-300">
                      <RpgDiamondIcon size={12} />
                      {order.rewardDiamonds}
                    </span>
                  )}
                  <span className="text-juro-orange">+{order.rewardValleyPoints}P</span>
                </div>
              </div>

              {/* Clean Unboxed Requirement Rows */}
              <div className="mt-2 pt-2 border-t border-charcoal/15 dark:border-[#232328] divide-y divide-charcoal/10 dark:divide-[#232328]">
                {evalRes.items.map(({ requirement, fulfilled }) => (
                  <div
                    key={`${order.id}-${requirement.kind}-${requirement.itemId}`}
                    className="py-1.5 first:pt-0 last:pb-0 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <ActivityIcon activity={requirement.activityLabel} />
                      <span
                        className={`font-sans text-xs font-semibold ${
                          fulfilled
                            ? "text-charcoal dark:text-white"
                            : "text-neutral-700 dark:text-neutral-300"
                        }`}
                      >
                        {requirement.label}
                      </span>
                      <span className="font-mono-hud text-[10px] font-semibold uppercase text-neutral-500 dark:text-neutral-400 shrink-0">
                        · {requirement.activityLabel}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Ticket Footer Action (hidden cleanly in readOnly mode when incomplete) */}
              {(order.completed || !readOnly) && (
                <div className="mt-2.5 pt-2 border-t border-charcoal/15 dark:border-[#232328] flex items-center justify-end">
                  {order.completed ? (
                    <span className="animate-ui-stamp inline-flex items-center px-2 py-0.5 rounded-[4px] border-2 border-[#3E2411]/40 bg-[#EAE0CC] font-sans text-[11px] font-bold uppercase text-[#3E2411] dark:text-neutral-300 select-none">
                      Terkirim
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={!evalRes.canComplete}
                      onClick={() => handleFulfill(order.id)}
                      className={`rpg-slot inline-flex items-center justify-center min-h-[34px] px-4 py-1 rounded-[6px] border-2 font-sans text-[11px] font-bold uppercase ${
                        evalRes.canComplete
                          ? "bg-juro-orange hover:bg-[#EA580C] text-white border-[#3E2411] shadow-[0_2px_0_#241409] cursor-pointer"
                          : "bg-[#EAE0CC] dark:bg-[#09090B] text-neutral-500 border-[#8B5A2B]/30 cursor-not-allowed"
                      }`}
                    >
                      Kirim
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
