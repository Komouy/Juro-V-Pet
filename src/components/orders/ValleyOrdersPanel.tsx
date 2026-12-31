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
  RpgQuestScrollIcon,
} from "../ui/JuroRpgIcons";
import { GameItemSvg } from "../items/GameItemSvg";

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
    <div className="space-y-2.5">
      {/* Compact Valley Prosperity Strip */}
      <div className="p-2.5 rounded-[8px] bg-[#EFE4CE] dark:bg-[#141210] border border-[#3B2314]/75 dark:border-[#4A3628] shadow-[inset_0_2px_0_rgba(255,255,255,0.55)]">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-[7px] bg-[#E86A17] text-white border border-[#3B2314]/75 shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_1.5px_0_rgba(36,20,9,0.42)] flex flex-col items-center justify-center shrink-0 select-none">
            <span className="font-mono-hud text-[8px] font-bold uppercase leading-none">
              LV
            </span>
            <span className="font-mono-hud text-sm font-bold leading-tight">
              {rank.currentTier.level}
            </span>
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-2">
              <div className="font-sans text-xs font-extrabold uppercase text-[#2D1A0E] dark:text-white truncate">
                {rank.currentTier.title}
              </div>
              <div className="font-mono-hud text-[11px] font-bold text-[#5C3D23] dark:text-neutral-400 shrink-0 tabular-nums">
                {rank.valleyPoints} Poin Lembah · {completedOrdersTotal} Selesai
              </div>
            </div>
            <div
              role="progressbar"
              aria-label="Perkembangan Kemakmuran Lembah"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={rank.progressPct}
              className="relative mt-1.5 w-full h-2.5 rounded-[4px] bg-[#FAF3E3] dark:bg-[#1C1917] border border-[#3B2314]/75 overflow-hidden"
            >
              <div
                className="h-full bg-[#E86A17] transition-all duration-300"
                style={{ width: `${rank.progressPct}%` }}
              />
              <span aria-hidden="true" className="ui-bar-gloss pointer-events-none absolute inset-x-0 top-0 h-1/2 opacity-45" />
            </div>
          </div>
        </div>
      </div>

      {/* Daily Cross-Activity Order Tickets */}
      <div className="space-y-2">
        {orders.map((order) => {
          const evalRes = evaluateOrderRequirements(order, inventorySnapshot);
          const isJustDone = justCompletedId === order.id;

          return (
            <div
              key={order.id}
              data-testid={`valley-order-${order.id}`}
              className={`ui-shelf-card p-2.5 rounded-[8px] border transition-colors ${
                isJustDone ? "animate-quest-pop" : ""
              } ${
                order.completed
                  ? "bg-[#EAE0CC] dark:bg-[#141210] border-[#3B2314]/45 dark:border-[#4A3628] opacity-80"
                  : evalRes.canComplete
                  ? "bg-[#FFF3DE] dark:bg-[#231E1A] border-[#E86A17] shadow-[0_3px_0_#9A3D08]"
                  : "bg-[#FFF9ED] dark:bg-[#1C1917] border-[#3B2314] dark:border-[#4A3628] shadow-[inset_0_2px_0_#FFFFFF,0_3px_0_#241409]"
              }`}
            >
              {/* Ticket Header: Title + Unboxed Reward Totals */}
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <RpgQuestScrollIcon size={14} className="shrink-0 text-[#E86A17]" />
                    <h3 className="font-sans text-xs font-extrabold uppercase text-[#2D1A0E] dark:text-white">
                      {order.title}
                    </h3>
                  </div>
                  <p className="font-sans text-[11px] font-semibold text-[#6B4F37] dark:text-neutral-400 mt-0.5">
                    {order.requesterName}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0 pt-0.5 font-mono-hud text-[11px] font-bold tabular-nums">
                  <span className="inline-flex items-center gap-1 text-[#2D1A0E] dark:text-neutral-100">
                    <RpgCoinIcon size={12} />
                    {order.rewardCoins}
                  </span>
                  {order.rewardDiamonds > 0 && (
                    <span className="inline-flex items-center gap-1 text-[#2473A8] dark:text-cyan-300">
                      <RpgDiamondIcon size={12} />
                      {order.rewardDiamonds}
                    </span>
                  )}
                  <span className="text-[#D85E10]">+{order.rewardValleyPoints}P</span>
                </div>
              </div>

              {/* Clean Unboxed Requirement Rows */}
              <div className="mt-2 pt-2 border-t-2 border-[#3B2314]/15 dark:border-[#4A3628] divide-y divide-[#3B2314]/12 dark:divide-[#4A3628]">
                {evalRes.items.map(({ requirement, fulfilled }) => (
                  <div
                    key={`${order.id}-${requirement.kind}-${requirement.itemId}`}
                    className="py-1.5 first:pt-0 last:pb-0 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-7 h-7 rounded-[6px] bg-[#EFE4CE] dark:bg-[#141210] border border-[#3B2314]/75/70 flex items-center justify-center shrink-0">
                        <GameItemSvg
                          kind={requirement.kind}
                          itemId={requirement.itemId}
                          size={20}
                        />
                      </div>
                      <span
                        className={`font-sans text-xs font-bold ${
                          fulfilled
                            ? "text-[#2D1A0E] dark:text-white"
                            : "text-[#5C4028] dark:text-neutral-300"
                        }`}
                      >
                        {requirement.label}
                      </span>
                      <span className="font-mono-hud text-[10px] font-bold uppercase text-[#7C6046] dark:text-neutral-400 shrink-0">
                        · {requirement.activityLabel}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Ticket Footer Action (hidden cleanly in readOnly mode when incomplete) */}
              {(order.completed || (!readOnly && evalRes.canComplete)) && (
                <div className="mt-2 pt-2 border-t-2 border-[#3B2314]/15 dark:border-[#4A3628] flex items-center justify-end">
                  {order.completed ? (
                    <span className="ui-plaque-done animate-ui-stamp inline-flex items-center px-2.5 py-1 rounded-[6px] font-sans text-[11px] font-bold uppercase select-none">
                      Terkirim
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleFulfill(order.id)}
                      className="rpg-slot inline-flex items-center justify-center min-h-[34px] px-4 py-1 rounded-[7px] font-sans text-[11px] font-bold uppercase bg-[#E86A17] hover:bg-[#D85E10] text-white border border-[#3B2314]/75 shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_1.5px_0_rgba(36,20,9,0.42)] cursor-pointer"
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
