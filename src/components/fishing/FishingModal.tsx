import React, { useCallback, useEffect, useRef, useState } from "react";
import { RpgCloseIcon, RpgCoinIcon, RpgFishIcon, RpgResetIcon } from "../ui/JuroRpgIcons";
import {
  rollFishWeight,
  rollRandomFish,
  type FishSpecies,
} from "../../engine/fishing/fishCatalog";
import {
  createFishingSimulation,
  stepFishingSimulation,
  type FishingSimulationState,
} from "../../engine/fishing/fishingPhysics";
import { soundEffects } from "../../engine/audio/soundEffects";
import { useGameStore } from "../../stores/gameStore";
import { usePetStore } from "../../stores/petStore";
import { useCaregiverStore } from "../../stores/caregiverStore";
import { useJournalStore } from "../../stores/journalStore";
import { useUIStore } from "../../stores/uiStore";
import { useFloatingFeedbackStore } from "../../stores/floatingFeedbackStore";
import { RarityStars } from "../ui/RarityStars";
import { FishIllustration } from "./FishIllustration";

type FishingStage = "ready" | "waiting" | "bite" | "reeling" | "caught" | "missed";

export const TAP_DRAG_THRESHOLD_PX = 10;

interface FishingModalProps {
  isOpen: boolean;
  onClose: () => void;
  isDockMode?: boolean;
}

const BITE_REACTION_WINDOW_MS = 1450;

