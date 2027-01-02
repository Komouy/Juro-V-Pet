import React, { useState, useEffect, useCallback, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useShallow } from "zustand/react/shallow";
import {
  RpgArrowDownIcon,
  RpgClockIcon,
  RpgCloseIcon,
  RpgCoinIcon,
  RpgEnergyBoltIcon,
  RpgLayersIcon,
  RpgPickaxeIcon,
  RpgResetIcon,
  RpgShopIcon,
} from "../components/ui/JuroRpgIcons";
import { Card } from "../components/ui/Card";
import { Button } from "../components/ui/Button";
import { MiningGridBoard } from "../components/mining/MiningGridBoard";
import {
  createDebrisParticles,
  type TileEffectBurst,
} from "../components/mining/miningVfx";
import { MiningSidebarPanels } from "../components/mining/MiningSidebarPanels";
import { useGameStore } from "../stores/gameStore";
import { useJournalStore } from "../stores/journalStore";
import { useCaregiverStore } from "../stores/caregiverStore";
import { useUIStore } from "../stores/uiStore";
import { domainEvents } from "../core/events/domainEvents";
import {
  CRYSTAL_CATALOG,
  getCrystalById,
  getPickaxeTier,
  type CrystalId,
} from "../data/economyCatalog";
import { getEffectiveCrystalSellPrice } from "../domain/economy/warungUpgrades";
import {
  MAX_MINING_STAMINA,
  MINE_DIG_COOLDOWN_MS,
  MINE_RESET_COST,
  MIN_TILES_DUG_TO_REROLL_SAME_FLOOR,
  STAMINA_REGEN_MS,
} from "../engine/mining/mineGenerator";
import { soundEffects } from "../engine/audio/soundEffects";

