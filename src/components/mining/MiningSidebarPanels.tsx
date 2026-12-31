import React from "react";
import { Link } from "react-router-dom";
import {
  RpgChevronRightIcon,
  RpgGemIcon,
  RpgShopIcon,
} from "../ui/JuroRpgIcons";
import { Card } from "../ui/Card";
import { Button } from "../ui/Button";
import { ItemIllustration } from "../items/ItemIllustration";
import {
  CRYSTAL_CATALOG,
  type CrystalId,
  type PickaxeTier,
} from "../../data/economyCatalog";
import { getEffectiveCrystalSellPrice } from "../../domain/economy/warungUpgrades";

export interface MiningSidebarPanelsProps {
  crystals: Record<CrystalId, number>;
  warungLevel: number;
  mineFloor: number;
  highlightedCrystal: CrystalId | null;
  estimatedValue: number;
  activePickaxe: PickaxeTier;
}

export const MiningSidebarPanels: React.FC<MiningSidebarPanelsProps> = ({
  crystals,
  warungLevel,
  mineFloor,
  highlightedCrystal,
  estimatedValue,
  activePickaxe,
}) => (
  <div className="md:col-span-5 land-short:col-span-5 space-y-3.5 land-short:space-y-2.5">
    {/* Crystal Pouch Card */}
    <Card shadowOffset="sm" className="p-4 land-short:p-2.5 space-y-3 land-short:space-y-2">
      <div className="flex items-center justify-between pb-2.5 border-b-2 border-[#8B5A2B]/20 dark:border-[#3F424E]">
        <h2 className="font-sans text-xs sm:text-sm font-bold uppercase text-[#2D1A0E] dark:text-white flex items-center gap-2">
          <RpgGemIcon size={16} />
          <span>Kantong Kristal</span>
        </h2>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        {CRYSTAL_CATALOG.filter((c) => c.id !== "diamond").map((c) => {
          const count = crystals[c.id] ?? 0;
          const locked = mineFloor < c.minFloor && count === 0;
          const isPopping = highlightedCrystal === c.id;
          return (
            <div
              key={c.id}
              className={`ui-shelf-card p-2.5 rounded-[7px] border-2 bg-[#EFE9DC] dark:bg-[#101114] flex items-center justify-between gap-2.5 transition-all ${
                isPopping
                  ? "animate-mine-pouch border-juro-orange"
                  : "border-[#3E2411]/65 dark:border-[#3F424E]"
              } ${locked ? "opacity-55" : ""}`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-[6px] bg-[#FFF9ED] dark:bg-[#1E2028] border-2 border-[#3B2314] dark:border-[#3F424E] flex items-center justify-center shrink-0">
                  <ItemIllustration id={c.illustrationId} size={28} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-charcoal dark:text-white truncate">
                    {c.name.replace("Kristal ", "")}
                  </p>
                  <p className="font-mono-hud text-[11px] text-neutral-600 dark:text-neutral-400">
                    {getEffectiveCrystalSellPrice(c.id, c.sellPrice, warungLevel)} koin
                  </p>
                </div>
              </div>
              <span className="font-mono-hud text-xs font-bold text-charcoal dark:text-white shrink-0">
                {count}
              </span>
            </div>
          );
        })}
      </div>

      <div className="pt-3 border-t-2 border-[#8B5A2B]/20 dark:border-[#3F424E]">
        <Link to="/shop?tab=sell" className="block">
          <Button
            label={
              estimatedValue > 0
                ? "Jual Kristal di Warung"
                : "Buka Pasar Kristal di Warung"
            }
            icon={RpgShopIcon}
            size="sm"
            variant="primary"
            className="w-full min-h-[40px]"
          />
        </Link>
      </div>
    </Card>

    {/* Compact Active Pickaxe Row */}
    <Card variant="warm" shadowOffset="sm" className="ui-shelf-card p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-12 h-12 rounded-[8px] bg-[#FFF9ED] border-2 border-[#3B2314] shadow-[inset_0_2px_0_#FFFFFF,0_2px_0_#241409] flex items-center justify-center shrink-0">
            <ItemIllustration id={activePickaxe.illustrationId} size={32} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h3 className="text-sm font-bold text-charcoal dark:text-white truncate">
                {activePickaxe.name}
              </h3>
              <span className="font-mono-hud text-[11px] font-bold text-juro-orange shrink-0">
                · Lv.{activePickaxe.level}
              </span>
            </div>
          </div>
        </div>

        <Link
          to="/shop?tab=tools"
          className="shrink-0 inline-flex items-center gap-0.5 font-sans text-xs font-bold uppercase text-juro-orange hover:underline"
        >
          <span>Upgrade</span>
          <RpgChevronRightIcon size={14} />
        </Link>
      </div>
    </Card>
  </div>
);
