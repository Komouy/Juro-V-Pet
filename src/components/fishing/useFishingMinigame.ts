import { useCallback, useEffect, useRef, useState } from "react";
import {
  rollFishWeight,
  type FishSpecies,
} from "../../engine/fishing/fishCatalog";
import {
  CAST_CHARGE_MIN,
  computeFishingRewards,
  createFishingSimulation,
  getCastZone,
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

export type FishingStage =
  | "ready"
  | "charging"
  | "waiting"
  | "bite"
  | "reeling"
  | "caught"
  | "missed";

export const TAP_DRAG_THRESHOLD_PX = 10;
const BITE_REACTION_WINDOW_MS = 1450;

/**
 * Manages the full Stardew-style river fishing state machine:
 * cast charging, nibble ripples, bite reaction window, 60fps reeling physics,
 * treasure chest capture, rewards, keyboard & tap-vs-drag listeners.
 */
export function useFishingMinigame(onClose: () => void) {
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

      const baseWaitMs = zone === "deep" ? 1350 : 1550;
      const waitMs = baseWaitMs + Math.random() * 1650;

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

  const handleHookAttempt = useCallback(
    (keepPressing = false) => {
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
    },
    [clearPendingTimers, transitionStage]
  );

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

  return {
    stage,
    stageRef,
    castPower,
    nibbleActive,
    biteRemainingRatio,
    activeFish,
    caughtWeight,
    isNewRecord,
    lastRewards,
    soldCurrentCatch,
    unlockedRewardSkinName,
    missReason,
    reelAngleDeg,
    treasureNotice,
    simView,
    isPressingRef,
    resetToReady,
    handleClose,
    launchCast,
    beginCastCharge,
    releaseCastCharge,
    handleSellCaughtFish,
  };
}
