import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  RpgCheckIcon,
  RpgCloseIcon,
  RpgCoinIcon,
  RpgFishIcon,
  RpgGemIcon,
  RpgResetIcon,
} from "../ui/JuroRpgIcons";
import {
  rollFishWeight,
  type FishSpecies,
} from "../../engine/fishing/fishCatalog";
import {
  CAST_CHARGE_MIN,
  CAST_MEDIUM_MIN,
  CAST_SWEET_MAX,
  CAST_SWEET_MIN,
  DEFAULT_QUICK_CAST_POWER,
  computeFishingRewards,
  createFishingSimulation,
  getCastZone,
  isCastOvercast,
  isCastSweetSpot,
  resolveCastPower,
  rollFishForCast,
  stepCastCharge,
  stepFishingSimulation,
  type CastZone,
  type FishingRewardSummary,
  type FishingSimulationState,
} from "../../engine/fishing/fishingPhysics";
import { soundEffects } from "../../engine/audio/soundEffects";
import { useGameStore } from "../../stores/gameStore";
import { usePetStore } from "../../stores/petStore";
import { useCaregiverStore } from "../../stores/caregiverStore";
import { useJournalStore } from "../../stores/journalStore";
import { useMilestoneStore } from "../../stores/milestoneStore";
import { useFloatingFeedbackStore } from "../../stores/floatingFeedbackStore";
import { domainEvents } from "../../core/events/domainEvents";
import { RarityStars } from "../ui/RarityStars";
import { HelpHintPopover } from "../ui/HelpHintPopover";
import { FishIllustration } from "./FishIllustration";
import { DiamondGemSvg, FishingBobberSvg, TreasureChestSvg } from "./FishingStageArt";

type FishingStage = "ready" | "charging" | "waiting" | "bite" | "reeling" | "caught" | "missed";

export const TAP_DRAG_THRESHOLD_PX = 10;

interface FishingModalProps {
  isOpen: boolean;
  onClose: () => void;
  isDockMode?: boolean;
}

const BITE_REACTION_WINDOW_MS = 1450;

/**
 * Interactive Stardew Valley-style river fishing HUD overlay with:
 * 1) Hold-and-release Cast Power Gauge (or quick tap for medium cast)
 * 2) Nibble ripples & radial Bite reaction ring
 * 3) Reeling tension bar + optional bonus Treasure Chest + Perfect catch & session Streak
 */
export const FishingModal: React.FC<FishingModalProps> = ({
  isOpen,
  onClose,
  isDockMode = true,
}) => {
  if (!isOpen) return null;
  return <FishingOverlayContent onClose={onClose} isDockMode={isDockMode} />;
};