/**
 * Interactive Stardew Valley-style river fishing HUD overlay.
 * Keeps camera orbit/zoom active across the 3D scene while fishing:
 * 1) Cast bobber -> wait for "!" bite alert
 * 2) Click/tap/Space quickly when "!" appears to hook the fish
 * 3) Hold/tap to keep the green catch bar over the fish until tension reaches 100%.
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
  const [activeFish, setActiveFish] = useState<FishSpecies>(() => rollRandomFish());
  const [caughtWeight, setCaughtWeight] = useState<number>(1.0);
  const [unlockedRewardSkinName, setUnlockedRewardSkinName] = useState<string | null>(null);
  const [missReason, setMissReason] = useState<"early" | "late" | "escaped">("escaped");
  const [reelAngleDeg, setReelAngleDeg] = useState<number>(0);
  const [simView, setSimView] = useState<FishingSimulationState>(() =>
    createFishingSimulation(rollRandomFish())
  );

  const isPressingRef = useRef(false);
  const simRef = useRef<FishingSimulationState>(simView);
  const speciesRef = useRef<FishSpecies>(activeFish);
  const waitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const biteExpireTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number>(0);
  const lastReelTickRef = useRef<number>(0);
  const stageRef = useRef<FishingStage>(stage);

  useEffect(() => {
    stageRef.current = stage;
  }, [stage]);

  const clearPendingTimers = useCallback(() => {
    if (waitTimerRef.current) {
      clearTimeout(waitTimerRef.current);
      waitTimerRef.current = null;
    }
    if (biteExpireTimerRef.current) {
      clearTimeout(biteExpireTimerRef.current);
      biteExpireTimerRef.current = null;
    }
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const handleClose = useCallback(() => {
    clearPendingTimers();
    isPressingRef.current = false;
    soundEffects.playDismiss();
    onClose();
  }, [clearPendingTimers, onClose]);

  const startCast = useCallback(() => {
    clearPendingTimers();
    isPressingRef.current = false;
    soundEffects.playFishCast();
    setStage("waiting");

    const waitMs = 1100 + Math.random() * 1700;
    waitTimerRef.current = setTimeout(() => {
      const nextFish = rollRandomFish();
      speciesRef.current = nextFish;
      setActiveFish(nextFish);

      const initialSim = createFishingSimulation(nextFish);
      simRef.current = initialSim;
      setSimView(initialSim);

      soundEffects.playFishBite();
      setStage("bite");

      // Player must react quickly while "!" is visible
      biteExpireTimerRef.current = setTimeout(() => {
        if (stageRef.current === "bite") {
          soundEffects.playWarning();
          setMissReason("late");
          setStage("missed");
        }
      }, BITE_REACTION_WINDOW_MS);
    }, waitMs);
  }, [clearPendingTimers]);

  const handleHookAttempt = useCallback(() => {
    if (stageRef.current === "waiting") {
      clearPendingTimers();
      soundEffects.playPlop();
      setMissReason("early");
      setStage("missed");
      return;
    }

    if (stageRef.current === "bite") {
      if (biteExpireTimerRef.current) {
        clearTimeout(biteExpireTimerRef.current);
        biteExpireTimerRef.current = null;
      }
      isPressingRef.current = false;
      soundEffects.playFishReelTick();
      lastFrameRef.current = performance.now();
      lastReelTickRef.current = 0;
      setStage("reeling");
    }
  }, [clearPendingTimers]);

  const commitCatchSuccess = useCallback((fish: FishSpecies, isPerfect: boolean) => {
    const weight = rollFishWeight(fish);
    setCaughtWeight(weight);

    const hadCatCakeSkin = useGameStore.getState().unlockedSkins.includes("cat-cream-cake");
    useGameStore.getState().addCaughtFish(fish.id, weight);
    const unlockedNow =
      !hadCatCakeSkin && useGameStore.getState().unlockedSkins.includes("cat-cream-cake");
    setUnlockedRewardSkinName(unlockedNow ? "Kue Krim Kucing" : null);
    if (unlockedNow) {
      useGameStore
        .getState()
        .addLog("interaction", "Mendapatkan skin baru: Kue Krim Kucing dari tangkapan ikan pertama!");
    }

    useJournalStore.getState().recordProgress("fishing", 1, fish.id);
    const totalXp = fish.xpReward + (isPerfect ? 8 : 0);
    usePetStore.getState().addXP(totalXp);
    useFloatingFeedbackStore.getState().triggerFeedback({
      text: `+${totalXp} XP`,
      type: "xp",
      colorClass: "bg-[#F0F9FF] text-sky-600 dark:bg-[#082F49] dark:text-sky-300",
      iconType: "xp",
    });

    const logText = `Berhasil memancing ${fish.name} (${weight.toFixed(1)} kg) di Dermaga Sungai.`;
    useGameStore.getState().addLog("interaction", logText);
    useUIStore
      .getState()

    const cg = useCaregiverStore.getState();
    cg.recordAction("fishing", logText, {}, fish.name);
    if (cg.activeRoomCode) {
      cg.syncCurrentState();
    }

    soundEffects.playFishCatch();
    setStage("caught");
  }, []);

  // Reeling 60fps simulation loop
  useEffect(() => {
    if (stage !== "reeling") {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      return;
    }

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

      if (isPressingRef.current || nextState.isCatching) {
        setReelAngleDeg((prev) => (prev + dt * (isPressingRef.current ? 540 : 240)) % 360);
      }

      if (nextState.isCatching && now - lastReelTickRef.current >= 190) {
        lastReelTickRef.current = now;
        soundEffects.playFishReelTick();
      }

      if (nextState.status === "caught") {
        isPressingRef.current = false;
        commitCatchSuccess(speciesRef.current, nextState.isPerfect);
        return;
      }

      if (nextState.status === "escaped") {
        isPressingRef.current = false;
        soundEffects.playWarning();
        setMissReason("escaped");
        setStage("missed");
        return;
      }

      rafRef.current = requestAnimationFrame(loop);
    };

    rafRef.current = requestAnimationFrame(loop);

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [stage, commitCatchSuccess]);

  // Keyboard bindings (Space / ArrowUp / W / Enter)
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
          handleHookAttempt();
        } else if ((stageRef.current === "ready" || stageRef.current === "missed") && !e.repeat) {
          startCast();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW" || e.code === "Enter") {
        isPressingRef.current = false;
      }
    };

    const onPointerUpGlobal = () => {
      isPressingRef.current = false;
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("pointerup", onPointerUpGlobal);
    window.addEventListener("pointercancel", onPointerUpGlobal);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("pointerup", onPointerUpGlobal);
      window.removeEventListener("pointercancel", onPointerUpGlobal);
      isPressingRef.current = false;
    };
  }, [handleClose, handleHookAttempt, startCast]);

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

  const missTitle =
    missReason === "early"
      ? "Terlalu Cepat"
      : missReason === "late"
      ? "Terlambat Menarik"
      : "Ikan Terlepas";

  const missSubtitle =
    missReason === "early"
      ? ""
      : missReason === "late"
      ? "Segera ketuk layar begitu tanda (!) muncul."
      : "Ikan berhasil lepas dari jangkauan bar hijau.";

  const bottomAnchorClass = isDockMode
    ? "bottom-[108px] sm:bottom-[116px]"
    : "bottom-6 sm:bottom-8";

  return (
    <div className="absolute inset-0 z-40 pointer-events-none select-none">
      {/* STAGE: READY — Compact Launch Card Positioned Well Above ActionDock */}
      {stage === "ready" && (
        <div
          className={`pointer-events-auto absolute ${bottomAnchorClass} left-1/2 -translate-x-1/2 w-[calc(100%-1.5rem)] max-w-[290px]`}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="rounded-[6px] bg-[#FDFBF7] dark:bg-[#121216] border-2 border-charcoal dark:border-[#232328] shadow-[0_4px_0_#18181B] p-3 flex flex-col items-center gap-2.5">
            <div className="w-full flex items-center justify-between">
              <div className="flex items-center gap-2">
                <RpgFishIcon size={16} />
                <span className="font-sans text-xs font-bold uppercase text-charcoal dark:text-white">
                  Pemancingan
                </span>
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
            <button
              type="button"
              onClick={startCast}
              className="console-btn-bevel w-full py-2.5 px-4 rounded-[4px] bg-juro-orange hover:bg-[#EA580C] text-white border-2 border-charcoal shadow-[0_3px_0_#18181B] font-sans text-xs font-bold uppercase cursor-pointer"
            >
              Lempar Kail
            </button>
          </div>
        </div>
      )}

      {/* STAGE: WAITING & BITE ("!") — Pass-through overlay so camera drags still work; clean tap strikes */}
      {(stage === "waiting" || stage === "bite") && (
        <div
          className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center select-none px-4"
        >
          {stage === "bite" && (
            <div className="mb-3 px-4 py-1.5 rounded-[5px] bg-[#FACC15] border-2 border-charcoal shadow-[0_4px_0_#18181B] animate-bounce">
              <span className="font-sans text-2xl font-extrabold text-charcoal leading-none block">
                !
              </span>
            </div>
          )}

          {/* Minimal Pixel Bobber on Water Ring */}
          <div
            className={`relative w-16 h-16 rounded-full border-2 border-white/85 bg-sky-400/35 flex items-center justify-center transition-transform duration-75 ${
              stage === "bite" ? "scale-110 translate-y-2 border-[#FACC15]" : ""
            }`}
          >
            <div className="w-6 h-6 rounded-full border-2 border-charcoal shadow-[0_2px_0_#18181B] bg-gradient-to-b from-rose-500 via-rose-500 to-white" />
          </div>
        </div>
      )}

      {/* STAGE: REELING — Authentic Stardew Valley Tackle HUD (Screen-wide Hold/Tap to Reel) */}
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
          {/* Warm Wood & Parchment Tackle Case Frame matching Stardew Valley */}
          <div className="relative flex items-end gap-1.5 p-2 rounded-[6px] bg-[#E8C58E] border-[3px] border-[#4E2F14] shadow-[0_6px_0_#18181B]">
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
              <div className="relative w-12 h-[232px] sm:h-[268px] rounded-[2px] border-2 border-[#3E240B] bg-gradient-to-b from-[#6DB8F2] via-[#3A84D6] to-[#1D4E89] overflow-hidden">
                <div
                  aria-hidden="true"
                  className="absolute inset-0 opacity-20 bg-[repeating-linear-gradient(0deg,transparent,transparent_18px,#E0F2FE_18px,#E0F2FE_20px)]"
                />

                <div
                  style={{
                    bottom: `${simView.barBottom * 100}%`,
                    height: `${simView.barHeight * 100}%`,
                  }}
                  className={`absolute left-0.5 right-0.5 rounded-[2px] border-2 transition-colors duration-75 ${
                    simView.isCatching
                      ? "bg-[#76EE34] border-[#1A5311] shadow-[inset_0_0_6px_rgba(255,255,255,0.65)]"
                      : "bg-[#43B829]/80 border-[#1A5311]"
                  }`}
                />

                <div
                  style={{
                    bottom: `calc(${simView.fishY * 100}% - 14px)`,
                  }}
                  className="absolute left-1/2 -translate-x-1/2 pointer-events-none drop-shadow-[0_1px_0_rgba(0,0,0,0.45)]"
                >
                  <FishIllustration fishId={activeFish.id} size={28} mysteryHidden />
                </div>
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

          {/* Subtle floating instruction hint */}
          <div className="mt-3 px-3 py-1 rounded-[4px] bg-[#FDFBF7]/90 dark:bg-[#121216]/90 border border-charcoal/30 shadow-[0_2px_0_#18181B] pointer-events-none">
            
          </div>
        </div>
      )}

      {/* STAGE: CAUGHT — Crisp Catch Result Card */}
      {stage === "caught" && (
        <div className="h-full w-full flex items-center justify-center p-4 pointer-events-none">
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="pointer-events-auto w-full max-w-[310px] rounded-[6px] bg-[#FDFBF7] dark:bg-[#121216] border-2 border-charcoal dark:border-[#232328] shadow-[0_6px_0_#18181B] p-4 flex flex-col items-center text-center gap-3"
          >
            <div className="flex items-center gap-1.5">
              <RarityStars rarity={activeFish.rarity} size="md" />
            </div>

            <FishIllustration fishId={activeFish.id} size={56} />

            <div className="space-y-0.5">
              <h3 className="font-sans text-sm font-bold text-charcoal dark:text-white">
                {activeFish.name}
              </h3>
              <div className="flex items-center justify-center gap-2.5 font-mono-hud text-xs font-bold">
                <span className="text-sky-700 dark:text-sky-400">
                  {caughtWeight.toFixed(1)} kg
                </span>
                <span className="text-neutral-400">·</span>
                <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                  <RpgCoinIcon size={14} />
                  {activeFish.sellPrice} koin
                </span>
              </div>
            </div>

            {unlockedRewardSkinName && (
              <div className="w-full rounded-[4px] bg-[#FFF4DE] border-2 border-juro-orange px-2.5 py-1.5 text-center">
                <p className="font-sans text-[11px] font-bold text-charcoal">
                  Skin Baru Terbuka: {unlockedRewardSkinName}
                </p>
              </div>
            )}

            <div className="w-full grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={startCast}
                className="console-btn-bevel inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-[4px] bg-juro-orange hover:bg-[#EA580C] text-white border-2 border-charcoal shadow-[0_2px_0_#18181B] font-sans text-[11px] font-bold uppercase cursor-pointer"
              >
                <RpgResetIcon size={14} />
                <span>Lagi</span>
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="console-btn-bevel inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-[4px] bg-[#EFE9DC] hover:bg-[#E5DEC9] dark:bg-[#09090B] text-charcoal dark:text-white border-2 border-charcoal shadow-[0_2px_0_#18181B] font-sans text-[11px] font-bold uppercase cursor-pointer"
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
                onClick={startCast}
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
