import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type React from "react";
import { useNavigate } from "react-router-dom";
import * as THREE from "three";
import { usePetStore } from "../../../stores/petStore";
import { useGameStore } from "../../../stores/gameStore";
import { useCaregiverStore } from "../../../stores/caregiverStore";
import { useJournalStore } from "../../../stores/journalStore";
import { useMilestoneStore } from "../../../stores/milestoneStore";
import { domainEvents } from "../../../core/events/domainEvents";
import { dispatchControlIntent } from "../../../application/services/interactionDispatcher";
import { triggerJuroDailyRitual } from "../../../application/useCases/dailyRitualTrigger";
import { soundEffects } from "../../../engine/audio/soundEffects";
import {
  JURO_BED_POS,
  JURO_BED_SLOT_1,
  JURO_BENCH_SLOT_1,
  JURO_SHOP_POS,
  getFishingPierTarget,
  getTrampolineTarget,
  type TrampolineKind,
} from "../../../engine/world/mapTerrain";
import type { WalkCommand } from "../../../features/character/JuroModel";
import type { PovTransitionTarget } from "./ResponsiveCamera";
import type { ActiveTray } from "./viewportConstants";

interface UseLandmarkInteractionsParams {
  juroWorldPosRef: React.RefObject<THREE.Vector3>;
  isHeadingToBedRef: React.RefObject<boolean>;
  isHeadingToBenchRef: React.RefObject<boolean>;
  isHeadingToTrampolineRef: React.RefObject<boolean>;
  isHeadingToPierRef: React.RefObject<boolean>;
  wakeCooldownUntilRef: React.RefObject<number>;
  isNightSleep: boolean;
  now: Date;
  onPetClick: (screenPos?: { x: number; y: number }) => void;
  setWalkCommand: React.Dispatch<React.SetStateAction<WalkCommand | null>>;
  setActiveTray: React.Dispatch<React.SetStateAction<ActiveTray>>;
  setShowStatDetails: React.Dispatch<React.SetStateAction<boolean>>;
  setIsChatOpen: React.Dispatch<React.SetStateAction<boolean>>;
  closeJuroMenu: () => void;
  onCancelCustomWalk?: () => void;
  onArriveAtShop?: () => void;
}

/**
 * Manages interactive 3D valley landmarks (bed, park bench, mushroom trampoline, shop, mine)
 * and automatic circadian sleep/morning wake transitions.
 */