const FishingOverlayContent: React.FC<{ onClose: () => void; isDockMode: boolean }> = ({
  onClose,
  isDockMode,
}) => {
  const [stage, setStage] = useState<FishingStage>("ready");
  const [castPower, setCastPower] = useState<number>(0);
  const [nibbleActive, setNibbleActive] = useState<boolean>(false);
  const [biteRemainingRatio, setBiteRemainingRatio] = useState<number>(1);

  const [activeFish, setActiveFish] = useState<FishSpecies>(() => rollFishForCast(0.5));
  const [caughtWeight, setCaughtWeight] = useState<number>(1.0);
  const [isNewRecord, setIsNewRecord] = useState<boolean>(false);
  const [lastRewards, setLastRewards] = useState<FishingRewardSummary | null>(null);
  const [soldCurrentCatch, setSoldCurrentCatch] = useState<boolean>(false);
  const [unlockedRewardSkinName, setUnlockedRewardSkinName] = useState<string | null>(null);
  const [missReason, setMissReason] = useState<"early" | "late" | "escaped">("escaped");
  const [reelAngleDeg, setReelAngleDeg] = useState<number>(0);
  const [treasureNotice, setTreasureNotice] = useState<boolean>(false);
  const [simView, setSimView] = useState<FishingSimulationState>(() =>
    createFishingSimulation(rollFishForCast(0.5))
  );

  const isPressingRef = useRef(false);
  const simRef = useRef<FishingSimulationState>(simView);
  const speciesRef = useRef<FishSpecies>(activeFish);
  const castPowerRef = useRef<number>(0);
  const castDirRef = useRef<1 | -1>(1);
  const chargeStartMsRef = useRef<number>(0);
  const lastChargeTickRef = useRef<number>(0);
  const activeCastZoneRef = useRef<CastZone>("medium");
  const chargeSourceRef = useRef<"pointer" | "keyboard" | null>(null);
  const chargePointerIdRef = useRef<number | null>(null);
  const treasureSoundPlayedRef = useRef<boolean>(false);

  const waitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nibbleTimerRefs = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const biteExpireTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const biteStartMsRef = useRef<number>(0);
  const chargeRafRef = useRef<number | null>(null);
  const biteRafRef = useRef<number | null>(null);
  const reelRafRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number>(0);
  const lastReelTickRef = useRef<number>(0);
  const stageRef = useRef<FishingStage>(stage);

  const transitionStage = useCallback((next: FishingStage) => {
    stageRef.current = next;
    setStage(next);
  }, []);

  const clearPendingTimers = useCallback(() => {
    if (waitTimerRef.current) {
      clearTimeout(waitTimerRef.current);
      waitTimerRef.current = null;
    }
    if (nibbleTimerRefs.current.length > 0) {
      nibbleTimerRefs.current.forEach((id) => clearTimeout(id));
      nibbleTimerRefs.current = [];
    }
    if (biteExpireTimerRef.current) {
      clearTimeout(biteExpireTimerRef.current);
      biteExpireTimerRef.current = null;
    }
    if (chargeRafRef.current !== null) {
      cancelAnimationFrame(chargeRafRef.current);
      chargeRafRef.current = null;
    }
    if (biteRafRef.current !== null) {
      cancelAnimationFrame(biteRafRef.current);
      biteRafRef.current = null;
    }
    if (reelRafRef.current !== null) {
      cancelAnimationFrame(reelRafRef.current);
      reelRafRef.current = null;
    }
    setNibbleActive(false);
  }, []);

  const resetToReady = useCallback(() => {
    clearPendingTimers();
    isPressingRef.current = false;
    chargeSourceRef.current = null;
    chargePointerIdRef.current = null;
    castPowerRef.current = 0;
    castDirRef.current = 1;
    setCastPower(0);
    transitionStage("ready");
  }, [clearPendingTimers, transitionStage]);

  const handleClose = useCallback(() => {
    clearPendingTimers();
    isPressingRef.current = false;
    chargeSourceRef.current = null;
    chargePointerIdRef.current = null;
    soundEffects.playDismiss();
    onClose();
  }, [clearPendingTimers, onClose]);

  const launchCast = useCallback(
    (power: number) => {
      clearPendingTimers();
      isPressingRef.current = false;
      chargeSourceRef.current = null;
      chargePointerIdRef.current = null;
      treasureSoundPlayedRef.current = false;
      setTreasureNotice(false);
      setSoldCurrentCatch(false);

      const zone = getCastZone(power);
      activeCastZoneRef.current = zone;
      castPowerRef.current = power;
      setCastPower(power);
      soundEffects.playFishCast();
      transitionStage("waiting");

      // Deeper casts attract slightly livelier nibbles and faster bites
      const baseWaitMs = zone === "deep" ? 1350 : 1550;
      const waitMs = baseWaitMs + Math.random() * 1650;

      // Schedule 1-2 gentle pre-bite ripples/nibbles for authentic river anticipation
      const nibbleCount = waitMs > 2100 ? 2 : 1;
      for (let i = 0; i < nibbleCount; i++) {
        const nibbleAt = Math.round(waitMs * (nibbleCount === 2 ? (i === 0 ? 0.38 : 0.7) : 0.54));
        const t1 = setTimeout(() => {
          if (stageRef.current !== "waiting") return;
          setNibbleActive(true);
          soundEffects.playFishNibble();
          const t2 = setTimeout(() => setNibbleActive(false), 260);
          nibbleTimerRefs.current.push(t2);
        }, nibbleAt);
        nibbleTimerRefs.current.push(t1);
      }

      waitTimerRef.current = setTimeout(() => {
        if (stageRef.current !== "waiting") return;
        const nextFish = rollFishForCast(power, 0);
        speciesRef.current = nextFish;
        setActiveFish(nextFish);

        const initialSim = createFishingSimulation(nextFish, Math.random, {
          castPower: power,
          streak: 0,
        });
        simRef.current = initialSim;
        setSimView(initialSim);

        biteStartMsRef.current = performance.now();
        setBiteRemainingRatio(1);
        setNibbleActive(false);
        soundEffects.playFishBite();
        transitionStage("bite");

        biteExpireTimerRef.current = setTimeout(() => {
          if (stageRef.current === "bite") {
            soundEffects.playWarning();
            setMissReason("late");
            transitionStage("missed");
          }
        }, BITE_REACTION_WINDOW_MS);
      }, waitMs);
    },
    [clearPendingTimers, transitionStage]
  );

  const beginCastCharge = useCallback(
    (source: "pointer" | "keyboard", pointerId?: number) => {
      if (stageRef.current === "charging") return;
      if (
        stageRef.current !== "ready" &&
        stageRef.current !== "missed" &&
        stageRef.current !== "caught"
      ) {
        return;
      }
      clearPendingTimers();
      chargeSourceRef.current = source;
      chargePointerIdRef.current = source === "pointer" ? (pointerId ?? null) : null;
      castPowerRef.current = CAST_CHARGE_MIN;
      castDirRef.current = 1;
      chargeStartMsRef.current = performance.now();
      lastChargeTickRef.current = 0;
      setCastPower(CAST_CHARGE_MIN);
      transitionStage("charging");
    },
    [clearPendingTimers, transitionStage]
  );

  const releaseCastCharge = useCallback(
    (source?: "pointer" | "keyboard", pointerId?: number) => {
      if (stageRef.current !== "charging") return;
      if (source && chargeSourceRef.current && chargeSourceRef.current !== source) {
        return;
      }
      if (
        source === "pointer" &&
        pointerId !== undefined &&
        chargePointerIdRef.current !== null &&
        chargePointerIdRef.current !== pointerId
      ) {
        return;
      }
      const heldMs = performance.now() - chargeStartMsRef.current;
      const finalPower = resolveCastPower(heldMs, castPowerRef.current);
      launchCast(finalPower);
    },
    [launchCast]
  );

  const handleHookAttempt = useCallback((keepPressing = false) => {
    if (stageRef.current === "waiting") {
      clearPendingTimers();
      soundEffects.playPlop();
      setMissReason("early");
      transitionStage("missed");
      return;
    }

    if (stageRef.current === "bite") {
      if (biteExpireTimerRef.current) {
        clearTimeout(biteExpireTimerRef.current);
        biteExpireTimerRef.current = null;
      }
      isPressingRef.current = keepPressing;
      soundEffects.playFishReelTick();
      lastFrameRef.current = performance.now();
      lastReelTickRef.current = 0;
      transitionStage("reeling");
    }
  }, [clearPendingTimers, transitionStage]);

  const commitCatchSuccess = useCallback(
    (fish: FishSpecies, isPerfect: boolean, treasureCaptured: boolean) => {
      const weight = rollFishWeight(fish);
      setCaughtWeight(weight);

      const gameState = useGameStore.getState();
      const prevBest = gameState.caughtFish[fish.id]?.bestWeight ?? 0;
      setIsNewRecord(weight > prevBest);

      const hadCatCakeSkin = gameState.unlockedSkins.includes("cat-cream-cake");
      gameState.addCaughtFish(fish.id, weight);
      const unlockedNow =
        !hadCatCakeSkin && useGameStore.getState().unlockedSkins.includes("cat-cream-cake");
      setUnlockedRewardSkinName(unlockedNow ? "Kue Krim Kucing" : null);
      if (unlockedNow) {
        useGameStore
          .getState()
          .addLog("interaction", "Mendapatkan skin baru: Kue Krim Kucing dari tangkapan ikan pertama!");
      }

      const rewards = computeFishingRewards(fish, {
        isPerfect,
        castZone: activeCastZoneRef.current,
        nextStreak: 0,
        treasureCaptured,
      });
      setLastRewards(rewards);

      const bonusCoins = rewards.streakBonusCoins + (rewards.treasureLoot?.coins ?? 0);
      if (bonusCoins > 0) {
        useGameStore.getState().addCoins(bonusCoins, true);
      }
      if (rewards.treasureLoot) {
        const { crystalReward, diamondAwarded } = rewards.treasureLoot;
        useGameStore.getState().addCrystal(crystalReward.id, crystalReward.amount);
        useMilestoneStore.getState().recordActivity("crystal", crystalReward.amount);
        if (diamondAwarded) {
          useGameStore.getState().addCrystal("diamond", 1);
          useMilestoneStore.getState().recordActivity("crystal", 1);
        }
      }

      useJournalStore.getState().recordProgress("fishing", 1, fish.id);
      domainEvents.emit("fish:caught", { fishId: fish.id, weightKg: weight });
      usePetStore.getState().addXP(rewards.totalXp);
      useFloatingFeedbackStore.getState().triggerFeedback({
        text: `+${rewards.totalXp} XP`,
        type: "xp",
        colorClass: "bg-[#F0F9FF] text-sky-600 dark:bg-[#082F49] dark:text-sky-300",
        iconType: "xp",
      });

      const treasureNote = rewards.treasureLoot
        ? ` serta menemukan Peti Harta berisi ${rewards.treasureLoot.coins} koin, ${rewards.treasureLoot.crystalReward.amount} ${rewards.treasureLoot.crystalReward.label}${
            rewards.treasureLoot.diamondAwarded ? ", 1 Berlian" : ""
          }`
        : "";
      const logText = `Berhasil memancing ${fish.name} seberat ${weight.toFixed(1)} kg${treasureNote} di Dermaga Sungai.`;
      useGameStore.getState().addLog("interaction", logText);

      const cg = useCaregiverStore.getState();
      cg.recordAction("fishing", logText, bonusCoins > 0 ? { coins: bonusCoins } : {}, fish.name);
      if (cg.activeRoomCode) {
        cg.syncCurrentState();
      }

      soundEffects.playFishCatch();
      transitionStage("caught");
    },
    [transitionStage]
  );

  const handleSellCaughtFish = useCallback(() => {
    if (soldCurrentCatch) return;
    const earned = useGameStore.getState().sellFish(speciesRef.current.id, 1);
    if (earned > 0) {
      setSoldCurrentCatch(true);
      soundEffects.playCash();
      useFloatingFeedbackStore.getState().triggerFeedback({
        text: `+${earned} Koin`,
        type: "coins",
        colorClass: "bg-[#FEFCE8] text-amber-700 dark:bg-[#422006] dark:text-amber-300",
        iconType: "coin",
      });
    }
  }, [soldCurrentCatch]);

  // Charging power oscillation loop
  useEffect(() => {
    if (stage !== "charging") return;

    let lastTs = performance.now();
    const tick = (now: number) => {
      const dt = Math.min((now - lastTs) / 1000, 0.05);
      lastTs = now;

      const nextCharge = stepCastCharge(castPowerRef.current, castDirRef.current, dt);
      castPowerRef.current = nextCharge.power;
      castDirRef.current = nextCharge.direction;
      setCastPower(nextCharge.power);

      if (now - lastChargeTickRef.current >= 140) {
        lastChargeTickRef.current = now;
        soundEffects.playFishChargeTick(nextCharge.power);
      }

      chargeRafRef.current = requestAnimationFrame(tick);
    };

    chargeRafRef.current = requestAnimationFrame(tick);
    return () => {
      if (chargeRafRef.current !== null) {
        cancelAnimationFrame(chargeRafRef.current);
        chargeRafRef.current = null;
      }
    };
  }, [stage]);

  // Bite reaction countdown ring loop
  useEffect(() => {
    if (stage !== "bite") return;
    const tick = (now: number) => {
      const elapsed = now - biteStartMsRef.current;
      const remaining = Math.max(0, 1 - elapsed / BITE_REACTION_WINDOW_MS);
      setBiteRemainingRatio(remaining);
      if (remaining > 0 && stageRef.current === "bite") {
        biteRafRef.current = requestAnimationFrame(tick);
      }
    };
    biteRafRef.current = requestAnimationFrame(tick);
    return () => {
      if (biteRafRef.current !== null) {
        cancelAnimationFrame(biteRafRef.current);
        biteRafRef.current = null;
      }
    };
  }, [stage]);

  // Reeling 60fps simulation loop
  useEffect(() => {
    if (stage !== "reeling") return;

    lastFrameRef.current = performance.now();

    const loop = (now: number) => {
      const dt = (now - lastFrameRef.current) / 1000;
      lastFrameRef.current = now;

      const nextState = stepFishingSimulation(
        simRef.current,
        speciesRef.current,
        isPressingRef.current,
        dt
      );
      simRef.current = nextState;
      setSimView(nextState);

      if (nextState.treasureCaptured && !treasureSoundPlayedRef.current) {
        treasureSoundPlayedRef.current = true;
        setTreasureNotice(true);
        soundEffects.playFishTreasure();
      }

      if (isPressingRef.current || nextState.isCatching) {
        setReelAngleDeg((prev) => (prev + dt * (isPressingRef.current ? 540 : 240)) % 360);
      }

      if (nextState.isCatching && now - lastReelTickRef.current >= 190) {
        lastReelTickRef.current = now;
        soundEffects.playFishReelTick();
      }

      if (nextState.status === "caught") {
        isPressingRef.current = false;
        commitCatchSuccess(
          speciesRef.current,
          nextState.isPerfect,
          nextState.treasureCaptured
        );
        return;
      }

      if (nextState.status === "escaped") {
        isPressingRef.current = false;
        soundEffects.playWarning();
        setMissReason("escaped");
        transitionStage("missed");
        return;
      }

      reelRafRef.current = requestAnimationFrame(loop);
    };

    reelRafRef.current = requestAnimationFrame(loop);

    return () => {
      if (reelRafRef.current !== null) {
        cancelAnimationFrame(reelRafRef.current);
        reelRafRef.current = null;
      }
    };
  }, [stage, commitCatchSuccess, transitionStage]);

  // Keyboard bindings & window focus hygiene
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Escape") {
        e.preventDefault();
        handleClose();
        return;
      }
      if (
        e.code === "Space" ||
        e.code === "ArrowUp" ||
        e.code === "KeyW" ||
        e.code === "Enter"
      ) {
        e.preventDefault();
        if (stageRef.current === "reeling") {
          isPressingRef.current = true;
        } else if ((stageRef.current === "waiting" || stageRef.current === "bite") && !e.repeat) {
          handleHookAttempt(stageRef.current === "bite");
        } else if (
          (stageRef.current === "ready" || stageRef.current === "missed" || stageRef.current === "caught") &&
          !e.repeat
        ) {
          beginCastCharge("keyboard");
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW" || e.code === "Enter") {
        if (stageRef.current === "charging") {
          releaseCastCharge("keyboard");
        }
        isPressingRef.current = false;
      }
    };

    const onPointerUpGlobal = (e: PointerEvent) => {
      if (stageRef.current === "charging") {
        releaseCastCharge("pointer", e.pointerId);
      }
      isPressingRef.current = false;
    };

    const onBlur = () => {
      isPressingRef.current = false;
      if (stageRef.current === "charging") {
        resetToReady();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("pointerup", onPointerUpGlobal);
    window.addEventListener("pointercancel", onPointerUpGlobal);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("pointerup", onPointerUpGlobal);
      window.removeEventListener("pointercancel", onPointerUpGlobal);
      window.removeEventListener("blur", onBlur);
      isPressingRef.current = false;
    };
  }, [handleClose, handleHookAttempt, beginCastCharge, releaseCastCharge, resetToReady]);

  // Distinguish clean tap/click vs camera drag while waiting or on bite
  useEffect(() => {
    if (stage !== "waiting" && stage !== "bite") return;

    let activePointerId: number | null = null;
    let downX = 0;
    let downY = 0;
    let isDrag = false;

    const isInteractiveUiTarget = (target: EventTarget | null): boolean => {
      if (!(target instanceof Element)) return false;
      return Boolean(target.closest("button, a, input, textarea, select, nav, header, [role='dialog']"));
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      if (isInteractiveUiTarget(e.target)) return;
      if (stageRef.current === "bite") {
        handleHookAttempt(true);
        return;
      }
      activePointerId = e.pointerId;
      downX = e.clientX;
      downY = e.clientY;
      isDrag = false;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (activePointerId === null || e.pointerId !== activePointerId) return;
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > TAP_DRAG_THRESHOLD_PX) {
        isDrag = true;
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (activePointerId === null || e.pointerId !== activePointerId) return;
      const shouldStrike = !isDrag;
      activePointerId = null;
      isDrag = false;
      if (shouldStrike) {
        handleHookAttempt();
      }
    };

    const onPointerCancel = (e: PointerEvent) => {
      if (activePointerId !== null && e.pointerId === activePointerId) {
        activePointerId = null;
        isDrag = false;
      }
    };

    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerCancel);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerCancel);
    };
  }, [stage, handleHookAttempt]);

  useEffect(() => {
    return () => {
      clearPendingTimers();
      isPressingRef.current = false;
    };
  }, [clearPendingTimers]);

  const progressPct = Math.round(simView.progress * 100);
  const progressBarColor =
    progressPct >= 72
      ? "bg-[#4ADE80]"
      : progressPct >= 35
      ? "bg-[#FACC15]"
      : "bg-[#F97316]";

  const isLowTensionDanger = stage === "reeling" && progressPct < 24 && !simView.isCatching;
  const showTreasureChest =
    simView.hasTreasure && !simView.treasureCaptured && simView.elapsed >= simView.treasureDelaySec;
  const castZonePreview = getCastZone(castPower);
  const isCastSweet = stage === "charging" && isCastSweetSpot(castPower);
  const isCastOver = stage === "charging" && isCastOvercast(castPower);
  const castPowerPct = stage === "charging" ? Math.round(castPower * 100) : 0;

  const missTitle =
    missReason === "early"
      ? "Terlalu Cepat"
      : missReason === "late"
      ? "Terlambat Menarik"
      : "Ikan Terlepas";

  const missSubtitle =
    missReason === "early"
      ? "Tunggu riak kuat dan tanda seru sebelum menarik."
      : missReason === "late"
      ? "Segera ketuk layar begitu tanda seru muncul."
      : "Jaga ikan tetap di dalam bar hijau sampai penuh.";

  const bottomAnchorClass = isDockMode
    ? "bottom-[86px] sm:bottom-[104px] juro-dock-offset"
    : "bottom-5 sm:bottom-7";

  return (
    <div
      className="absolute inset-0 z-40 pointer-events-none select-none"
      data-testid="fishing-overlay"
      data-fishing-stage={stage}
    >
      {/* STAGE: READY & CHARGING — Direct Interactive Bobber & Cast Gauge Stage */}
      {(stage === "ready" || stage === "charging") && (
        <div
          className={`pointer-events-auto absolute ${bottomAnchorClass} left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] max-w-[228px]`}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="relative rounded-[10px] bg-[#FAF3E3] dark:bg-[#1C1917] border border-[#3B2314]/75 dark:border-[#4A3628] shadow-[inset_0_1px_0_#FFFFFF,0_2.5px_0_rgba(36,20,9,0.42)] p-2.5 flex flex-col gap-2">
            <button
              type="button"
              onClick={handleClose}
              className="absolute top-2 right-2 z-20 w-6 h-6 rounded-[6px] border border-[#3B2314]/45 hover:border-[#3B2314] bg-[#EFE4CE] text-[#3B2314] inline-flex items-center justify-center cursor-pointer transition-colors"
              aria-label="Tutup dermaga"
              title="Tutup"
            >
              <RpgCloseIcon size={12} />
            </button>

            <button
              type="button"
              aria-label="Lempar Kail"
              title="Tahan lalu lepas untuk melempar kail"
              onContextMenu={(e) => e.preventDefault()}
              onPointerDown={(e) => {
                if (e.pointerType === "mouse" && e.button !== 0) return;
                e.preventDefault();
                e.stopPropagation();
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  // synthetic pointer events without active pointerId
                }
                beginCastCharge("pointer", e.pointerId);
              }}
              onPointerUp={(e) => {
                try {
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  }
                } catch {
                  // ignore if not captured
                }
                releaseCastCharge("pointer", e.pointerId);
              }}
              onPointerCancel={(e) => {
                releaseCastCharge("pointer", e.pointerId);
              }}
              onClick={(e) => {
                if (e.detail === 0 && stageRef.current === "ready") {
                  launchCast(DEFAULT_QUICK_CAST_POWER);
                }
              }}
              className={`console-btn-bevel touch-none select-none w-full pt-2 pb-2.5 px-3 rounded-[8px] border flex flex-col items-center gap-2 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-juro-orange ${
                stage === "charging"
                  ? isCastSweet
                    ? "bg-[#EAF7EF] dark:bg-[#132219] border-[#267347]"
                    : isCastOver
                    ? "bg-[#FDECEC] dark:bg-[#261415] border-[#C83E43]"
                    : "bg-[#FFF3DE] dark:bg-[#241B12] border-[#D85E10]"
                  : "bg-[#EFE4CE] hover:bg-[#FFF3DE] dark:bg-[#141210] border-[#3B2314]/65"
              }`}
            >
              <div
                className={`w-11 h-11 rounded-full border flex items-center justify-center transition-transform ${
                  stage === "charging"
                    ? "scale-105 bg-[#2473A8] text-white border-[#3B2314]/80"
                    : "bg-[#E86A17] text-white border-[#3B2314]/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_1.5px_0_rgba(36,20,9,0.42)]"
                }`}
              >
                <RpgFishIcon size={20} />
              </div>

              {/* Cast Depth Power Meter */}
              <div
                role="progressbar"
                aria-label="Kekuatan lemparan kail"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={castPowerPct}
                data-testid="fishing-cast-meter"
                data-cast-zone={stage === "charging" ? castZonePreview : "idle"}
                data-cast-sweet={isCastSweet ? "true" : "false"}
                className="relative h-3.5 w-full rounded-[4px] bg-[#E2D4B8] dark:bg-[#141210] border border-[#3B2314]/75 overflow-hidden"
              >
                <div
                  aria-hidden="true"
                  className="absolute top-0 bottom-0 w-[1.5px] bg-[#3A2B20]/25 dark:bg-white/20 z-10 pointer-events-none"
                  style={{ left: `${CAST_MEDIUM_MIN * 100}%` }}
                />
                <div
                  aria-hidden="true"
                  className="absolute top-0 bottom-0 right-0 bg-[#C84B50]/30 pointer-events-none"
                  style={{ width: `${(1 - CAST_SWEET_MAX) * 100}%` }}
                />
                <div
                  aria-hidden="true"
                  className="absolute top-0 bottom-0 bg-[#48A878]/40 pointer-events-none"
                  style={{
                    left: `${CAST_SWEET_MIN * 100}%`,
                    width: `${(CAST_SWEET_MAX - CAST_SWEET_MIN) * 100}%`,
                  }}
                />
                <div
                  style={{ transform: `scaleX(${stage === "charging" ? castPower : 0})` }}
                  className={`h-full w-full origin-left ${
                    isCastSweet
                      ? "bg-[#2F855A]"
                      : isCastOver
                      ? "bg-[#C84B50]"
                      : "bg-[#E0702B]"
                  }`}
                />
                <div
                  aria-hidden="true"
                  className="absolute top-0 bottom-0 border-x border-[#1E6040] dark:border-emerald-300 z-20 pointer-events-none"
                  style={{
                    left: `${CAST_SWEET_MIN * 100}%`,
                    width: `${(CAST_SWEET_MAX - CAST_SWEET_MIN) * 100}%`,
                  }}
                />
                {stage === "charging" && (
                  <div
                    aria-hidden="true"
                    style={{ left: `clamp(2px, calc(${castPower * 100}% - 2px), calc(100% - 4px))` }}
                    className="absolute top-0 bottom-0 w-1 bg-[#FCFAF6] border-x border-[#3A2B20]/70 z-30 pointer-events-none"
                  />
                )}
              </div>
            </button>
          </div>
        </div>
      )}

      {/* STAGE: WAITING & BITE ("!") — Pure visual bobber & splash cues */}
      {(stage === "waiting" || stage === "bite") && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center select-none px-4">
          <div className="h-11 mb-1 flex items-end justify-center">
            {stage === "bite" && (
              <div className="px-4 py-1 rounded-[9px] bg-[#F2C94C] border-2 border-[#3B2314] shadow-[0_3px_0_#241409] animate-bounce">
                <span className="font-sans text-2xl font-extrabold text-[#2E241D] leading-none block">
                  !
                </span>
              </div>
            )}
          </div>

          <FishingBobberSvg
            stage={stage}
            nibbleActive={nibbleActive}
            biteRemainingRatio={biteRemainingRatio}
          />
        </div>
      )}

      {/* STAGE: REELING — Stardew Tackle HUD + Bonus Treasure Chest */}
      {stage === "reeling" && (
        <div
          onPointerDown={(e) => {
            e.stopPropagation();
            isPressingRef.current = true;
          }}
          onPointerUp={() => {
            isPressingRef.current = false;
          }}
          onPointerCancel={() => {
            isPressingRef.current = false;
          }}
          onPointerLeave={() => {
            isPressingRef.current = false;
          }}
          className="pointer-events-auto absolute inset-0 touch-none flex flex-col items-center justify-center cursor-pointer select-none px-4"
        >
          {/* Floating Treasure Captured Callout (clean unboxed text with crisp outline shadow) */}
          <div className="h-6 mb-1.5 flex items-center justify-center pointer-events-none">
            {treasureNotice && (
              <span className="font-sans text-xs font-extrabold uppercase text-[#FEF08A] drop-shadow-[0_2px_0_#18181B]">
                Peti Harta Didapat!
              </span>
            )}
          </div>

          {/* Warm Wood & Parchment Tackle Case Frame */}
          <div
            className={`relative flex items-end gap-1.5 p-2 rounded-[10px] bg-[#DFC397] border border-[#6C492B] shadow-[0_8px_20px_-8px_rgba(46,36,29,0.34),0_2px_0_rgba(78,47,20,0.42)] transition-transform duration-75 ${
              isLowTensionDanger ? "translate-x-[2px]" : ""
            }`}
          >
            {/* Left Rod & Spinning Reel Column */}
            <div className="relative w-7 h-[245px] sm:h-[280px] juro-fishing-rod flex flex-col items-center justify-end pb-1">
              <div className="relative w-1.5 flex-1 bg-gradient-to-r from-[#525866] to-[#94A3B8] border border-[#18181B] rounded-t-sm">
                {[16, 48, 86, 128, 170].map((topPx) => (
                  <span
                    key={topPx}
                    style={{ top: `${topPx}px` }}
                    className="absolute left-1.5 w-2 h-1 bg-[#334155] border border-[#18181B]"
                  />
                ))}
              </div>
              <div className="w-3 h-10 bg-[#A16227] border border-[#3E240B] rounded-b-[2px]" />
              <div
                style={{ transform: `rotate(${reelAngleDeg}deg)` }}
                className="absolute bottom-7 -left-1 w-6 h-6 rounded-full bg-[#C48234] border border-[#3E240B] flex items-center justify-center shadow-sm"
              >
                <div className="w-4 h-1 bg-[#4E2F14] rounded-full" />
              </div>
            </div>

            {/* Center Bamboo Water Tube */}
            <div className="relative p-1.5 rounded-[4px] bg-[#C28640] border border-[#4E2F14] shadow-inner">
              <div className="relative w-13 h-[232px] sm:h-[268px] juro-fishing-tube rounded-[2px] border border-[#3E240B] bg-gradient-to-b from-[#6DB8F2] via-[#3A84D6] to-[#1D4E89] overflow-hidden">
                <div
                  aria-hidden="true"
                  className="absolute inset-0 opacity-20 bg-[repeating-linear-gradient(0deg,transparent,transparent_18px,#E0F2FE_18px,#E0F2FE_20px)]"
                />

                {/* Green Catch Bar */}
                <div
                  style={{
                    bottom: `${simView.barBottom * 100}%`,
                    height: `${simView.barHeight * 100}%`,
                  }}
                  className={`absolute left-0.5 right-0.5 rounded-[2px] border-2 transition-colors duration-75 ${
                    simView.isCatching
                      ? simView.isPerfect
                        ? "bg-[#76EE34] border-[#FEF08A] shadow-[inset_0_0_6px_rgba(255,255,255,0.7)]"
                        : "bg-[#76EE34] border-[#1A5311] shadow-[inset_0_0_6px_rgba(255,255,255,0.6)]"
                      : simView.isOverTreasure
                      ? "bg-[#FACC15]/90 border-[#78350F]"
                      : "bg-[#43B829]/75 border-[#1A5311]"
                  }`}
                />

                {/* Optional Bonus Treasure Chest + Capture Fill Gauge */}
                {showTreasureChest && (
                  <div
                    style={{
                      bottom: `calc(${simView.treasureY * 100}% - 13px)`,
                    }}
                    className="absolute left-1/2 -translate-x-1/2 pointer-events-none flex flex-col items-center gap-0.5"
                  >
                    <TreasureChestSvg
                      size={22}
                      captured={simView.isOverTreasure}
                      className="drop-shadow-[0_1px_0_rgba(0,0,0,0.6)]"
                    />
                    <div className="w-8 h-1.5 bg-[#18181B] p-[1px] rounded-[1px]">
                      <div
                        style={{ transform: `scaleX(${simView.treasureProgress})` }}
                        className="h-full w-full origin-left bg-[#FACC15]"
                      />
                    </div>
                  </div>
                )}

                {/* Fish Sprite with Directional Tilt & Surge Bubbles */}
                <div
                  style={{
                    bottom: `calc(${simView.fishY * 100}% - 14px)`,
                    transform: `translateX(-50%) rotate(${simView.fishDirection > 0 ? -12 : 12}deg)`,
                  }}
                  className="absolute left-1/2 pointer-events-none drop-shadow-[0_1px_0_rgba(0,0,0,0.45)] transition-transform duration-75"
                >
                  <FishIllustration fishId={activeFish.id} size={28} mysteryHidden />
                </div>

                {simView.fishSurging && (
                  <span
                    aria-hidden="true"
                    style={{ bottom: `calc(${simView.fishY * 100}% - 18px)` }}
                    className="absolute left-2.5 w-1.5 h-1.5 rounded-full bg-[#E0F2FE]/85 pointer-events-none"
                  />
                )}
              </div>
            </div>

            {/* Right Catch Tension Progress Bar */}
            <div className="relative w-4 h-[245px] sm:h-[280px] juro-fishing-rod p-0.5 rounded-[3px] bg-[#A56C30] border border-[#4E2F14] flex flex-col justify-end">
              <div className="w-full h-full bg-[#3A200D] rounded-[1px] overflow-hidden flex flex-col justify-end">
                <div
                  style={{ height: `${progressPct}%` }}
                  className={`w-full transition-colors duration-100 ${progressBarColor}`}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* STAGE: CAUGHT — Tactile Wooden Tackle Catch Summary */}
      {stage === "caught" && (
        <div className="h-full w-full flex items-center justify-center p-2.5 sm:p-4 pointer-events-none animate-fade-in">
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="ui-wood-shell pointer-events-auto w-full max-w-[330px] max-h-[calc(100dvh-1.5rem)] overflow-y-auto rounded-[12px] p-1.5 animate-scale-up"
          >
            <div className="ui-parchment-well rounded-[9px] p-3.5 sm:p-4 flex flex-col items-center text-center gap-2.5 sm:gap-3">
            <div className="flex items-center gap-2">
              <RarityStars rarity={activeFish.rarity} size="md" />
              {isNewRecord && (
                <span className="animate-ui-stamp font-sans text-[11px] font-bold uppercase text-juro-orange">
                  Rekor Baru
                </span>
              )}
            </div>

            <div>
              <FishIllustration fishId={activeFish.id} size={58} />
            </div>

            <div className="space-y-1">
              <h3 className="font-sans text-sm font-bold text-[#2E241D] dark:text-white">
                {activeFish.name}
              </h3>
              <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 font-mono-hud text-xs font-bold tabular-nums">
                <span className="text-[#2473A8] dark:text-sky-400">
                  {caughtWeight.toFixed(1)} kg
                </span>
                <span className="text-[#A89A8D]" aria-hidden="true">
                  ·
                </span>
                <span className="inline-flex items-center gap-1 text-[#A6651A] dark:text-amber-400">
                  <RpgCoinIcon size={13} />
                  {activeFish.sellPrice}
                </span>
                {lastRewards && (
                  <>
                    <span className="text-[#A89A8D]" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-[#276E4A] dark:text-emerald-400">
                      +{lastRewards.totalXp} XP
                    </span>
                  </>
                )}
              </div>

              {/* Clean unboxed bonus summary line */}
              {lastRewards && lastRewards.perfectBonusXp > 0 && (
                <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-[11px] font-semibold text-[#6B5A4D] dark:text-neutral-400">
                  <span className="text-[#276E4A] dark:text-emerald-400">Sempurna</span>
                </div>
              )}
            </div>

            {/* Bonus Treasure Chest Loot Row */}
            {lastRewards?.treasureLoot && (
              <div className="w-full pt-2 border-t-2 border-[#3B2314]/20 dark:border-[#2F2925] flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs font-bold text-[#2B190E] dark:text-neutral-100">
                <TreasureChestSvg size={18} captured />
                <span className="font-mono-hud text-[#A6651A] dark:text-amber-400">
                  +{lastRewards.treasureLoot.coins} koin
                </span>
                <span className="inline-flex items-center gap-1 font-mono-hud text-[#6E48A3] dark:text-purple-300">
                  · <RpgGemIcon size={13} /> +{lastRewards.treasureLoot.crystalReward.amount}{" "}
                  {lastRewards.treasureLoot.crystalReward.label}
                </span>
                {lastRewards.treasureLoot.diamondAwarded && (
                  <span className="inline-flex items-center gap-1 font-mono-hud text-[#2473A8] dark:text-sky-400">
                    · <DiamondGemSvg size={14} /> +1 Berlian
                  </span>
                )}
              </div>
            )}

            {unlockedRewardSkinName && (
              <div className="w-full pt-2 border-t border-[#E0702B]/35 text-center">
                <p className="font-sans text-[11px] font-bold text-[#D46522]">
                  Skin Baru: {unlockedRewardSkinName}
                </p>
              </div>
            )}

            <div className="w-full grid grid-cols-3 gap-2.5 pt-1">
              <button
                type="button"
                aria-label="Memancing lagi"
                title="Memancing lagi"
                onClick={resetToReady}
                className="console-btn-bevel min-h-[34px] inline-flex items-center justify-center py-1.5 px-2 rounded-[7px] bg-[#E86A17] hover:bg-[#D85E10] text-white border border-[#3B2314]/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_1.5px_0_rgba(36,20,9,0.42)] cursor-pointer"
              >
                <RpgResetIcon size={15} />
              </button>
              <button
                type="button"
                aria-label={soldCurrentCatch ? "Ikan terjual" : "Jual ikan"}
                title={soldCurrentCatch ? "Terjual" : "Jual ikan"}
                disabled={soldCurrentCatch}
                onClick={handleSellCaughtFish}
                className={`console-btn-bevel min-h-[34px] inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-[7px] font-mono-hud text-xs font-extrabold ${
                  soldCurrentCatch
                    ? "ui-plaque-done cursor-not-allowed"
                    : "bg-[#267347] hover:bg-[#1E5C38] text-white border border-[#3B2314]/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.24),0_1.5px_0_rgba(36,20,9,0.42)] cursor-pointer"
                }`}
              >
                {soldCurrentCatch ? (
                  <RpgCheckIcon size={15} />
                ) : (
                  <>
                    <RpgCoinIcon size={13} />
                    <span>+{activeFish.sellPrice}</span>
                  </>
                )}
              </button>
              <button
                type="button"
                aria-label="Selesai memancing"
                title="Selesai"
                onClick={handleClose}
                className="console-btn-bevel min-h-[34px] inline-flex items-center justify-center py-1.5 px-2 rounded-[7px] bg-[#EFE4CE] hover:bg-[#E5D6B8] dark:bg-[#1C1917] text-[#2D1A0E] dark:text-white border border-[#3B2314]/65 shadow-[inset_0_1px_0_#FFFFFF,0_1.5px_0_rgba(36,20,9,0.4)] cursor-pointer"
              >
                <RpgCloseIcon size={14} />
              </button>
            </div>
            </div>
          </div>
        </div>
      )}

      {/* STAGE: MISSED — Compact Icon Prompt */}
      {stage === "missed" && (
        <div className="h-full w-full flex items-center justify-center p-3 sm:p-4 pointer-events-none animate-fade-in">
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="ui-wood-shell pointer-events-auto w-full max-w-[270px] max-h-[calc(100dvh-1.5rem)] overflow-y-auto rounded-[12px] p-1.5 animate-scale-up"
          >
            <div className="ui-parchment-well rounded-[8px] p-3.5 flex flex-col items-center text-center gap-3">
              <div className="flex items-center justify-center gap-1.5">
                <h3 className="font-sans text-xs font-extrabold uppercase text-[#9E2B30] dark:text-rose-300">
                  {missTitle}
                </h3>
                <HelpHintPopover label={`Petunjuk ${missTitle}`} text={missSubtitle} align="center" />
              </div>
              <div className="w-full grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  aria-label="Lempar ulang"
                  title="Lempar ulang"
                  onClick={resetToReady}
                  className="console-btn-bevel min-h-[34px] inline-flex items-center justify-center py-1.5 px-3 rounded-[7px] bg-[#E86A17] hover:bg-[#D85E10] text-white border border-[#3B2314]/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_1.5px_0_rgba(36,20,9,0.42)] cursor-pointer"
                >
                  <RpgResetIcon size={15} />
                </button>
                <button
                  type="button"
                  aria-label="Tutup"
                  title="Tutup"
                  onClick={handleClose}
                  className="console-btn-bevel min-h-[34px] inline-flex items-center justify-center py-1.5 px-3 rounded-[7px] bg-[#EFE4CE] hover:bg-[#E5D6B8] dark:bg-[#1C1917] text-[#2D1A0E] dark:text-white border border-[#3B2314]/65 shadow-[inset_0_1px_0_#FFFFFF,0_1.5px_0_rgba(36,20,9,0.4)] cursor-pointer"
                >
                  <RpgCloseIcon size={14} />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
