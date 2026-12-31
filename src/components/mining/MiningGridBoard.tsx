import React from "react";
import {
  RpgArrowDownIcon,
  RpgLayersIcon,
  RpgResetIcon,
} from "../ui/JuroRpgIcons";
import { Card } from "../ui/Card";
import { Button } from "../ui/Button";
import { ItemIllustration } from "../items/ItemIllustration";
import { getCrystalById, type PickaxeTier } from "../../data/economyCatalog";
import {
  MINE_RESET_COST,
  type MineTile,
} from "../../engine/mining/mineGenerator";
import type { TileEffectBurst } from "./miningVfx";

function getTileStyle(tile: MineTile): string {
  if (tile.dug) {
    if (tile.reward.kind === "ladder") {
      return "bg-amber-950/90 border-amber-400 hover:bg-amber-900 cursor-pointer shadow-inner ring-2 ring-amber-400/70";
    }
    if (tile.reward.kind === "crystal") {
      return "bg-neutral-900/90 border-neutral-700/80 shadow-inner";
    }
    return "bg-neutral-900/75 dark:bg-neutral-950/90 border-neutral-800/80 shadow-inner";
  }

  switch (tile.rock) {
    case "dirt":
      return "bg-[#A16207] hover:bg-[#B45309] border-amber-950/70 shadow-[inset_0_2px_0_rgba(255,255,255,0.22),inset_0_-3px_0_rgba(0,0,0,0.3)] cursor-pointer";
    case "stone":
      return "bg-[#64748B] hover:bg-[#475569] border-slate-800/80 shadow-[inset_0_2px_0_rgba(255,255,255,0.25),inset_0_-3px_0_rgba(0,0,0,0.32)] cursor-pointer";
    case "deep":
      return "bg-[#334155] hover:bg-[#1E293B] border-slate-950/80 shadow-[inset_0_2px_0_rgba(148,163,184,0.2),inset_0_-3px_0_rgba(0,0,0,0.45)] cursor-pointer";
  }
}

export interface MiningGridBoardProps {
  mineFloor: number;
  deepestFloor: number;
  miningStamina: number;
  mineTiles: MineTile[];
  activePickaxe: PickaxeTier;
  floorTransitionKey: number;
  boardShakePhase: 0 | 1 | 2;
  shakingTileId: number | null;
  flashTileId: number | null;
  bursts: TileEffectBurst[];
  ladderRevealed: boolean;
  canRerollFloor1: boolean;
  resetCooldownSecs: number;
  onDigTile: (tileId: number) => void;
  onDescendFloor: () => void;
  onResetOrJump: (targetFloor: number) => void;
}

