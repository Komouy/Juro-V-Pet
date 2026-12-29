import React, { useCallback, useEffect, useRef, useState } from "react";
import { RpgCloseIcon, RpgCoinIcon, RpgFishIcon, RpgResetIcon } from "../ui/JuroRpgIcons";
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
  getCastZoneLabel,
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
  const [activeCastZone, setActiveCastZone] = useState<CastZone>("medium");
  const [streak, setStreak] = useState<number>(0);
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
  const streakRef = useRef<number>(0);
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

  useEffect(() => {
    streakRef.current = streak;
  }, [streak]);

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
      setActiveCastZone(zone);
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
        const nextFish = rollFishForCast(power, streakRef.current);
        speciesRef.current = nextFish;
        setActiveFish(nextFish);

        const initialSim = createFishingSimulation(nextFish, Math.random, {
          castPower: power,
          streak: streakRef.current,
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
            setStreak(0);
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
      setStreak(0);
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

      const nextStreak = streakRef.current + 1;
      setStreak(nextStreak);

      const rewards = computeFishingRewards(fish, {
        isPerfect,
        castZone: activeCastZoneRef.current,
        nextStreak,
        treasureCaptured,
      });
      setLastRewards(rewards);

      const bonusCoins = rewards.streakBonusCoins + (rewards.treasureLoot?.coins ?? 0);
      if (bonusCoins > 0) {
        useGameStore.getState().addCoins(bonusCoins, true);
      }
      if (rewards.treasureLoot?.diamondAwarded) {
        useGameStore.getState().addCrystal("diamond", 1);
        useMilestoneStore.getState().recordActivity("crystal", 1);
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
        ? rewards.treasureLoot.diamondAwarded
          ? ` serta menemukan Peti Harta (+${rewards.treasureLoot.coins} koin, +1 Berlian)`
          : ` serta menemukan Peti Harta (+${rewards.treasureLoot.coins} koin)`
        : "";
      const logText = `Berhasil memancing ${fish.name} (${weight.toFixed(1)} kg)${treasureNote} di Dermaga Sungai.`;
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
        setStreak(0);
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
      ? "Tunggu riak kuat dan tanda (!) sebelum menarik."
      : missReason === "late"
      ? "Segera ketuk layar begitu tanda (!) muncul."
      : "Jaga ikan tetap di dalam bar hijau sampai penuh.";

  const bottomAnchorClass = isDockMode
    ? "bottom-[108px] sm:bottom-[116px]"
    : "bottom-6 sm:bottom-8";

  return (
    <div
      className="absolute inset-0 z-40 pointer-events-none select-none"
      data-testid="fishing-overlay"
      data-fishing-stage={stage}
    >
      {/* STAGE: READY & CHARGING — Compact Launch Card with Hold-to-Charge Cast Power */}
      {(stage === "ready" || stage === "charging") && (
        <div
          className={`pointer-events-auto absolute ${bottomAnchorClass} left-1/2 -translate-x-1/2 w-[calc(100%-1.5rem)] max-w-[304px]`}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="rounded-[6px] bg-[#FDFBF7] dark:bg-[#121216] border-2 border-charcoal dark:border-[#232328] shadow-[0_4px_0_#18181B] p-3.5 flex flex-col gap-3">
            <div className="w-full flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <RpgFishIcon size={16} />
                <span className="font-sans text-xs font-bold uppercase text-charcoal dark:text-white whitespace-nowrap">
                  Pemancingan
                </span>
                {streak > 0 && (
                  <span className="font-mono-hud text-[11px] font-bold text-juro-orange whitespace-nowrap">
                    · Rentetan {streak}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={handleClose}
                className="p-1 rounded-[3px] text-neutral-500 hover:text-charcoal dark:hover:text-white cursor-pointer"
                aria-label="Tutup dermaga"
              >
                <RpgCloseIcon size={14} />
              </button>
            </div>

            {/* Cast Depth Power Meter */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-semibold">
                <span
                  className={
                    isCastSweet
                      ? "text-emerald-700 dark:text-emerald-400 font-bold"
                      : isCastOver
                      ? "text-rose-600 dark:text-rose-400 font-bold"
                      : "text-neutral-600 dark:text-neutral-400"
                  }
                >
                  {stage === "charging"
                    ? isCastOver
                      ? "Kelewat Batas"
                      : getCastZoneLabel(castZonePreview)
                    : "Tahan untuk Arus Dalam"}
                </span>
                <span
                  className={`font-mono-hud font-bold tabular-nums ${
                    isCastSweet
                      ? "text-emerald-600 dark:text-emerald-400"
                      : isCastOver
                      ? "text-rose-600 dark:text-rose-400"
                      : "text-charcoal dark:text-neutral-200"
                  }`}
                >
                  {stage === "charging" ? `${castPowerPct}%` : "Tahan / Spasi"}
                </span>
              </div>
              <div
                role="progressbar"
                aria-label="Kekuatan lemparan kail"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={castPowerPct}
                data-testid="fishing-cast-meter"
                data-cast-zone={stage === "charging" ? castZonePreview : "idle"}
                data-cast-sweet={isCastSweet ? "true" : "false"}
                className="relative h-4 w-full rounded-[3px] bg-[#E5DEC9] dark:bg-[#1F1F24] border-2 border-charcoal overflow-hidden"
              >
                {/* Medium Zone Marker Divider */}
                <div
                  aria-hidden="true"
                  className="absolute top-0 bottom-0 w-[1.5px] bg-charcoal/25 dark:bg-white/20 z-10 pointer-events-none"
                  style={{ left: `${CAST_MEDIUM_MIN * 100}%` }}
                />
                {/* Overcast Zone Tint (> CAST_SWEET_MAX) */}
                <div
                  aria-hidden="true"
                  className="absolute top-0 bottom-0 right-0 bg-rose-400/35 pointer-events-none"
                  style={{ width: `${(1 - CAST_SWEET_MAX) * 100}%` }}
                />
                {/* Deep Cast Sweet Spot Backdrop */}
                <div
                  aria-hidden="true"
                  className="absolute top-0 bottom-0 bg-emerald-400/45 pointer-events-none"
                  style={{
                    left: `${CAST_SWEET_MIN * 100}%`,
                    width: `${(CAST_SWEET_MAX - CAST_SWEET_MIN) * 100}%`,
                  }}
                />
                {/* Live Charge Fill */}
                <div
                  style={{ transform: `scaleX(${stage === "charging" ? castPower : 0})` }}
                  className={`h-full w-full origin-left ${
                    isCastSweet
                      ? "bg-emerald-500"
                      : isCastOver
                      ? "bg-rose-500"
                      : "bg-juro-orange"
                  }`}
                />
                {/* Sweet Spot Boundary Guides (always visible above fill) */}
                <div
                  aria-hidden="true"
                  className="absolute top-0 bottom-0 border-x-2 border-emerald-800 dark:border-emerald-300 z-20 pointer-events-none"
                  style={{
                    left: `${CAST_SWEET_MIN * 100}%`,
                    width: `${(CAST_SWEET_MAX - CAST_SWEET_MIN) * 100}%`,
                  }}
                />
                {/* Precision Needle Cursor on Leading Edge */}
                {stage === "charging" && (
                  <div
                    aria-hidden="true"
                    style={{ left: `clamp(2px, calc(${castPower * 100}% - 2px), calc(100% - 4px))` }}
                    className="absolute top-0 bottom-0 w-1 bg-white border-x border-charcoal z-30 pointer-events-none"
                  />
                )}
              </div>
            </div>

            <button
              type="button"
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
                e.stopPropagation();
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
                e.stopPropagation();
                releaseCastCharge("pointer", e.pointerId);
              }}
              onClick={(e) => {
                // Keyboard/accessible click fallback if pointer events didn't trigger
                if (e.detail === 0 && stageRef.current === "ready") {
                  launchCast(DEFAULT_QUICK_CAST_POWER);
                }
              }}
              className={`console-btn-bevel touch-none select-none w-full py-2.5 px-4 rounded-[4px] border-2 border-charcoal shadow-[0_3px_0_#18181B] font-sans text-xs font-bold uppercase cursor-pointer transition-colors ${
                stage === "charging"
                  ? isCastSweet
                    ? "bg-emerald-600 text-white"
                    : isCastOver
                    ? "bg-rose-600 text-white"
                    : "bg-[#EA580C] text-white"
                  : "bg-juro-orange hover:bg-[#EA580C] text-white"
              }`}
            >
              {stage === "charging"
                ? isCastSweet
                  ? "Lepas Sekarang"
                  : "Lepas Kail"
                : "Lempar Kail"}
            </button>
          </div>
        </div>
      )}

      {/* STAGE: WAITING & BITE ("!") — Pass-through overlay so camera drags still work; clean tap strikes */}
      {(stage === "waiting" || stage === "bite") && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center select-none px-4">
          <div className="h-11 mb-1 flex items-end justify-center">
            {stage === "bite" && (
              <div className="px-4 py-1 rounded-[5px] bg-[#FACC15] border-2 border-charcoal shadow-[0_4px_0_#18181B] animate-bounce">
                <span className="font-sans text-2xl font-extrabold text-charcoal leading-none block">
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

          <div className="mt-2 flex flex-col items-center gap-0.5 text-center">
            <span className="font-sans text-xs font-bold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
              {stage === "bite"
                ? "Ketuk sekarang!"
                : nibbleActive
                ? "Riak kecil..."
                : getCastZoneLabel(activeCastZone)}
            </span>
          </div>

          {/* Discrete cancel button in bottom corner so player is never trapped waiting */}
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              resetToReady();
            }}
            className={`pointer-events-auto absolute ${bottomAnchorClass} right-4 px-3 py-1.5 rounded-[4px] bg-[#FDFBF7] dark:bg-[#121216] border-2 border-charcoal shadow-[0_2px_0_#18181B] font-sans text-[11px] font-bold uppercase text-charcoal dark:text-white cursor-pointer`}
          >
            Tarik
          </button>
        </div>
      )}

      {/* STAGE: REELING — Stardew Tackle HUD + Bonus Treasure Chest */}
      {stage === "reeling" && (
        <div
          onPointerDown={(e) => {
            e.stopPropagation();
            isPressingRef.current = true;
          }}
          onPointerUp={(e) => {
            e.stopPropagation();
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
            {treasureNotice ? (
              <span className="font-sans text-xs font-extrabold uppercase text-[#FEF08A] drop-shadow-[0_2px_0_#18181B]">
                Peti Harta Didapat!
              </span>
            ) : simView.isPerfect ? (
              <span className="font-sans text-[11px] font-bold uppercase text-white/95 drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]">
                {getCastZoneLabel(activeCastZone)}
              </span>
            ) : null}
          </div>

          {/* Warm Wood & Parchment Tackle Case Frame */}
          <div
            className={`relative flex items-end gap-1.5 p-2 rounded-[6px] bg-[#E8C58E] border-[3px] border-[#4E2F14] shadow-[0_6px_0_#18181B] transition-transform duration-75 ${
              isLowTensionDanger ? "translate-x-[2px]" : ""
            }`}
          >
            {/* Left Rod & Spinning Reel Column */}
            <div className="relative w-7 h-[245px] sm:h-[280px] flex flex-col items-center justify-end pb-1">
              <div className="relative w-1.5 flex-1 bg-gradient-to-r from-[#525866] to-[#94A3B8] border border-[#18181B] rounded-t-sm">
                {[16, 48, 86, 128, 170].map((topPx) => (
                  <span
                    key={topPx}
                    style={{ top: `${topPx}px` }}
                    className="absolute left-1.5 w-2 h-1 bg-[#334155] border border-[#18181B]"
                  />
                ))}
              </div>
              <div className="w-3 h-10 bg-[#A16227] border-2 border-[#3E240B] rounded-b-[2px]" />
              <div
                style={{ transform: `rotate(${reelAngleDeg}deg)` }}
                className="absolute bottom-7 -left-1 w-6 h-6 rounded-full bg-[#C48234] border-2 border-[#3E240B] flex items-center justify-center shadow-sm"
              >
                <div className="w-4 h-1 bg-[#4E2F14] rounded-full" />
              </div>
            </div>

            {/* Center Bamboo Water Tube */}
            <div className="relative p-1.5 rounded-[4px] bg-[#C28640] border-2 border-[#4E2F14] shadow-inner">
              <div className="relative w-13 h-[232px] sm:h-[268px] rounded-[2px] border-2 border-[#3E240B] bg-gradient-to-b from-[#6DB8F2] via-[#3A84D6] to-[#1D4E89] overflow-hidden">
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
            <div className="relative w-4 h-[245px] sm:h-[280px] p-0.5 rounded-[3px] bg-[#A56C30] border-2 border-[#4E2F14] flex flex-col justify-end">
              <div className="w-full h-full bg-[#3A200D] rounded-[1px] overflow-hidden flex flex-col justify-end">
                <div
                  style={{ height: `${progressPct}%` }}
                  className={`w-full transition-colors duration-100 ${progressBarColor}`}
                />
              </div>
            </div>
          </div>

          {/* Flat borderless inline control hint */}
          <p className="mt-2.5 font-sans text-[11px] font-bold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] pointer-events-none">
            Tahan layar atau Spasi untuk mengangkat bar
          </p>
        </div>
      )}

      {/* STAGE: CAUGHT — Crisp Catch Summary with Streak, Record & Treasure Loot */}
      {stage === "caught" && (
        <div className="h-full w-full flex items-center justify-center p-4 pointer-events-none">
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="pointer-events-auto w-full max-w-[324px] rounded-[6px] bg-[#FDFBF7] dark:bg-[#121216] border-2 border-charcoal dark:border-[#232328] shadow-[0_6px_0_#18181B] p-4 flex flex-col items-center text-center gap-3"
          >
            <div className="flex items-center gap-2">
              <RarityStars rarity={activeFish.rarity} size="md" />
              {isNewRecord && (
                <span className="font-sans text-[11px] font-bold uppercase text-juro-orange">
                  Rekor Baru
                </span>
              )}
            </div>

            <FishIllustration fishId={activeFish.id} size={58} />

            <div className="space-y-1">
              <h3 className="font-sans text-sm font-bold text-charcoal dark:text-white">
                {activeFish.name}
              </h3>
              <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 font-mono-hud text-xs font-bold tabular-nums">
                <span className="text-sky-700 dark:text-sky-400">
                  {caughtWeight.toFixed(1)} kg
                </span>
                <span className="text-neutral-400" aria-hidden="true">
                  ·
                </span>
                <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                  <RpgCoinIcon size={13} />
                  {activeFish.sellPrice}
                </span>
                {lastRewards && (
                  <>
                    <span className="text-neutral-400" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-emerald-700 dark:text-emerald-400">
                      +{lastRewards.totalXp} XP
                    </span>
                  </>
                )}
              </div>

              {/* Clean unboxed bonus summary line */}
              {lastRewards && (
                <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-[11px] font-semibold text-neutral-600 dark:text-neutral-400">
                  {lastRewards.perfectBonusXp > 0 && (
                    <span className="text-emerald-700 dark:text-emerald-400">Sempurna</span>
                  )}
                  {lastRewards.deepCastBonusXp > 0 && <span>Arus Dalam</span>}
                  {streak >= 2 && (
                    <span className="text-juro-orange">
                      Rentetan {streak}
                      {lastRewards.streakBonusCoins > 0 ? ` (+${lastRewards.streakBonusCoins})` : ""}
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Bonus Treasure Chest Loot Row */}
            {lastRewards?.treasureLoot && (
              <div className="w-full pt-2 border-t border-dashed border-charcoal/20 dark:border-neutral-700 flex items-center justify-center gap-2 text-xs font-bold text-charcoal dark:text-neutral-100">
                <TreasureChestSvg size={18} captured />
                <span className="font-mono-hud text-amber-700 dark:text-amber-400">
                  +{lastRewards.treasureLoot.coins} koin
                </span>
                {lastRewards.treasureLoot.diamondAwarded && (
                  <span className="inline-flex items-center gap-1 font-mono-hud text-sky-600 dark:text-sky-400">
                    · <DiamondGemSvg size={14} /> +1 Berlian
                  </span>
                )}
              </div>
            )}

            {unlockedRewardSkinName && (
              <div className="w-full pt-2 border-t border-dashed border-juro-orange/40 text-center">
                <p className="font-sans text-[11px] font-bold text-juro-orange">
                  Skin Baru Terbuka: {unlockedRewardSkinName}
                </p>
              </div>
            )}

            <div className="w-full grid grid-cols-3 gap-2 pt-1">
              <button
                type="button"
                onClick={resetToReady}
                className="console-btn-bevel inline-flex items-center justify-center gap-1 py-2 px-2 rounded-[4px] bg-juro-orange hover:bg-[#EA580C] text-white border-2 border-charcoal shadow-[0_2px_0_#18181B] font-sans text-[11px] font-bold uppercase whitespace-nowrap cursor-pointer"
              >
                <RpgResetIcon size={13} />
                <span>Lagi</span>
              </button>
              <button
                type="button"
                disabled={soldCurrentCatch}
                onClick={handleSellCaughtFish}
                className={`console-btn-bevel inline-flex items-center justify-center gap-1 py-2 px-2 rounded-[4px] border-2 border-charcoal shadow-[0_2px_0_#18181B] font-sans text-[11px] font-bold uppercase whitespace-nowrap ${
                  soldCurrentCatch
                    ? "bg-neutral-200 dark:bg-neutral-800 text-neutral-500 cursor-not-allowed"
                    : "bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                }`}
              >
                <span>{soldCurrentCatch ? "Terjual" : "Jual"}</span>
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="console-btn-bevel inline-flex items-center justify-center py-2 px-2 rounded-[4px] bg-[#EFE9DC] hover:bg-[#E5DEC9] dark:bg-[#09090B] text-charcoal dark:text-white border-2 border-charcoal shadow-[0_2px_0_#18181B] font-sans text-[11px] font-bold uppercase whitespace-nowrap cursor-pointer"
              >
                <span>Selesai</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STAGE: MISSED — Compact Retry Prompt */}
      {stage === "missed" && (
        <div className="h-full w-full flex items-center justify-center p-4 pointer-events-none">
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="pointer-events-auto w-full max-w-[290px] rounded-[6px] bg-[#FDFBF7] dark:bg-[#121216] border-2 border-charcoal dark:border-[#232328] shadow-[0_6px_0_#18181B] p-4 flex flex-col items-center text-center gap-3"
          >
            <h3 className="font-sans text-xs font-bold uppercase text-rose-700 dark:text-rose-300">
              {missTitle}
            </h3>
            <p className="text-xs text-neutral-700 dark:text-neutral-300">{missSubtitle}</p>
            <div className="w-full grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={resetToReady}
                className="console-btn-bevel inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-[4px] bg-juro-orange hover:bg-[#EA580C] text-white border-2 border-charcoal shadow-[0_2px_0_#18181B] font-sans text-[11px] font-bold uppercase cursor-pointer"
              >
                <RpgResetIcon size={14} />
                <span>Lempar</span>
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="console-btn-bevel inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-[4px] bg-[#EFE9DC] hover:bg-[#E5DEC9] dark:bg-[#09090B] text-charcoal dark:text-white border-2 border-charcoal shadow-[0_2px_0_#18181B] font-sans text-[11px] font-bold uppercase cursor-pointer"
              >
                <span>Tutup</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
