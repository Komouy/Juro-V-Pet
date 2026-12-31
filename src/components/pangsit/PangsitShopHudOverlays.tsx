import React, { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  ChefHat,
  Flame,
  HelpCircle,
  Layers,
  Soup,
  Users,
  Utensils,
  X,
} from "lucide-react";
import type { PetBehaviorState } from "../../types/pet";
import { soundEffects } from "../../engine/audio/soundEffects";
import { StatBars } from "../pet/viewport/StatBars";
import { CoinGainBadge, type CoinGainEvent } from "../ui/CoinGainBadge";
import {
  RpgChevronRightIcon,
  RpgCoinIcon,
  RpgShopIcon,
  RpgShopUpgradeIcon,
  RpgValleyReturnIcon,
} from "../ui/JuroRpgIcons";
import type { PangsitCameraPreset } from "./PangsitShopScene3D";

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
  showTutorial: boolean;
  activeVisualStep: number;
  cameraPreset: PangsitCameraPreset;
  onOpenRecipeBook: () => void;
  onOpenPantryShop: () => void;
  onOpenUpgrade: () => void;
  onToggleTutorial: () => void;
  onDismissTutorial: () => void;
  onReturnToValley: () => void;
  onFocusCameraPreset: (preset: PangsitCameraPreset) => void;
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
  showTutorial,
  activeVisualStep,
  cameraPreset,
  onOpenRecipeBook,
  onOpenPantryShop,
  onOpenUpgrade,
  onToggleTutorial,
  onDismissTutorial,
  onReturnToValley,
  onFocusCameraPreset,
}) => {
  const [showStatDetails, setShowStatDetails] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const sidebarRef = useRef<HTMLDivElement>(null);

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
      <div className="relative z-20 flex items-start justify-between gap-2.5 py-2.5 sm:py-3 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] pointer-events-none">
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

        <div className="pointer-events-auto flex items-center gap-2">
          <span className="relative h-8 inline-flex items-center gap-1 px-2.5 rounded-[7px] bg-[#3B2314] border border-[#D98B2B] shadow-[0_1.5px_0_rgba(36,20,9,0.45)] font-mono-hud text-xs font-bold text-[#FEF3C7]">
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
            className="md:hidden w-8 h-8 rounded-[7px] bg-[#FAF3E3] hover:bg-[#FFF7ED] border border-[#3B2314]/70 shadow-[0_1.5px_0_rgba(36,20,9,0.42)] inline-flex items-center justify-center text-[#2D1A0E] cursor-pointer"
          >
            <BookOpen className="w-4 h-4 text-[#9A3412]" />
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
          <div className="animate-tray-enter flex flex-col gap-2 p-2 rounded-r-[10px] bg-[#FAF3E3] dark:bg-[#1C1917] border border-l-0 border-[#3B2314]/70 dark:border-[#4A3628] shadow-[inset_0_1px_0_#FFFFFF,1.5px_2px_0_rgba(36,20,9,0.4)]">
            <button
              type="button"
              onClick={() => {
                setSidebarOpen(false);
                soundEffects.playClick();
                onOpenPantryShop();
              }}
              title="Warung Bahan Dasar"
              aria-label="Warung Bahan Dasar"
              className={`rpg-slot w-9 h-9 flex items-center justify-center rounded-[8px] border shadow-[inset_0_1px_0_rgba(255,255,255,0.75),0_1.5px_0_rgba(36,20,9,0.4)] hover:border-[#E86A17] cursor-pointer ${
                isAnyBasePantryEmpty
                  ? "bg-[#FFF3DE] border-[#E86A17] text-[#2D1A0E]"
                  : "bg-[#EFE4CE] hover:bg-[#FFF3DE] border-[#3B2314]/65 text-[#2D1A0E]"
              }`}
            >
              <span className="rpg-slot-icon inline-flex items-center justify-center">
                <RpgShopIcon size={16} />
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
              className="rpg-slot relative w-9 h-9 flex items-center justify-center rounded-[8px] bg-[#EFE4CE] hover:bg-[#FFF3DE] border border-[#3B2314]/65 shadow-[inset_0_1px_0_rgba(255,255,255,0.75),0_1.5px_0_rgba(36,20,9,0.4)] text-[#2D1A0E] hover:border-[#E86A17] cursor-pointer"
            >
              <span className="rpg-slot-icon inline-flex items-center justify-center">
                <RpgShopUpgradeIcon size={19} />
              </span>
              <span className="absolute -bottom-1 -right-1 min-w-[14px] h-[14px] px-0.5 rounded-[4px] bg-[#3B2314] text-[#FEF3C7] border border-[#D98B2B] font-mono-hud text-[9px] leading-none font-bold inline-flex items-center justify-center">
                {tierLevel}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSidebarOpen(false);
                soundEffects.playClick();
                onToggleTutorial();
              }}
              title="Alur Memasak"
              aria-label="Alur Memasak"
              className={`rpg-slot w-9 h-9 flex items-center justify-center rounded-[8px] border border-[#3B2314]/65 shadow-[inset_0_1px_0_rgba(255,255,255,0.75),0_1.5px_0_rgba(36,20,9,0.4)] hover:border-[#E86A17] cursor-pointer ${
                showTutorial
                  ? "bg-[#E86A17] text-white"
                  : "bg-[#EFE4CE] hover:bg-[#FFF3DE] text-[#2D1A0E]"
              }`}
            >
              <span className="rpg-slot-icon inline-flex items-center justify-center">
                <HelpCircle className="w-4 h-4" />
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
              className="rpg-slot w-9 h-9 flex items-center justify-center rounded-[8px] bg-[#E86A17] hover:bg-[#D85E10] border border-[#3B2314]/75 shadow-[inset_0_1px_0_rgba(255,245,220,0.45),0_1.5px_0_rgba(36,20,9,0.45)] text-white cursor-pointer"
            >
              <span className="rpg-slot-icon inline-flex items-center justify-center">
                <RpgValleyReturnIcon size={20} />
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
          className={`console-btn-bevel relative w-5 h-11 rounded-r-[8px] bg-[#FAF3E3] hover:bg-[#FFF3DE] dark:bg-[#1C1917] border border-l-0 border-[#3B2314]/70 dark:border-[#4A3628] shadow-[inset_0_1px_0_#FFFFFF,1.5px_2px_0_rgba(36,20,9,0.4)] text-[#2D1A0E] dark:text-white hover:text-[#E86A17] inline-flex items-center justify-center cursor-pointer transition-colors ${
            sidebarOpen ? "-ml-[1px]" : ""
          }`}
        >
          <RpgChevronRightIcon
            size={13}
            className={`transition-transform duration-150 ${sidebarOpen ? "rotate-180" : ""}`}
          />
        </button>
      </div>

      {/* Zero-Sentence Visual Icon Pipeline & Icon-Only Mobile Station Rail */}
      <div className="relative z-20 flex flex-col items-center gap-2 px-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] pointer-events-none">
        {showTutorial && (
          <div className="pointer-events-auto px-3 py-1.5 rounded-full bg-[#FAF3E3]/95 border border-[#3B2314]/75 shadow-[0_1.5px_0_rgba(36,20,9,0.4)] flex items-center gap-2">
            {(
              [
                { step: 0, Icon: Utensils },
                { step: 1, Icon: Soup },
                { step: 2, Icon: Layers },
                { step: 3, Icon: Flame },
                { step: 4, Icon: ChefHat },
              ] as const
            ).map(({ step, Icon }, idx) => (
              <React.Fragment key={step}>
                <span
                  className={`w-6 h-6 rounded-full inline-flex items-center justify-center transition-all ${
                    activeVisualStep === step
                      ? "bg-[#E86A17] text-white border border-[#3B2314] scale-110"
                      : activeVisualStep > step
                      ? "bg-[#16A34A] text-white"
                      : "bg-[#EFE4CE] text-[#6B4F37]"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </span>
                {idx < 4 && <ArrowRight className="w-3 h-3 text-[#8C7055]" />}
              </React.Fragment>
            ))}
            <button
              type="button"
              onClick={() => {
                soundEffects.playDismiss();
                onDismissTutorial();
              }}
              aria-label="Tutup Panduan"
              className="ml-0.5 w-5 h-5 rounded-full hover:bg-[#EFE4CE] inline-flex items-center justify-center text-[#5C3D23] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Icon-Only Portrait Station Switcher */}
        <div
          aria-label="Fokus Kamera Kedai"
          className="hidden portrait:flex md:hidden pointer-events-auto items-center gap-1.5 p-1 rounded-full bg-[#3B2314]/92 border-2 border-[#D98B2B] shadow-[0_3px_0_#241409]"
        >
          {(
            [
              { id: "ingredients", label: "Bahan", Icon: Utensils },
              { id: "prep", label: "Meja", Icon: Layers },
              { id: "stove", label: "Kompor", Icon: Flame },
              { id: "customers", label: "Tamu", Icon: Users },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = cameraPreset === id;
            return (
              <button
                key={id}
                type="button"
                aria-label={label}
                title={label}
                onClick={() => {
                  soundEffects.playTab();
                  onFocusCameraPreset(id);
                }}
                className={`w-10 h-9 rounded-full inline-flex items-center justify-center transition-all cursor-pointer ${
                  active
                    ? "bg-[#E86A17] text-white border border-[#241409] scale-105"
                    : "bg-[#FAF3E3] text-[#3B2314] hover:bg-[#FFF7ED]"
                }`}
              >
                <Icon className="w-4 h-4" />
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
};
