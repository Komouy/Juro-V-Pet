import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type React from "react";
import * as THREE from "three";
import {
  dispatchControlIntent,
  emitGroundTarget,
} from "../../../application/services/interactionDispatcher";
import {
  resolveFarmPlotEntryPoint,
  resolveLandmarkEntryPoint,
  type ControlIntent,
} from "../../../core/controls/controlIntents";
import { getSeedById } from "../../../data/farmCatalog";
import type { VisitorId, VisitorSpec } from "../../../data/visitorCatalog";
import { computePlotStage } from "../../../domain/farm/farmRules";
import { soundEffects } from "../../../engine/audio/soundEffects";
import type { WalkCommand } from "../../../features/character/JuroModel";
import { useFarmStore } from "../../../stores/farmStore";
import { useGameStore } from "../../../stores/gameStore";
import { useJournalStore } from "../../../stores/journalStore";
import { usePetStore } from "../../../stores/petStore";
import type { ActiveTray } from "./viewportConstants";

interface UseViewportLandmarkMenusParams {
  juroWorldPosRef: React.RefObject<THREE.Vector3>;
  isFishingOpenRef: React.RefObject<boolean>;
  isHeadingToBedRef: React.RefObject<boolean>;
  wakeCooldownUntilRef: React.RefObject<number>;
  setWalkCommand: React.Dispatch<React.SetStateAction<WalkCommand | null>>;
  setActiveTray: React.Dispatch<React.SetStateAction<ActiveTray>>;
  setShowStatDetails: React.Dispatch<React.SetStateAction<boolean>>;
  setIsChatOpen: React.Dispatch<React.SetStateAction<boolean>>;
  closeJuroMenu: () => void;
  prepareForCustomWalkRef: React.RefObject<() => void>;
  closeBuiltInLandmarkMenus: () => void;
  onOpenSeedShop: () => void;
  onOpenCampfire: () => void;
  onOpenVisitor: (visitor: VisitorSpec) => void;
  onEnterPangsitShop?: () => void;
}

/**
 * Coordinates 3D contextual menus & walk-to-interact arrival timers for
 * Kebun Lembah plots, Bibi Flora, Api Unggun, and Valley Visitors.
 */