export function useLandmarkInteractions({
  juroWorldPosRef,
  isHeadingToBedRef,
  isHeadingToBenchRef,
  isHeadingToTrampolineRef,
  isHeadingToPierRef,
  wakeCooldownUntilRef,
  isNightSleep: _isNightSleep,
  now,
  onPetClick: _onPetClick,
  setWalkCommand,
  setActiveTray,
  setShowStatDetails,
  setIsChatOpen,
  closeJuroMenu,
  onCancelCustomWalk,
  onArriveAtShop,
}: UseLandmarkInteractionsParams) {
  const navigate = useNavigate();
  const currentState = usePetStore((s) => s.currentState);
  const sleep = usePetStore((s) => s.sleep);
  const wakeUp = usePetStore((s) => s.wakeUp);
  const addLog = useGameStore((s) => s.addLog);

  const [isBenchMenuOpen, setIsBenchMenuOpen] = useState(false);
  const [isSittingOnBench, setIsSittingOnBench] = useState(false);
  const [isTrampolineMenuOpen, setIsTrampolineMenuOpen] = useState(false);
  const [isBouncingOnTrampoline, setIsBouncingOnTrampoline] = useState(false);
  const [activeTrampolineKind, setActiveTrampolineKind] = useState<TrampolineKind>("red");
  const activeTrampolineKindRef = useRef<TrampolineKind>("red");
  const [isPierMenuOpen, setIsPierMenuOpen] = useState(false);
  const [isFishingOpen, setIsFishingOpen] = useState(false);
  const [povTransition, setPovTransition] = useState<PovTransitionTarget | null>(null);
  const povTimerRef = useRef<number | null>(null);
  const povRouteRef = useRef<"/shop" | "/mine" | null>(null);

  const cancelPovTransition = useCallback(() => {
    if (povTimerRef.current !== null) {
      window.clearInterval(povTimerRef.current);
      povTimerRef.current = null;
    }
    povRouteRef.current = null;
    setPovTransition(null);
  }, []);

  useEffect(() => {
    return () => {
      if (povTimerRef.current !== null) {
        window.clearInterval(povTimerRef.current);
      }
    };
  }, []);

  const handleBedArrival = useCallback(() => {
    isHeadingToBedRef.current = false;
    if (usePetStore.getState().currentState !== "sleep") {
      sleep();
      soundEffects.playSleep();
      useMilestoneStore.getState().recordActivity("sleep", 1);
      triggerJuroDailyRitual("sleep");
      domainEvents.emit("pet:slept", { energy: 35 });
      addLog("sleep", "Juro sampai di sofa tidurnya dan mulai tidur lelap.");
      useCaregiverStore.getState().recordAction(
        "sleep",
        "Menidurkan Juro di sofa empuk untuk beristirahat.",
        { energy: 35 }
      );
    }
  }, [sleep, addLog, isHeadingToBedRef]);

  const clearLandmarkStates = useCallback(() => {
    onCancelCustomWalk?.();
    cancelPovTransition();
    if (isSittingOnBench) setIsSittingOnBench(false);
    if (isBouncingOnTrampoline) setIsBouncingOnTrampoline(false);
    isHeadingToBenchRef.current = false;
    isHeadingToTrampolineRef.current = false;
    isHeadingToPierRef.current = false;
    setIsBenchMenuOpen(false);
    setIsTrampolineMenuOpen(false);
    setIsPierMenuOpen(false);
  }, [
    onCancelCustomWalk,
    cancelPovTransition,
    isSittingOnBench,
    isBouncingOnTrampoline,
    isHeadingToBenchRef,
    isHeadingToTrampolineRef,
    isHeadingToPierRef,
  ]);

  const prepareForCustomWalk = useCallback(() => {
    cancelPovTransition();
    if (isSittingOnBench) setIsSittingOnBench(false);
    if (isBouncingOnTrampoline) setIsBouncingOnTrampoline(false);
    isHeadingToBedRef.current = false;
    isHeadingToBenchRef.current = false;
    isHeadingToTrampolineRef.current = false;
    isHeadingToPierRef.current = false;
    setIsBenchMenuOpen(false);
    setIsTrampolineMenuOpen(false);
    setIsPierMenuOpen(false);

    if (usePetStore.getState().currentState === "sleep") {
      wakeUp();
      soundEffects.playWakeUp();
      addLog("interaction", "Juro bangun untuk menghampiri lokasi di lembah.");
      wakeCooldownUntilRef.current = Date.now() + 180_000;
    }
  }, [
    cancelPovTransition,
    isSittingOnBench,
    isBouncingOnTrampoline,
    isHeadingToBedRef,
    isHeadingToBenchRef,
    isHeadingToTrampolineRef,
    isHeadingToPierRef,
    wakeUp,
    addLog,
    wakeCooldownUntilRef,
  ]);

  const handleToggleSleep = useCallback(() => {
    clearLandmarkStates();
    if (currentState === "sleep") {
      wakeUp();
      soundEffects.playWakeUp();
      addLog("interaction", "Juro bangun dari waktu istirahatnya.");
      useCaregiverStore.getState().recordAction("wake", "Membangunkan Juro dari tidurnya.", {});
      wakeCooldownUntilRef.current = Date.now() + 180_000;
      isHeadingToBedRef.current = false;
    } else {
      const pos = juroWorldPosRef.current;
      const isNearBed =
        pos !== null &&
        (Math.hypot(pos.x - JURO_BED_SLOT_1.x, pos.z - JURO_BED_SLOT_1.z) < 0.85 ||
          Math.hypot(pos.x - JURO_BED_POS.x, pos.z - JURO_BED_POS.z) < 0.85);
      if (isNearBed) {
        handleBedArrival();
      } else {
        isHeadingToBedRef.current = true;
        setWalkCommand({ x: JURO_BED_SLOT_1.x, z: JURO_BED_SLOT_1.z, nonce: Date.now() });
        addLog("sleep", "Juro berjalan menuju sofa untuk beristirahat.");
        soundEffects.playClick();
      }
    }
    setActiveTray("none");
  }, [
    clearLandmarkStates,
    currentState,
    wakeUp,
    addLog,
    wakeCooldownUntilRef,
    isHeadingToBedRef,
    setWalkCommand,
    juroWorldPosRef,
    handleBedArrival,
    setActiveTray,
  ]);

  const handleBedClick = useCallback(() => {
    handleToggleSleep();
  }, [handleToggleSleep]);

  const startLandmarkPovTransition = useCallback(
    (kind: "shop" | "mine") => {
      clearLandmarkStates();
      setShowStatDetails(false);
      setActiveTray("none");
      setIsChatOpen(false);
      closeJuroMenu();

      if (usePetStore.getState().currentState === "sleep") {
        wakeUp();
        soundEffects.playWakeUp();
        wakeCooldownUntilRef.current = Date.now() + 180_000;
        isHeadingToBedRef.current = false;
      }

      const entry =
        kind === "shop"
          ? { x: JURO_SHOP_POS.x, z: JURO_SHOP_POS.z }
          : { x: -10.5, z: -10.5 };
      const look =
        kind === "shop"
          ? { lookAtX: 14.32, lookAtY: 1.85, lookAtZ: -0.56 }
          : { lookAtX: -14.2, lookAtY: 1.8, lookAtZ: -14.2 };
      const route: "/shop" | "/mine" = kind === "shop" ? "/shop" : "/mine";

      if (kind === "shop" && onArriveAtShop) {
        const curNow = juroWorldPosRef.current;
        if (curNow && Math.hypot(curNow.x - entry.x, curNow.z - entry.z) <= 2.15) {
          soundEffects.playPop();
          onArriveAtShop();
          return;
        }
      }

      povRouteRef.current = route;
      setPovTransition({ kind, ...look });
      setWalkCommand({ x: entry.x, z: entry.z, nonce: Date.now() });
      soundEffects.playClick();
      addLog(
        "interaction",
        kind === "shop"
          ? "Juro berjalan menuju WARUNG untuk menemui Pak Koko."
          : "Juro berjalan menuju Gerbang Tambang Kristal."
      );

      const startedAt = Date.now();
      let lastX = juroWorldPosRef.current?.x ?? 0;
      let lastZ = juroWorldPosRef.current?.z ?? 0;
      let lastProgressAt = startedAt;

      povTimerRef.current = window.setInterval(() => {
        const nowMs = Date.now();
        const cur = juroWorldPosRef.current;
        const elapsed = nowMs - startedAt;
        const dist = cur ? Math.hypot(cur.x - entry.x, cur.z - entry.z) : 99;
        if (cur && Math.hypot(cur.x - lastX, cur.z - lastZ) > 0.08) {
          lastX = cur.x;
          lastZ = cur.z;
          lastProgressAt = nowMs;
        }
        const isStalled = elapsed >= 1200 && nowMs - lastProgressAt >= 1500;
        const isTimedOut = elapsed >= 15000;
        if ((elapsed >= 380 && dist <= 1.75) || isStalled || isTimedOut) {
          cancelPovTransition();
          if (kind === "shop" && onArriveAtShop) {
            soundEffects.playPop();
            onArriveAtShop();
          } else {
            navigate(route);
          }
        }
      }, 100);
    },
    [
      clearLandmarkStates,
      setShowStatDetails,
      setActiveTray,
      setIsChatOpen,
      closeJuroMenu,
      wakeUp,
      wakeCooldownUntilRef,
      isHeadingToBedRef,
      setWalkCommand,
      addLog,
      juroWorldPosRef,
      cancelPovTransition,
      navigate,
      onArriveAtShop,
    ]
  );

  const skipPovTransition = useCallback(() => {
    const route = povRouteRef.current;
    cancelPovTransition();
    if (route === "/shop" && onArriveAtShop) {
      soundEffects.playPop();
      onArriveAtShop();
    } else if (route) {
      soundEffects.playClick();
      navigate(route);
    }
  }, [cancelPovTransition, navigate, onArriveAtShop]);

  const handleOpenShopFromMap = useCallback(() => {
    startLandmarkPovTransition("shop");
  }, [startLandmarkPovTransition]);

  const handleOpenMineFromMap = useCallback(() => {
    startLandmarkPovTransition("mine");
  }, [startLandmarkPovTransition]);

  const handleBenchArrival = useCallback(() => {
    isHeadingToBenchRef.current = false;
    setIsSittingOnBench(true);
    soundEffects.playPlop();
    useJournalStore.getState().recordProgress("bench", 1);
    triggerJuroDailyRitual("bench");
    addLog("interaction", "Juro duduk dengan santai di kursi taman sambil menikmati pemandangan.");
    usePetStore.setState((s) => ({
      energy: Math.min(100, s.energy + 10),
      affection: Math.min(100, s.affection + 5),
    }));
    useCaregiverStore.getState().recordAction(
      "interaction",
      "Duduk santai di bangku taman menikmati pemandangan bukit.",
      { energy: 10, affection: 5 },
      "Bangku Taman"
    );
  }, [addLog, isHeadingToBenchRef]);

  const handleSitOnBench = useCallback(() => {
    onCancelCustomWalk?.();
    cancelPovTransition();
    soundEffects.playClick();
    setIsBenchMenuOpen(false);
    setIsTrampolineMenuOpen(false);
    isHeadingToBenchRef.current = true;
    setIsSittingOnBench(false);
    setIsBouncingOnTrampoline(false);
    isHeadingToTrampolineRef.current = false;

    if (usePetStore.getState().currentState === "sleep") {
      wakeUp();
      soundEffects.playWakeUp();
      addLog("interaction", "Juro terbangun untuk duduk santai di kursi taman.");
      wakeCooldownUntilRef.current = Date.now() + 180_000;
      isHeadingToBedRef.current = false;
    }

    setWalkCommand({ x: JURO_BENCH_SLOT_1.x, z: JURO_BENCH_SLOT_1.z, nonce: Date.now() });
    addLog("interaction", "Juro berjalan menuju kursi taman untuk duduk santai.");
  }, [
    onCancelCustomWalk,
    cancelPovTransition,
    addLog,
    wakeUp,
    isHeadingToBenchRef,
    isHeadingToTrampolineRef,
    wakeCooldownUntilRef,
    isHeadingToBedRef,
    setWalkCommand,
  ]);

  const handleStandFromBench = useCallback(() => {
    soundEffects.playClick();
    setIsBenchMenuOpen(false);
    setIsSittingOnBench(false);
    isHeadingToBenchRef.current = false;
    soundEffects.playPlop();
    setWalkCommand({ x: 3.0, z: 21.1, nonce: Date.now() });
    addLog("interaction", "Juro berdiri dari kursi taman dan kembali menjelajah.");
  }, [addLog, isHeadingToBenchRef, setWalkCommand]);

  const handleBenchClick = useCallback(() => {
    setShowStatDetails(false);
    setActiveTray("none");
    setIsChatOpen(false);
    closeJuroMenu();
    setIsTrampolineMenuOpen(false);
    setIsPierMenuOpen(false);
    setIsBenchMenuOpen(false);

    if (isSittingOnBench) {
      handleStandFromBench();
    } else {
      handleSitOnBench();
    }
  }, [
    isSittingOnBench,
    handleStandFromBench,
    handleSitOnBench,
    setShowStatDetails,
    setActiveTray,
    setIsChatOpen,
    closeJuroMenu,
  ]);

  const handleTrampolineArrival = useCallback(() => {
    if (!isHeadingToTrampolineRef.current) return;
    isHeadingToTrampolineRef.current = false;
    const target = getTrampolineTarget(activeTrampolineKindRef.current);
    setIsBouncingOnTrampoline(true);
    soundEffects.playBoing();
    useJournalStore.getState().recordProgress("trampoline", 1);
    triggerJuroDailyRitual("trampoline");
    addLog("play", `Juro sampai di ${target.label.toLowerCase()} dan mulai melatih ketangkasannya.`);
    usePetStore.setState((s) => ({
      happiness: Math.min(100, s.happiness + 15),
      affection: Math.min(100, s.affection + 6),
    }));
    useCaregiverStore.getState().recordAction(
      "play",
      `Bermain di atas ${target.label.toLowerCase()}.`,
      { happiness: 15, affection: 6 },
      target.label
    );
  }, [addLog, isHeadingToTrampolineRef]);

  const handleStartBounce = useCallback(
    (kind: TrampolineKind = activeTrampolineKindRef.current) => {
      const target = getTrampolineTarget(kind);
      activeTrampolineKindRef.current = kind;
      setActiveTrampolineKind(kind);

      onCancelCustomWalk?.();
      cancelPovTransition();
      soundEffects.playClick();
      setIsTrampolineMenuOpen(false);
      setIsBenchMenuOpen(false);
      if (isSittingOnBench) setIsSittingOnBench(false);
      isHeadingToBenchRef.current = false;
      isHeadingToTrampolineRef.current = true;
      setIsBouncingOnTrampoline(false);

      if (usePetStore.getState().currentState === "sleep") {
        wakeUp();
        soundEffects.playWakeUp();
        addLog("interaction", `Juro bangun dan bersiap menuju ${target.label.toLowerCase()}.`);
        wakeCooldownUntilRef.current = Date.now() + 180_000;
        isHeadingToBedRef.current = false;
      }

      setWalkCommand({ x: target.x, z: target.z, nonce: Date.now() });
      addLog("play", `Juro berjalan menuju ${target.label.toLowerCase()} untuk bermain.`);
    },
    [
      onCancelCustomWalk,
      cancelPovTransition,
      addLog,
      isSittingOnBench,
      wakeUp,
      isHeadingToBenchRef,
      isHeadingToTrampolineRef,
      wakeCooldownUntilRef,
      isHeadingToBedRef,
      setWalkCommand,
    ]
  );

  const handleStopBounce = useCallback(() => {
    const target = getTrampolineTarget(activeTrampolineKindRef.current);
    soundEffects.playClick();
    setIsTrampolineMenuOpen(false);
    setIsBouncingOnTrampoline(false);
    isHeadingToTrampolineRef.current = false;
    soundEffects.playPlop();
    setWalkCommand({
      x: target.x + 1.55,
      z: target.z + 0.85,
      nonce: Date.now(),
    });
    addLog("interaction", "Juro selesai bermain trampolin dan melangkah kembali ke padang rumput.");
  }, [addLog, isHeadingToTrampolineRef, setWalkCommand]);

  const handleTrampolineClick = useCallback(
    (kind: TrampolineKind = "red") => {
      setShowStatDetails(false);
      setActiveTray("none");
      setIsChatOpen(false);
      closeJuroMenu();
      setIsBenchMenuOpen(false);
      setIsPierMenuOpen(false);
      setIsTrampolineMenuOpen(false);

      if (isBouncingOnTrampoline && activeTrampolineKindRef.current === kind) {
        handleStopBounce();
      } else {
        handleStartBounce(kind);
      }
    },
    [
      isBouncingOnTrampoline,
      handleStopBounce,
      handleStartBounce,
      setShowStatDetails,
      setActiveTray,
      setIsChatOpen,
      closeJuroMenu,
    ]
  );

  const handleFishingPierArrival = useCallback(() => {
    isHeadingToPierRef.current = false;
    closeJuroMenu();
    setIsPierMenuOpen(false);
    setIsChatOpen(false);
    soundEffects.playPop();
    setIsFishingOpen(true);
    addLog("interaction", "Juro tiba di Dermaga Sungai dan bersiap memancing.");
  }, [addLog, isHeadingToPierRef, closeJuroMenu, setIsChatOpen]);

  const handleStartFishing = useCallback(() => {
    onCancelCustomWalk?.();
    cancelPovTransition();
    soundEffects.playClick();
    setIsPierMenuOpen(false);
    setIsBenchMenuOpen(false);
    setIsTrampolineMenuOpen(false);
    if (isSittingOnBench) setIsSittingOnBench(false);
    if (isBouncingOnTrampoline) setIsBouncingOnTrampoline(false);
    isHeadingToBenchRef.current = false;
    isHeadingToTrampolineRef.current = false;

    if (usePetStore.getState().currentState === "sleep") {
      wakeUp();
      soundEffects.playWakeUp();
      addLog("interaction", "Juro bangun untuk pergi memancing di Dermaga Sungai.");
      wakeCooldownUntilRef.current = Date.now() + 180_000;
      isHeadingToBedRef.current = false;
    }

    const caregiverState = useCaregiverStore.getState();
    const isPaired = Boolean(
      caregiverState.activeRoomCode &&
        caregiverState.myProfile &&
        caregiverState.partnerProfile
    );
    const pierTarget = getFishingPierTarget(
      isPaired,
      caregiverState.myProfile?.id,
      caregiverState.partnerProfile?.id
    );

    if (juroWorldPosRef.current) {
      const dist = Math.hypot(
        juroWorldPosRef.current.x - pierTarget.x,
        juroWorldPosRef.current.z - pierTarget.z
      );
      if (dist < 0.85) {
        isHeadingToPierRef.current = false;
        closeJuroMenu();
        setIsChatOpen(false);
        setIsFishingOpen(true);
        return;
      }
    }

    isHeadingToPierRef.current = true;
    setWalkCommand({ x: pierTarget.x, z: pierTarget.z, nonce: Date.now() });
    addLog("interaction", "Juro berjalan menuju Dermaga Sungai untuk memancing.");
  }, [
    onCancelCustomWalk,
    cancelPovTransition,
    addLog,
    isSittingOnBench,
    isBouncingOnTrampoline,
    wakeUp,
    isHeadingToBenchRef,
    isHeadingToTrampolineRef,
    isHeadingToBedRef,
    closeJuroMenu,
    setIsChatOpen,
    isHeadingToPierRef,
    wakeCooldownUntilRef,
    juroWorldPosRef,
    setWalkCommand,
  ]);

  const handleFishingPierClick = useCallback(() => {
    setShowStatDetails(false);
    setActiveTray("none");
    setIsChatOpen(false);
    closeJuroMenu();
    handleStartFishing();
  }, [setShowStatDetails, setActiveTray, setIsChatOpen, closeJuroMenu, handleStartFishing]);

  const handleCloseFishing = useCallback(() => {
    setIsFishingOpen(false);
  }, []);

  const handleGroundClick = useCallback(
    (point: { x: number; z: number }) => {
      onCancelCustomWalk?.();
      cancelPovTransition();
      setShowStatDetails(false);
      setActiveTray("none");
      setIsChatOpen(false);
      closeJuroMenu();
      setIsBenchMenuOpen(false);
      setIsTrampolineMenuOpen(false);
      setIsPierMenuOpen(false);

      if (usePetStore.getState().currentState === "sleep") {
        wakeUp();
        wakeCooldownUntilRef.current = Date.now() + 2500;
        soundEffects.playWakeUp();
        addLog("interaction", "Juro terbangun dan berjalan menuju tujuan.");
      }

      isHeadingToBedRef.current = false;
      isHeadingToBenchRef.current = false;
      isHeadingToTrampolineRef.current = false;
      isHeadingToPierRef.current = false;
      if (isSittingOnBench) setIsSittingOnBench(false);
      if (isBouncingOnTrampoline) setIsBouncingOnTrampoline(false);

      dispatchControlIntent(
        { type: "walk_to_point", x: point.x, z: point.z, source: "ground" },
        {
          currentPos: juroWorldPosRef.current,
          onWalkTo: (x, z, nonce) => setWalkCommand({ x, z, nonce }),
        }
      );
    },
    [
      onCancelCustomWalk,
      cancelPovTransition,
      setShowStatDetails,
      setActiveTray,
      setIsChatOpen,
      closeJuroMenu,
      isHeadingToBedRef,
      isHeadingToBenchRef,
      isHeadingToTrampolineRef,
      isHeadingToPierRef,
      isSittingOnBench,
      isBouncingOnTrampoline,
      juroWorldPosRef,
      setWalkCommand,
      wakeUp,
      wakeCooldownUntilRef,
      addLog,
    ]
  );

  // Keep heading refs synchronized until React state settles
  useEffect(() => {
    if (isFishingOpen) isHeadingToPierRef.current = false;
  }, [isFishingOpen, isHeadingToPierRef]);
  useEffect(() => {
    if (isBouncingOnTrampoline) isHeadingToTrampolineRef.current = false;
  }, [isBouncingOnTrampoline, isHeadingToTrampolineRef]);

  useEffect(() => {
    if (isSittingOnBench) isHeadingToBenchRef.current = false;
  }, [isSittingOnBench, isHeadingToBenchRef]);

  useEffect(() => {
    if (currentState === "sleep") isHeadingToBedRef.current = false;
  }, [currentState, isHeadingToBedRef]);

  // Dismiss bench & trampoline menus when tapping outside
  useEffect(() => {
    if (!isBenchMenuOpen) return;
    const onWindowPointer = (e: Event) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest?.('[data-bench-menu="true"]')) return;
      setIsBenchMenuOpen(false);
    };
    const timer = setTimeout(() => {
      window.addEventListener("pointerdown", onWindowPointer);
    }, 80);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pointerdown", onWindowPointer);
    };
  }, [isBenchMenuOpen]);

  useEffect(() => {
    if (!isTrampolineMenuOpen) return;
    const onWindowPointer = (e: Event) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest?.('[data-trampoline-menu="true"]')) return;
      setIsTrampolineMenuOpen(false);
    };
    const timer = setTimeout(() => {
      window.addEventListener("pointerdown", onWindowPointer);
    }, 80);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pointerdown", onWindowPointer);
    };
  }, [isTrampolineMenuOpen]);

  useEffect(() => {
    if (!isPierMenuOpen) return;
    const onWindowPointer = (e: Event) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest?.('[data-pier-menu="true"]')) return;
      setIsPierMenuOpen(false);
    };
    const timer = setTimeout(() => {
      window.addEventListener("pointerdown", onWindowPointer);
    }, 80);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pointerdown", onWindowPointer);
    };
  }, [isPierMenuOpen]);

  // Circadian rhythm controller: bangun di pagi hari (pukul 06:00) jika Juro sedang tidur
  // Catatan: Juro TIDAK otomatis tidur di malam hari; tidur hanya atas instruksi eksplisit pengguna
  const prevHourRef = useRef<number>(now.getHours());
  useEffect(() => {
    const prevHour = prevHourRef.current;
    const currentHour = now.getHours();
    prevHourRef.current = currentHour;

    const crossedToMorning = (prevHour < 6 || prevHour >= 21) && currentHour >= 6 && currentHour < 10;

    if (crossedToMorning) {
      if (currentState === "sleep") {
        wakeUp();
        soundEffects.playBoing();
        addLog(
          "interaction",
          "Pukul 06.00 pagi telah tiba. Juro bangun dari sofa tidurnya dan siap beraktivitas."
        );
      }
      isHeadingToBedRef.current = false;
    }
  }, [
    currentState,
    now,
    wakeUp,
    addLog,
    isHeadingToBedRef,
  ]);

  return useMemo(
    () => ({
      isBenchMenuOpen,
      setIsBenchMenuOpen,
      isSittingOnBench,
      setIsSittingOnBench,
      isTrampolineMenuOpen,
      setIsTrampolineMenuOpen,
      isBouncingOnTrampoline,
      setIsBouncingOnTrampoline,
      activeTrampolineKind,
      isPierMenuOpen,
      setIsPierMenuOpen,
      isFishingOpen,
      povTransition,
      skipPovTransition,
      handleBedArrival,
      handleToggleSleep,
      handleBedClick,
      handleOpenShopFromMap,
      handleOpenMineFromMap,
      handleBenchArrival,
      handleBenchClick,
      handleSitOnBench,
      handleStandFromBench,
      handleTrampolineArrival,
      handleTrampolineClick,
      handleStartBounce,
      handleStopBounce,
      handleFishingPierClick,
      handleStartFishing,
      handleFishingPierArrival,
      handleCloseFishing,
      handleGroundClick,
      prepareForCustomWalk,
    }),
    [
      isBenchMenuOpen,
      isSittingOnBench,
      isTrampolineMenuOpen,
      isBouncingOnTrampoline,
      activeTrampolineKind,
      isPierMenuOpen,
      isFishingOpen,
      povTransition,
      skipPovTransition,
      handleBedArrival,
      handleToggleSleep,
      handleBedClick,
      handleOpenShopFromMap,
      handleOpenMineFromMap,
      handleBenchArrival,
      handleBenchClick,
      handleSitOnBench,
      handleStandFromBench,
      handleTrampolineArrival,
      handleTrampolineClick,
      handleStartBounce,
      handleStopBounce,
      handleFishingPierClick,
      handleStartFishing,
      handleFishingPierArrival,
      handleCloseFishing,
      handleGroundClick,
      prepareForCustomWalk,
    ]
  );
}