export const MiningGridBoard: React.FC<MiningGridBoardProps> = ({
  mineFloor,
  deepestFloor,
  miningStamina,
  mineTiles,
  activePickaxe,
  floorTransitionKey,
  boardShakePhase,
  shakingTileId,
  flashTileId,
  bursts,
  ladderRevealed,
  canRerollFloor1,
  resetCooldownSecs,
  onDigTile,
  onDescendFloor,
  onResetOrJump,
}) => (
  <Card
    shadowOffset="md"
    variant="stone"
    className="p-4 land-short:p-2.5 border-charcoal dark:border-[#4A4E5E] overflow-visible"
  >
    <div
      className={
        boardShakePhase === 1
          ? "animate-mine-board-shake"
          : boardShakePhase === 2
          ? "animate-mine-board-shake-alt"
          : ""
      }
    >
    <div
      key={`floor-${floorTransitionKey}`}
      className="animate-mine-floor grid grid-cols-5 gap-2 sm:gap-2.5 land-short:gap-1.5 max-w-[420px] land-short:max-w-[244px] mx-auto"
    >
      {mineTiles.map((tile) => {
        const hpRatio = tile.maxHp > 0 ? tile.hp / tile.maxHp : 0;
        const isLightCracked = !tile.dug && tile.hp < tile.maxHp;
        const isHeavyCracked = !tile.dug && hpRatio <= 0.45 && tile.maxHp >= 2;
        const isShaking = shakingTileId === tile.id;
        const isFlashing = flashTileId === tile.id;
        const tileBursts = bursts.filter((b) => b.tileId === tile.id);

        return (
          <div key={tile.id} className="relative aspect-square">
            <button
              type="button"
              onClick={() => onDigTile(tile.id)}
              className={`
                relative w-full h-full rounded-[5px] border transition-colors duration-75 select-none
                flex flex-col items-center justify-center overflow-hidden
                ${getTileStyle(tile)}
                ${isShaking ? "animate-mine-tile-shake" : "active:scale-95"}
              `}
                aria-label={
                  tile.dug
                    ? tile.reward.kind === "ladder"
                      ? "Tangga turun ke lantai berikutnya"
                      : "Blok sudah digali"
                    : `Gali blok ${tile.rock}`
                }
              >
                {isFlashing && (
                  <span className="absolute inset-0 bg-white/40 pointer-events-none z-10" />
                )}

                {!tile.dug && (
                  <>
                    {tile.rock === "dirt" && (
                      <>
                        <span className="absolute top-2 left-2 w-1.5 h-1.5 rounded-full bg-amber-200/35" />
                        <span className="absolute top-3.5 right-2.5 w-1 h-1 rounded-full bg-amber-950/45" />
                        <span className="absolute bottom-2.5 right-2.5 w-2 h-1.5 rounded-full bg-black/20" />
                      </>
                    )}
                    {tile.rock === "stone" && (
                      <>
                        <span className="absolute top-2 left-2 w-3 h-1 rounded-full bg-white/25" />
                        <span className="absolute bottom-2 right-2 w-3 h-1 rounded-full bg-black/30" />
                        <span className="absolute bottom-3 left-2.5 w-1.5 h-1.5 rounded-full bg-slate-300/25" />
                      </>
                    )}
                    {tile.rock === "deep" && (
                      <>
                        <span className="absolute inset-x-2 top-2.5 h-[2px] rounded-full bg-slate-300/20" />
                        <span className="absolute inset-x-2.5 bottom-3 h-[2px] rounded-full bg-black/40" />
                        <span className="absolute top-2 right-2 w-1.5 h-1.5 rounded-full bg-sky-300/25" />
                      </>
                    )}

                    {tile.hasGlint && (
                      <span className="w-2.5 h-2.5 rounded-full bg-sky-200 ring-2 ring-sky-300/50 shadow-[0_0_10px_#7DD3FC]" />
                    )}

                    {isLightCracked && (
                      <svg
                        viewBox="0 0 24 24"
                        className="absolute inset-0 w-full h-full pointer-events-none"
                      >
                        <path
                          d="M4 5l2 3 2 3 3 2 2 3 3 2 2 1"
                          stroke="#171717"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          fill="none"
                        />
                        {isHeavyCracked && (
                          <>
                            <path
                              d="M19 4l-2 3-2 3-2 2-3 3-3 2-2 1"
                              stroke="#171717"
                              strokeWidth="1.8"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              fill="none"
                            />
                            <path
                              d="M11 3v4l2 3"
                              stroke="#000000"
                              strokeWidth="1.4"
                              strokeLinecap="round"
                              fill="none"
                            />
                          </>
                        )}
                      </svg>
                    )}

                    {tile.maxHp > 1 && (
                      <span className="absolute bottom-1 left-1 rounded-md text-[10px] font-semibold tabular-nums text-white/95 bg-black/55 px-1.5 py-0.5 leading-none">
                        {tile.hp}
                      </span>
                    )}
                  </>
                )}

                {tile.dug && tile.reward.kind === "ladder" && (
                  <div className="flex flex-col items-center justify-center">
                    <ItemIllustration id="mine-ladder" size={32} />
                    <span className="rounded-[2px] font-sans text-[10px] font-bold uppercase leading-none text-amber-200 bg-neutral-900/95 px-1.5 py-0.5 border border-amber-400 -mt-1">
                      Turun
                    </span>
                  </div>
                )}

                {tile.dug && tile.reward.kind === "crystal" && (
                  <div className="relative flex items-center justify-center">
                    <div className="opacity-30 scale-85">
                      <ItemIllustration
                        id={getCrystalById(tile.reward.crystalId).illustrationId}
                        size={26}
                      />
                    </div>
                    <span
                      className="absolute w-3 h-3 rounded-full bg-emerald-500 border border-charcoal"
                      aria-hidden="true"
                    />
                  </div>
                )}
              </button>

              {tileBursts.map((burst) => (
                <div
                  key={burst.uid}
                  className="absolute inset-0 pointer-events-none z-30 overflow-visible"
                >
                  {burst.ringColor && (
                    <span
                      className="animate-mine-ring absolute inset-1 rounded-xl border-2"
                      style={{ borderColor: burst.ringColor }}
                    />
                  )}

                  {burst.crystalIllustrationId && (
                    <div className="animate-mine-crystal-pop absolute top-1/2 left-1/2 drop-shadow-md">
                      <ItemIllustration id={burst.crystalIllustrationId} size={32} />
                    </div>
                  )}

                  {burst.showPickaxe && (
                    <div className="animate-mine-pickaxe absolute top-1/2 left-1/2 origin-bottom-left">
                      <ItemIllustration id={activePickaxe.illustrationId} size={34} />
                    </div>
                  )}

                  {burst.particles.map((pt, pIdx) => (
                    <span
                      key={pIdx}
                      className="animate-mine-debris absolute top-1/2 left-1/2 rounded-xs"
                      style={
                        {
                          width: pt.size,
                          height: pt.size,
                          backgroundColor: pt.color,
                          marginLeft: -pt.size / 2,
                          marginTop: -pt.size / 2,
                          "--dx": `${pt.dx}px`,
                          "--dy": `${pt.dy}px`,
                        } as React.CSSProperties
                      }
                    />
                  ))}

                  {burst.text && (
                    <span
                      className="animate-mine-float absolute top-0 left-1/2 whitespace-nowrap rounded-full text-[11px] font-semibold px-2 py-0.5 bg-neutral-900/95 border border-white/15 shadow-md"
                      style={{ color: burst.textColor }}
                    >
                      {burst.text}
                    </span>
                  )}
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </div>

    <div className="mt-4 land-short:mt-2.5 pt-3.5 land-short:pt-2 border-t border-neutral-800 flex flex-wrap items-center justify-between gap-2.5">
      <div className="flex flex-wrap items-center gap-2">
        {deepestFloor > mineFloor && (
          <Button
            label={
              resetCooldownSecs > 0
                ? `Ke Lt.${deepestFloor} · ${resetCooldownSecs}d`
                : `Ke Lt.${deepestFloor} · -${MINE_RESET_COST}`
            }
            icon={RpgLayersIcon}
            size="sm"
            variant="accent"
            disabled={resetCooldownSecs > 0 || miningStamina < MINE_RESET_COST}
            onClick={() => onResetOrJump(deepestFloor)}
          />
        )}
        {ladderRevealed && (
          <Button
            label={`Turun Lt.${mineFloor + 1}`}
            icon={RpgArrowDownIcon}
            size="sm"
            variant="primary"
            onClick={onDescendFloor}
          />
        )}
        <Button
          label={
            resetCooldownSecs > 0
              ? `Reset Lt.1 · ${resetCooldownSecs}d`
              : `Reset Lt.1 · -${MINE_RESET_COST}`
          }
          icon={RpgResetIcon}
          size="sm"
          variant="secondary"
          disabled={!canRerollFloor1 || resetCooldownSecs > 0 || miningStamina < MINE_RESET_COST}
          onClick={() => onResetOrJump(1)}
        />
      </div>
    </div>
  </Card>
);
