import React, { Suspense, lazy, useRef, useState, useEffect, useCallback, useMemo } from "react";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import type {
  JuroScreenTarget,
  BathLiveState,
  WalkCommand,
} from "../../features/character/JuroModel";
import { ItemIllustration } from "../items/ItemIllustration";
import { useShallow } from "zustand/react/shallow";
import { usePetStore } from "../../stores/petStore";
import { useGameStore } from "../../stores/gameStore";
import { useUIStore } from "../../stores/uiStore";
import { useCaregiverStore } from "../../stores/caregiverStore";
import { CaregiverOnboardingModal } from "../caregiver/CaregiverOnboardingModal";
import { SHOP_FOODS } from "../../data/economyCatalog";
import { soundEffects } from "../../engine/audio/soundEffects";
import { RpgQuestScrollIcon } from "../ui/JuroRpgIcons";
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
import { StatBars } from "./viewport/StatBars";
import { MiniMap } from "./viewport/MiniMap";
import { ActionTray } from "./viewport/ActionTray";
import { ActionDock } from "./viewport/ActionDock";
const JuroChatModal = lazy(() =>
  import("./viewport/JuroChatModal").then((m) => ({ default: m.JuroChatModal }))
);
import { SoloDockChatBar } from "./viewport/SoloDockChatBar";
import { PairingChatOverlay } from "./viewport/PairingChatOverlay";
import { JuroContextMenu } from "./viewport/JuroContextMenu";
import { JuroSpeechBubble } from "./viewport/JuroSpeechBubble";
import { FloatingFeedbackLayer } from "./viewport/FloatingFeedbackLayer";
import { useFloatingFeedbackStore } from "../../stores/floatingFeedbackStore";
import { SceneCanvas } from "./viewport/SceneCanvas";
import { SceneErrorBoundary } from "./viewport/SceneErrorBoundary";
const FishingModal = lazy(() =>
  import("../fishing/FishingModal").then((m) => ({ default: m.FishingModal }))
);
const BackpackModal = lazy(() =>
  import("../inventory/BackpackModal").then((m) => ({ default: m.BackpackModal }))
);
const SeedShopModal = lazy(() =>
  import("../farm/SeedShopModal").then((m) => ({ default: m.SeedShopModal }))
);
const CampfireCookingModal = lazy(() =>
  import("../cooking/CampfireCookingModal").then((m) => ({
    default: m.CampfireCookingModal,
  }))
);
const VisitorTradeModal = lazy(() =>
  import("../visitors/VisitorTradeModal").then((m) => ({
    default: m.VisitorTradeModal,
  }))
);
import {
  VISITOR_CATALOG,
  type VisitorId,
  type VisitorSpec,
} from "../../data/visitorCatalog";
import {
  JURO_CAMPFIRE_POS,
  JURO_SEED_NPC_ENTRY_POS,
  getFarmPlotWorldPos,
} from "../../engine/world/mapTerrain";
import { IntroOverlayHUD } from "./viewport/IntroOverlayHUD";
import { ValleyTourHUD } from "./viewport/ValleyTourHUD";
import { usePetSpeech } from "./viewport/usePetSpeech";
import { usePetItemDrag } from "./viewport/usePetItemDrag";
import { useLandmarkInteractions } from "./viewport/useLandmarkInteractions";
import {
  getEffectiveWeatherPalette,
  getDraggedIllustrationId,
  type ActiveTray,
} from "./viewport/viewportConstants";

export interface PetViewportProps {
  isPaused?: boolean;
}

