import { useCallback, useEffect, useRef, useState } from "react";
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
import type { VisitorId, VisitorSpec } from "../../../data/visitorCatalog";
import { soundEffects } from "../../../engine/audio/soundEffects";
import type { WalkCommand } from "../../../features/character/JuroModel";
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
      walkJuroThenOpenUi(
        { type: "interact_farm_plot", plotId },
        2.3,
        () => setSelectedFarmPlotId(plotId)
      );
    },
    [walkJuroThenOpenUi, closeAllNpcAndCampfireMenus]
  );

  const handleStartSeedShop = useCallback(() => {
    cancelPendingFarmWalk();
    setIsSeedNpcMenuOpen(false);
    useGameStore.getState().addLog("interaction", "Juro berjalan menuju Kios Bibi Flora.");
    walkJuroThenOpenUi(
      { type: "interact_landmark", landmarkId: "seed_npc", immediateMenu: false },
      2.3,
      () => onOpenSeedShop()
    );
  }, [cancelPendingFarmWalk, walkJuroThenOpenUi, onOpenSeedShop]);

  const handleStartCampfire = useCallback(() => {
    cancelPendingFarmWalk();
    setIsCampfireMenuOpen(false);
    useGameStore.getState().addLog("interaction", "Juro berjalan menuju Api Unggun untuk memasak.");
    walkJuroThenOpenUi(
      { type: "interact_landmark", landmarkId: "campfire", immediateMenu: false },
      2.2,
      () => onOpenCampfire()
    );
  }, [cancelPendingFarmWalk, walkJuroThenOpenUi, onOpenCampfire]);

  const handleStartNoticeBoard = useCallback(() => {
    cancelPendingFarmWalk();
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
  }, [cancelPendingFarmWalk, closeBuiltInLandmarkMenus, walkJuroThenOpenUi]);

  const handleStartPangsitPortal = useCallback(() => {
    cancelPendingFarmWalk();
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
  }, [cancelPendingFarmWalk, closeBuiltInLandmarkMenus, walkJuroThenOpenUi, onEnterPangsitShop]);

  const handleStartVisitorTrade = useCallback(
    (visitor: VisitorSpec) => {
      cancelPendingFarmWalk();
      setOpenVisitorMenuId(null);
      useGameStore.getState().addLog("interaction", `Juro berjalan menemui ${visitor.name}.`);
      const standX = visitor.position.x + Math.sin(visitor.rotationY) * 1.65;
      const standZ = visitor.position.z + Math.cos(visitor.rotationY) * 1.65;
      walkJuroThenOpenUi(
        { type: "interact_visitor", visitorId: visitor.id, x: standX, z: standZ },
        2.1,
        () => onOpenVisitor(visitor)
      );
    },
    [cancelPendingFarmWalk, walkJuroThenOpenUi, onOpenVisitor]
  );

  const toggleLandmarkMenu = useCallback(
    (menuId: string, onToggle: (wasJustDismissed: boolean) => void) => {
      if (isFishingOpenRef.current) return;
      setShowStatDetails(false);
      setActiveTray("none");
      setIsChatOpen(false);
      closeJuroMenu();
      cancelPendingFarmWalk();
      closeBuiltInLandmarkMenus();

      const dismissed = lastOutsideDismissedMenuRef.current;
      const wasJustDismissed = Boolean(
        dismissed && dismissed.id === menuId && Date.now() - dismissed.at < 350
      );
      if (wasJustDismissed) {
        lastOutsideDismissedMenuRef.current = null;
        soundEffects.playDismiss();
      }
      onToggle(wasJustDismissed);
    },
    [
      isFishingOpenRef,
      setShowStatDetails,
      setActiveTray,
      setIsChatOpen,
      closeJuroMenu,
      cancelPendingFarmWalk,
      closeBuiltInLandmarkMenus,
    ]
  );

  const handleCampfireClick = useCallback(() => {
    toggleLandmarkMenu("campfire", (wasJustDismissed) => {
      setIsSeedNpcMenuOpen(false);
      setOpenVisitorMenuId(null);
      if (wasJustDismissed) {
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
    });
  }, [toggleLandmarkMenu]);

  const handleSeedNpcClick = useCallback(() => {
    toggleLandmarkMenu("bibi-flora", (wasJustDismissed) => {
      setIsCampfireMenuOpen(false);
      setOpenVisitorMenuId(null);
      if (wasJustDismissed) {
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
    });
  }, [toggleLandmarkMenu]);

  const handleVisitorClick = useCallback(
    (visitor: VisitorSpec) => {
      toggleLandmarkMenu(visitor.id, (wasJustDismissed) => {
        setIsCampfireMenuOpen(false);
        setIsSeedNpcMenuOpen(false);
        if (wasJustDismissed) {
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
      });
    },
    [toggleLandmarkMenu]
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
    toggleLandmarkMenu("pangsit-portal", (wasJustDismissed) => {
      setIsCampfireMenuOpen(false);
      setIsSeedNpcMenuOpen(false);
      setOpenVisitorMenuId(null);
      if (wasJustDismissed) {
        setIsPangsitPortalMenuOpen(false);
        return;
      }
      setIsPangsitPortalMenuOpen((prev) => {
        if (prev) {
          soundEffects.playDismiss();
          return false;
        }
        soundEffects.playPop();
        return true;
      });
    });
  }, [toggleLandmarkMenu]);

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

  return {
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
  };
}
