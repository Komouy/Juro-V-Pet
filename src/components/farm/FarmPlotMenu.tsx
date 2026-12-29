import React, { useEffect, useState } from "react";
import { WorldOverlay } from "../pet/viewport/WorldOverlay";
import {
  EXTRA_PLOT_UNLOCK_COST,
  MUTATION_CATALOG,
  SEED_CATALOG,
  getSeedById,
  type SeedId,
} from "../../data/farmCatalog";
import {
  computeGrowthProgress,
  computePlotStage,
  computeRemainingMs,
} from "../../domain/farm/farmRules";
import { getFarmPlotWorldPos, groundHeightAt } from "../../engine/world/mapTerrain";
import { useFarmStore } from "../../stores/farmStore";
import { useGameStore } from "../../stores/gameStore";
import { RpgCloseIcon, RpgCoinIcon, RpgDropletIcon, RpgLockIcon } from "../ui/JuroRpgIcons";
import { CropIllustration } from "./CropIllustration";

export interface FarmPlotMenuProps {
  plotId: number | null;
  nowMs?: number;
  isRaining: boolean;
  isNight: boolean;
  onClose: () => void;
  onOpenSeedShop: () => void;
}

function formatShortTime(ms: number): string {
  const sec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return m > 0 ? `${m}m ${s}d` : `${s}d`;
}

/**
 * 3D-anchored contextual menu above the selected farm plot after Juro walks over.
 */