export const PetViewport: React.FC<PetViewportProps> = ({ isPaused = false }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const ghostRef = useRef<HTMLDivElement>(null);
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const isCameraDraggingRef = useRef(false);
  const cameraDragEndTimeRef = useRef(0);
  const isUserOrbitGestureRef = useRef(false);
  const didOrbitMoveRef = useRef(false);
  const orbitStartCamDistRef = useRef(0);
  const pointerGestureRef = useRef<{
    x: number;
    y: number;
    maxDist: number;
    isTouch: boolean;
    dragged: boolean;
  } | null>(null);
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
  const cameraResetNonce = useUIStore((s) => s.cameraResetNonce);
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
  const [isCampfireMenuOpen, setIsCampfireMenuOpen] = useState(false);
  const [isSeedNpcMenuOpen, setIsSeedNpcMenuOpen] = useState(false);
  const [openVisitorMenuId, setOpenVisitorMenuId] = useState<VisitorId | null>(null);
  const [selectedFarmPlotId, setSelectedFarmPlotId] = useState<number | null>(null);
  const farmArrivalTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (farmArrivalTimerRef.current !== null) {
        window.clearInterval(farmArrivalTimerRef.current);
      }
    };
  }, []);

  const [juroMenu, setJuroMenu] = useState<{
    open: boolean;
    x: number;
    y: number;
    isNearTop: boolean;
  }>({ open: false, x: 0, y: 0, isNearTop: false });
  const juroMenuRef = useRef<HTMLDivElement>(null);
  const tailRef = useRef<HTMLDivElement>(null);
  const [walkCommand, setWalkCommand] = useState<WalkCommand | null>(null);
  const lastOutsideDismissedMenuRef = useRef<{ id: string; at: number } | null>(null);

  const closeAllNpcAndCampfireMenus = useCallback(() => {
    setIsCampfireMenuOpen(false);
    setIsSeedNpcMenuOpen(false);
    setOpenVisitorMenuId(null);
  }, []);

  const cancelPendingFarmWalk = useCallback(() => {
    if (farmArrivalTimerRef.current !== null) {
      window.clearInterval(farmArrivalTimerRef.current);
      farmArrivalTimerRef.current = null;
    }
    setSelectedFarmPlotId(null);
  }, []);

  const handleCloseFarmPlotMenu = useCallback(() => {
    cancelPendingFarmWalk();
  }, [cancelPendingFarmWalk]);

  const walkJuroThenOpen = useCallback(
    (
      targetX: number,
      targetZ: number,
      arriveRadius: number,
      onArrive: () => void
    ) => {
      if (isFishingOpenRef.current) return;
      setActiveTray("none");
      setIsChatOpen(false);
      setJuroMenu((prev) => ({ ...prev, open: false }));
      setSelectedFarmPlotId(null);
      closeAllNpcAndCampfireMenus();

      if (usePetStore.getState().currentState === "sleep") {
        usePetStore.getState().wakeUp();
        soundEffects.playWakeUp();
        wakeCooldownUntilRef.current = Date.now() + 180_000;
        isHeadingToBedRef.current = false;
      }

      if (farmArrivalTimerRef.current !== null) {
        window.clearInterval(farmArrivalTimerRef.current);
        farmArrivalTimerRef.current = null;
      }

      const curNow = juroWorldPosRef.current;
      if (Math.hypot(curNow.x - targetX, curNow.z - targetZ) <= arriveRadius) {
        onArrive();
        soundEffects.playPop();
        return;
      }

      setWalkCommand({ x: targetX, z: targetZ, nonce: Date.now() });
      soundEffects.playClick();

      const startedAt = Date.now();
      let lastX = curNow.x;
      let lastZ = curNow.z;
      let lastProgressAt = startedAt;

      farmArrivalTimerRef.current = window.setInterval(() => {
        const cur = juroWorldPosRef.current;
        const dist = Math.hypot(cur.x - targetX, cur.z - targetZ);
        if (Math.hypot(cur.x - lastX, cur.z - lastZ) > 0.06) {
          lastX = cur.x;
          lastZ = cur.z;
          lastProgressAt = Date.now();
        }
        const isStalled = Date.now() - lastProgressAt > 1600;
        const isTimedOut = Date.now() - startedAt > 15000;
        if (dist <= arriveRadius || isStalled || isTimedOut) {
          if (farmArrivalTimerRef.current !== null) {
            window.clearInterval(farmArrivalTimerRef.current);
            farmArrivalTimerRef.current = null;
          }
          onArrive();
          soundEffects.playPop();
        }
      }, 120);
    },
    [closeAllNpcAndCampfireMenus]
  );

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
    setJuroMenu((prev) => ({ ...prev, open: false }));
  }, []);

  const handlePetPointerDown = useCallback(() => {
    lastJuroPointerDownAtRef.current = Date.now();
  }, []);

  const handlePetClick = useCallback(
    (screenPos?: { x: number; y: number }, tapCount = 1) => {
      if (isFishingOpenRef.current) {
        return;
      }
      if (isCameraDraggingRef.current || Date.now() - cameraDragEndTimeRef.current < 160) {
        return;
      }
      cancelPendingFarmWalk();
      closeAllNpcAndCampfireMenus();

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
    [actionMenuStyle, juroMenu.open, closeJuroMenu, cancelPendingFarmWalk, closeAllNpcAndCampfireMenus]
  );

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
    onCancelCustomWalk: cancelPendingFarmWalk,
    setWalkCommand,
    setActiveTray,
    setShowStatDetails,
    setIsChatOpen,
    closeJuroMenu,
  });

  const walkJuroThenPrepare = useCallback(
    (
      targetX: number,
      targetZ: number,
      arriveRadius: number,
      onArrive: () => void
    ) => {
      landmarks.prepareForCustomWalk();
      walkJuroThenOpen(targetX, targetZ, arriveRadius, onArrive);
    },
    [landmarks, walkJuroThenOpen]
  );

  const handleFarmPlotClick = useCallback(
    (plotId: number) => {
      closeAllNpcAndCampfireMenus();
      const plotPos = getFarmPlotWorldPos(plotId);
      walkJuroThenPrepare(plotPos.x, plotPos.z, 2.1, () => {
        setSelectedFarmPlotId(plotId);
      });
    },
    [walkJuroThenPrepare, closeAllNpcAndCampfireMenus]
  );

  const handleStartSeedShop = useCallback(() => {
    setIsSeedNpcMenuOpen(false);
    useGameStore.getState().addLog("interaction", "Juro berjalan menuju Kios Bibi Flora.");
    walkJuroThenPrepare(JURO_SEED_NPC_ENTRY_POS.x, JURO_SEED_NPC_ENTRY_POS.z, 2.2, () => {
      setIsSeedShopOpen(true);
    });
  }, [walkJuroThenPrepare]);

  const handleStartCampfire = useCallback(() => {
    setIsCampfireMenuOpen(false);
    useGameStore.getState().addLog("interaction", "Juro berjalan menuju Api Unggun untuk memasak.");
    walkJuroThenPrepare(JURO_CAMPFIRE_POS.x + 2.2, JURO_CAMPFIRE_POS.z, 2.1, () => {
      setIsCampfireOpen(true);
    });
  }, [walkJuroThenPrepare]);

  const handleStartVisitorTrade = useCallback(
    (visitor: VisitorSpec) => {
      setOpenVisitorMenuId(null);
      useGameStore.getState().addLog("interaction", `Juro berjalan menemui ${visitor.name}.`);
      const standX = visitor.position.x + Math.sin(visitor.rotationY) * 1.65;
      const standZ = visitor.position.z + Math.cos(visitor.rotationY) * 1.65;
      walkJuroThenPrepare(standX, standZ, 2.0, () => setActiveVisitor(visitor));
    },
    [walkJuroThenPrepare]
  );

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

  const handleCampfireClick = useCallback(() => {
    if (isFishingOpenRef.current) return;
    setShowStatDetails(false);
    setActiveTray("none");
    setIsChatOpen(false);
    closeJuroMenu();
    setSelectedFarmPlotId(null);
    landmarks.setIsBenchMenuOpen(false);
    landmarks.setIsTrampolineMenuOpen(false);
    landmarks.setIsPierMenuOpen(false);
    setIsSeedNpcMenuOpen(false);
    setOpenVisitorMenuId(null);

    const dismissed = lastOutsideDismissedMenuRef.current;
    if (dismissed && dismissed.id === "campfire" && Date.now() - dismissed.at < 350) {
      lastOutsideDismissedMenuRef.current = null;
      soundEffects.playDismiss();
      setIsCampfireMenuOpen(false);
      return;
    }

    setIsCampfireMenuOpen((prev) => {
      if (prev) {
        soundEffects.playDismiss();
        return false;
      }
      soundEffects.playPop();
      return true;
    });
  }, [closeJuroMenu, landmarks]);

  const handleSeedNpcClick = useCallback(() => {
    if (isFishingOpenRef.current) return;
    setShowStatDetails(false);
    setActiveTray("none");
    setIsChatOpen(false);
    closeJuroMenu();
    setSelectedFarmPlotId(null);
    landmarks.setIsBenchMenuOpen(false);
    landmarks.setIsTrampolineMenuOpen(false);
    landmarks.setIsPierMenuOpen(false);
    setIsCampfireMenuOpen(false);
    setOpenVisitorMenuId(null);

    const dismissed = lastOutsideDismissedMenuRef.current;
    if (dismissed && dismissed.id === "bibi-flora" && Date.now() - dismissed.at < 350) {
      lastOutsideDismissedMenuRef.current = null;
      soundEffects.playDismiss();
      setIsSeedNpcMenuOpen(false);
      return;
    }

    setIsSeedNpcMenuOpen((prev) => {
      if (prev) {
        soundEffects.playDismiss();
        return false;
      }
      soundEffects.playPop();
      return true;
    });
  }, [closeJuroMenu, landmarks]);

  const handleVisitorClick = useCallback(
    (visitor: VisitorSpec) => {
      if (isFishingOpenRef.current) return;
      setShowStatDetails(false);
      setActiveTray("none");
      setIsChatOpen(false);
      closeJuroMenu();
      setSelectedFarmPlotId(null);
      landmarks.setIsBenchMenuOpen(false);
      landmarks.setIsTrampolineMenuOpen(false);
      landmarks.setIsPierMenuOpen(false);
      setIsCampfireMenuOpen(false);
      setIsSeedNpcMenuOpen(false);

      const dismissed = lastOutsideDismissedMenuRef.current;
      if (dismissed && dismissed.id === visitor.id && Date.now() - dismissed.at < 350) {
        lastOutsideDismissedMenuRef.current = null;
        soundEffects.playDismiss();
        setOpenVisitorMenuId(null);
        return;
      }

      setOpenVisitorMenuId((prev) => {
        if (prev === visitor.id) {
          soundEffects.playDismiss();
          return null;
        }
        soundEffects.playPop();
        return visitor.id;
      });
    },
    [closeJuroMenu, landmarks]
  );

  const handleCloseCampfireMenu = useCallback(() => {
    soundEffects.playDismiss();
    setIsCampfireMenuOpen(false);
  }, []);

  const handleCloseSeedNpcMenu = useCallback(() => {
    soundEffects.playDismiss();
    setIsSeedNpcMenuOpen(false);
  }, []);

  const handleCloseVisitorMenu = useCallback(() => {
    soundEffects.playDismiss();
    setOpenVisitorMenuId(null);
  }, []);

  // Dismiss NPC & campfire contextual menus when tapping outside
  useEffect(() => {
    const activeMenuId = isCampfireMenuOpen
      ? "campfire"
      : isSeedNpcMenuOpen
      ? "bibi-flora"
      : openVisitorMenuId;
    if (!activeMenuId) {
      return;
    }
    const onWindowPointer = (e: Event) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest?.("[data-landmark-menu]")) return;
      lastOutsideDismissedMenuRef.current = { id: activeMenuId, at: Date.now() };
      closeAllNpcAndCampfireMenus();
    };
    const timer = setTimeout(() => {
      window.addEventListener("pointerdown", onWindowPointer);
    }, 80);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pointerdown", onWindowPointer);
    };
  }, [isCampfireMenuOpen, isSeedNpcMenuOpen, openVisitorMenuId, closeAllNpcAndCampfireMenus]);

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

  const handleSendDirectMessage = useCallback(
    async (msg: string) => {
      const trimmed = msg.trim();
      if (!trimmed) return;
      if (!isPaired) {
        await speech.replyToUserMessage(trimmed);
        return;
      }

      const roomAtSend = activeRoomCode;
      await useCaregiverStore.getState().recordAction("message", trimmed);
      const reply = await speech.replyToUserMessage(trimmed);
      if (reply && roomAtSend && useCaregiverStore.getState().activeRoomCode === roomAtSend) {
        await useCaregiverStore
          .getState()
          .recordAction("message", reply, undefined, `pet_reply:${name}`);
      }
    },
    [isPaired, activeRoomCode, name, speech]
  );
  useEffect(() => {
    hideSpeechRef.current = speech.hideSpeechBubble;
    isFishingOpenRef.current = landmarks.isFishingOpen;
  }, [speech.hideSpeechBubble, landmarks.isFishingOpen]);

  // Clear any existing speech bubble when entering fishing or opening backpack
  useEffect(() => {
    if (landmarks.isFishingOpen || isBackpackOpen) {
      speech.hideSpeechBubble();
    }
  }, [landmarks.isFishingOpen, isBackpackOpen, speech]);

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
    triggerInteractionSpeech: speech.triggerInteractionSpeech,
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
      !speech.speechBubble.visible &&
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
        speech.hideSpeechBubble();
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
    speech,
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

  // Pointer drag vs tap tracking for camera orbit
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const onDown = (e: PointerEvent) => {
      pointerGestureRef.current = {
        x: e.clientX,
        y: e.clientY,
        maxDist: 0,
        isTouch: e.pointerType === "touch",
        dragged: false,
      };
      isCameraDraggingRef.current = false;
    };

    const onMove = (e: PointerEvent) => {
      const g = pointerGestureRef.current;
      if (!g) return;
      const dist = Math.hypot(e.clientX - g.x, e.clientY - g.y);
      if (dist > g.maxDist) g.maxDist = dist;
      const threshold = g.isTouch ? 22 : 12;
      if (!g.dragged && g.maxDist > threshold) {
        g.dragged = true;
        didOrbitMoveRef.current = true;
        isCameraDraggingRef.current = true;
        cameraDragEndTimeRef.current = Date.now();
        landmarks.setIsBenchMenuOpen(false);
        landmarks.setIsTrampolineMenuOpen(false);
        landmarks.setIsPierMenuOpen(false);
        closeAllNpcAndCampfireMenus();
        closeJuroMenu();
      }
    };

    const onUp = () => {
      if (pointerGestureRef.current?.dragged || didOrbitMoveRef.current) {
        cameraDragEndTimeRef.current = Date.now();
      }
      pointerGestureRef.current = null;
      isCameraDraggingRef.current = false;
    };

    el.addEventListener("pointerdown", onDown, { capture: true, passive: true });
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerup", onUp, { passive: true });
    window.addEventListener("pointercancel", onUp, { passive: true });

    return () => {
      el.removeEventListener("pointerdown", onDown, { capture: true });
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [closeJuroMenu, closeAllNpcAndCampfireMenus, landmarks]);

  const handleOrbitStart = useCallback(() => {
    const controls = controlsRef.current;
    isUserOrbitGestureRef.current = true;
    didOrbitMoveRef.current = false;
    if (controls && controls.object && controls.target) {
      orbitStartCamDistRef.current = controls.object.position.distanceTo(controls.target);
    }
  }, []);

  const handleOrbitChange = useCallback(() => {
    if (!isUserOrbitGestureRef.current) return;
    const controls = controlsRef.current;
    if (!controls || !controls.object || !controls.target) return;

    const currDist = controls.object.position.distanceTo(controls.target);
    const zoomChanged = Math.abs(currDist - orbitStartCamDistRef.current) > 0.45;
    const pointerDragged = pointerGestureRef.current?.dragged ?? false;

    if (pointerDragged || zoomChanged) {
      didOrbitMoveRef.current = true;
      isCameraDraggingRef.current = true;
      cameraDragEndTimeRef.current = Date.now();
      landmarks.setIsBenchMenuOpen(false);
      landmarks.setIsTrampolineMenuOpen(false);
      landmarks.setIsPierMenuOpen(false);
      closeAllNpcAndCampfireMenus();
      closeJuroMenu();
    }
  }, [closeJuroMenu, closeAllNpcAndCampfireMenus, landmarks]);

  const handleOrbitEnd = useCallback(() => {
    if (didOrbitMoveRef.current) {
      cameraDragEndTimeRef.current = Date.now();
    }
    isUserOrbitGestureRef.current = false;
    isCameraDraggingRef.current = false;
    didOrbitMoveRef.current = false;
  }, []);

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

  // Sinkronkan kebutuhan Juro terhadap waktu nyata setiap 30 detik (makan 3x, mandi 2x, tidur 1x siang & cepat malam)
  useEffect(() => {
    recalculateFromTimestamp();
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

  useEffect(() => {
    if (cameraResetNonce === 0) return;
    controlsRef.current?.reset();
  }, [cameraResetNonce]);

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
  const orbitEnabled = !isIntroActive && !isDraggingPet && !dragSystem.isDraggingTool;
  const isScenePaused =
    isPaused ||
    isTabHidden ||
    isBackpackOpen ||
    isSeedShopOpen ||
    isCampfireOpen ||
    isChatOpen ||
    activeVisitor !== null;

  return (
    <div
      ref={containerRef}
      style={{ background: activePalette.sky }}
      className={`relative flex-1 min-h-0 w-full overflow-hidden select-none touch-none transition-all duration-700 ${
        isDraggingPet ? "cursor-grabbing" : "cursor-default"
      }`}
    >
      {!isIntroActive && !isValleyTourActive && (
        <>
          <StatBars
            name={name}
            level={level}
            hunger={hunger}
            energy={energy}
            happiness={happiness}
            cleanliness={cleanliness}
            affection={affection}
            currentState={currentState}
            showStatDetails={showStatDetails}
            onToggleStatDetails={() => setShowStatDetails((prev) => !prev)}
            onOpenTray={handleMenuAction}
          />

          {/* Top-Right HUD Instrument Column (MiniMap + Jurnal + Partner) */}
          <div className="absolute top-2.5 sm:top-3 right-2.5 sm:right-3 z-30 pointer-events-auto flex flex-col items-end gap-2">
            <MiniMap
              playerX={0}
              playerZ={0}
              isPaused={isScenePaused}
              juroWorldPosRef={juroWorldPosRef}
              juroYawRef={juroYawRef}
            />

            <button
              type="button"
              onClick={openJournal}
              className="console-btn-bevel w-full flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-[4px] bg-[#FDFBF7] dark:bg-[#121216] border-2 border-charcoal dark:border-[#232328] shadow-[0_2px_0_#18181B] text-charcoal dark:text-neutral-100 hover:border-juro-orange cursor-pointer transition-colors"
              title="Buka Misi Harian Lembah"
              aria-label="Buka Misi Harian"
            >
              <RpgQuestScrollIcon size={16} />
              <span className="font-sans text-[10px] font-bold uppercase text-charcoal dark:text-white">
                Misi
              </span>
              {pendingQuestsCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-[2px] bg-juro-orange text-white font-mono-hud text-[10px] font-bold leading-none">
                  {pendingQuestsCount}
                </span>
              )}
            </button>

            {partnerPet && (
              <div className="w-full flex items-center justify-center gap-1.5 px-2 py-1 rounded-[4px] bg-[#FDFBF7] dark:bg-[#121216] border-2 border-charcoal dark:border-[#232328] shadow-[0_2px_0_#18181B]">
                <span
                  className={`w-2 h-2 rounded-[1px] border border-charcoal shrink-0 ${
                    partnerPet.isOnline ? "bg-emerald-500" : "bg-neutral-400"
                  }`}
                />
                <span className="font-mono-hud text-[10px] font-bold text-charcoal dark:text-neutral-200 truncate">
                  {partnerPet.name} · Lv.{partnerPet.level}
                </span>
              </div>
            )}
          </div>
        </>
      )}

      <SceneErrorBoundary>
        <SceneCanvas
          graphicsProfile={graphicsProfile}
          isPaused={isScenePaused}
          isIntroPlaying={isIntroActive}
          onIntroComplete={handleFinishIntro}
          isValleyTourActive={isValleyTourActive}
          valleyTourStep={valleyTourStep}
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
          onOpenShop={landmarks.handleOpenShopFromMap}
          onOpenMine={landmarks.handleOpenMineFromMap}
          isCampfireMenuOpen={isCampfireMenuOpen}
          onOpenCampfire={handleCampfireClick}
          onStartCampfire={handleStartCampfire}
          onCloseCampfireMenu={handleCloseCampfireMenu}
          onSelectVisitor={handleVisitorClick}
          openVisitorMenuId={openVisitorMenuId}
          onStartVisitorTrade={handleStartVisitorTrade}
          onCloseVisitorMenu={handleCloseVisitorMenu}
          onBedClick={landmarks.handleBedClick}
          onBedArrival={landmarks.handleBedArrival}
          isBenchMenuOpen={landmarks.isBenchMenuOpen}
          onBenchClick={() => {
            closeAllNpcAndCampfireMenus();
            landmarks.handleBenchClick();
          }}
          onSitOnBench={landmarks.handleSitOnBench}
          onStandFromBench={landmarks.handleStandFromBench}
          onCloseBenchMenu={handleDismissBenchMenu}
          onBenchArrival={landmarks.handleBenchArrival}
          isSittingOnBench={landmarks.isSittingOnBench}
          isTrampolineMenuOpen={landmarks.isTrampolineMenuOpen}
          onTrampolineClick={() => {
            closeAllNpcAndCampfireMenus();
            landmarks.handleTrampolineClick();
          }}
          onStartBounce={landmarks.handleStartBounce}
          onStopBounce={landmarks.handleStopBounce}
          onCloseTrampolineMenu={handleCloseTrampolineMenu}
          onTrampolineArrival={landmarks.handleTrampolineArrival}
          isBouncingOnTrampoline={landmarks.isBouncingOnTrampoline}
          isPierMenuOpen={landmarks.isPierMenuOpen}
          onFishingPierClick={() => {
            closeAllNpcAndCampfireMenus();
            landmarks.handleFishingPierClick();
          }}
          onStartFishing={landmarks.handleStartFishing}
          onClosePierMenu={handleClosePierMenu}
          onFishingPierArrival={landmarks.handleFishingPierArrival}
          isFishingOnPier={landmarks.isFishingOpen}
          onGroundClick={(pt) => {
            cancelPendingFarmWalk();
            closeAllNpcAndCampfireMenus();
            landmarks.handleGroundClick(pt);
          }}
          selectedFarmPlotId={selectedFarmPlotId}
          onFarmPlotClick={handleFarmPlotClick}
          onCloseFarmPlotMenu={handleCloseFarmPlotMenu}
          onSeedNpcClick={handleSeedNpcClick}
          isSeedNpcMenuOpen={isSeedNpcMenuOpen}
          onStartSeedShop={handleStartSeedShop}
          onCloseSeedNpcMenu={handleCloseSeedNpcMenu}
          onDraggingPetChange={handleDraggingPetChange}
          onPetClick={handlePetClick}
          onPetPointerDown={handlePetPointerDown}
        />
      </SceneErrorBoundary>

      {isIntroActive ? (
        <IntroOverlayHUD onSkip={handleFinishIntro} />
      ) : isValleyTourActive ? (
        <ValleyTourHUD
          stepIndex={valleyTourStep}
          onPrev={prevValleyTourStep}
          onNext={nextValleyTourStep}
          onSkip={finishValleyTour}
        />
      ) : (
        <>
          {dragSystem.dragVisual && dragSystem.dragVisual.moved && (
            <div
              ref={ghostRef}
              className="absolute top-0 left-0 z-40 pointer-events-none select-none will-change-transform"
            >
              <div
                className={`transition-transform duration-150 ${
                  dragSystem.dragVisual.payload.kind === "bucket" && dragSystem.dragVisual.overJuro
                    ? "-rotate-35 scale-115"
                    : dragSystem.dragVisual.payload.kind === "soap" && dragSystem.dragVisual.overJuro
                    ? "rotate-12 scale-110"
                    : dragSystem.dragVisual.overJuro
                    ? "scale-120"
                    : "scale-105"
                }`}
              >
                <ItemIllustration
                  id={getDraggedIllustrationId(dragSystem.dragVisual.payload)}
                  size={60}
                  className="drop-shadow-[3px_4px_0px_rgba(23,23,23,0.45)]"
                />
              </div>
            </div>
          )}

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

          {/* JuroChatModal (Pairing) atau SoloDockChatBar (Solo Dock) */}
          {isChatOpen && isPaired && (
            <Suspense fallback={null}>
              <JuroChatModal
                isOpen={isChatOpen}
                onClose={() => setIsChatOpen(false)}
                isDockMode={actionMenuStyle === "dock"}
                pendingMessage={pendingChatMessage}
                onConsumePendingMessage={() => setPendingChatMessage(null)}
                onLocalPetReply={(reply) => speech.showDirectSpeech(reply)}
              />
            </Suspense>
          )}
          {isChatOpen && !isPaired && (
            <SoloDockChatBar
              petName={name}
              isLoading={speech.speechBubble.isLoading}
              onClose={() => setIsChatOpen(false)}
              onSend={(msg) => {
                setIsChatOpen(false);
                void handleSendDirectMessage(msg);
              }}
            />
          )}

          {/* Bibi Flora Rotating Seed Shop Modal */}
          {isSeedShopOpen && (
            <Suspense fallback={null}>
              <SeedShopModal
                isOpen={isSeedShopOpen}
                onClose={() => setIsSeedShopOpen(false)}
              />
            </Suspense>
          )}

          {/* Campfire Cooking Modal (Api Unggun) */}
          {isCampfireOpen && (
            <Suspense fallback={null}>
              <CampfireCookingModal
                isOpen={isCampfireOpen}
                onClose={() => setIsCampfireOpen(false)}
              />
            </Suspense>
          )}

          {/* Mysterious Valley Visitor Barter Modal */}
          {activeVisitor && (
            <Suspense fallback={null}>
              <VisitorTradeModal
                visitor={activeVisitor}
                onClose={() => setActiveVisitor(null)}
              />
            </Suspense>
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
              isChatLoading={speech.speechBubble.isLoading}
              menuRef={juroMenuRef}
              tailRef={tailRef}
            />
          )}

          <JuroSpeechBubble
            open={
              speech.speechBubble.visible &&
              !landmarks.isFishingOpen &&
              !isBackpackOpen &&
              !isCampfireOpen &&
              !isSeedShopOpen &&
              !activeVisitor
            }
            text={speech.speechBubble.text}
            isLoading={speech.speechBubble.isLoading}
            targetPosRef={juroScreenPosRef}
            containerRef={containerRef}
            isDockMode={actionMenuStyle === "dock"}
            onClose={speech.hideSpeechBubble}
            petName={name}
          />

          <FloatingFeedbackLayer
            targetPosRef={juroScreenPosRef}
            containerRef={containerRef}
          />

          {dragSystem.dragBubbles.map((b) => (
            <div
              key={b.id}
              onClick={() => dragSystem.handlePopBubble(b.id)}
              style={
                {
                  left: `${b.x}px`,
                  top: `${b.y}px`,
                  width: `${b.size}px`,
                  height: `${b.size}px`,
                  "--bubble-dx": `${b.dx}px`,
                } as React.CSSProperties
              }
              className={`cursor-pointer absolute z-40 select-none will-change-transform ${
                b.popped ? "animate-soap-pop" : "animate-soap-bubble"
              }`}
            >
              <div className="relative w-full h-full rounded-full border border-white/80 bg-sky-200/45 shadow-sm">
                <div className="absolute top-[16%] left-[20%] w-[26%] h-[26%] rounded-full bg-white/90" />
                <div className="absolute bottom-[20%] right-[22%] w-[14%] h-[14%] rounded-full bg-pink-200/60" />
              </div>
            </div>
          ))}

          {landmarks.isFishingOpen && (
            <Suspense fallback={null}>
              <FishingModal
                isOpen={landmarks.isFishingOpen}
                onClose={landmarks.handleCloseFishing}
                isDockMode={actionMenuStyle === "dock"}
              />
            </Suspense>
          )}
          {isBackpackOpen && (
            <Suspense fallback={null}>
              <BackpackModal
                isOpen={isBackpackOpen}
                onClose={() => setIsBackpackOpen(false)}
                onFeedFood={(food) => dragSystem.handleDirectUse({ kind: "food", food })}
                onPlayToy={(toy) => dragSystem.handleDirectUse({ kind: "toy", toy })}
                onFeedFish={(fish) => dragSystem.triggerFeedFish(fish)}
              />
            </Suspense>
          )}
          {!hasRegisteredName && <CaregiverOnboardingModal />}
        </>
      )}
    </div>
  );
};
