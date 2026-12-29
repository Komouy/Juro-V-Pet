import { useCallback, useEffect, useRef, useState } from "react";
import type React from "react";
import * as THREE from "three";
import type { VisitorId, VisitorSpec } from "../../../data/visitorCatalog";
import {
  JURO_CAMPFIRE_POS,
  JURO_SEED_NPC_ENTRY_POS,
  getFarmPlotWorldPos,
} from "../../../engine/world/mapTerrain";
import { soundEffects } from "../../../engine/audio/soundEffects";
import type { WalkCommand } from "../../../features/character/JuroModel";
import { useGameStore } from "../../../stores/gameStore";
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
}: UseViewportLandmarkMenusParams) {
  const [isCampfireMenuOpen, setIsCampfireMenuOpen] = useState(false);
  const [isSeedNpcMenuOpen, setIsSeedNpcMenuOpen] = useState(false);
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

  const walkJuroThenPrepare = useCallback(
    (
      targetX: number,
      targetZ: number,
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
      const plotPos = getFarmPlotWorldPos(plotId);
      walkJuroThenPrepare(plotPos.x, plotPos.z, 2.1, () => {
        setSelectedFarmPlotId(plotId);
      });
    },
    [walkJuroThenPrepare, closeAllNpcAndCampfireMenus]
  );

  const handleStartSeedShop = useCallback(() => {
    cancelPendingFarmWalk();
    setIsSeedNpcMenuOpen(false);
    useGameStore.getState().addLog("interaction", "Juro berjalan menuju Kios Bibi Flora.");
    walkJuroThenPrepare(JURO_SEED_NPC_ENTRY_POS.x, JURO_SEED_NPC_ENTRY_POS.z, 2.2, () => {
      onOpenSeedShop();
    });
  }, [cancelPendingFarmWalk, walkJuroThenPrepare, onOpenSeedShop]);

  const handleStartCampfire = useCallback(() => {
    cancelPendingFarmWalk();
    setIsCampfireMenuOpen(false);
    useGameStore.getState().addLog("interaction", "Juro berjalan menuju Api Unggun untuk memasak.");
    walkJuroThenPrepare(JURO_CAMPFIRE_POS.x + 2.2, JURO_CAMPFIRE_POS.z, 2.1, () => {
      onOpenCampfire();
    });
  }, [cancelPendingFarmWalk, walkJuroThenPrepare, onOpenCampfire]);

  const handleStartVisitorTrade = useCallback(
    (visitor: VisitorSpec) => {
      cancelPendingFarmWalk();
      setOpenVisitorMenuId(null);
      useGameStore.getState().addLog("interaction", `Juro berjalan menemui ${visitor.name}.`);
      const standX = visitor.position.x + Math.sin(visitor.rotationY) * 1.65;
      const standZ = visitor.position.z + Math.cos(visitor.rotationY) * 1.65;
      walkJuroThenPrepare(standX, standZ, 2.0, () => onOpenVisitor(visitor));
    },
    [cancelPendingFarmWalk, walkJuroThenPrepare, onOpenVisitor]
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

  return {
    isCampfireMenuOpen,
    isSeedNpcMenuOpen,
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
    handleStartVisitorTrade,
    handleCampfireClick,
    handleSeedNpcClick,
    handleVisitorClick,
    handleCloseCampfireMenu,
    handleCloseSeedNpcMenu,
    handleCloseVisitorMenu,
  };
}