function formatCountdownSeconds(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export const MiningPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    coins,
    crystals,
    warungLevel,
    pickaxeLevel,
    deepestFloor,
    miningStamina,
    miningStaminaUpdatedAt,
    mineFloor,
    mineTiles,
    mineResetCooldownUntil,
    syncMiningStamina,
    digMineTile,
    descendMineFloor,
    resetMineToFloor,
  } = useGameStore(
    useShallow((s) => ({
      coins: s.coins,
      crystals: s.crystals,
      warungLevel: s.warungLevel,
      pickaxeLevel: s.pickaxeLevel,
      deepestFloor: s.deepestFloor,
      miningStamina: s.miningStamina,
      miningStaminaUpdatedAt: s.miningStaminaUpdatedAt,
      mineFloor: s.mineFloor,
      mineTiles: s.mineTiles,
      mineResetCooldownUntil: s.mineResetCooldownUntil,
      syncMiningStamina: s.syncMiningStamina,
      digMineTile: s.digMineTile,
      descendMineFloor: s.descendMineFloor,
      resetMineToFloor: s.resetMineToFloor,
    }))
  );

  const [floorTransitionKey, setFloorTransitionKey] = useState(0);
  const [clockNow, setClockNow] = useState(() => Date.now());

  const [shakingTileId, setShakingTileId] = useState<number | null>(null);
  const [flashTileId, setFlashTileId] = useState<number | null>(null);
  const [boardShakePhase, setBoardShakePhase] = useState<0 | 1 | 2>(0);
  const [bursts, setBursts] = useState<TileEffectBurst[]>([]);
  const [highlightedCrystal, setHighlightedCrystal] = useState<CrystalId | null>(null);

  const miningGuideStep = useUIStore((s) => s.minigameGuides.mining);
  const advanceMinigameGuide = useUIStore((s) => s.advanceMinigameGuide);

  const timersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  const boardShakeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastDigAtRef = useRef(0);
  const burstSeqRef = useRef(0);

  const scheduleTimeout = useCallback((fn: () => void, ms: number) => {
    const id = setTimeout(() => {
      timersRef.current.delete(id);
      fn();
    }, ms);
    timersRef.current.add(id);
    return id;
  }, []);

  const triggerBoardShake = useCallback(() => {
    setBoardShakePhase((prev) => (prev === 1 ? 2 : 1));
    if (boardShakeTimerRef.current) {
      clearTimeout(boardShakeTimerRef.current);
      timersRef.current.delete(boardShakeTimerRef.current);
    }
    boardShakeTimerRef.current = scheduleTimeout(() => {
      boardShakeTimerRef.current = null;
      setBoardShakePhase(0);
    }, 240);
  }, [scheduleTimeout]);

  useEffect(() => {
    const timerSet = timersRef.current;
    return () => {
      timerSet.forEach((id) => clearTimeout(id));
      timerSet.clear();
    };
  }, []);

  useEffect(() => {
    syncMiningStamina();
    const interval = setInterval(() => {
      const now = Date.now();
      syncMiningStamina(now);
      setClockNow(now);
    }, 1000);
    return () => clearInterval(interval);
  }, [syncMiningStamina]);

  const activePickaxe = getPickaxeTier(pickaxeLevel);
  const ladderRevealed = mineTiles.some((t) => t.dug && t.reward.kind === "ladder");
  const dugCount = mineTiles.filter((t) => t.dug).length;
  const guidedTileId =
    miningGuideStep === 0
      ? (mineTiles.find((t) => !t.dug && t.rock === "dirt")?.id ??
          mineTiles.find((t) => !t.dug)?.id ??
          null)
      : miningGuideStep === 1 && ladderRevealed
      ? (mineTiles.find((t) => t.dug && t.reward.kind === "ladder")?.id ?? null)
      : null;

  const nextStaminaMs =
    miningStamina < MAX_MINING_STAMINA
      ? Math.max(0, STAMINA_REGEN_MS - Math.max(0, clockNow - miningStaminaUpdatedAt))
      : 0;

  const resetCooldownMs = Math.max(0, mineResetCooldownUntil - clockNow);
  const resetCooldownSecs = Math.ceil(resetCooldownMs / 1000);
  const canRerollFloor1 =
    mineFloor > 1 || dugCount >= MIN_TILES_DUG_TO_REROLL_SAME_FLOOR;

  const spawnTileBurst = useCallback(
    (burst: Omit<TileEffectBurst, "uid">) => {
      const uid = ++burstSeqRef.current;
      setBursts((prev) => [...prev.slice(-8), { ...burst, uid }]);
      scheduleTimeout(() => {
        setBursts((prev) => prev.filter((b) => b.uid !== uid));
      }, 780);
    },
    [scheduleTimeout]
  );

  const handleDescendFloor = useCallback(() => {
    const nextFloor = descendMineFloor();
    if (nextFloor === null) return;
    soundEffects.playStairs();
    useJournalStore.getState().triggerQuestProgress("mining");
    advanceMinigameGuide("mining", 1, 3);
    setFloorTransitionKey((k) => k + 1);
    setBursts([]);
  }, [advanceMinigameGuide, descendMineFloor]);

  const handleResetOrJump = (targetFloor: number) => {
    const now = Date.now();
    const res = resetMineToFloor(targetFloor, now);
    setClockNow(now);

    if (!res.ok) {
      if (res.reason === "no-stamina") {
        soundEffects.playError();
      }
      return;
    }

    advanceMinigameGuide("mining", 2, 3);
    if (targetFloor > 1) {
      soundEffects.playBoing();
    } else {
      soundEffects.playClick();
    }
    setFloorTransitionKey((k) => k + 1);
    setBursts([]);
  };

  const handleDigTile = (tileId: number) => {
    const tile = mineTiles[tileId];
    if (!tile) return;

    if (tile.dug && tile.reward.kind === "ladder") {
      handleDescendFloor();
      return;
    }

    if (tile.dug) return;

    const now = Date.now();
    if (now - lastDigAtRef.current < MINE_DIG_COOLDOWN_MS) {
      return;
    }
    lastDigAtRef.current = now;

    const result = digMineTile(tileId, now);
    setClockNow(now);

    if (!result.ok) {
      if (result.reason === "no-stamina") {
        soundEffects.playTired();
      }
      return;
    }

    if (miningGuideStep === 0) {
      advanceMinigameGuide("mining", 0, 3);
    }

    setShakingTileId(tileId);
    setFlashTileId(tileId);
    scheduleTimeout(() => {
      setShakingTileId((curr) => (curr === tileId ? null : curr));
    }, 175);
    scheduleTimeout(() => {
      setFlashTileId((curr) => (curr === tileId ? null : curr));
    }, 90);

    if (result.outcome === "hit") {
      soundEffects.playMineHit();
      spawnTileBurst({
        tileId,
        text: `-${result.damage}`,
        textColor: "#FFFFFF",
        showPickaxe: true,
        particles: createDebrisParticles(result.tile.rock, undefined, 5),
      });
      return;
    }

    useJournalStore.getState().recordProgress("mining_dig", 1);

    if (result.outcome === "crystal") {
      const crystal = getCrystalById(result.crystalId);
      useJournalStore.getState().recordProgress("mining_crystal", result.qty, result.crystalId);
      domainEvents.emit("crystal:mined", {
        crystalId: result.crystalId,
        amount: result.qty,
      });
      soundEffects.playCrystalFound();

      spawnTileBurst({
        tileId,
        text: result.gotBonus
          ? `+${result.qty} BONUS!`
          : `+${result.qty} ${crystal.name.replace("Kristal ", "").toUpperCase()}`,
        textColor: crystal.accentColor,
        ringColor: crystal.accentColor,
        crystalIllustrationId: crystal.illustrationId,
        showPickaxe: true,
        particles: createDebrisParticles(result.tile.rock, crystal.accentColor, 8),
      });

      if (crystal.id === "emerald" || crystal.id === "amethyst" || result.gotBonus) {
        triggerBoardShake();
      }

      setHighlightedCrystal(crystal.id);
      scheduleTimeout(() => {
        setHighlightedCrystal((curr) => (curr === crystal.id ? null : curr));
      }, 360);

      if (crystal.id === "emerald" || crystal.id === "amethyst" || result.gotBonus) {
        useCaregiverStore.getState().recordAction(
          "interaction",
          `Menemukan ${result.qty}× ${crystal.name} di Tambang Lantai ${mineFloor}!`,
          {}
        );
      } else {
        useCaregiverStore.getState().syncCurrentState();
      }
      return;
    }

    if (result.outcome === "ladder") {
      soundEffects.playHappy();
      triggerBoardShake();
      spawnTileBurst({
        tileId,
        text: "TANGGA!",
        textColor: "#FBBF24",
        ringColor: "#F59E0B",
        showPickaxe: true,
        particles: createDebrisParticles(result.tile.rock, "#FDE047", 7),
      });
      return;
    }

    soundEffects.playMineHit();
    if (result.tile.rock === "deep") {
      triggerBoardShake();
    }
    spawnTileBurst({
      tileId,
      text: "",
      textColor: "#FFFFFF",
      showPickaxe: true,
      particles: createDebrisParticles(result.tile.rock, undefined, 6),
    });
  };

  const estimatedValue = CRYSTAL_CATALOG.filter((c) => c.id !== "diamond").reduce(
    (acc, c) =>
      acc + (crystals[c.id] ?? 0) * getEffectiveCrystalSellPrice(c.id, c.sellPrice, warungLevel),
    0
  );

  const staminaPercent = Math.min(
    100,
    Math.max(0, Math.round((miningStamina / MAX_MINING_STAMINA) * 100))
  );

  return (
    <section className="w-full space-y-4 land-short:space-y-1.5">
      {/* Compact Stone Cavern Header */}
      <div className="ui-stone-header px-4 sm:px-6 land-short:px-3 py-3 land-short:py-1.5 flex items-center justify-between gap-3 land-short:gap-2">
        <h1 className="font-sans text-base sm:text-lg land-short:text-sm font-bold uppercase text-[#FDFBF7] tracking-wide flex items-center gap-2 shrink-0">
          <span className="w-8 h-8 land-short:w-6 land-short:h-6 rounded-[7px] bg-[#1C1917] border border-[#4A4E5E] flex items-center justify-center shrink-0">
            <RpgPickaxeIcon size={16} />
          </span>
          <span>Tambang</span>
        </h1>

        <div className="flex items-center gap-2 sm:gap-2.5 land-short:gap-1.5">
          <span className="h-[34px] land-short:h-[28px] inline-flex items-center justify-center gap-1.5 px-3 land-short:px-2.5 rounded-full bg-[#3E2411] border border-[#D97706] shadow-[0_1.5px_0_#000000] font-mono-hud text-xs sm:text-sm land-short:text-[11px] font-bold text-[#FEF3C7] leading-none">
            <RpgCoinIcon size={14} />
            <span>{coins}</span>
          </span>
          <Link to="/shop?tab=sell" className="inline-flex">
            <Button label="Jual" icon={RpgShopIcon} size="sm" variant="accent" className="h-[34px] land-short:h-[28px] land-short:text-[11px]" />
          </Link>
          <button
            type="button"
            onClick={() => {
              soundEffects.playDismiss();
              navigate("/");
            }}
            className="rpg-slot w-[34px] h-[34px] land-short:w-[28px] land-short:h-[28px] rounded-[7px] border border-[#4A4E5E] bg-[#FDFBF7] dark:bg-[#101114] shadow-[0_1.5px_0_#000000] inline-flex items-center justify-center text-charcoal hover:text-juro-orange dark:text-neutral-200 cursor-pointer"
            aria-label="Tutup dan kembali ke Home"
            title="Kembali ke Home"
          >
            <RpgCloseIcon size={14} />
          </button>
        </div>
      </div>

      <div className="px-4 sm:px-6 land-short:px-2.5 pb-5 land-short:pb-2 space-y-4 land-short:space-y-1.5">
        <div className="grid grid-cols-1 md:grid-cols-12 land-short:grid-cols-12 gap-3.5 land-short:gap-2 items-start">
          {/* Left: Floor Stamina HUD + 5x5 Dig Grid */}
          <div className="md:col-span-7 land-short:col-span-6 space-y-3.5 land-short:space-y-1.5">
            <Card shadowOffset="sm" className="p-4 land-short:px-2.5 land-short:py-1.5">
              <div className="flex flex-wrap land-short:flex-nowrap items-center justify-between gap-2 mb-2.5 land-short:mb-0">
                <span className="font-sans text-xs sm:text-sm land-short:text-[11px] font-bold uppercase text-juro-orange shrink-0">
                  Lantai {mineFloor}
                </span>

                <div className="hidden land-short:flex relative flex-1 min-w-[60px] h-2.5 rounded-[4px] border border-[#3B2314]/80 bg-[#E5D8BF] p-[1px] grid grid-cols-10 gap-[1.5px] overflow-hidden">
                  {Array.from({ length: 10 }, (_, idx) => {
                    const filledCount = Math.round((staminaPercent / 100) * 10);
                    const isFilled = idx < filledCount;
                    return (
                      <span
                        key={idx}
                        className={`h-full rounded-[1px] transition-all duration-200 ${
                          isFilled
                            ? miningStamina <= 4
                              ? "bg-rose-500"
                              : "bg-amber-400"
                            : "bg-charcoal/12 dark:bg-white/10"
                        }`}
                      />
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-2 land-short:gap-1 font-mono-hud text-xs land-short:text-[10px] shrink-0">
                  <span className="font-bold text-charcoal dark:text-neutral-200 flex items-center gap-1">
                    <RpgEnergyBoltIcon size={13} />
                    <span className="land-short:hidden">Stamina</span>
                  </span>
                  {miningStamina < MAX_MINING_STAMINA && (
                    <span className="inline-flex items-center gap-1 text-[11px] land-short:text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                      <span className="land-short:hidden">·</span>
                      <RpgClockIcon size={11} />
                      <span>+{1} · {formatCountdownSeconds(nextStaminaMs)}</span>
                    </span>
                  )}
                </div>
              </div>

              <div className="land-short:hidden relative w-full h-3.5 rounded-[5px] border border-[#3B2314]/80 bg-[#E5D8BF] shadow-[inset_0_1px_0_rgba(59,35,20,0.14)] p-[2px] grid grid-cols-10 gap-[2px] overflow-hidden">
                {Array.from({ length: 10 }, (_, idx) => {
                  const filledCount = Math.round((staminaPercent / 100) * 10);
                  const isFilled = idx < filledCount;
                  return (
                    <span
                      key={idx}
                      className={`h-full rounded-[1.5px] transition-all duration-200 ${
                        isFilled
                          ? miningStamina <= 4
                            ? "bg-rose-500 shadow-[inset_0_1.5px_0_rgba(255,255,255,0.4)]"
                            : "bg-amber-400 shadow-[inset_0_1.5px_0_rgba(255,255,255,0.45)]"
                          : "bg-charcoal/12 dark:bg-white/10"
                      }`}
                    />
                  );
                })}
                <span
                  aria-hidden="true"
                  className="ui-bar-gloss pointer-events-none absolute inset-x-0 top-0 h-1/2 opacity-50"
                />
              </div>
            </Card>

            <MiningGridBoard
              mineTiles={mineTiles}
              activePickaxe={activePickaxe}
              floorTransitionKey={floorTransitionKey}
              boardShakePhase={boardShakePhase}
              shakingTileId={shakingTileId}
              flashTileId={flashTileId}
              guidedTileId={guidedTileId}
              bursts={bursts}
              onDigTile={handleDigTile}
            />
          </div>

          {/* Right: Crystal Pouch, Equipment & Simple Floor Controls */}
          <MiningSidebarPanels
            crystals={crystals}
            warungLevel={warungLevel}
            mineFloor={mineFloor}
            highlightedCrystal={highlightedCrystal}
            estimatedValue={estimatedValue}
            activePickaxe={activePickaxe}
            footer={
              <div className="flex flex-wrap items-center justify-end gap-2 land-short:gap-1.5">
                {deepestFloor > mineFloor && (
                  <button
                    type="button"
                    disabled={resetCooldownSecs > 0 || miningStamina < MINE_RESET_COST}
                    onClick={() => handleResetOrJump(deepestFloor)}
                    title={`Ke Lantai ${deepestFloor} (-${MINE_RESET_COST} stamina)`}
                    className="h-8 land-short:h-7 px-2.5 rounded-[7px] border border-[#3B2314]/45 bg-[#FAF3E3] hover:bg-[#FFF9ED] disabled:opacity-45 disabled:cursor-not-allowed text-[#2D1A0E] font-sans text-xs land-short:text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <RpgLayersIcon size={13} />
                    <span>{resetCooldownSecs > 0 ? `Lt.${deepestFloor} · ${resetCooldownSecs}d` : `Lt.${deepestFloor}`}</span>
                  </button>
                )}
                {ladderRevealed && (
                  <button
                    type="button"
                    data-visual-cue={miningGuideStep === 1 ? "target-nudge" : undefined}
                    onClick={handleDescendFloor}
                    className={`h-8 land-short:h-7 px-2.5 rounded-[7px] border border-[#3B2314]/65 bg-[#E86A17] hover:bg-[#D45B0E] text-white font-sans text-xs land-short:text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                      miningGuideStep === 1
                        ? "animate-ux-target-nudge ring-2 ring-[#FACC15]/80"
                        : ""
                    }`}
                  >
                    <RpgArrowDownIcon size={13} />
                    <span>Turun Lt.{mineFloor + 1}</span>
                  </button>
                )}
                <button
                  type="button"
                  data-visual-cue={
                    miningGuideStep === 2 && (canRerollFloor1 || ladderRevealed)
                      ? "target-nudge"
                      : undefined
                  }
                  disabled={!canRerollFloor1 || resetCooldownSecs > 0 || miningStamina < MINE_RESET_COST}
                  onClick={() => handleResetOrJump(1)}
                  title={`Reset ke Lantai 1 (-${MINE_RESET_COST} stamina)`}
                  className={`h-8 land-short:h-7 px-2.5 rounded-[7px] border border-[#3B2314]/35 bg-transparent hover:bg-[#EFE4CE]/70 disabled:opacity-45 disabled:cursor-not-allowed text-[#4F3520] dark:text-neutral-300 font-sans text-xs land-short:text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    miningGuideStep === 2 &&
                    (canRerollFloor1 || ladderRevealed) &&
                    resetCooldownSecs === 0 &&
                    miningStamina >= MINE_RESET_COST
                      ? "animate-ux-target-nudge ring-2 ring-[#E86A17]/65"
                      : ""
                  }`}
                >
                  <RpgResetIcon size={13} />
                  <span>{resetCooldownSecs > 0 ? `${resetCooldownSecs}d` : "Reset"}</span>
                </button>
              </div>
            }
          />
        </div>
      </div>
    </section>
  );
};
