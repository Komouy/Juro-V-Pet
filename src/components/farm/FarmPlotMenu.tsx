import React, { useEffect, useState } from "react";
import { WorldOverlay } from "../pet/viewport/WorldOverlay";
import {
  EXTRA_PLOT_UNLOCK_COST,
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
import { useUIStore } from "../../stores/uiStore";
import { triggerHaptic } from "../../utils/haptics";
import { notifyStoryTutorialEvent } from "../../application/useCases/storyTutorialUseCases";
import {
  RpgCheckIcon,
  RpgCloseIcon,
  RpgCoinIcon,
  RpgDropletIcon,
  RpgFloraNpcIcon,
  RpgLockIcon,
} from "../ui/JuroRpgIcons";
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
 * Compact 3D-anchored icon-only seed strip and growth status token above a selected farm plot.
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
  const waterAllDryPlots = useFarmStore((s) => s.waterAllDryPlots);
  const harvestPlot = useFarmStore((s) => s.harvestPlot);
  const harvestAllReadyPlots = useFarmStore((s) => s.harvestAllReadyPlots);
  const unlockExtraPlot = useFarmStore((s) => s.unlockExtraPlot);
  const coins = useGameStore((s) => s.coins);
  const farmGuideStep = useUIStore((s) => s.minigameGuides.farm);
  const advanceMinigameGuide = useUIStore((s) => s.advanceMinigameGuide);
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
  const nudgePlant = isUnlocked && farmGuideStep === 0 && stage === "empty" && ownedSeeds.length > 0;
  const nudgeWater =
    isUnlocked && farmGuideStep === 1 && (stage === "sprout" || stage === "growing") && !plot.watered;
  const nudgeHarvest = isUnlocked && farmGuideStep === 2 && stage === "ready";

  let readyPlotCount = 0;
  let dryGrowingPlotCount = 0;
  for (let i = 0; i < unlockedPlotCount; i++) {
    const p = plots[i];
    if (!p || !p.seedId) continue;
    const pSpec = getSeedById(p.seedId);
    const pStage = computePlotStage(p, pSpec, nowMs);
    if (pStage === "ready") readyPlotCount += 1;
    else if ((pStage === "sprout" || pStage === "growing") && !p.watered) {
      dryGrowingPlotCount += 1;
    }
  }

  return (
    <WorldOverlay
      id={`farm-plot-${plotId}`}
      position={[worldPos.x, baseY + 1.45, worldPos.z]}
      zIndex={85}
      clampToViewport={true}
    >
      <div className="flex flex-col items-center gap-1.5">
        <div
          data-farm-plot-menu="true"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          className="ui-panel-parchment animate-keycap-settle pointer-events-auto select-none inline-flex items-center gap-1.5 p-1.5 rounded-[10px] max-w-[calc(100vw-1.5rem)]"
        >
        {!isUnlocked ? (
          <button
            type="button"
            disabled={coins < EXTRA_PLOT_UNLOCK_COST}
            onClick={() => {
              if (unlockExtraPlot()) onClose();
            }}
            aria-label="Buka petak kebun"
            title="Buka petak kebun"
            className={`console-btn-bevel inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-[7px] font-mono-hud text-xs font-extrabold ${
              coins >= EXTRA_PLOT_UNLOCK_COST
                ? "bg-[#E86A17] hover:bg-[#D85E10] text-white border border-[#3B2314]/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_1.5px_0_rgba(36,20,9,0.45)] cursor-pointer"
                : "ui-plaque-muted cursor-not-allowed"
            }`}
          >
            <RpgLockIcon size={13} />
            <RpgCoinIcon size={13} />
            <span>{EXTRA_PLOT_UNLOCK_COST}</span>
          </button>
        ) : stage === "empty" ? (
          ownedSeeds.length === 0 ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSeedShop();
              }}
              aria-label="Ke Bibi Flora"
              title="Ke Bibi Flora"
              className="console-btn-bevel relative w-10 h-10 rounded-[8px] bg-[#267347] hover:bg-[#1E5C38] text-white border border-[#3B2314]/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.24),0_1.5px_0_rgba(36,20,9,0.45)] inline-flex items-center justify-center cursor-pointer"
            >
              <RpgFloraNpcIcon size={20} />
            </button>
          ) : (
            <div className="flex items-center gap-1.5 max-w-[230px] overflow-x-auto">
              {ownedSeeds.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  data-visual-cue={nudgePlant && idx === 0 ? "target-nudge" : undefined}
                  onClick={() => {
                    if (plantSeed(plotId, s.id as SeedId, { isRaining, isNight, nowMs })) {
                      notifyStoryTutorialEvent("farm_plant");
                    }
                    advanceMinigameGuide("farm", 0, 3);
                    onClose();
                  }}
                  aria-label={`Tanam ${s.cropName}`}
                  title={s.cropName}
                  className={`ui-keycap relative shrink-0 w-12 h-12 land-short:w-10 land-short:h-10 rounded-[8px] bg-[#EFE4CE] hover:bg-[#FFF3DE] dark:bg-[#141210] hover:border-[#E86A17] inline-flex items-center justify-center cursor-pointer ${
                    nudgePlant && idx === 0
                      ? "ring-2 ring-[#E86A17]/80"
                      : ""
                  }`}
                >
                  <CropIllustration seedId={s.id} variant="seed" size={26} />
                  <span className="font-mono-hud absolute bottom-0.5 right-0.5 min-w-[18px] h-[16px] px-1 rounded-[4px] border border-[#3B2314]/40 bg-[#EFE4CE] text-[#2D1A0E] text-[9px] font-bold leading-none inline-flex items-center justify-center">
                    {seedInventory[s.id]}
                  </span>
                </button>
              ))}
            </div>
          )
        ) : stage === "ready" ? (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-visual-cue={nudgeHarvest ? "target-nudge" : undefined}
              onClick={() => {
                harvestPlot(plotId, nowMs);
                triggerHaptic("confirm");
                advanceMinigameGuide("farm", 2, 3);
                onClose();
              }}
              aria-label="Panen"
              title="Panen"
              className={`ui-keycap-sage w-11 h-11 land-short:w-10 land-short:h-10 rounded-[8px] inline-flex items-center justify-center cursor-pointer ${
                nudgeHarvest ? "ring-2 ring-[#4ADE80]/85" : ""
              }`}
            >
              <RpgCheckIcon size={18} />
            </button>
            {readyPlotCount >= 2 && (
              <button
                type="button"
                onClick={() => {
                  harvestAllReadyPlots(nowMs);
                  triggerHaptic("success");
                  advanceMinigameGuide("farm", 2, 3);
                  onClose();
                }}
                aria-label="Panen Semua"
                title="Panen Semua"
                className="ui-keycap-sage h-11 land-short:h-10 px-2.5 rounded-[8px] font-sans text-[11px] font-extrabold uppercase whitespace-nowrap inline-flex items-center gap-1 cursor-pointer"
              >
                <RpgCheckIcon size={14} />
                <span>Semua</span>
              </button>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-2 px-1.5 py-0.5">
            {seed && <CropIllustration seedId={seed.id} variant="crop" size={22} />}
            <div className="w-24 space-y-1">
              <div className="flex items-center justify-between font-mono-hud text-[10px] font-bold text-[#4F3520] dark:text-neutral-300 leading-none">
                <span>{formatShortTime(remainingMs)}</span>
                {plot.watered && <RpgDropletIcon size={11} />}
              </div>
              <div className="relative w-full h-2 rounded-[4px] bg-[#E2D4B8] dark:bg-[#141210] border border-[#3B2314]/75 overflow-hidden">
                <div
                  className="h-full bg-[#267347] transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
            {!plot.watered && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  data-visual-cue={nudgeWater ? "target-nudge" : undefined}
                  onClick={() => {
                    waterPlot(plotId);
                    triggerHaptic("tap");
                    advanceMinigameGuide("farm", 1, 3);
                    onClose();
                  }}
                  aria-label="Siram tanaman"
                  title="Siram tanaman"
                  className={`ui-keycap w-9 h-9 rounded-[7px] bg-[#2473A8] hover:bg-[#1D5E8A] text-white border-[#1B537A] inline-flex items-center justify-center cursor-pointer ${
                    nudgeWater ? "ring-2 ring-[#7DD3FC]/90" : ""
                  }`}
                >
                  <RpgDropletIcon size={14} />
                </button>
                {dryGrowingPlotCount >= 2 && (
                  <button
                    type="button"
                    onClick={() => {
                      waterAllDryPlots(nowMs);
                      triggerHaptic("confirm");
                      advanceMinigameGuide("farm", 1, 3);
                      onClose();
                    }}
                    aria-label="Siram Semua"
                    title="Siram Semua"
                    className="ui-keycap h-9 px-2 rounded-[7px] bg-[#2473A8] hover:bg-[#1D5E8A] text-white border-[#1B537A] font-sans text-[10px] font-extrabold uppercase whitespace-nowrap inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RpgDropletIcon size={12} />
                    <span>Semua</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          className="w-8 h-8 rounded-[7px] border border-[#3B2314]/50 hover:border-[#3B2314] bg-[#EFE4CE] hover:bg-[#E5D6B8] text-[#3B2314] inline-flex items-center justify-center cursor-pointer shrink-0 transition-colors"
          aria-label="Tutup menu petak"
          title="Tutup"
        >
          <RpgCloseIcon size={13} />
        </button>
        </div>
      </div>
    </WorldOverlay>
  );
};