export const FarmPlotMenu: React.FC<FarmPlotMenuProps> = ({
  plotId,
  nowMs: nowMsProp,
  isRaining,
  isNight,
  onClose,
  onOpenSeedShop,
}) => {
  const plots = useFarmStore((s) => s.plots);
  const unlockedPlotCount = useFarmStore((s) => s.unlockedPlotCount);
  const seedInventory = useFarmStore((s) => s.seedInventory);
  const plantSeed = useFarmStore((s) => s.plantSeed);
  const waterPlot = useFarmStore((s) => s.waterPlot);
  const harvestPlot = useFarmStore((s) => s.harvestPlot);
  const unlockExtraPlot = useFarmStore((s) => s.unlockExtraPlot);
  const coins = useGameStore((s) => s.coins);
  const [localNowMs, setLocalNowMs] = useState(() => nowMsProp ?? Date.now());

  const plot = plotId !== null ? plots[plotId] : undefined;
  const seed = plot?.seedId ? getSeedById(plot.seedId) : null;
  const nowMs = nowMsProp ?? localNowMs;
  const stage = plot ? computePlotStage(plot, seed, nowMs) : "empty";
  const isActivelyGrowing =
    nowMsProp === undefined &&
    plot !== undefined &&
    seed !== null &&
    (stage === "sprout" || stage === "growing");

  useEffect(() => {
    if (!isActivelyGrowing) return;
    const timer = window.setInterval(() => setLocalNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [isActivelyGrowing]);

  useEffect(() => {
    if (plotId === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    const onOutsidePointer = (e: Event) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest?.('[data-farm-plot-menu="true"]')) return;
      onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    const timer = window.setTimeout(() => {
      window.addEventListener("pointerdown", onOutsidePointer);
    }, 80);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.clearTimeout(timer);
      window.removeEventListener("pointerdown", onOutsidePointer);
    };
  }, [plotId, onClose]);

  if (plotId === null || !plot) return null;

  const worldPos = getFarmPlotWorldPos(plotId);
  const baseY = groundHeightAt(worldPos.x, worldPos.z);
  const isUnlocked = plotId < unlockedPlotCount;
  const progressPct = Math.round(computeGrowthProgress(plot, seed, nowMs) * 100);
  const remainingMs = computeRemainingMs(plot, seed, nowMs);
  const ownedSeeds = SEED_CATALOG.filter((s) => (seedInventory[s.id] ?? 0) > 0);

  return (
    <WorldOverlay
      id={`farm-plot-${plotId}`}
      position={[worldPos.x, baseY + 1.45, worldPos.z]}
      zIndex={85}
    >
      <div
        data-farm-plot-menu="true"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        className="animate-tray-enter pointer-events-auto select-none w-[206px] p-2.5 rounded-[10px] bg-[#F5EFE2] dark:bg-[#121216] border-2 border-[#3E2411] dark:border-[#4A3728] shadow-[inset_0_2px_0_rgba(255,255,255,0.7),0_5px_0_#241409] space-y-2"
      >
        <div className="flex items-center justify-between gap-2 border-b-2 border-[#8B5A2B]/25 dark:border-[#232328] pb-1.5">
          <span className="font-sans text-[11px] font-bold uppercase text-charcoal dark:text-white truncate">
            {!isUnlocked ? "Lahan" : seed ? seed.cropName : "Tanam"}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="p-0.5 text-neutral-500 hover:text-charcoal dark:hover:text-white cursor-pointer"
            aria-label="Tutup menu petak"
          >
            <RpgCloseIcon size={13} />
          </button>
        </div>

        {!isUnlocked ? (
          <button
            type="button"
            disabled={coins < EXTRA_PLOT_UNLOCK_COST}
            onClick={() => {
              if (unlockExtraPlot()) onClose();
            }}
            className={`console-btn-bevel w-full inline-flex items-center justify-center gap-1.5 py-2 px-2 rounded-[4px] border-2 border-charcoal font-sans text-[11px] font-bold uppercase ${
              coins >= EXTRA_PLOT_UNLOCK_COST
                ? "bg-juro-orange text-white shadow-[0_2px_0_#18181B] cursor-pointer"
                : "bg-[#EFE9DC] dark:bg-[#09090B] text-neutral-400 cursor-not-allowed"
            }`}
          >
            <RpgLockIcon size={13} />
            <RpgCoinIcon size={12} />
            <span>Buka ({EXTRA_PLOT_UNLOCK_COST})</span>
          </button>
        ) : stage === "empty" ? (
          ownedSeeds.length === 0 ? (
            <div className="space-y-2 text-center">
              <p className="text-[11px] text-neutral-600 dark:text-neutral-400">
                Belum ada benih di tas.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSeedShop();
                }}
                className="console-btn-bevel w-full py-1.5 px-2 rounded-[4px] bg-emerald-600 hover:bg-emerald-700 text-white border-2 border-charcoal shadow-[0_2px_0_#18181B] font-sans text-[11px] font-bold uppercase cursor-pointer"
              >
                Ke Bibi Flora
              </button>
            </div>
          ) : (
            <div className="space-y-1.5 max-h-36 overflow-y-auto">
              {ownedSeeds.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    plantSeed(plotId, s.id as SeedId, { isRaining, isNight, nowMs });
                    onClose();
                  }}
                  className="console-btn-bevel w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-[4px] bg-[#EFE9DC] dark:bg-[#09090B] hover:border-juro-orange border-2 border-charcoal/50 dark:border-[#232328] text-charcoal dark:text-white cursor-pointer"
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    <CropIllustration seedId={s.id} variant="seed" size={18} />
                    <span className="font-sans text-[11px] font-bold truncate">
                      {s.cropName}
                    </span>
                  </span>
                  <span className="font-mono-hud text-[10px] font-bold text-juro-orange shrink-0">
                    ×{seedInventory[s.id]}
                  </span>
                </button>
              ))}
            </div>
          )
        ) : stage === "ready" ? (
          <div className="space-y-1.5">
            {plot.mutation !== "normal" && (
              <div className="text-center font-sans text-[10px] font-bold uppercase text-amber-600 dark:text-amber-400">
                {MUTATION_CATALOG[plot.mutation].label}
              </div>
            )}
            <button
              type="button"
              onClick={() => {
                harvestPlot(plotId, nowMs);
                onClose();
              }}
              className="console-btn-bevel w-full py-2 px-3 rounded-[4px] bg-emerald-600 hover:bg-emerald-700 text-white border-2 border-charcoal shadow-[0_2px_0_#18181B] font-sans text-[11px] font-bold uppercase cursor-pointer"
            >
              Panen
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            {plot.mutation !== "normal" && (
              <div className="text-center font-sans text-[10px] font-bold uppercase text-amber-600 dark:text-amber-400">
                {MUTATION_CATALOG[plot.mutation].label}
              </div>
            )}
            <div className="space-y-1">
              <div className="flex items-center justify-between font-mono-hud text-[10px] font-bold text-neutral-600 dark:text-neutral-300">
                <span>{progressPct}%</span>
                <span>{formatShortTime(remainingMs)}</span>
              </div>
              <div className="relative w-full h-2.5 rounded-full bg-[#DFD5C1] dark:bg-[#09090B] border border-[#3E2411]/55 overflow-hidden">
                <div
                  className="h-full bg-emerald-500 transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
                <span aria-hidden="true" className="ui-bar-gloss pointer-events-none absolute inset-x-0 top-0 h-1/2 opacity-50" />
              </div>
            </div>
            {plot.watered ? (
              <div className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-[4px] bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border border-sky-400/60 font-sans text-[10px] font-bold uppercase">
                <RpgDropletIcon size={12} />
                <span>Lembap · +25% Cepat</span>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => waterPlot(plotId)}
                className="console-btn-bevel w-full inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-[4px] bg-sky-600 hover:bg-sky-700 text-white border-2 border-charcoal shadow-[0_2px_0_#18181B] font-sans text-[11px] font-bold uppercase cursor-pointer"
              >
                <RpgDropletIcon size={13} />
                <span>Siram +25% Cepat</span>
              </button>
            )}
          </div>
        )}
      </div>
    </WorldOverlay>
  );
};
