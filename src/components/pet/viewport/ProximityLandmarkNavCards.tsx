import React, { useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import type * as THREE from "three";
import type { TrampolineKind } from "../../../engine/world/mapTerrain";
import { getSeedById } from "../../../data/farmCatalog";
import { computePlotStage } from "../../../domain/farm/farmRules";
import { useFarmStore } from "../../../stores/farmStore";
import { usePetStore } from "../../../stores/petStore";
import { soundEffects } from "../../../engine/audio/soundEffects";
import {
  RpgArrowUpIcon,
  RpgCampfireIcon,
  RpgDropletIcon,
  RpgFishIcon,
  RpgFloraNpcIcon,
  RpgPickaxeIcon,
  RpgShopIcon,
  RpgSkilletIcon,
  RpgSleepIcon,
  RpgSproutIcon,
  RpgSunWakeIcon,
} from "../../ui/JuroRpgIcons";
import { LandmarkActionMenuCard } from "./LandmarkActionMenuCard";
import { WorldOverlay } from "./WorldOverlay";
import {
  resolveNearestProximityLandmark,
  type ProximityLandmarkMatch,
} from "./proximityLandmarkUtils";

export interface ProximityLandmarkNavCardsProps {
  juroWorldPosRef: React.RefObject<THREE.Vector3>;
  isHidden: boolean;
  isFishingOnPier: boolean;
  isBouncingOnTrampoline: boolean;
  selectedFarmPlotId: number | null;
  onOpenShop: () => void;
  onStartSeedShop?: () => void;
  onStartBounce: (kind?: TrampolineKind) => void;
  onStopBounce: () => void;
  onStartCampfire?: () => void;
  onStartFishing: () => void;
  onFarmPlotClick?: (plotId: number) => void;
  onStartPangsitPortal?: () => void;
  onOpenMine: () => void;
  onBedClick: () => void;
}

/**
 * Anchored 3D proximity navigation card for all 9 valley landmarks.
 * Appears automatically only when Juro walks close to an object so mobile
 * players can interact with one clean tap without hunting small 3D hitboxes.
 */
export const ProximityLandmarkNavCards: React.FC<ProximityLandmarkNavCardsProps> = ({
  juroWorldPosRef,
  isHidden,
  isFishingOnPier,
  isBouncingOnTrampoline,
  selectedFarmPlotId,
  onOpenShop,
  onStartSeedShop,
  onStartBounce,
  onStopBounce,
  onStartCampfire,
  onStartFishing,
  onFarmPlotClick,
  onStartPangsitPortal,
  onOpenMine,
  onBedClick,
}) => {
  const [activeMatch, setActiveMatch] = useState<ProximityLandmarkMatch | null>(null);
  const [dismissedKey, setDismissedKey] = useState<string | null>(null);
  const [farmTickMs, setFarmTickMs] = useState<number>(0);
  const activeKeyRef = useRef<string | null>(null);
  const lastCheckMsRef = useRef<number>(-999);
  const lastFarmClockRef = useRef<number>(0);

  const currentPetState = usePetStore((s) => s.currentState);
  const unlockedPlotCount = useFarmStore((s) => s.unlockedPlotCount);
  const plots = useFarmStore((s) => s.plots);

  useFrame((state) => {
    if (isHidden) {
      if (activeKeyRef.current !== null) {
        activeKeyRef.current = null;
        setActiveMatch(null);
      }
      return;
    }

    const nowMs = state.clock.elapsedTime * 1000;
    if (nowMs - lastCheckMsRef.current < 120) return;
    lastCheckMsRef.current = nowMs;

    const pos = juroWorldPosRef.current;
    if (!pos) return;

    const next = resolveNearestProximityLandmark(
      pos,
      activeKeyRef.current,
      unlockedPlotCount,
      { isFishingOnPier, selectedFarmPlotId }
    );
    const nextKey = next?.key ?? null;

    if (nextKey !== activeKeyRef.current) {
      activeKeyRef.current = nextKey;
      setActiveMatch(next);
      if (next?.id === "farm") {
        const wallNow = Date.now();
        lastFarmClockRef.current = wallNow;
        setFarmTickMs(wallNow);
      }
      if (nextKey === null || nextKey !== dismissedKey) {
        setDismissedKey((prev) => (prev && prev !== nextKey ? null : prev));
      }
    } else if (next?.id === "farm") {
      const wallNow = Date.now();
      if (wallNow - lastFarmClockRef.current >= 1000) {
        lastFarmClockRef.current = wallNow;
        setFarmTickMs(wallNow);
      }
    }
  });

  const cardSpec = useMemo(() => {
    if (isHidden || !activeMatch || activeMatch.key === dismissedKey) {
      return null;
    }

    switch (activeMatch.id) {
      case "warung":
        return {
          menuId: "proximity-warung",
          title: "Warung",
          closeLabel: "Tutup menu Warung",
          headerIcon: <RpgShopIcon size={14} />,
          actionIcon: <RpgShopIcon size={13} />,
          actionLabel: "Buka Warung",
          actionColorClass: "bg-[#E86A17] hover:bg-[#D85E10] text-white",
          onAction: onOpenShop,
        };

      case "bibi_flora":
        if (!onStartSeedShop) return null;
        return {
          menuId: "proximity-bibi-flora",
          title: "Bibi Flora",
          closeLabel: "Tutup menu Bibi Flora",
          headerIcon: <RpgFloraNpcIcon size={14} />,
          actionIcon: <RpgSproutIcon size={13} />,
          actionLabel: "Kios Benih",
          actionColorClass: "bg-[#2F855A] hover:bg-[#276749] text-white",
          onAction: onStartSeedShop,
        };

      case "trampoline":
        return {
          menuId: "proximity-trampoline",
          title: "Trampolin",
          closeLabel: "Tutup menu Trampolin",
          headerIcon: <RpgArrowUpIcon size={14} />,
          actionIcon: <RpgArrowUpIcon size={13} />,
          actionLabel: isBouncingOnTrampoline ? "Turun" : "Lompat",
          actionColorClass: isBouncingOnTrampoline
            ? "bg-[#EFE4CE] hover:bg-[#E5D6B8] text-[#2D1A0E]"
            : "bg-[#E86A17] hover:bg-[#D85E10] text-white",
          onAction: () =>
            isBouncingOnTrampoline
              ? onStopBounce()
              : onStartBounce(activeMatch.trampolineKind),
        };

      case "campfire":
        if (!onStartCampfire) return null;
        return {
          menuId: "proximity-campfire",
          title: "Api Unggun",
          closeLabel: "Tutup menu Api Unggun",
          headerIcon: <RpgCampfireIcon size={14} />,
          actionIcon: <RpgCampfireIcon size={13} />,
          actionLabel: "Memasak",
          actionColorClass: "bg-[#D95D18] hover:bg-[#C24F12] text-white",
          onAction: onStartCampfire,
        };

      case "fishing_pier":
        return {
          menuId: "proximity-fishing-pier",
          title: "Dermaga",
          closeLabel: "Tutup menu Dermaga",
          headerIcon: <RpgFishIcon size={14} />,
          actionIcon: <RpgFishIcon size={13} />,
          actionLabel: "Memancing",
          actionColorClass: "bg-[#2473A8] hover:bg-[#1D5E8A] text-white",
          onAction: onStartFishing,
        };

      case "farm": {
        if (!onFarmPlotClick || activeMatch.farmPlotId === undefined) return null;
        const plotId = activeMatch.farmPlotId;
        const plot = plots[plotId];
        let actionLabel = "Tanam";
        let actionIcon: React.ReactNode = <RpgSproutIcon size={13} />;
        let actionColorClass = "bg-[#2F855A] hover:bg-[#276749] text-white";
        if (plot?.seedId) {
          const seed = getSeedById(plot.seedId);
          const stage = computePlotStage(plot, seed, farmTickMs);
          if (stage === "ready") {
            actionLabel = "Panen";
            actionColorClass = "bg-[#D97706] hover:bg-[#B45309] text-white";
          } else if (!plot.watered) {
            actionLabel = "Siram";
            actionIcon = <RpgDropletIcon size={13} />;
            actionColorClass = "bg-[#2473A8] hover:bg-[#1D5E8A] text-white";
          } else {
            actionLabel = "Cek Petak";
          }
        }
        return {
          menuId: "proximity-farm",
          title: "Kebun",
          closeLabel: "Tutup menu Kebun",
          headerIcon: <RpgSproutIcon size={14} />,
          actionIcon,
          actionLabel,
          actionColorClass,
          onAction: () => onFarmPlotClick(plotId),
        };
      }

      case "pangsit_portal":
        if (!onStartPangsitPortal) return null;
        return {
          menuId: "proximity-pangsit-portal",
          title: "Toko Pangsit",
          closeLabel: "Tutup menu Toko Pangsit",
          headerIcon: <RpgSkilletIcon size={14} />,
          actionIcon: <RpgSkilletIcon size={13} />,
          actionLabel: "Masuk Kedai",
          actionColorClass: "bg-[#E86A17] hover:bg-[#D85E10] text-white",
          onAction: onStartPangsitPortal,
        };

      case "mine":
        return {
          menuId: "proximity-mine",
          title: "Tambang",
          closeLabel: "Tutup menu Tambang",
          headerIcon: <RpgPickaxeIcon size={14} />,
          actionIcon: <RpgPickaxeIcon size={13} />,
          actionLabel: "Masuk Tambang",
          actionColorClass: "bg-[#57534E] hover:bg-[#44403C] text-white",
          onAction: onOpenMine,
        };

      case "bed": {
        const isSleeping = currentPetState === "sleep";
        return {
          menuId: "proximity-bed",
          title: "Tempat Tidur",
          closeLabel: "Tutup menu Tempat Tidur",
          headerIcon: isSleeping ? <RpgSunWakeIcon size={14} /> : <RpgSleepIcon size={14} />,
          actionIcon: isSleeping ? <RpgSunWakeIcon size={13} /> : <RpgSleepIcon size={13} />,
          actionLabel: isSleeping ? "Bangun" : "Tidur",
          actionColorClass: isSleeping
            ? "bg-[#D97706] hover:bg-[#B45309] text-white"
            : "bg-[#4F46E5] hover:bg-[#4338CA] text-white",
          onAction: onBedClick,
        };
      }
    }
  }, [
    isHidden,
    activeMatch,
    dismissedKey,
    onOpenShop,
    onStartSeedShop,
    isBouncingOnTrampoline,
    onStopBounce,
    onStartBounce,
    onStartCampfire,
    onStartFishing,
    onFarmPlotClick,
    plots,
    farmTickMs,
    onStartPangsitPortal,
    onOpenMine,
    currentPetState,
    onBedClick,
  ]);

  if (!activeMatch || !cardSpec) return null;

  return (
    <WorldOverlay
      id="proximity-landmark-nav-card"
      position={activeMatch.anchor}
      zIndex={24}
    >
      <LandmarkActionMenuCard
        menuId={cardSpec.menuId}
        headerIcon={cardSpec.headerIcon}
        title={cardSpec.title}
        closeLabel={cardSpec.closeLabel}
        onClose={() => {
          soundEffects.playDismiss();
          setDismissedKey(activeMatch.key);
        }}
        actionIcon={cardSpec.actionIcon}
        actionLabel={cardSpec.actionLabel}
        actionColorClass={cardSpec.actionColorClass}
        onAction={cardSpec.onAction}
      />
    </WorldOverlay>
  );
};
