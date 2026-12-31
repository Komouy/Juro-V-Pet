import React, { Suspense, lazy, useRef, useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import type {
  JuroScreenTarget,
  BathLiveState,
  WalkCommand,
} from "../../features/character/JuroModel";
import { useShallow } from "zustand/react/shallow";
import { usePetStore } from "../../stores/petStore";
import { useGameStore } from "../../stores/gameStore";
import { useUIStore } from "../../stores/uiStore";
import { useCaregiverStore } from "../../stores/caregiverStore";
import { SHOP_FOODS } from "../../data/economyCatalog";
import { soundEffects } from "../../engine/audio/soundEffects";
import { useJournalStore } from "../../stores/journalStore";
import {
  isBedtimeHour,
  TIME_THEMES,
  type TimePhase,
} from "../../utils/timeOfDay";
import {
  getDayTimeWeather,
  isRainingWeather,
  normalizeWeather,
  type DayTimeWeather,
} from "../../types/ui";
import {
  readGraphicsEnvironment,
  resolveGraphicsProfile,
  stepDownGraphicsTier,
  type GraphicsTier,
} from "../../engine/world/graphicsProfile";
import { type CameraMode } from "./viewport/ResponsiveCamera";
import { ViewportHUD } from "./viewport/ViewportHUD";
import { ViewportModals } from "./viewport/ViewportModals";
import { ActionTray } from "./viewport/ActionTray";
import { ActionDock } from "./viewport/ActionDock";
import { PairingChatOverlay } from "./viewport/PairingChatOverlay";
import { JuroContextMenu } from "./viewport/JuroContextMenu";
import { JuroSpeechBubble } from "./viewport/JuroSpeechBubble";
import { WorldOverlayHost } from "./viewport/WorldOverlay";
import { FloatingFeedbackLayer } from "./viewport/FloatingFeedbackLayer";
import { useFloatingFeedbackStore } from "../../stores/floatingFeedbackStore";
import { triggerJuroDailyRitual } from "../../application/useCases/dailyRitualTrigger";
import { SceneCanvas } from "./viewport/SceneCanvas";
import { SceneErrorBoundary } from "./viewport/SceneErrorBoundary";
import { useHasPersistentWebGLStage } from "./viewport/persistentWebGLStageStore";
import {
  VISITOR_CATALOG,
  type VisitorSpec,
} from "../../data/visitorCatalog";
import {
  JURO_CAMPFIRE_POS,
  JURO_SEED_NPC_ENTRY_POS,
} from "../../engine/world/mapTerrain";
import { IntroOverlayHUD } from "./viewport/IntroOverlayHUD";
import { VALLEY_TOUR_STEPS } from "../../data/valleyTourSteps";

const ValleyTourHUD = lazy(() =>
  import("./viewport/ValleyTourHUD").then((m) => ({ default: m.ValleyTourHUD }))
);
import { usePetSpeech } from "./viewport/usePetSpeech";
import { usePetItemDrag } from "./viewport/usePetItemDrag";
import { useLandmarkInteractions } from "./viewport/useLandmarkInteractions";
import { useViewportOrbitGesture } from "./viewport/useViewportOrbitGesture";
import { useViewportLandmarkMenus } from "./viewport/useViewportLandmarkMenus";
import {
  getEffectiveWeatherPalette,
  type ActiveTray,
} from "./viewport/viewportConstants";
import {
  DraggedItemGhost,
  SoapBubblesOverlay,
  WorldLoadingOverlay,
} from "./viewport/ViewportTransientOverlays";

export interface PetViewportProps {
  isPaused?: boolean;
}

export const PetViewport: React.FC<PetViewportProps> = ({ isPaused = false }) => {
  const navigate = useNavigate();
  const containerRef = useRef<HTMLDivElement>(null);
  const ghostRef = useRef<HTMLDivElement>(null);
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const lastJuroPointerDownAtRef = useRef(0);
  const juroScreenPosRef = useRef<JuroScreenTarget>({ x: 300, y: 240, radiusPx: 110 });
  const bathStateRef = useRef<BathLiveState>({
    soapLevel: 0,
    isScrubbing: false,
    isRinsing: false,
  });

  const {
    name,
    hunger,
    energy,
    happiness,
    cleanliness,
    affection,
    level,
    currentState,
    recentlyLeveledUp,
    clearLevelUpAlert,
    pendingEvolutionAlert,
    clearEvolutionAlert,
    recoverSleepEnergy,
    recalculateFromTimestamp,
  } = usePetStore(
    useShallow((s) => ({
      name: s.name,
      hunger: s.hunger,
      energy: s.energy,
      happiness: s.happiness,
      cleanliness: s.cleanliness,
      affection: s.affection,
      level: s.level,
      currentState: s.currentState,
      recentlyLeveledUp: s.recentlyLeveledUp,
      clearLevelUpAlert: s.clearLevelUpAlert,
      pendingEvolutionAlert: s.pendingEvolutionAlert,
      clearEvolutionAlert: s.clearEvolutionAlert,
      recoverSleepEnergy: s.recoverSleepEnergy,
      recalculateFromTimestamp: s.recalculateFromTimestamp,
    }))
  );
  const { addLog, addCoins, foodInventory, ownedToys } = useGameStore(
    useShallow((s) => ({
      addLog: s.addLog,
      addCoins: s.addCoins,
      foodInventory: s.foodInventory,
      ownedToys: s.ownedToys,
    }))
  );
  const weather = useUIStore((s) => s.weather);
  const autoRaining = useUIStore((s) => s.autoRaining);
  const syncAutoWeather = useUIStore((s) => s.syncAutoWeather);
  const actionMenuStyle = useUIStore((s) => s.actionMenuStyle);
  const graphicsQuality = useUIStore((s) => s.graphicsQuality);
  const hasSeenIntro = useUIStore((s) => s.hasSeenIntro);
  const markIntroSeen = useUIStore((s) => s.markIntroSeen);
  const hasSeenValleyTour = useUIStore((s) => s.hasSeenValleyTour);
  const isValleyTourActive = useUIStore((s) => s.isValleyTourActive);
  const valleyTourStep = useUIStore((s) => s.valleyTourStep);
  const startValleyTour = useUIStore((s) => s.startValleyTour);
  const nextValleyTourStep = useUIStore((s) => s.nextValleyTourStep);
  const prevValleyTourStep = useUIStore((s) => s.prevValleyTourStep);
  const finishValleyTour = useUIStore((s) => s.finishValleyTour);
  const hasRegisteredName = useCaregiverStore((s) => s.hasRegisteredName);
  const activeRoomCode = useCaregiverStore((s) => s.activeRoomCode);
  const isPaired = Boolean(activeRoomCode);
  const partnerPet = useCaregiverStore((s) => s.partnerPet);
  const openJournal = useJournalStore((s) => s.openJournal);
  const openJournalPreview = useCallback(() => {
    openJournal("daily", false);
  }, [openJournal]);
  const pendingQuestsCount = useJournalStore((s) =>
    s.dailyQuests.reduce((acc, q) => acc + (q.isClaimed ? 0 : 1), 0)
  );
  const isIntroActive = !hasSeenIntro;

  const handleFinishIntro = useCallback(() => {
    markIntroSeen();
    if (!hasSeenValleyTour) {
      startValleyTour();
    }
  }, [markIntroSeen, hasSeenValleyTour, startValleyTour]);

  // Also show the new Valley Tour once to returning players who already finished the intro
  useEffect(() => {
    if (hasSeenIntro && !hasSeenValleyTour && !isValleyTourActive) {
      startValleyTour();
    }
  }, [hasSeenIntro, hasSeenValleyTour, isValleyTourActive, startValleyTour]);

  const juroWorldPosRef = useRef<THREE.Vector3>(null!);
  if (juroWorldPosRef.current === null) {
    const savedInitialPos = usePetStore.getState().lastPosition;
    juroWorldPosRef.current = savedInitialPos
      ? new THREE.Vector3(savedInitialPos.x, savedInitialPos.y, savedInitialPos.z)
      : new THREE.Vector3(0, -0.45, -0.35);
  }
  const juroYawRef = useRef<number>(0);
  const [isDraggingPet, setIsDraggingPet] = useState(false);
  const isHeadingToBedRef = useRef<boolean>(false);
  const isHeadingToBenchRef = useRef<boolean>(false);
  const isHeadingToTrampolineRef = useRef<boolean>(false);
  const isHeadingToPierRef = useRef<boolean>(false);
  const wakeCooldownUntilRef = useRef<number>(0);
  const isDizzyRef = useRef<boolean>(false);
  const isFishingOpenRef = useRef<boolean>(false);
  const [cameraMode] = useState<CameraMode>("follow");

  const [activeTray, setActiveTray] = useState<ActiveTray>("none");
  const [showStatDetails, setShowStatDetails] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [pendingChatMessage, setPendingChatMessage] = useState<string | null>(null);
  const [isBackpackOpen, setIsBackpackOpen] = useState(false);
  const [isSeedShopOpen, setIsSeedShopOpen] = useState(false);
  const [isCampfireOpen, setIsCampfireOpen] = useState(false);
  const [activeVisitor, setActiveVisitor] = useState<VisitorSpec | null>(null);
  const [highlightSidebarCatch, setHighlightSidebarCatch] = useState(false);
  const [isTourAbsorbing, setIsTourAbsorbing] = useState(false);
  const [forceSidebarOpenNonce, setForceSidebarOpenNonce] = useState(0);
  const guideButtonRef = useRef<HTMLButtonElement | null>(null);
  const sidebarCatchTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (sidebarCatchTimerRef.current !== null) {
        window.clearTimeout(sidebarCatchTimerRef.current);
      }
    };
  }, []);

  const handleTourAbsorbStart = useCallback(() => {
    setIsTourAbsorbing(true);
    setForceSidebarOpenNonce((n) => n + 1);
  }, []);

  const handleFinishTourWithCatch = useCallback(() => {
    finishValleyTour();
    setIsTourAbsorbing(false);
    setHighlightSidebarCatch(true);
    if (sidebarCatchTimerRef.current !== null) {
      window.clearTimeout(sidebarCatchTimerRef.current);
    }
    sidebarCatchTimerRef.current = window.setTimeout(() => {
      sidebarCatchTimerRef.current = null;
      setHighlightSidebarCatch(false);
    }, 560);
  }, [finishValleyTour]);

  const handleNextTourStepWithCatch = useCallback(() => {
    if (valleyTourStep >= VALLEY_TOUR_STEPS.length - 1) {
      handleFinishTourWithCatch();
    } else {
      nextValleyTourStep();
    }
  }, [valleyTourStep, handleFinishTourWithCatch, nextValleyTourStep]);
  const [isWorldReady, setIsWorldReady] = useState(false);
  const handleWorldReady = useCallback(() => {
    setIsWorldReady(true);
  }, []);

  // Safety fallback so loading curtain never stays stuck if WebGL is paused or headless
  useEffect(() => {
    if (isWorldReady) return;
    const timer = window.setTimeout(() => {
      setIsWorldReady(true);
    }, 2600);
    return () => window.clearTimeout(timer);
  }, [isWorldReady]);
  const cancelPendingFarmWalkRef = useRef<() => void>(() => {});
  const closeAllNpcAndCampfireMenusRef = useRef<() => void>(() => {});
  const prepareForCustomWalkRef = useRef<() => void>(() => {});
  const isCameraDragActiveRef = useRef<() => boolean>(() => false);

  const [juroMenu, setJuroMenu] = useState<{
    open: boolean;
    x: number;
    y: number;
    isNearTop: boolean;
  }>({ open: false, x: 0, y: 0, isNearTop: false });
  const juroMenuRef = useRef<HTMLDivElement>(null);
  const tailRef = useRef<HTMLDivElement>(null);
  const [walkCommand, setWalkCommand] = useState<WalkCommand | null>(null);

  const handleCloseCampfire = useCallback(() => setIsCampfireOpen(false), []);
  const handleCloseSeedShop = useCallback(() => setIsSeedShopOpen(false), []);
  const handleCloseVisitor = useCallback(() => setActiveVisitor(null), []);
  const handleCloseBackpack = useCallback(() => setIsBackpackOpen(false), []);
  const handleOpenSeedShop = useCallback(() => setIsSeedShopOpen(true), []);
  const handleOpenCampfire = useCallback(() => setIsCampfireOpen(true), []);
  const handleCloseChat = useCallback(() => setIsChatOpen(false), []);
  const handleConsumePendingChat = useCallback(() => setPendingChatMessage(null), []);

  const [isSoftwareGl, setIsSoftwareGl] = useState(false);
  const [adaptiveTierCap, setAdaptiveTierCap] = useState<GraphicsTier | null>(null);
  const [isTabHidden, setIsTabHidden] = useState(() =>
    typeof document !== "undefined" ? document.visibilityState === "hidden" : false
  );
  const [viewportWidth, setViewportWidth] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth : 1024
  );
  const [now, setNow] = useState(() => new Date());
  const isNightSleep = isBedtimeHour(now);

  const hideSpeechRef = useRef<() => void>(() => {});
  const closeJuroMenu = useCallback(() => {
    setJuroMenu((prev) => (prev.open ? { ...prev, open: false } : prev));
  }, []);
  const handleEnterPangsitShop = useCallback(() => {
    navigate("/pangsit");
  }, [navigate]);

  const handlePetPointerDown = useCallback(() => {
    lastJuroPointerDownAtRef.current = Date.now();
  }, []);

  const handlePetClick = useCallback(
    (screenPos?: { x: number; y: number }, tapCount = 1) => {
      if (isFishingOpenRef.current) {
        return;
      }
      if (isCameraDragActiveRef.current()) {
        return;
      }
      cancelPendingFarmWalkRef.current();
      closeAllNpcAndCampfireMenusRef.current();

      isHeadingToBedRef.current = false;
      isHeadingToBenchRef.current = false;
      isHeadingToTrampolineRef.current = false;
      isHeadingToPierRef.current = false;
      setWalkCommand(null);
      hideSpeechRef.current();

      // Jika diklik lebih dari 10x berturut-turut: ekspresi pusing aktif
      if (tapCount > 10) {
        closeJuroMenu();
        return;
      }

      // Jika diklik 2x atau lebih: muncul +6 Kesayangan, menu tidak berulang muncul/toggle
      if (tapCount >= 2) {
        usePetStore.getState().strokePet();
        triggerJuroDailyRitual("pet");
        useFloatingFeedbackStore.getState().triggerFeedback({
          text: "+6 Kesayangan",
          type: "affection",
          colorClass: "bg-[#FFF1F2] text-rose-600 dark:bg-[#380D15] dark:text-rose-300",
          iconType: "heart",
        });
        return;
      }

      // Jika diklik 1x: buka menu aksi (tanpa menambah +6 Kesayangan)
      if (actionMenuStyle === "floating") {
        setShowStatDetails(false);
        setActiveTray("none");

        if (juroMenu.open) {
          soundEffects.playDismiss();
          closeJuroMenu();
          return;
        }

        soundEffects.playPop();
        const contRect = containerRef.current?.getBoundingClientRect();
        const contW = contRect?.width || window.innerWidth;
        const contH = contRect?.height || window.innerHeight;
        const rawX = screenPos?.x ?? (juroScreenPosRef.current?.x ?? contW / 2);
        const rawY = screenPos?.y ?? (juroScreenPosRef.current?.headY ?? contH / 2);

        const menuEl = juroMenuRef.current;
        const menuW = menuEl?.offsetWidth || Math.min(280, contW - 24);
        const menuH = menuEl?.offsetHeight || 52;
        const halfMenuW = menuW / 2;
        const pad = 12;
        const clampedX = Math.max(halfMenuW + pad, Math.min(contW - halfMenuW - pad, rawX));

        const isNearTop = rawY < menuH + 30;
        const clampedY = isNearTop
          ? Math.max(10, Math.min(contH - menuH - 20, rawY + 45))
          : Math.max(menuH + 10, Math.min(contH - 20, rawY - 14));

        setJuroMenu({ open: true, x: clampedX, y: clampedY, isNearTop });
      } else {
        setShowStatDetails(false);
        setActiveTray("none");
        setIsChatOpen(true);
        soundEffects.playPop();
      }
    },
    [actionMenuStyle, juroMenu.open, closeJuroMenu]
  );

  const handleCancelCustomWalk = useCallback(() => {
    cancelPendingFarmWalkRef.current();
  }, []);

  const landmarks = useLandmarkInteractions({
    juroWorldPosRef,
    isHeadingToBedRef,
    isHeadingToBenchRef,
    isHeadingToTrampolineRef,
    isHeadingToPierRef,
    wakeCooldownUntilRef,
    isNightSleep,
    now,
    onPetClick: handlePetClick,
    onCancelCustomWalk: handleCancelCustomWalk,
    setWalkCommand,
    setActiveTray,
    setShowStatDetails,
    setIsChatOpen,
    closeJuroMenu,
  });

  const closeBuiltInLandmarkMenus = useCallback(() => {
    landmarks.setIsBenchMenuOpen(false);
    landmarks.setIsTrampolineMenuOpen(false);
    landmarks.setIsPierMenuOpen(false);
  }, [landmarks]);

  const landmarkMenus = useViewportLandmarkMenus({
    juroWorldPosRef,
    isFishingOpenRef,
    isHeadingToBedRef,
    wakeCooldownUntilRef,
    setWalkCommand,
    setActiveTray,
    setShowStatDetails,
    setIsChatOpen,
    closeJuroMenu,
    prepareForCustomWalkRef,
    closeBuiltInLandmarkMenus,
    onOpenSeedShop: handleOpenSeedShop,
    onOpenCampfire: handleOpenCampfire,
    onOpenVisitor: setActiveVisitor,
    onEnterPangsitShop: handleEnterPangsitShop,
  });

  useEffect(() => {
    cancelPendingFarmWalkRef.current = landmarkMenus.cancelPendingFarmWalk;
    closeAllNpcAndCampfireMenusRef.current = landmarkMenus.closeAllNpcAndCampfireMenus;
    prepareForCustomWalkRef.current = landmarks.prepareForCustomWalk;
  }, [
    landmarkMenus.cancelPendingFarmWalk,
    landmarkMenus.closeAllNpcAndCampfireMenus,
    landmarks.prepareForCustomWalk,
  ]);

  const {
    isCampfireMenuOpen,
    isSeedNpcMenuOpen,
    isPangsitPortalMenuOpen,
    openVisitorMenuId,
    setIsCampfireMenuOpen,
    setIsSeedNpcMenuOpen,
    setOpenVisitorMenuId,
    selectedFarmPlotId,
    closeAllNpcAndCampfireMenus,
    cancelPendingFarmWalk,
    handleCloseFarmPlotMenu,
    handleFarmPlotClick,
    handleStartSeedShop,
    handleStartCampfire,
    handleStartNoticeBoard,
    handleStartPangsitPortal,
    handleStartVisitorTrade,
    handleCampfireClick,
    handleSeedNpcClick,
    handlePangsitPortalClick,
    handleVisitorClick,
    handleCloseCampfireMenu,
    handleCloseSeedNpcMenu,
    handleClosePangsitPortalMenu,
    handleCloseVisitorMenu,
  } = landmarkMenus;

  const handleNavigateFromMap = useCallback(
    (pt: { x: number; z: number }) => {
      cancelPendingFarmWalk();
      closeAllNpcAndCampfireMenus();
      landmarks.handleGroundClick(pt);
    },
    [cancelPendingFarmWalk, closeAllNpcAndCampfireMenus, landmarks]
  );

  const handleActivateLandmarkPin = useCallback(
    (pinId: string, target: { x: number; z: number }) => {
      cancelPendingFarmWalk();
      closeAllNpcAndCampfireMenus();
      if (pinId === "cafe") {
        landmarks.handleOpenShopFromMap();
      } else if (pinId === "tunnel") {
        landmarks.handleOpenMineFromMap();
      } else if (pinId === "campfire") {
        handleStartCampfire();
      } else if (pinId === "farm") {
        handleStartSeedShop();
      } else if (pinId === "fishing_pier") {
        landmarks.handleFishingPierClick();
      } else if (pinId === "trampoline") {
        landmarks.handleTrampolineClick();
      } else if (pinId === "lounge") {
        landmarks.handleBedClick();
      } else if (pinId === "overlook") {
        landmarks.handleBenchClick();
      } else if (pinId === "notice_board") {
        handleStartNoticeBoard();
      } else if (pinId === "pangsit_portal") {
        handleStartPangsitPortal();
      } else {
        landmarks.handleGroundClick(target);
      }
    },
    [
      cancelPendingFarmWalk,
      closeAllNpcAndCampfireMenus,
      handleStartCampfire,
      handleStartSeedShop,
      handleStartNoticeBoard,
      handleStartPangsitPortal,
      landmarks,
    ]
  );

  const handleOpenShopExclusive = useCallback(() => {
    closeAllNpcAndCampfireMenus();
    landmarks.handleOpenShopFromMap();
  }, [closeAllNpcAndCampfireMenus, landmarks]);

  const handleOpenMineExclusive = useCallback(() => {
    closeAllNpcAndCampfireMenus();
    landmarks.handleOpenMineFromMap();
  }, [closeAllNpcAndCampfireMenus, landmarks]);

  const handleBedClickExclusive = useCallback(() => {
    closeAllNpcAndCampfireMenus();
    landmarks.handleBedClick();
  }, [closeAllNpcAndCampfireMenus, landmarks]);

  const handleBenchClickExclusive = useCallback(() => {
    closeAllNpcAndCampfireMenus();
    landmarks.handleBenchClick();
  }, [closeAllNpcAndCampfireMenus, landmarks]);

  const handleTrampolineClickExclusive = useCallback(() => {
    closeAllNpcAndCampfireMenus();
    landmarks.handleTrampolineClick();
  }, [closeAllNpcAndCampfireMenus, landmarks]);

  const handleFishingPierClickExclusive = useCallback(() => {
    closeAllNpcAndCampfireMenus();
    landmarks.handleFishingPierClick();
  }, [closeAllNpcAndCampfireMenus, landmarks]);

  const handleToggleStatDetails = useCallback(() => {
    setShowStatDetails((prev) => !prev);
  }, []);

  const handleCloseChatAndMenu = useCallback(() => {
    setIsChatOpen(false);
    closeJuroMenu();
  }, [closeJuroMenu]);

  const handleDismissBenchMenu = useCallback(() => {
    landmarks.setIsBenchMenuOpen(false);
  }, [landmarks]);

  const handleCloseTrampolineMenu = useCallback(() => {
    landmarks.setIsTrampolineMenuOpen(false);
  }, [landmarks]);

  const handleClosePierMenu = useCallback(() => {
    landmarks.setIsPierMenuOpen(false);
  }, [landmarks]);

  const speech = usePetSpeech({
    weather,
    isDraggingPet,
    isSittingOnBench: landmarks.isSittingOnBench,
    isBouncingOnTrampoline: landmarks.isBouncingOnTrampoline,
    isDizzyRef,
    bathStateRef,
    isChatOpen: isPaired && isChatOpen,
    isMenuOpen: juroMenu.open,
    isFishingOpen: landmarks.isFishingOpen,
    onCloseChatAndMenu: handleCloseChatAndMenu,
    onDismissBenchMenu: handleDismissBenchMenu,
    onWakePet: landmarks.handleToggleSleep,
  });

  const {
    speechBubble,
    hideSpeechBubble,
    replyToUserMessage,
    showDirectSpeech,
    triggerInteractionSpeech,
  } = speech;

  const handleSendDirectMessage = useCallback(
    async (msg: string) => {
      const trimmed = msg.trim();
      if (!trimmed) return;
      if (!isPaired) {
        await replyToUserMessage(trimmed);
        return;
      }

      const roomAtSend = activeRoomCode;
      await useCaregiverStore.getState().recordAction("message", trimmed);

      // Pada mode pairing, Juro hanya ikut membalas bila dipanggil langsung agar tidak cerewet
      const cleanPet = (name || "Juro").trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const calledPet =
        trimmed.startsWith("@") ||
        new RegExp(`(?:^|[\\s@,!?.])(?:${cleanPet}|juro)(?:$|[\\s,!?.])`, "i").test(trimmed);
      if (!calledPet) {
        return;
      }

      const reply = await replyToUserMessage(trimmed);
      if (reply && roomAtSend && useCaregiverStore.getState().activeRoomCode === roomAtSend) {
        await useCaregiverStore
          .getState()
          .recordAction("message", reply, undefined, `pet_reply:${name}`);
      }
    },
    [isPaired, activeRoomCode, name, replyToUserMessage]
  );
  useEffect(() => {
    hideSpeechRef.current = hideSpeechBubble;
    isFishingOpenRef.current = landmarks.isFishingOpen;
  }, [hideSpeechBubble, landmarks.isFishingOpen]);

  // Clear any existing speech bubble when entering fishing or opening backpack
  useEffect(() => {
    if (landmarks.isFishingOpen || isBackpackOpen) {
      hideSpeechBubble();
    }
  }, [landmarks.isFishingOpen, isBackpackOpen, hideSpeechBubble]);

  // Broadcast live landmark actions (fishing rod, bench sit, trampoline bounce) in Pairing Mode
  useEffect(() => {
    useCaregiverStore.getState().setLocalLandmarkActivity({
      isFishing: landmarks.isFishingOpen,
      isSittingOnBench: landmarks.isSittingOnBench,
      isBouncingOnTrampoline: landmarks.isBouncingOnTrampoline,
    });
  }, [landmarks.isFishingOpen, landmarks.isSittingOnBench, landmarks.isBouncingOnTrampoline]);

  // Keep evolution alerts completely silent and non-intrusive
  useEffect(() => {
    if (pendingEvolutionAlert) {
      clearEvolutionAlert();
    }
  }, [pendingEvolutionAlert, clearEvolutionAlert]);

  // Support ?autostart=1 and ?modal=fishing|campfire or ?menu=campfire|bibi-flora|lantern-fox|season-traveler
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("autostart") === "1") {
      markIntroSeen();
      finishValleyTour();
      if (!useCaregiverStore.getState().hasRegisteredName) {
        useCaregiverStore.getState().setProfile("Pengasuh", "Perawat 1");
      }
    }
    const modal = params.get("modal");
    if (modal === "campfire") {
      setIsCampfireOpen(true);
    } else if (modal === "fishing") {
      landmarks.handleFishingPierArrival();
    }
    const menu = params.get("menu");
    if (menu === "campfire") {
      setWalkCommand({ x: JURO_CAMPFIRE_POS.x + 1.8, z: JURO_CAMPFIRE_POS.z, nonce: Date.now() });
      setIsCampfireMenuOpen(true);
    } else if (menu === "bibi-flora") {
      setWalkCommand({ x: JURO_SEED_NPC_ENTRY_POS.x, z: JURO_SEED_NPC_ENTRY_POS.z, nonce: Date.now() });
      setIsSeedNpcMenuOpen(true);
    } else if (menu === "lantern-fox" || menu === "season-traveler") {
      const targetVisitor = VISITOR_CATALOG.find((v) => v.id === menu);
      if (targetVisitor) {
        const vx = targetVisitor.position.x + Math.sin(targetVisitor.rotationY) * 1.65;
        const vz = targetVisitor.position.z + Math.cos(targetVisitor.rotationY) * 1.65;
        setWalkCommand({ x: vx, z: vz, nonce: Date.now() });
      }
      setOpenVisitorMenuId(menu);
    }
    // Run once on initial mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const dragSystem = usePetItemDrag({
    containerRef,
    ghostRef,
    controlsRef,
    bathStateRef,
    juroScreenPosRef,
    wakeCooldownUntilRef,
    isHeadingToBedRef,
    setActiveTray,
    triggerInteractionSpeech,
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onResize = () => setViewportWidth(window.innerWidth);
    const onVisibilityChange = () => setIsTabHidden(document.visibilityState === "hidden");
    window.addEventListener("resize", onResize, { passive: true });
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  const effectiveGraphicsSetting =
    graphicsQuality === "auto"
      ? adaptiveTierCap ?? "auto"
      : graphicsQuality;

  const graphicsProfile = useMemo(
    () =>
      resolveGraphicsProfile(
        effectiveGraphicsSetting,
        readGraphicsEnvironment({ isSoftwareRenderer: isSoftwareGl, viewportWidth })
      ),
    [effectiveGraphicsSetting, isSoftwareGl, viewportWidth]
  );

  const handleAdaptiveDowngrade = useCallback(() => {
    setAdaptiveTierCap((prev) => stepDownGraphicsTier(prev ?? graphicsProfile.tier));
  }, [graphicsProfile.tier]);

  // Dismiss open popups on Escape
  useEffect(() => {
    if (
      activeTray === "none" &&
      !showStatDetails &&
      !landmarks.isBenchMenuOpen &&
      !landmarks.isTrampolineMenuOpen &&
      !landmarks.isPierMenuOpen &&
      !isCampfireMenuOpen &&
      !isSeedNpcMenuOpen &&
      openVisitorMenuId === null &&
      !speechBubble.visible &&
      !isChatOpen &&
      !juroMenu.open
    ) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActiveTray("none");
        setShowStatDetails(false);
        landmarks.setIsBenchMenuOpen(false);
        landmarks.setIsTrampolineMenuOpen(false);
        landmarks.setIsPierMenuOpen(false);
        closeAllNpcAndCampfireMenus();
        setIsChatOpen(false);
        closeJuroMenu();
        hideSpeechBubble();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    activeTray,
    showStatDetails,
    landmarks,
    isCampfireMenuOpen,
    isSeedNpcMenuOpen,
    openVisitorMenuId,
    closeAllNpcAndCampfireMenus,
    speechBubble.visible,
    hideSpeechBubble,
    isChatOpen,
    juroMenu.open,
    closeJuroMenu,
  ]);

  // Keep Juro Context Menu anchored above Juro's head without per-frame layout thrashing
  useEffect(() => {
    if (!juroMenu.open || actionMenuStyle !== "floating") return;
    let animId: number;
    let lastX = -9999;
    let lastY = -9999;
    let lastTailX = -9999;

    let cachedContW = containerRef.current?.clientWidth || window.innerWidth;
    let cachedContH = containerRef.current?.clientHeight || window.innerHeight;
    let cachedMenuW = juroMenuRef.current?.offsetWidth || Math.min(280, cachedContW - 24);
    let cachedMenuH = juroMenuRef.current?.offsetHeight || 52;

    const measure = () => {
      if (containerRef.current) {
        cachedContW = containerRef.current.clientWidth || window.innerWidth;
        cachedContH = containerRef.current.clientHeight || window.innerHeight;
      }
      if (juroMenuRef.current) {
        cachedMenuW = juroMenuRef.current.offsetWidth || Math.min(280, cachedContW - 24);
        cachedMenuH = juroMenuRef.current.offsetHeight || 52;
      }
    };

    const resizeObserver =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    if (resizeObserver) {
      if (containerRef.current) resizeObserver.observe(containerRef.current);
      if (juroMenuRef.current) resizeObserver.observe(juroMenuRef.current);
    }

    const update = () => {
      if (juroMenuRef.current && juroScreenPosRef.current) {
        const pos = juroScreenPosRef.current;
        const contW = cachedContW;
        const contH = cachedContH;
        const menuW = cachedMenuW;
        const menuH = cachedMenuH;
        const halfMenuW = menuW / 2;
        const pad = 12;
        const clampedX = Math.max(halfMenuW + pad, Math.min(contW - halfMenuW - pad, pos.x));

        const crownY = pos.headY ?? (pos.y - pos.radiusPx);
        const isNearTop = crownY < menuH + 30;
        const clampedY = isNearTop
          ? Math.max(10, Math.min(contH - menuH - 20, crownY + 45))
          : Math.max(menuH + 10, Math.min(contH - 20, crownY - 14));

        if (Math.abs(clampedX - lastX) >= 0.4 || Math.abs(clampedY - lastY) >= 0.4) {
          lastX = clampedX;
          lastY = clampedY;
          juroMenuRef.current.style.left = `${clampedX}px`;
          juroMenuRef.current.style.top = `${clampedY}px`;
        }

        if (tailRef.current) {
          const menuLeft = clampedX - halfMenuW;
          const clampedTailOffset = Math.max(20, Math.min(menuW - 20, pos.x - menuLeft));
          if (Math.abs(clampedTailOffset - lastTailX) >= 0.4) {
            lastTailX = clampedTailOffset;
            tailRef.current.style.left = `${clampedTailOffset}px`;
          }
        }
      }
      animId = requestAnimationFrame(update);
    };
    update();
    return () => {
      cancelAnimationFrame(animId);
      resizeObserver?.disconnect();
    };
  }, [juroMenu.open, actionMenuStyle]);

  // Dismiss Juro menu when tapping outside
  useEffect(() => {
    if (!juroMenu.open || actionMenuStyle !== "floating") return;
    const onWindowPointer = (e: Event) => {
      if (Date.now() - lastJuroPointerDownAtRef.current < 80) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest?.('[data-juro-menu="true"]') || juroMenuRef.current?.contains(target)) {
        return;
      }
      closeJuroMenu();
    };
    const timer = setTimeout(() => {
      window.addEventListener("pointerdown", onWindowPointer);
    }, 80);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pointerdown", onWindowPointer);
    };
  }, [juroMenu.open, actionMenuStyle, closeJuroMenu]);

  const dismissMenusOnDrag = useCallback(() => {
    closeBuiltInLandmarkMenus();
    closeAllNpcAndCampfireMenus();
    closeJuroMenu();
  }, [closeBuiltInLandmarkMenus, closeAllNpcAndCampfireMenus, closeJuroMenu]);

  const {
    isCameraDragActive,
    handleOrbitStart,
    handleOrbitChange,
    handleOrbitEnd,
  } = useViewportOrbitGesture({
    containerRef,
    controlsRef,
    onDismissMenusOnDrag: dismissMenusOnDrag,
  });

  useEffect(() => {
    isCameraDragActiveRef.current = isCameraDragActive;
  }, [isCameraDragActive]);

  const handleDraggingPetChange = useCallback(
    (dragging: boolean) => {
      if (controlsRef.current) {
        controlsRef.current.enabled = !dragging;
      }
      if (dragging) {
        landmarks.setIsSittingOnBench(false);
        landmarks.setIsBouncingOnTrampoline(false);
        isHeadingToBenchRef.current = false;
        isHeadingToTrampolineRef.current = false;
        landmarks.setIsBenchMenuOpen(false);
        landmarks.setIsTrampolineMenuOpen(false);
        landmarks.setIsPierMenuOpen(false);
        closeAllNpcAndCampfireMenus();
      }
      setIsDraggingPet(dragging);
    },
    [landmarks, closeAllNpcAndCampfireMenus]
  );

  // Level-up reward bonus
  useEffect(() => {
    if (recentlyLeveledUp) {
      clearLevelUpAlert();
      addCoins(25);
      addLog("interaction", `Juro mencapai Level ${level}! Bonus +25 koin otomatis ditambahkan.`);
      useCaregiverStore.getState().recordAction(
        "interaction",
        `Juro mencapai Level ${level}! (+25 Koin Bonus)`,
        { coins: 25 }
      );
    }
  }, [recentlyLeveledUp, clearLevelUpAlert, addCoins, addLog, level]);

  useEffect(() => {
    syncAutoWeather();
    const interval = setInterval(() => {
      const curr = new Date();
      setNow(curr);
      syncAutoWeather(curr.getTime());
    }, 15000);
    return () => clearInterval(interval);
  }, [syncAutoWeather]);

  useEffect(() => {
    if (currentState !== "sleep") return;
    const timer = setInterval(() => recoverSleepEnergy(3), 2500);
    return () => clearInterval(timer);
  }, [currentState, recoverSleepEnergy]);

  // Sinkronkan kebutuhan Juro terhadap waktu nyata setiap 30 detik
  // (panggilan awal sudah dijalankan sekali oleh HomePage saat mount)
  useEffect(() => {
    const timer = setInterval(() => {
      recalculateFromTimestamp();
    }, 30_000);
    return () => clearInterval(timer);
  }, [recalculateFromTimestamp]);

  // Pengingat log pengasuh ketika bar tidur tersisa 1 bar (<= 25%) jika belum disuruh tidur
  const lastLowEnergyLogAtRef = useRef(0);
  useEffect(() => {
    if (currentState === "sleep" || Math.round(energy) > 25) return;
    if (Date.now() - lastLowEnergyLogAtRef.current > 120_000) {
      lastLowEnergyLogAtRef.current = Date.now();
      addLog(
        "sleep",
        isNightSleep
          ? `Malam semakin larut dan bar tidur Juro menipis (${Math.round(energy)}%). Silakan tekan tombol "Tidur" agar Juro dapat beristirahat.`
          : `Energi Juro menipis (${Math.round(energy)}%). Silakan tekan tombol "Tidur" agar Juro dapat beristirahat.`
      );
    }
  }, [currentState, energy, isNightSleep, addLog]);

  const isRaining = isRainingWeather(weather, autoRaining);

  useEffect(() => {
    if (!isRaining) return;
    const interval = setInterval(() => soundEffects.playRainDrop(), 2800);
    return () => clearInterval(interval);
  }, [isRaining]);

  const handleMenuAction = useCallback(
    (action: "food" | "toy" | "sleep" | "bath" | "backpack") => {
      if (landmarks.isSittingOnBench) landmarks.setIsSittingOnBench(false);
      if (landmarks.isBouncingOnTrampoline) landmarks.setIsBouncingOnTrampoline(false);
      isHeadingToBenchRef.current = false;
      isHeadingToTrampolineRef.current = false;
      isHeadingToPierRef.current = false;
      landmarks.setIsBenchMenuOpen(false);
      landmarks.setIsTrampolineMenuOpen(false);
      landmarks.setIsPierMenuOpen(false);
      closeAllNpcAndCampfireMenus();
      closeJuroMenu();
      setShowStatDetails(false);

      switch (action) {
        case "food":
          soundEffects.playPop();
          setIsBackpackOpen(false);
          setActiveTray("food");
          break;
        case "toy":
          soundEffects.playPop();
          setIsBackpackOpen(false);
          setActiveTray("toy");
          break;
        case "sleep":
          setIsBackpackOpen(false);
          landmarks.handleToggleSleep();
          break;
        case "bath":
          soundEffects.playPop();
          setIsBackpackOpen(false);
          setActiveTray("bath");
          break;
        case "backpack":
          soundEffects.playPop();
          setActiveTray("none");
          setIsChatOpen(false);
          setIsBackpackOpen(true);
          break;
      }
    },
    [landmarks, closeAllNpcAndCampfireMenus, closeJuroMenu]
  );

  const dayTimeWeather: DayTimeWeather =
    weather === "hujan" || weather === "rain"
      ? getDayTimeWeather(now)
      : (normalizeWeather(weather, now) as DayTimeWeather);

  const activePhase: TimePhase = useMemo(() => {
    if (dayTimeWeather === "pagi") return "morning";
    if (dayTimeWeather === "cerah") return "day";
    if (dayTimeWeather === "senja") return "sunset";
    return "night";
  }, [dayTimeWeather]);
  const activeTheme = TIME_THEMES[activePhase];
  const activePalette = useMemo(
    () => getEffectiveWeatherPalette(dayTimeWeather, isRaining),
    [dayTimeWeather, isRaining]
  );
  const totalFoodStock = SHOP_FOODS.reduce((acc, f) => acc + (foodInventory[f.id] ?? 0), 0);
  const orbitEnabled =
    !isIntroActive &&
    !isDraggingPet &&
    !dragSystem.isDraggingTool &&
    !landmarks.isFishingOpen;
  const isScenePaused =
    isPaused ||
    isTabHidden ||
    isBackpackOpen ||
    isSeedShopOpen ||
    isCampfireOpen ||
    isChatOpen ||
    activeVisitor !== null;
  const isSeedNpcLabelHidden =
    landmarks.isFishingOpen ||
    isBackpackOpen ||
    isCampfireOpen ||
    isSeedShopOpen ||
    activeVisitor !== null;
  const hasPersistentStage = useHasPersistentWebGLStage();

  return (
    <div
      ref={containerRef}
      style={hasPersistentStage ? undefined : { background: activePalette.sky }}
      className={`relative flex-1 min-h-0 w-full overflow-hidden select-none touch-none transition-all duration-700 ${
        hasPersistentStage ? "pointer-events-none" : ""
      } ${isDraggingPet ? "cursor-grabbing" : "cursor-default"}`}
    >
      {!isIntroActive && (!isValleyTourActive || isTourAbsorbing) && (
        <ViewportHUD
          name={name}
          level={level}
          hunger={hunger}
          energy={energy}
          happiness={happiness}
          cleanliness={cleanliness}
          affection={affection}
          currentState={currentState}
          showStatDetails={showStatDetails}
          onToggleStatDetails={handleToggleStatDetails}
          onOpenTray={handleMenuAction}
          isScenePaused={isScenePaused}
          juroWorldPosRef={juroWorldPosRef}
          juroYawRef={juroYawRef}
          onNavigateToPoint={handleNavigateFromMap}
          onActivateLandmarkPin={handleActivateLandmarkPin}
          openJournal={openJournalPreview}
          pendingQuestsCount={pendingQuestsCount}
          partnerPet={partnerPet}
          highlightSidebarCatch={highlightSidebarCatch}
          forceSidebarOpenNonce={forceSidebarOpenNonce}
          guideButtonRef={guideButtonRef}
        />
      )}

      <SceneErrorBoundary onRecover={handleAdaptiveDowngrade}>
        <SceneCanvas
          graphicsProfile={graphicsProfile}
          isPaused={isScenePaused}
          isIntroPlaying={isIntroActive}
          onIntroComplete={handleFinishIntro}
          isValleyTourActive={isValleyTourActive}
          valleyTourStep={valleyTourStep}
          povTransition={landmarks.povTransition}
          onAdaptiveDowngrade={graphicsQuality === "auto" ? handleAdaptiveDowngrade : undefined}
          setIsSoftwareGl={setIsSoftwareGl}
          activePalette={activePalette}
          normalizedWeather={dayTimeWeather}
          activeTheme={activeTheme}
          isRaining={isRaining}
          controlsRef={controlsRef}
          juroWorldPosRef={juroWorldPosRef}
          juroScreenPosRef={juroScreenPosRef}
          juroYawRef={juroYawRef}
          bathStateRef={bathStateRef}
          isHeadingToBedRef={isHeadingToBedRef}
          isHeadingToBenchRef={isHeadingToBenchRef}
          isHeadingToTrampolineRef={isHeadingToTrampolineRef}
          isHeadingToPierRef={isHeadingToPierRef}
          isDizzyRef={isDizzyRef}
          cameraMode={cameraMode}
          orbitEnabled={orbitEnabled}
          onOrbitStart={handleOrbitStart}
          onOrbitChange={handleOrbitChange}
          onOrbitEnd={handleOrbitEnd}
          walkCommand={walkCommand}
          level={level}
          dragVisual={dragSystem.dragVisual}
          partnerPet={partnerPet}
          onOpenShop={handleOpenShopExclusive}
          onOpenMine={handleOpenMineExclusive}
          onOpenNoticeBoard={handleStartNoticeBoard}
          isCampfireMenuOpen={isCampfireMenuOpen}
          onOpenCampfire={handleCampfireClick}
          onStartCampfire={handleStartCampfire}
          onCloseCampfireMenu={handleCloseCampfireMenu}
          isPangsitPortalMenuOpen={isPangsitPortalMenuOpen}
          onPangsitPortalClick={handlePangsitPortalClick}
          onStartPangsitPortal={handleStartPangsitPortal}
          onClosePangsitPortalMenu={handleClosePangsitPortalMenu}
          onSelectVisitor={handleVisitorClick}
          openVisitorMenuId={openVisitorMenuId}
          onStartVisitorTrade={handleStartVisitorTrade}
          onCloseVisitorMenu={handleCloseVisitorMenu}
          onBedClick={handleBedClickExclusive}
          onBedArrival={landmarks.handleBedArrival}
          isBenchMenuOpen={landmarks.isBenchMenuOpen}
          onBenchClick={handleBenchClickExclusive}
          onSitOnBench={landmarks.handleSitOnBench}
          onStandFromBench={landmarks.handleStandFromBench}
          onCloseBenchMenu={handleDismissBenchMenu}
          onBenchArrival={landmarks.handleBenchArrival}
          isSittingOnBench={landmarks.isSittingOnBench}
          isTrampolineMenuOpen={landmarks.isTrampolineMenuOpen}
          onTrampolineClick={handleTrampolineClickExclusive}
          onStartBounce={landmarks.handleStartBounce}
          onStopBounce={landmarks.handleStopBounce}
          onCloseTrampolineMenu={handleCloseTrampolineMenu}
          onTrampolineArrival={landmarks.handleTrampolineArrival}
          isBouncingOnTrampoline={landmarks.isBouncingOnTrampoline}
          isPierMenuOpen={landmarks.isPierMenuOpen}
          onFishingPierClick={handleFishingPierClickExclusive}
          onStartFishing={landmarks.handleStartFishing}
          onClosePierMenu={handleClosePierMenu}
          onFishingPierArrival={landmarks.handleFishingPierArrival}
          isFishingOnPier={landmarks.isFishingOpen}
          onGroundClick={handleNavigateFromMap}
          selectedFarmPlotId={selectedFarmPlotId}
          onFarmPlotClick={handleFarmPlotClick}
          onCloseFarmPlotMenu={handleCloseFarmPlotMenu}
          onSeedNpcClick={handleSeedNpcClick}
          isSeedNpcMenuOpen={isSeedNpcMenuOpen}
          onStartSeedShop={handleStartSeedShop}
          onCloseSeedNpcMenu={handleCloseSeedNpcMenu}
          isSeedNpcLabelHidden={isSeedNpcLabelHidden}
          onDraggingPetChange={handleDraggingPetChange}
          onPetClick={handlePetClick}
          onPetPointerDown={handlePetPointerDown}
          onWorldReady={handleWorldReady}
        />
      </SceneErrorBoundary>

      {!isWorldReady && !isScenePaused && <WorldLoadingOverlay />}

      {isIntroActive ? (
        <IntroOverlayHUD onSkip={handleFinishIntro} />
      ) : isValleyTourActive ? (
        <Suspense fallback={null}>
          <ValleyTourHUD
            stepIndex={valleyTourStep}
            onPrev={prevValleyTourStep}
            onNext={handleNextTourStepWithCatch}
            onSkip={handleFinishTourWithCatch}
            onAbsorbStart={handleTourAbsorbStart}
            targetButtonRef={guideButtonRef}
          />
        </Suspense>
      ) : (
        <>
          <DraggedItemGhost dragVisual={dragSystem.dragVisual} ghostRef={ghostRef} />

          <ActionTray
            activeTray={activeTray}
            onClose={() => setActiveTray("none")}
            foodInventory={foodInventory}
            ownedToys={ownedToys}
            soapBadgePercent={dragSystem.soapBadgePercent}
            dragVisualMoved={dragSystem.dragVisual?.moved}
            isDockMode={actionMenuStyle === "dock"}
            onStartItemDrag={dragSystem.handleStartItemDrag}
            onDirectUse={dragSystem.handleDirectUse}
          />

          {actionMenuStyle === "dock" && (
            <ActionDock
              activeTray={activeTray}
              onSelectTray={(tray) => {
                setIsChatOpen(false);
                setIsBackpackOpen(false);
                setActiveTray((prev) => (prev === tray ? "none" : tray));
              }}
              onToggleSleep={landmarks.handleToggleSleep}
              onToggleBackpack={() => {
                setActiveTray("none");
                setIsChatOpen(false);
                setIsBackpackOpen((prev) => !prev);
              }}
              isBackpackOpen={isBackpackOpen}
              onToggleChat={() => {
                setActiveTray("none");
                setIsBackpackOpen(false);
                setIsChatOpen((prev) => !prev);
              }}
              isChatOpen={isChatOpen}
              currentState={currentState}
              hunger={hunger}
              energy={energy}
              happiness={happiness}
              cleanliness={cleanliness}
              totalFoodStock={totalFoodStock}
            />
          )}

          {/* Live Pairing Chat Feed (Transparan Glassmorphism Kiri Bawah) */}
          <PairingChatOverlay
            visible={!isChatOpen && !landmarks.isFishingOpen && !isBackpackOpen && activeTray === "none"}
            isDockMode={actionMenuStyle === "dock"}
          />

          {actionMenuStyle === "floating" && (
            <JuroContextMenu
              open={juroMenu.open}
              x={juroMenu.x}
              y={juroMenu.y}
              isNearTop={juroMenu.isNearTop}
              currentState={currentState}
              totalFoodStock={totalFoodStock}
              onAction={handleMenuAction}
              onSendMessage={(msg) => {
                soundEffects.playPop();
                closeJuroMenu();
                setShowStatDetails(false);
                setActiveTray("none");
                setIsBackpackOpen(false);
                void handleSendDirectMessage(msg);
              }}
              onOpenChat={
                isPaired
                  ? () => {
                      soundEffects.playPop();
                      closeJuroMenu();
                      setShowStatDetails(false);
                      setActiveTray("none");
                      setIsBackpackOpen(false);
                      setIsChatOpen(true);
                    }
                  : undefined
              }
              isChatLoading={speechBubble.isLoading}
              menuRef={juroMenuRef}
              tailRef={tailRef}
            />
          )}

          <JuroSpeechBubble
            open={
              speechBubble.visible &&
              !landmarks.isFishingOpen &&
              !isBackpackOpen &&
              !isCampfireOpen &&
              !isSeedShopOpen &&
              !activeVisitor
            }
            text={speechBubble.text}
            isLoading={speechBubble.isLoading}
            targetPosRef={juroScreenPosRef}
            containerRef={containerRef}
            isDockMode={actionMenuStyle === "dock"}
            onClose={hideSpeechBubble}
            petName={name}
          />

          <WorldOverlayHost />

          <FloatingFeedbackLayer
            targetPosRef={juroScreenPosRef}
            containerRef={containerRef}
          />

          <SoapBubblesOverlay
            bubbles={dragSystem.dragBubbles}
            onPopBubble={dragSystem.handlePopBubble}
          />

          <ViewportModals
            petName={name}
            actionMenuStyle={actionMenuStyle}
            isPaired={isPaired}
            hasRegisteredName={hasRegisteredName}
            isChatOpen={isChatOpen}
            onCloseChat={handleCloseChat}
            pendingChatMessage={pendingChatMessage}
            onConsumePendingChatMessage={handleConsumePendingChat}
            onLocalPetReply={showDirectSpeech}
            isSpeechLoading={speechBubble.isLoading}
            onSendSoloMessage={(msg) => {
              setIsChatOpen(false);
              void handleSendDirectMessage(msg);
            }}
            isSeedShopOpen={isSeedShopOpen}
            onCloseSeedShop={handleCloseSeedShop}
            isCampfireOpen={isCampfireOpen}
            onCloseCampfire={handleCloseCampfire}
            activeVisitor={activeVisitor}
            onCloseVisitor={handleCloseVisitor}
            isFishingOpen={landmarks.isFishingOpen}
            onCloseFishing={landmarks.handleCloseFishing}
            isBackpackOpen={isBackpackOpen}
            onCloseBackpack={handleCloseBackpack}
            onFeedFood={(food) => dragSystem.handleDirectUse({ kind: "food", food })}
            onPlayToy={(toy) => dragSystem.handleDirectUse({ kind: "toy", toy })}
            onFeedFish={(fish) => dragSystem.triggerFeedFish(fish)}
          />
        </>
      )}
    </div>
  );
};
