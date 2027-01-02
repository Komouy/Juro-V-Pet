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
import { triggerHaptic } from "../../utils/haptics";
import { useJournalStore } from "../../stores/journalStore";
import { type CameraMode } from "./viewport/ResponsiveCamera";
import { ViewportHUD } from "./viewport/ViewportHUD";
import { ViewportModals } from "./viewport/ViewportModals";
import { ActionTray } from "./viewport/ActionTray";
import { ActionDock } from "./viewport/ActionDock";
import { RobloxChatOverlay } from "../chat/RobloxChatOverlay";
import type { DialogueSpeakerId } from "../social/NpcShopDialogueOverlay";
import type { NearbyInteractable } from "../../domain/world/nearbyInteractable";
import type { PovTransitionTarget } from "./viewport/ResponsiveCamera";
import { JuroContextMenu } from "./viewport/JuroContextMenu";
import { JuroSpeechBubble } from "./viewport/JuroSpeechBubble";
import { EmotePickerOverlay, PairEmoteInviteToast } from "./viewport/EmotePickerOverlay";
import type { EmoteId } from "../../data/emoteCatalog";
import { WorldOverlayHost } from "./viewport/WorldOverlay";
import { FloatingFeedbackLayer } from "./viewport/FloatingFeedbackLayer";
import { useFloatingFeedbackStore } from "../../stores/floatingFeedbackStore";
import { triggerJuroDailyRitual } from "../../application/useCases/dailyRitualTrigger";
import { notifyStoryTutorialEvent } from "../../application/useCases/storyTutorialUseCases";
import { resolveStoryStepTarget } from "../../data/storyTutorialCatalog";
import { getStoryTutorialStep } from "../../domain/story/storyTutorialEngine";
import { SceneErrorBoundary } from "./viewport/SceneErrorBoundary";
import { useHasPersistentWebGLStage } from "./viewport/persistentWebGLStageStore";
import {
  VISITOR_CATALOG,
  type VisitorSpec,
} from "../../data/visitorCatalog";
import {
  JURO_CAMPFIRE_POS,
  JURO_SEED_NPC_ENTRY_POS,
  JURO_SEED_NPC_POS,
  JURO_VISITOR_FOX_POS,
  JURO_VISITOR_TRAVELER_POS,
  getFishingPierTarget,
  groundHeightAt,
} from "../../engine/world/mapTerrain";
import { IntroOverlayHUD } from "./viewport/IntroOverlayHUD";
import { StoryQuestTrackerHUD } from "./viewport/StoryQuestTrackerHUD";
import { ValleyMemoryBookModal } from "../social/ValleyMemoryBookModal";

