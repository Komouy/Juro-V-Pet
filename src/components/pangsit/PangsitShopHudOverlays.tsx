import React, { useEffect, useRef, useState } from "react";
import type { PetBehaviorState } from "../../types/pet";
import { soundEffects } from "../../engine/audio/soundEffects";
import { StatBars } from "../pet/viewport/StatBars";
import { CoinGainBadge, type CoinGainEvent } from "../ui/CoinGainBadge";
import {
  RpgBookIcon,
  RpgChevronRightIcon,
  RpgCoinIcon,
  RpgShopIcon,
  RpgShopUpgradeIcon,
  RpgValleyReturnIcon,
} from "../ui/JuroRpgIcons";
import { PangsitMethodBadgeIcon } from "./PangsitIllustration";
import { JuroAnalogJoystick } from "../ui/JuroAnalogJoystick";
import { isTouchMobileDevice } from "../../utils/deviceInput";
import type { PangsitCameraPreset, PangsitWalkInput } from "./PangsitShopScene3D";
import type { PartnerPangsitChefState } from "../../ports/pangsitSyncPort";
import { formatChefActivityLabel } from "../../domain/pangsit/pangsitCoopRules";

export interface PangsitShopHudOverlaysProps {
  petName: string;
  petLevel: number;
  hunger: number;
  energy: number;
  happiness: number;
  cleanliness: number;
  affection: number;
  currentState: PetBehaviorState;
  coins: number;
  coinGain: CoinGainEvent | null;
  tierLevel: number;
  isAnyBasePantryEmpty: boolean;
  cameraPreset: PangsitCameraPreset;
  onOpenRecipeBook: () => void;
  onOpenPantryShop: () => void;
  onOpenUpgrade: () => void;
  onReturnToValley: () => void;
  onFocusCameraPreset: (preset: PangsitCameraPreset) => void;
  onWalkDirChange?: (dir: keyof PangsitWalkInput, active: boolean) => void;
  onAnalogMove?: (x: number, y: number) => void;
  crosshairLabel?: string | null;
  isPointerLocked?: boolean;
  partnerChef?: PartnerPangsitChefState | null;
}

/**
 * Top bar, collapsible left mini-sidebar, icon cooking pipeline, and portrait station rail
 * for Toko Pangsit. Extracted from PangsitShopPage without visual changes.
 */