export function useViewportLandmarkMenus({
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
  onOpenSeedShop,
  onOpenCampfire,
  onOpenVisitor,
  onEnterPangsitShop,
}: UseViewportLandmarkMenusParams) {
  const [isCampfireMenuOpen, setIsCampfireMenuOpen] = useState(false);
  const [isSeedNpcMenuOpen, setIsSeedNpcMenuOpen] = useState(false);
  const [isPangsitPortalMenuOpen, setIsPangsitPortalMenuOpen] = useState(false);
  const [openVisitorMenuId, setOpenVisitorMenuId] = useState<VisitorId | null>(null);
  const [selectedFarmPlotId, setSelectedFarmPlotId] = useState<number | null>(null);
  const farmArrivalTimerRef = useRef<number | null>(null);
  const lastOutsideDismissedMenuRef = useRef<{ id: string; at: number } | null>(null);

  useEffect(() => {
    return () => {
      if (farmArrivalTimerRef.current !== null) {
        window.clearInterval(farmArrivalTimerRef.current);
      }
    };
  }, []);

  const closeAllNpcAndCampfireMenus = useCallback(() => {
    setIsCampfireMenuOpen(false);
    setIsSeedNpcMenuOpen(false);
    setIsPangsitPortalMenuOpen(false);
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

  const walkJuroThenOpenUi = useCallback(
    (
      intent: ControlIntent,
      arriveRadius: number,
      onArrive: () => void
    ) => {
      if (isFishingOpenRef.current) return;
      prepareForCustomWalkRef.current();
      setActiveTray("none");
      setIsChatOpen(false);
      closeJuroMenu();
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

      let target: { x: number; z: number } = { x: 0, z: 0 };
      if (intent.type === "interact_farm_plot") {
        target = resolveFarmPlotEntryPoint(intent.plotId);
      } else if (intent.type === "interact_landmark") {
        target = resolveLandmarkEntryPoint(intent.landmarkId);
      } else if (intent.type === "interact_visitor") {
        target = { x: intent.x, z: intent.z };
      }

      const curNow = juroWorldPosRef.current;
      if (Math.hypot(curNow.x - target.x, curNow.z - target.z) <= arriveRadius) {
        onArrive();
        soundEffects.playPop();
        return;
      }

      emitGroundTarget(target.x, target.z);
      dispatchControlIntent(intent, {
        currentPos: curNow,
        arriveRadius,
        onWalkTo: (x, z, nonce) => setWalkCommand({ x, z, nonce }),
      });

      const startedAt = Date.now();
      let lastX = curNow.x;
      let lastZ = curNow.z;
      let lastProgressAt = startedAt;

      farmArrivalTimerRef.current = window.setInterval(() => {
        const cur = juroWorldPosRef.current;
        const dist = Math.hypot(cur.x - target.x, cur.z - target.z);
        if (Math.hypot(cur.x - lastX, cur.z - lastZ) > 0.06) {
          lastX = cur.x;
          lastZ = cur.z;
          lastProgressAt = Date.now();
        }
        const isStalled = Date.now() - lastProgressAt > 1400;
        const isTimedOut = Date.now() - startedAt > 12000;
        if (dist <= arriveRadius || isStalled || isTimedOut) {
          if (farmArrivalTimerRef.current !== null) {
            window.clearInterval(farmArrivalTimerRef.current);
            farmArrivalTimerRef.current = null;
          }
          onArrive();
          soundEffects.playPop();
        }
      }, 60);
    },
    [
      isFishingOpenRef,
      prepareForCustomWalkRef,
      setActiveTray,
      setIsChatOpen,
      closeJuroMenu,
      closeAllNpcAndCampfireMenus,
      wakeCooldownUntilRef,
      isHeadingToBedRef,
      juroWorldPosRef,
      setWalkCommand,
    ]
  );

  const handleFarmPlotClick = useCallback(
    (plotId: number) => {
      closeAllNpcAndCampfireMenus();
      closeBuiltInLandmarkMenus();
      setShowStatDetails(false);
      walkJuroThenOpenUi(
        { type: "interact_farm_plot", plotId },
        2.3,
        () => {
          const farmState = useFarmStore.getState();
          const plot = farmState.plots[plotId];
          const isUnlocked = plotId < farmState.unlockedPlotCount;
          if (isUnlocked && plot && plot.seedId) {
            const seed = getSeedById(plot.seedId);
            const nowMs = Date.now();
            const stage = computePlotStage(plot, seed, nowMs);
            if (stage === "ready") {
              farmState.harvestPlot(plotId, nowMs);
              setSelectedFarmPlotId(null);
              return;
            }
            if (!plot.watered) {
              farmState.waterPlot(plotId);
              setSelectedFarmPlotId(null);
              return;
            }
          }
          setSelectedFarmPlotId(plotId);
        }
      );
    },
    [
      walkJuroThenOpenUi,
      closeAllNpcAndCampfireMenus,
      closeBuiltInLandmarkMenus,
      setShowStatDetails,
    ]
  );

  const handleStartSeedShop = useCallback(() => {
    if (isFishingOpenRef.current) return;
    cancelPendingFarmWalk();
    setShowStatDetails(false);
    setIsSeedNpcMenuOpen(false);
    closeBuiltInLandmarkMenus();
    useGameStore.getState().addLog("interaction", "Juro berjalan menuju Kios Bibi Flora.");
    walkJuroThenOpenUi(
      { type: "interact_landmark", landmarkId: "seed_npc", immediateMenu: false },
      2.3,
      () => onOpenSeedShop()
    );
  }, [
    isFishingOpenRef,
    cancelPendingFarmWalk,
    setShowStatDetails,
    closeBuiltInLandmarkMenus,
    walkJuroThenOpenUi,
    onOpenSeedShop,
  ]);

  const handleStartCampfire = useCallback(() => {
    if (isFishingOpenRef.current) return;
    cancelPendingFarmWalk();
    setShowStatDetails(false);
    setIsCampfireMenuOpen(false);
    closeBuiltInLandmarkMenus();
    useGameStore.getState().addLog("interaction", "Juro berjalan menuju Api Unggun untuk memasak.");
    walkJuroThenOpenUi(
      { type: "interact_landmark", landmarkId: "campfire", immediateMenu: false },
      2.2,
      () => onOpenCampfire()
    );
  }, [
    isFishingOpenRef,
    cancelPendingFarmWalk,
    setShowStatDetails,
    closeBuiltInLandmarkMenus,
    walkJuroThenOpenUi,
    onOpenCampfire,
  ]);

  const handleStartNoticeBoard = useCallback(() => {
    if (isFishingOpenRef.current) return;
    cancelPendingFarmWalk();
    setShowStatDetails(false);
    closeBuiltInLandmarkMenus();
    useGameStore
      .getState()
      .addLog("interaction", "Juro berjalan memeriksa Papan Pengumuman Lembah.");
    walkJuroThenOpenUi(
      { type: "interact_landmark", landmarkId: "notice_board", immediateMenu: false },
      1.85,
      () => {
        useJournalStore.getState().openJournal("orders", true);
      }
    );
  }, [
    isFishingOpenRef,
    cancelPendingFarmWalk,
    setShowStatDetails,
    closeBuiltInLandmarkMenus,
    walkJuroThenOpenUi,
  ]);

  const handleStartPangsitPortal = useCallback(() => {
    if (isFishingOpenRef.current) return;
    cancelPendingFarmWalk();
    setShowStatDetails(false);
    setIsPangsitPortalMenuOpen(false);
    closeBuiltInLandmarkMenus();
    useGameStore
      .getState()
      .addLog("interaction", "Juro berjalan menuju Portal Toko Pangsit.");
    walkJuroThenOpenUi(
      { type: "interact_landmark", landmarkId: "pangsit_portal", immediateMenu: false },
      2.1,
      () => {
        onEnterPangsitShop?.();
      }
    );
  }, [
    isFishingOpenRef,
    cancelPendingFarmWalk,
    setShowStatDetails,
    closeBuiltInLandmarkMenus,
    walkJuroThenOpenUi,
    onEnterPangsitShop,
  ]);

  const handleStartVisitorTrade = useCallback(
    (visitor: VisitorSpec) => {
      if (isFishingOpenRef.current) return;
      cancelPendingFarmWalk();
      setShowStatDetails(false);
      setOpenVisitorMenuId(null);
      closeBuiltInLandmarkMenus();
      useGameStore.getState().addLog("interaction", `Juro berjalan menemui ${visitor.name}.`);
      const standX = visitor.position.x + Math.sin(visitor.rotationY) * 1.65;
      const standZ = visitor.position.z + Math.cos(visitor.rotationY) * 1.65;
      walkJuroThenOpenUi(
        { type: "interact_visitor", visitorId: visitor.id, x: standX, z: standZ },
        2.1,
        () => onOpenVisitor(visitor)
      );
    },
    [
      isFishingOpenRef,
      cancelPendingFarmWalk,
      setShowStatDetails,
      closeBuiltInLandmarkMenus,
      walkJuroThenOpenUi,
      onOpenVisitor,
    ]
  );

  const handleCampfireClick = useCallback(() => {
    handleStartCampfire();
  }, [handleStartCampfire]);

  const handleSeedNpcClick = useCallback(() => {
    handleStartSeedShop();
  }, [handleStartSeedShop]);

  const handleVisitorClick = useCallback(
    (visitor: VisitorSpec) => {
      handleStartVisitorTrade(visitor);
    },
    [handleStartVisitorTrade]
  );

  const handleCloseCampfireMenu = useCallback(() => {
    soundEffects.playDismiss();
    setIsCampfireMenuOpen(false);
  }, []);

  const handleCloseSeedNpcMenu = useCallback(() => {
    soundEffects.playDismiss();
    setIsSeedNpcMenuOpen(false);
  }, []);

  const handlePangsitPortalClick = useCallback(() => {
    handleStartPangsitPortal();
  }, [handleStartPangsitPortal]);

  const handleClosePangsitPortalMenu = useCallback(() => {
    soundEffects.playDismiss();
    setIsPangsitPortalMenuOpen(false);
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
      : isPangsitPortalMenuOpen
      ? "pangsit-portal"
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
  }, [
    isCampfireMenuOpen,
    isSeedNpcMenuOpen,
    isPangsitPortalMenuOpen,
    openVisitorMenuId,
    closeAllNpcAndCampfireMenus,
  ]);

  return useMemo(
    () => ({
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
    }),
    [
      isCampfireMenuOpen,
      isSeedNpcMenuOpen,
      isPangsitPortalMenuOpen,
      openVisitorMenuId,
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
    ]
  );
}