const SceneCanvas = lazy(() =>
  import("./viewport/SceneCanvas").then((m) => ({ default: m.SceneCanvas }))
);
import { usePetSpeech } from "./viewport/usePetSpeech";
import { usePetItemDrag } from "./viewport/usePetItemDrag";
import { useLandmarkInteractions } from "./viewport/useLandmarkInteractions";
import { useViewportOrbitGesture } from "./viewport/useViewportOrbitGesture";
import { useViewportLandmarkMenus } from "./viewport/useViewportLandmarkMenus";
import { useViewportWorldLifecycle } from "./viewport/useViewportWorldLifecycle";
import { useViewportTourAndMenuAnchor } from "./viewport/useViewportTourAndMenuAnchor";
import { useCozyValleyHabits } from "./viewport/useCozyValleyHabits";
import { type ActiveTray } from "./viewport/viewportConstants";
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
  const finishValleyTour = useUIStore((s) => s.finishValleyTour);
  const {
    hasRegisteredName,
    partnerPet,
    activeRoomCode,
    localEmote,
    incomingPairInvite,
    triggerEmote,
    acceptPairEmoteInvite,
    dismissPairEmoteInvite,
  } = useCaregiverStore(
    useShallow((s) => ({
      hasRegisteredName: s.hasRegisteredName,
      partnerPet: s.partnerPet,
      activeRoomCode: s.activeRoomCode,
      localEmote: s.localEmote,
      incomingPairInvite: s.incomingPairInvite,
      triggerEmote: s.triggerEmote,
      acceptPairEmoteInvite: s.acceptPairEmoteInvite,
      dismissPairEmoteInvite: s.dismissPairEmoteInvite,
    }))
  );
  const openJournal = useJournalStore((s) => s.openJournal);
  const openJournalPreview = useCallback(() => {
    openJournal("daily", false);
  }, [openJournal]);
  const pendingQuestsCount = useJournalStore((s) =>
    s.dailyQuests.reduce((acc, q) => acc + (q.isClaimed ? 0 : 1), 0)
  );
  const isIntroActive = !hasSeenIntro;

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
  const [emoteMenu, setEmoteMenu] = useState<{ open: boolean; x: number; y: number }>({
    open: false,
    x: 0,
    y: 0,
  });
  const noopSetChatOpen = useCallback<React.Dispatch<React.SetStateAction<boolean>>>(() => {}, []);
  const [isBackpackOpen, setIsBackpackOpen] = useState(false);
  const [isMemoryBookOpen, setIsMemoryBookOpen] = useState(false);
  const [isSeedShopOpen, setIsSeedShopOpen] = useState(false);
  const [activeNpcDialogue, setActiveNpcDialogue] = useState<DialogueSpeakerId | null>(null);
  const [isCampfireOpen, setIsCampfireOpen] = useState(false);
  const [activeVisitor, setActiveVisitor] = useState<VisitorSpec | null>(null);
  const [visitorInitialTab, setVisitorInitialTab] = useState<"trade" | "potions" | "fish">("trade");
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
  const handleCloseNpcDialogue = useCallback(() => setActiveNpcDialogue(null), []);
  const handleOpenFloraDialogue = useCallback(() => {
    setWalkCommand(null);
    setActiveNpcDialogue("flora");
  }, []);
  const handleOpenKokoDialogue = useCallback(() => {
    setWalkCommand(null);
    setActiveNpcDialogue("koko");
  }, []);
  const handleOpenVisitorDialogue = useCallback((visitor: VisitorSpec) => {
    setWalkCommand(null);
    setActiveNpcDialogue(visitor.id);
  }, []);
  const handleOpenShopFromNpcDialogue = useCallback(
    (npcId: DialogueSpeakerId) => {
      setActiveNpcDialogue(null);
      if (npcId === "flora") {
        setIsSeedShopOpen(true);
      } else if (npcId === "koko") {
        navigate("/shop");
      } else {
        const visitor = VISITOR_CATALOG.find((v) => v.id === npcId) ?? null;
        if (visitor) {
          setVisitorInitialTab(npcId === "lantern-fox" ? "fish" : "potions");
          setActiveVisitor(visitor);
        }
      }
    },
    [navigate]
  );
  const handleCloseVisitor = useCallback(() => setActiveVisitor(null), []);
  const handleCloseBackpack = useCallback(() => setIsBackpackOpen(false), []);
  const handleOpenCampfire = useCallback(() => setIsCampfireOpen(true), []);

  const {
    now,
    isNightSleep,
    isTabHidden,
    isRaining,
    dayTimeWeather,
    activeTheme,
    activePalette,
    graphicsProfile,
    setIsSoftwareGl,
    handleAdaptiveDowngrade,
  } = useViewportWorldLifecycle({
    weather,
    autoRaining,
    syncAutoWeather,
    graphicsQuality,
    currentState,
    energy,
    level,
    recentlyLeveledUp,
    clearLevelUpAlert,
    pendingEvolutionAlert,
    clearEvolutionAlert,
    recoverSleepEnergy,
    recalculateFromTimestamp,
    addCoins,
    addLog,
  });

  const hideSpeechRef = useRef<() => void>(() => {});
  const closeJuroMenu = useCallback(() => {
    setJuroMenu((prev) => (prev.open ? { ...prev, open: false } : prev));
  }, []);

  const {
    handleFinishIntro,
    handleFinishTour,
  } = useViewportTourAndMenuAnchor({
    hasSeenIntro,
    markIntroSeen,
    hasSeenValleyTour,
    isValleyTourActive,
    valleyTourStep,
    startValleyTour,
    nextValleyTourStep,
    finishValleyTour,
    actionMenuStyle,
    juroMenuOpen: juroMenu.open,
    closeJuroMenu,
    containerRef,
    juroMenuRef,
    tailRef,
    juroScreenPosRef,
    lastJuroPointerDownAtRef,
  });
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
        notifyStoryTutorialEvent("juro_move_or_pet");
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
    onArriveAtShop: handleOpenKokoDialogue,
    setWalkCommand,
    setActiveTray,
    setShowStatDetails,
    setIsChatOpen: noopSetChatOpen,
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
    setIsChatOpen: noopSetChatOpen,
    closeJuroMenu,
    prepareForCustomWalkRef,
    closeBuiltInLandmarkMenus,
    onOpenSeedShop: handleOpenFloraDialogue,
    onOpenCampfire: handleOpenCampfire,
    onOpenVisitor: handleOpenVisitorDialogue,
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
      setActiveNpcDialogue(null);
      landmarks.handleGroundClick(pt);
      notifyStoryTutorialEvent("juro_move_or_pet");
    },
    [cancelPendingFarmWalk, closeAllNpcAndCampfireMenus, landmarks]
  );

  const handleAnalogEngage = useCallback(() => {
    cancelPendingFarmWalk();
    closeAllNpcAndCampfireMenus();
    setActiveNpcDialogue(null);
    closeJuroMenu();
    setShowStatDetails(false);
    landmarks.prepareForCustomWalk();
    notifyStoryTutorialEvent("juro_move_or_pet");
  }, [cancelPendingFarmWalk, closeAllNpcAndCampfireMenus, closeJuroMenu, landmarks]);

  const handleActivateLandmarkPin = useCallback(
    (pinId: string, target: { x: number; z: number }) => {
      cancelPendingFarmWalk();
      closeAllNpcAndCampfireMenus();
      setActiveNpcDialogue(null);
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

  const handleTrampolineClickExclusive = useCallback(
    (kind?: "red" | "yellow") => {
      closeAllNpcAndCampfireMenus();
      landmarks.handleTrampolineClick(kind);
    },
    [closeAllNpcAndCampfireMenus, landmarks]
  );

  const handleFishingPierClickExclusive = useCallback(() => {
    closeAllNpcAndCampfireMenus();
    landmarks.handleFishingPierClick();
  }, [closeAllNpcAndCampfireMenus, landmarks]);

  const handleTriggerNearbyAction = useCallback(
    (target: NearbyInteractable) => {
      cancelPendingFarmWalk();
      closeAllNpcAndCampfireMenus();
      setActiveNpcDialogue(null);
      switch (target.kind) {
        case "shop":
          landmarks.handleOpenShopFromMap();
          break;
        case "seed_npc":
          handleStartSeedShop();
          break;
        case "campfire":
          handleStartCampfire();
          break;
        case "fishing_pier":
          landmarks.handleFishingPierClick();
          break;
        case "mine":
          landmarks.handleOpenMineFromMap();
          break;
        case "notice_board":
          handleStartNoticeBoard();
          break;
        case "pangsit_portal":
          handleStartPangsitPortal();
          break;
        case "farm_plot":
          if (typeof target.plotId === "number") {
            handleFarmPlotClick(target.plotId);
          }
          break;
        case "bed":
          landmarks.handleBedClick();
          break;
        case "bench":
          landmarks.handleBenchClick();
          break;
        case "trampoline":
          landmarks.handleTrampolineClick(target.trampolineKind ?? "red");
          break;
        case "visitor": {
          const visitor = VISITOR_CATALOG.find((v) => v.id === target.visitorId);
          if (visitor) {
            handleStartVisitorTrade(visitor);
          }
          break;
        }
      }
    },
    [
      cancelPendingFarmWalk,
      closeAllNpcAndCampfireMenus,
      landmarks,
      handleStartSeedShop,
      handleStartCampfire,
      handleStartNoticeBoard,
      handleStartPangsitPortal,
      handleFarmPlotClick,
      handleStartVisitorTrade,
    ]
  );

  const handleToggleStatDetails = useCallback(() => {
    setShowStatDetails((prev) => !prev);
  }, []);

  const handleCloseChatAndMenu = useCallback(() => {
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
    isChatOpen: false,
    isMenuOpen: juroMenu.open,
    isFishingOpen: landmarks.isFishingOpen,
    onCloseChatAndMenu: handleCloseChatAndMenu,
    onDismissBenchMenu: handleDismissBenchMenu,
    onWakePet: landmarks.handleToggleSleep,
  });

  const {
    speechBubble,
    hideSpeechBubble,
    showDirectSpeech,
    triggerInteractionSpeech,
  } = speech;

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
    juroMenu.open,
    closeJuroMenu,
  ]);

  const closeEmoteMenu = useCallback(() => {
    setEmoteMenu((prev) => (prev.open ? { ...prev, open: false } : prev));
  }, []);

  const openEmoteMenuAt = useCallback(
    (pos: { x: number; y: number }) => {
      closeJuroMenu();
      setActiveTray("none");
      setShowStatDetails(false);
      setEmoteMenu({ open: true, x: pos.x, y: pos.y });
    },
    [closeJuroMenu]
  );

  const handleSelectEmote = useCallback(
    (emoteId: EmoteId) => {
      triggerEmote(emoteId);
    },
    [triggerEmote]
  );

  const handleAcceptPairEmote = useCallback(() => {
    acceptPairEmoteInvite();
  }, [acceptPairEmoteInvite]);

  const dismissMenusOnDrag = useCallback(() => {
    closeBuiltInLandmarkMenus();
    closeAllNpcAndCampfireMenus();
    closeJuroMenu();
    closeEmoteMenu();
  }, [closeBuiltInLandmarkMenus, closeAllNpcAndCampfireMenus, closeJuroMenu, closeEmoteMenu]);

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
          setIsBackpackOpen(true);
          break;
      }
    },
    [landmarks, closeAllNpcAndCampfireMenus, closeJuroMenu]
  );

  const totalFoodStock = SHOP_FOODS.reduce((acc, f) => acc + (foodInventory[f.id] ?? 0), 0);
  const orbitEnabled =
    !isIntroActive &&
    !isDraggingPet &&
    !dragSystem.isDraggingTool &&
    !landmarks.isFishingOpen &&
    !isCampfireOpen;

  const fishingPovTarget = useMemo<PovTransitionTarget | null>(() => {
    if (!landmarks.isFishingOpen) return null;
    const cg = useCaregiverStore.getState();
    const myId = cg.myProfile?.id ?? "";
    const partnerId = cg.partnerProfile?.id ?? partnerPet?.ownerCaregiverId;
    const pierSlot = getFishingPierTarget(Boolean(activeRoomCode), myId, partnerId);
    // Pier faces North-East (+0.707, -0.707) toward the river bobber
    return {
      kind: "fishing",
      lookAtX: pierSlot.x + 3.1,
      lookAtY: -0.15,
      lookAtZ: pierSlot.z - 3.1,
    };
  }, [activeRoomCode, landmarks.isFishingOpen, partnerPet?.ownerCaregiverId]);

  const activePovTransition: PovTransitionTarget | null =
    landmarks.povTransition ??
    (fishingPovTarget ??
      (isCampfireOpen
        ? {
            kind: "campfire",
            lookAtX: JURO_CAMPFIRE_POS.x,
            lookAtY: groundHeightAt(JURO_CAMPFIRE_POS.x, JURO_CAMPFIRE_POS.z) + 0.65,
            lookAtZ: JURO_CAMPFIRE_POS.z,
          }
        : activeNpcDialogue === "flora"
      ? {
          kind: "npc_chat",
          lookAtX: JURO_SEED_NPC_POS.x,
          lookAtY: groundHeightAt(JURO_SEED_NPC_POS.x, JURO_SEED_NPC_POS.z) + 1.8,
          lookAtZ: JURO_SEED_NPC_POS.z,
        }
      : activeNpcDialogue === "koko"
      ? {
          kind: "npc_chat",
          lookAtX: 14.77,
          lookAtY: groundHeightAt(14.2, 1.7) + 1.8,
          lookAtZ: -0.3,
        }
      : activeNpcDialogue === "lantern-fox"
      ? {
          kind: "npc_chat",
          lookAtX: JURO_VISITOR_FOX_POS.x,
          lookAtY: groundHeightAt(JURO_VISITOR_FOX_POS.x, JURO_VISITOR_FOX_POS.z) + 1.4,
          lookAtZ: JURO_VISITOR_FOX_POS.z,
        }
      : activeNpcDialogue === "season-traveler"
      ? {
          kind: "npc_chat",
          lookAtX: JURO_VISITOR_TRAVELER_POS.x,
          lookAtY:
            groundHeightAt(JURO_VISITOR_TRAVELER_POS.x, JURO_VISITOR_TRAVELER_POS.z) + 1.7,
          lookAtZ: JURO_VISITOR_TRAVELER_POS.z,
        }
      : null));
  const isScenePaused =
    isPaused ||
    isTabHidden ||
    isBackpackOpen ||
    isSeedShopOpen ||
    activeVisitor !== null;
  const isSeedNpcLabelHidden =
    landmarks.isFishingOpen ||
    isBackpackOpen ||
    isCampfireOpen ||
    isSeedShopOpen ||
    activeNpcDialogue !== null ||
    activeVisitor !== null;
  const hasPersistentStage = useHasPersistentWebGLStage();

  // Desktop right-click anywhere on the 3D world canvas opens the Emote picker at cursor
  useEffect(() => {
    if (
      isScenePaused ||
      isIntroActive ||
      isValleyTourActive ||
      landmarks.isFishingOpen ||
      activeNpcDialogue !== null
    ) {
      return;
    }
    const onWindowContextMenu = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const tag = target.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      const isCanvas = tag === "CANVAS";
      const isInsideViewport = Boolean(containerRef.current?.contains(target));
      if (!isCanvas && !isInsideViewport) return;
      e.preventDefault();
      soundEffects.playPop();
      openEmoteMenuAt({ x: e.clientX, y: e.clientY });
    };
    window.addEventListener("contextmenu", onWindowContextMenu);
    return () => window.removeEventListener("contextmenu", onWindowContextMenu);
  }, [
    isScenePaused,
    isIntroActive,
    isValleyTourActive,
    landmarks.isFishingOpen,
    activeNpcDialogue,
    openEmoteMenuAt,
  ]);

  const activeStoryStep = isValleyTourActive ? getStoryTutorialStep(valleyTourStep) : null;

  const handleStartNoticeBoardWithStory = useCallback(() => {
    notifyStoryTutorialEvent("open_notice_board");
    handleStartNoticeBoard();
  }, [handleStartNoticeBoard]);

  const { visibleForageSpots, handleSelectForageSpot } = useCozyValleyHabits({
    isPaused: isScenePaused,
    isIntroActive,
    isSittingOnBench: landmarks.isSittingOnBench,
    isRaining,
    isNight: activeTheme.isNight,
    level,
    juroWorldPosRef,
    setWalkCommand,
    showDirectSpeech,
  });

  const handleNavigateToStoryStep = useCallback(() => {
    if (!activeStoryStep) return;
    switch (activeStoryStep.navigateKind) {
      case "flora":
        handleStartSeedShop();
        break;
      case "farm": {
        const target = resolveStoryStepTarget(activeStoryStep);
        if (target) {
          handleNavigateFromMap({ x: target.x, z: target.z + 1.5 });
        }
        break;
      }
      case "koko":
        handleOpenShopExclusive();
        break;
      case "active_visitor": {
        const target = resolveStoryStepTarget(activeStoryStep);
        const visitor = target?.visitorId
          ? VISITOR_CATALOG.find((v) => v.id === target.visitorId)
          : undefined;
        if (visitor) {
          handleVisitorClick(visitor);
        }
        break;
      }
      case "notice_board":
        handleStartNoticeBoardWithStory();
        break;
      default:
        break;
    }
  }, [
    activeStoryStep,
    handleStartSeedShop,
    handleNavigateFromMap,
    handleOpenShopExclusive,
    handleVisitorClick,
    handleStartNoticeBoardWithStory,
  ]);

  const handleFocusJuroCamera = useCallback(() => {
    const controls = controlsRef.current;
    const pos = juroWorldPosRef.current;
    if (!controls || !pos) return;
    controls.target.set(pos.x, pos.y + 0.35, pos.z);
    controls.update();
    soundEffects.playPop();
    triggerHaptic("tap");
  }, []);

  return (
    <div
      ref={containerRef}
      style={hasPersistentStage ? undefined : { background: activePalette.sky }}
      className={`relative flex-1 min-h-0 w-full overflow-hidden select-none touch-none transition-all duration-700 ${
        hasPersistentStage ? "pointer-events-none" : ""
      } ${isDraggingPet ? "cursor-grabbing" : "cursor-default"}`}
    >
      {!isIntroActive && (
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
          onFocusJuro={handleFocusJuroCamera}
          onOpenTray={handleMenuAction}
          isScenePaused={isScenePaused}
          isFishingOpen={landmarks.isFishingOpen}
          isActionTrayOpen={activeTray !== "none"}
          isNpcDialogueOpen={activeNpcDialogue !== null || selectedFarmPlotId !== null}
          isSittingOnBench={landmarks.isSittingOnBench}
          isBouncingOnTrampoline={landmarks.isBouncingOnTrampoline}
          onTriggerNearbyAction={handleTriggerNearbyAction}
          onAnalogEngage={handleAnalogEngage}
          juroWorldPosRef={juroWorldPosRef}
          juroYawRef={juroYawRef}
          onNavigateToPoint={handleNavigateFromMap}
          onActivateLandmarkPin={handleActivateLandmarkPin}
          openJournal={openJournalPreview}
          openMemoryBook={() => setIsMemoryBookOpen(true)}
          pendingQuestsCount={pendingQuestsCount}
          partnerPet={partnerPet}
          storyHighlight={activeStoryStep?.hudHighlight ?? null}
        />
      )}

      <SceneErrorBoundary onRecover={handleAdaptiveDowngrade}>
        <Suspense fallback={null}>
          <SceneCanvas
          graphicsProfile={graphicsProfile}
          isPaused={isScenePaused}
          isIntroPlaying={isIntroActive}
          onIntroComplete={handleFinishIntro}
          isValleyTourActive={isValleyTourActive}
          valleyTourStep={valleyTourStep}
          povTransition={activePovTransition}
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
          onOpenNoticeBoard={handleStartNoticeBoardWithStory}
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
          activeTrampolineKind={landmarks.activeTrampolineKind}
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
          activeNpcDialogue={activeNpcDialogue}
          onOpenShopFromNpcDialogue={handleOpenShopFromNpcDialogue}
          onCloseNpcDialogue={handleCloseNpcDialogue}
          onDraggingPetChange={handleDraggingPetChange}
          onPetClick={handlePetClick}
          onPetPointerDown={handlePetPointerDown}
          onPetLongPress={openEmoteMenuAt}
          forageSpots={visibleForageSpots}
          onSelectForageSpot={handleSelectForageSpot}
            onWorldReady={handleWorldReady}
          />
        </Suspense>
      </SceneErrorBoundary>

      {!isWorldReady && !isScenePaused && <WorldLoadingOverlay />}

      {isIntroActive ? (
        <IntroOverlayHUD onSkip={handleFinishIntro} />
      ) : (
        <>
          {isValleyTourActive && (
            <StoryQuestTrackerHUD
              stepIndex={valleyTourStep}
              onNavigateToStep={handleNavigateToStoryStep}
              onSkip={handleFinishTour}
            />
          )}

          <DraggedItemGhost
            dragVisual={dragSystem.dragVisual}
            ghostRef={ghostRef}
            juroScreenPosRef={juroScreenPosRef}
          />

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
                setIsBackpackOpen(false);
                setActiveTray((prev) => (prev === tray ? "none" : tray));
              }}
              onToggleSleep={landmarks.handleToggleSleep}
              onToggleBackpack={() => {
                setActiveTray("none");
                setIsBackpackOpen((prev) => !prev);
              }}
              isBackpackOpen={isBackpackOpen}
              currentState={currentState}
              hunger={hunger}
              energy={energy}
              happiness={happiness}
              cleanliness={cleanliness}
              totalFoodStock={totalFoodStock}
            />
          )}

          {/* Obrolan Transparan Gaya Roblox (Kiri Atas di Bawah Bar Stat, Buka/Tutup) */}
          <RobloxChatOverlay
            visible={
              !landmarks.isFishingOpen &&
              !isBackpackOpen &&
              !isMemoryBookOpen &&
              !isSeedShopOpen &&
              !isCampfireOpen &&
              activeNpcDialogue === null &&
              activeVisitor === null &&
              !isValleyTourActive
            }
            defaultOpen={false}
            sceneLabel="Lembah Juro"
            onJuroReply={showDirectSpeech}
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
              activeNpcDialogue === null &&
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

          <EmotePickerOverlay
            open={emoteMenu.open}
            anchorPos={{ x: emoteMenu.x, y: emoteMenu.y }}
            isPaired={Boolean(activeRoomCode)}
            isPartnerOnline={Boolean(partnerPet?.isOnline)}
            activeEmoteId={localEmote?.id ?? null}
            onSelectEmote={handleSelectEmote}
            onClose={closeEmoteMenu}
          />

          {isMemoryBookOpen && (
            <ValleyMemoryBookModal onClose={() => setIsMemoryBookOpen(false)} />
          )}

          <PairEmoteInviteToast
            invite={incomingPairInvite}
            onAccept={handleAcceptPairEmote}
            onDismiss={dismissPairEmoteInvite}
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
            actionMenuStyle={actionMenuStyle}
            hasRegisteredName={hasRegisteredName}
            isSeedShopOpen={isSeedShopOpen}
            onCloseSeedShop={handleCloseSeedShop}
            isCampfireOpen={isCampfireOpen}
            onCloseCampfire={handleCloseCampfire}
            activeVisitor={activeVisitor}
            visitorInitialTab={visitorInitialTab}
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