export const PangsitShopHudOverlays: React.FC<PangsitShopHudOverlaysProps> = ({
  petName,
  petLevel,
  hunger,
  energy,
  happiness,
  cleanliness,
  affection,
  currentState,
  coins,
  coinGain,
  tierLevel,
  isAnyBasePantryEmpty,
  cameraPreset: _cameraPreset,
  onOpenRecipeBook,
  onOpenPantryShop,
  onOpenUpgrade,
  onReturnToValley,
  onFocusCameraPreset: _onFocusCameraPreset,
  onWalkDirChange,
  onAnalogMove,
  crosshairLabel = null,
  isPointerLocked = false,
  partnerChef = null,
}) => {
  const [showStatDetails, setShowStatDetails] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isMobileTouch] = useState(isTouchMobileDevice);
  const sidebarRef = useRef<HTMLDivElement>(null);

  const handleAnalogMove = (normX: number, normY: number) => {
    if (onAnalogMove) {
      onAnalogMove(normX, normY);
    } else if (onWalkDirChange) {
      onWalkDirChange("right", normX > 0.35);
      onWalkDirChange("left", normX < -0.35);
      onWalkDirChange("forward", normY > 0.35);
      onWalkDirChange("backward", normY < -0.35);
    }
  };

  useEffect(() => {
    if (!sidebarOpen) return;
    const onOutsidePointer = (e: Event) => {
      const target = e.target as Node | null;
      if (sidebarRef.current && target && sidebarRef.current.contains(target)) {
        return;
      }
      setSidebarOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSidebarOpen(false);
    };
    const timer = window.setTimeout(() => {
      window.addEventListener("pointerdown", onOutsidePointer);
      window.addEventListener("keydown", onKeyDown);
    }, 60);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pointerdown", onOutsidePointer);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [sidebarOpen]);

  return (
    <>
      {/* TOP ICON-FIRST HUD BAR */}
      <div className="relative z-20 flex items-start justify-between gap-2 py-2 sm:py-3 land-short:py-1.5 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] pointer-events-none">
        <div className="pointer-events-auto">
          <StatBars
            name={petName}
            level={petLevel}
            hunger={hunger}
            energy={energy}
            happiness={happiness}
            cleanliness={cleanliness}
            affection={affection}
            currentState={currentState}
            showStatDetails={showStatDetails}
            onToggleStatDetails={() => setShowStatDetails((prev) => !prev)}
          />
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5">
          {partnerChef?.inShop && (
            <span
              data-testid="pangsit-partner-chef-badge"
              className="h-8 land-short:h-8 inline-flex items-center gap-1.5 px-2.5 land-short:px-2 rounded-[7px] bg-[#FAF3E3]/95 border border-[#3B2314]/70 shadow-[0_1.5px_0_rgba(36,20,9,0.42)] font-sans text-[11px] land-short:text-[10px] font-bold text-[#2D1A0E] max-w-[165px]"
            >
              <span
                className="w-2 h-2 rounded-full bg-emerald-500 border border-[#3B2314]/70 shrink-0"
                aria-hidden="true"
              />
              <span className="truncate">
                {partnerChef.name} · {formatChefActivityLabel(partnerChef.activity)}
              </span>
            </span>
          )}

          <span className="relative h-8 land-short:h-8 inline-flex items-center gap-1 px-2.5 land-short:px-2 rounded-[7px] bg-[#3B2314] border border-[#D98B2B] shadow-[0_1.5px_0_rgba(36,20,9,0.45)] font-mono-hud text-xs land-short:text-[11px] font-bold text-[#FEF3C7]">
            <RpgCoinIcon size={13} />
            {coins}
            <CoinGainBadge event={coinGain} />
          </span>

          <button
            type="button"
            onClick={() => {
              soundEffects.playClick();
              onOpenRecipeBook();
            }}
            title="Buku Resep"
            aria-label="Buka Buku Resep"
            className={`${isMobileTouch ? "inline-flex" : "md:hidden inline-flex"} w-8 h-8 land-short:w-8 land-short:h-8 rounded-[7px] bg-[#FAF3E3] hover:bg-[#FFF7ED] border border-[#3B2314]/70 shadow-[0_1.5px_0_rgba(36,20,9,0.42)] items-center justify-center text-[#2D1A0E] cursor-pointer`}
          >
            <RpgBookIcon size={15} className="text-[#9A3412]" />
          </button>
        </div>
      </div>

      {/* Middle-Left Collapsible Mini Sidebar */}
      <div
        ref={sidebarRef}
        onPointerDown={(e) => e.stopPropagation()}
        className="absolute left-[env(safe-area-inset-left,0px)] top-1/2 -translate-y-1/2 z-30 pointer-events-auto flex items-center select-none"
      >
        {sidebarOpen && (
          <div className="animate-tray-enter flex flex-col gap-2.5 land-short:gap-2 p-2.5 land-short:p-2.5 rounded-r-[11px] bg-[#FAF3E3] dark:bg-[#1C1917] border border-l-0 border-[#3B2314]/70 dark:border-[#4A3628] shadow-[inset_0_1px_0_#FFFFFF,1.5px_2px_0_rgba(36,20,9,0.4)]">
            <button
              type="button"
              onClick={() => {
                setSidebarOpen(false);
                soundEffects.playClick();
                onOpenPantryShop();
              }}
              title="Warung Bahan Dasar"
              aria-label="Warung Bahan Dasar"
              className={`rpg-slot w-11 h-11 land-short:w-11 land-short:h-11 flex items-center justify-center rounded-[9px] border shadow-[inset_0_1px_0_rgba(255,255,255,0.75),0_1.5px_0_rgba(36,20,9,0.4)] hover:border-[#E86A17] cursor-pointer ${
                isAnyBasePantryEmpty
                  ? "bg-[#FFF3DE] border-[#E86A17] text-[#2D1A0E]"
                  : "bg-[#EFE4CE] hover:bg-[#FFF3DE] border-[#3B2314]/65 text-[#2D1A0E]"
              }`}
            >
              <span className="rpg-slot-icon inline-flex items-center justify-center">
                <RpgShopIcon size={21} />
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSidebarOpen(false);
                soundEffects.playClick();
                onOpenUpgrade();
              }}
              title="Upgrade Kedai"
              aria-label="Upgrade Kedai"
              className="rpg-slot relative w-11 h-11 land-short:w-11 land-short:h-11 flex items-center justify-center rounded-[9px] bg-[#EFE4CE] hover:bg-[#FFF3DE] border border-[#3B2314]/65 shadow-[inset_0_1px_0_rgba(255,255,255,0.75),0_1.5px_0_rgba(36,20,9,0.4)] text-[#2D1A0E] hover:border-[#E86A17] cursor-pointer"
            >
              <span className="rpg-slot-icon inline-flex items-center justify-center">
                <RpgShopUpgradeIcon size={22} />
              </span>
              <span className="absolute -bottom-1 -right-1 min-w-[16px] h-[16px] px-0.5 rounded-[4px] bg-[#3B2314] text-[#FEF3C7] border border-[#D98B2B] font-mono-hud text-[9px] leading-none font-bold inline-flex items-center justify-center">
                {tierLevel}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSidebarOpen(false);
                soundEffects.playDismiss();
                onReturnToValley();
              }}
              title="Kembali ke Lembah Juro"
              aria-label="Kembali ke Lembah"
              className="rpg-slot w-11 h-11 land-short:w-11 land-short:h-11 flex items-center justify-center rounded-[9px] bg-[#E86A17] hover:bg-[#D85E10] border border-[#3B2314]/75 shadow-[inset_0_1px_0_rgba(255,245,220,0.45),0_1.5px_0_rgba(36,20,9,0.45)] text-white cursor-pointer"
            >
              <span className="rpg-slot-icon inline-flex items-center justify-center">
                <RpgValleyReturnIcon size={22} />
              </span>
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            soundEffects.playClick();
            setSidebarOpen((prev) => !prev);
          }}
          aria-expanded={sidebarOpen}
          aria-label={sidebarOpen ? "Tutup menu samping" : "Buka menu samping"}
          title={sidebarOpen ? "Tutup menu" : "Menu kedai"}
          className={`console-btn-bevel relative w-8 h-16 land-short:w-8 land-short:h-15 rounded-r-[9px] bg-[#FAF3E3] hover:bg-[#FFF3DE] dark:bg-[#1C1917] border border-l-0 border-[#3B2314]/70 dark:border-[#4A3628] shadow-[inset_0_1px_0_#FFFFFF,1.5px_2px_0_rgba(36,20,9,0.4)] text-[#2D1A0E] dark:text-white hover:text-[#E86A17] inline-flex items-center justify-center cursor-pointer transition-colors ${
            sidebarOpen ? "-ml-[1px]" : ""
          }`}
        >
          <RpgChevronRightIcon
            size={18}
            className={`transition-transform duration-150 ${sidebarOpen ? "rotate-180" : ""}`}
          />
        </button>
      </div>

      {/* Crosshair Titik Tengah POV (Putih Kecil Bersih + Label Target Item/Pelanggan) */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-20 flex flex-col items-center gap-1.5"
      >
        <span className="w-2 h-2 rounded-full bg-[#FFFDF7]/92 border border-[#3B2314]/80 shadow-[0_1px_2px_rgba(0,0,0,0.35)]" />
        {crosshairLabel && (
          <span
            aria-label={crosshairLabel}
            className={`rounded-full bg-[#2D1A0E]/88 border border-[#FAF3E3]/40 text-[10px] font-sans font-bold text-[#FFFDF7] leading-none whitespace-nowrap shadow-[0_1.5px_0_rgba(20,10,4,0.45)] inline-flex items-center justify-center ${
              crosshairLabel === "Panci Rebus" || crosshairLabel === "Wajan Goreng"
                ? "p-1"
                : "px-2 py-0.5"
            }`}
          >
            {crosshairLabel === "Panci Rebus" ? (
              <PangsitMethodBadgeIcon method="boil" size={16} />
            ) : crosshairLabel === "Wajan Goreng" ? (
              <PangsitMethodBadgeIcon method="fry" size={16} />
            ) : (
              crosshairLabel
            )}
          </span>
        )}
      </div>

      {/* Analog Bulat Mobile untuk Gerak Bebas 360° Termasuk Jalan Miring */}
      {(onAnalogMove || onWalkDirChange) && (
        <JuroAnalogJoystick
          ariaLabel="Analog Jalan Dapur"
          onMove={handleAnalogMove}
        />
      )}

      {/* Petunjuk Kunci Crosshair Desktop di Sudut Kiri Bawah */}
      <div className="relative z-20 flex flex-col items-start gap-1.5 pl-[max(0.75rem,env(safe-area-inset-left))] pr-3 pb-[max(0.6rem,env(safe-area-inset-bottom))] pointer-events-none">
        <span
          aria-live="polite"
          className="hidden lg:inline-flex items-center px-2.5 py-0.5 rounded-full border border-transparent bg-[#2D1A0E]/42 backdrop-blur-[2px] text-[11px] font-sans font-semibold tracking-wide text-[#FFFDF7]/92 select-none pointer-events-none"
        >
          {isPointerLocked ? "Shift Untuk Melepas Kunci" : "Shift Untuk Mengunci Kamera"}
        </span>
      </div>
    </>
  );
};
