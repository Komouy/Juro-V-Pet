import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import type * as THREE from "three";
import type { PetBehaviorState } from "../../../types/pet";
import type { PartnerPetState } from "../../../types/caregiver";
import {
  RpgBellIcon,
  RpgChevronRightIcon,
  RpgCoinIcon,
  RpgDiamondIcon,
  RpgGearIcon,
  RpgPlayIcon,
  RpgQuestScrollIcon,
} from "../../ui/JuroRpgIcons";
import { soundEffects } from "../../../engine/audio/soundEffects";
import { notificationService } from "../../../services/notificationService";
import { useGameStore } from "../../../stores/gameStore";
import { usePetStore } from "../../../stores/petStore";
import { useUIStore } from "../../../stores/uiStore";
import { StatBars } from "./StatBars";
import { MiniMap } from "./MiniMap";
import { JuroAnalogJoystick } from "../../ui/JuroAnalogJoystick";
import { setJuroAnalogInput } from "../../../features/character/analogInput";
import {
  resolveNearbyInteractable,
  type NearbyInteractable,
} from "../../../domain/world/nearbyInteractable";
import type { StoryHudHighlightTarget } from "../../../data/storyTutorialCatalog";
import { ContextActionButton } from "./ContextActionButton";

export interface ViewportHUDProps {
  name: string;
  level: number;
  hunger: number;
  energy: number;
  happiness: number;
  cleanliness: number;
  affection: number;
  currentState: PetBehaviorState;
  showStatDetails: boolean;
  onToggleStatDetails: () => void;
  onFocusJuro?: () => void;
  onOpenTray: (action: "food" | "toy" | "sleep" | "bath" | "backpack") => void;
  isScenePaused: boolean;
  isFishingOpen?: boolean;
  isActionTrayOpen?: boolean;
  isNpcDialogueOpen?: boolean;
  isSittingOnBench?: boolean;
  isBouncingOnTrampoline?: boolean;
  onTriggerNearbyAction?: (target: NearbyInteractable) => void;
  onAnalogEngage?: () => void;
  juroWorldPosRef: React.RefObject<THREE.Vector3>;
  juroYawRef: React.RefObject<number>;
  onNavigateToPoint?: (point: { x: number; z: number }) => void;
  onActivateLandmarkPin?: (pinId: string, target: { x: number; z: number }) => void;
  openJournal: () => void;
  openMemoryBook?: () => void;
  pendingQuestsCount: number;
  partnerPet: PartnerPetState | null;
  storyHighlight?: StoryHudHighlightTarget;
}

/**
 * Clean minimal HUD for the 3D valley viewport:
 * - Top-Left: Compact 4-stat bar
 * - Middle-Left Edge: Slim collapsible `>` mini-sidebar containing Misi, Notifikasi, and Pengaturan
 * - Top-Right: Wallet + MiniMap only
 */
export const ViewportHUD: React.FC<ViewportHUDProps> = ({
  name,
  level,
  hunger,
  energy,
  happiness,
  cleanliness,
  affection,
  currentState,
  showStatDetails,
  onToggleStatDetails,
  onFocusJuro,
  onOpenTray,
  isScenePaused,
  isFishingOpen = false,
  isActionTrayOpen = false,
  isNpcDialogueOpen = false,
  isSittingOnBench = false,
  isBouncingOnTrampoline = false,
  onTriggerNearbyAction,
  onAnalogEngage,
  juroWorldPosRef,
  juroYawRef,
  onNavigateToPoint,
  onActivateLandmarkPin,
  openJournal,
  openMemoryBook,
  pendingQuestsCount: _pendingQuestsCount,
  partnerPet,
  storyHighlight = null,
}) => {
  const navigate = useNavigate();
  const coins = useGameStore((s) => s.coins);
  const diamonds = useGameStore((s) => s.crystals.diamond ?? 0);
  const actionMenuStyle = useUIStore((s) => s.actionMenuStyle);
  const isDockMode = actionMenuStyle === "dock";
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [nearbyTarget, setNearbyTarget] = useState<NearbyInteractable | null>(null);
  const sidebarRef = useRef<HTMLDivElement>(null);
  const analogEngagedRef = useRef(false);
  const nearbyIdRef = useRef<string | null>(null);
  const [notifEnabled, setNotifEnabled] = useState(() =>
    notificationService.isEnabled()
  );

  const canPollNearby =
    Boolean(onTriggerNearbyAction) &&
    !isScenePaused &&
    !isFishingOpen &&
    !isActionTrayOpen &&
    !isNpcDialogueOpen;

  useEffect(() => {
    if (!canPollNearby) return;
    const sample = () => {
      const pos = juroWorldPosRef.current;
      if (!pos) return;
      const next = resolveNearbyInteractable(pos.x, pos.z, {
        previousId: nearbyIdRef.current,
        isSleeping: currentState === "sleep",
        isSittingOnBench,
        isBouncingOnTrampoline,
      });
      const nextId = next?.id ?? null;
      if (nextId !== nearbyIdRef.current) {
        nearbyIdRef.current = nextId;
        setNearbyTarget(next);
      }
    };
    const initTimer = window.setTimeout(sample, 0);
    const interval = window.setInterval(sample, 140);
    return () => {
      window.clearTimeout(initTimer);
      window.clearInterval(interval);
    };
  }, [
    canPollNearby,
    juroWorldPosRef,
    currentState,
    isSittingOnBench,
    isBouncingOnTrampoline,
  ]);

  const visibleNearbyTarget = canPollNearby ? nearbyTarget : null;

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

  const handleToggleNotifications = async () => {
    if (!notifEnabled) {
      const granted = await notificationService.requestPermission();
      if (granted) {
        setNotifEnabled(true);
        notificationService.setEnabled(true);
        const pet = usePetStore.getState();
        void notificationService.scheduleBackgroundAlerts(
          {
            hunger: pet.hunger,
            energy: pet.energy,
            cleanliness: pet.cleanliness,
          },
          pet.name
        );
        soundEffects.playSuccess();
      } else {
        soundEffects.playWarning();
      }
    } else {
      setNotifEnabled(false);
      notificationService.setEnabled(false);
      void notificationService.cancelScheduledAlerts();
      soundEffects.playDismiss();
    }
  };

  return (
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
        onToggleStatDetails={onToggleStatDetails}
        onFocusJuro={onFocusJuro}
        onOpenTray={onOpenTray}
      />

      {/* Middle-Left Collapsible Mini Sidebar (Misi Harian, Notifikasi, Pengaturan) */}
      <div
        ref={sidebarRef}
        onPointerDown={(e) => e.stopPropagation()}
        className="absolute left-[env(safe-area-inset-left,0px)] top-1/2 -translate-y-1/2 z-30 pointer-events-auto flex items-center select-none"
      >
        {sidebarOpen && (
          <div className="animate-sidebar-drawer-enter flex flex-col gap-2.5 land-short:gap-2 p-2.5 land-short:p-2.5 rounded-r-[11px] bg-[#FAF3E3] dark:bg-[#1C1917] border border-l-0 border-[#3B2314]/70 dark:border-[#4A3628] shadow-[inset_0_1px_0_#FFFFFF,1.5px_2px_0_rgba(36,20,9,0.4)]">
            <button
              type="button"
              onClick={() => {
                setSidebarOpen(false);
                openJournal();
              }}
              className="rpg-slot w-11 h-11 land-short:w-11 land-short:h-11 flex items-center justify-center rounded-[9px] bg-[#EFE4CE] hover:bg-[#FFF3DE] border border-[#3B2314]/65 shadow-[inset_0_1px_0_rgba(255,255,255,0.75),0_1.5px_0_rgba(36,20,9,0.4)] text-[#2D1A0E] hover:border-[#E86A17] cursor-pointer"
              title="Pratinjau Misi Harian & Pesanan, klaim di Papan Pengumuman"
              aria-label="Buka Misi Harian"
            >
              <span className="rpg-slot-icon inline-flex items-center">
                <RpgQuestScrollIcon size={21} />
              </span>
            </button>

            <button
              type="button"
              onClick={handleToggleNotifications}
              title={notifEnabled ? "Matikan Notifikasi" : "Aktifkan Notifikasi"}
              aria-label={notifEnabled ? "Matikan Notifikasi" : "Aktifkan Notifikasi"}
              className="rpg-slot w-11 h-11 land-short:w-11 land-short:h-11 flex items-center justify-center rounded-[9px] bg-[#EFE4CE] hover:bg-[#FFF3DE] border border-[#3B2314]/65 shadow-[inset_0_1px_0_rgba(255,255,255,0.75),0_1.5px_0_rgba(36,20,9,0.4)] text-[#2D1A0E] hover:border-[#E86A17] cursor-pointer"
            >
              <span className="rpg-slot-icon relative inline-flex items-center justify-center">
                <RpgBellIcon
                  size={20}
                  className={notifEnabled ? "opacity-100" : "opacity-65"}
                />
                {!notifEnabled && (
                  <svg
                    viewBox="0 0 16 16"
                    width={20}
                    height={20}
                    className="absolute inset-0 m-auto pointer-events-none"
                    aria-hidden="true"
                  >
                    <line
                      x1="2.5"
                      y1="2.5"
                      x2="13.5"
                      y2="13.5"
                      stroke="#EFE4CE"
                      strokeWidth="3.2"
                      strokeLinecap="round"
                    />
                    <line
                      x1="2.5"
                      y1="2.5"
                      x2="13.5"
                      y2="13.5"
                      stroke="#C83E43"
                      strokeWidth="2.1"
                      strokeLinecap="round"
                    />
                  </svg>
                )}
              </span>
            </button>

            {openMemoryBook && (
              <button
                type="button"
                data-testid="sidebar-memory-book-btn"
                onClick={() => {
                  setSidebarOpen(false);
                  soundEffects.playClick();
                  openMemoryBook();
                }}
                className="rpg-slot w-11 h-11 land-short:w-11 land-short:h-11 flex items-center justify-center rounded-[9px] bg-[#EFE4CE] hover:bg-[#FFF3DE] border border-[#3B2314]/65 shadow-[inset_0_1px_0_rgba(255,255,255,0.75),0_1.5px_0_rgba(36,20,9,0.4)] text-[#2D1A0E] hover:border-[#E86A17] cursor-pointer"
                title="Buka Buku Kenangan dan Koleksi"
                aria-label="Buka Buku Kenangan"
              >
                <span className="rpg-slot-icon inline-flex items-center">
                  <svg viewBox="0 0 24 24" width={20} height={20} fill="none" aria-hidden="true">
                    <path
                      d="M4.5 5.5A2.5 2.5 0 0 1 7 3h11.5v16.5H7A2.5 2.5 0 0 0 4.5 22V5.5Z"
                      fill="#E89E54"
                      stroke="#3B2314"
                      strokeWidth="1.65"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M4.5 19.5A2.5 2.5 0 0 1 7 17h11.5"
                      stroke="#3B2314"
                      strokeWidth="1.65"
                      strokeLinecap="round"
                    />
                    <line x1="9" y1="8" x2="15" y2="8" stroke="#FAF3E3" strokeWidth="1.6" strokeLinecap="round" />
                    <line x1="9" y1="11.5" x2="13.5" y2="11.5" stroke="#FAF3E3" strokeWidth="1.6" strokeLinecap="round" />
                  </svg>
                </span>
              </button>
            )}

            <button
              data-sidebar-guide-btn="true"
              type="button"
              onClick={() => {
                setSidebarOpen(false);
                soundEffects.playClick();
                useUIStore.getState().markIntroSeen();
                useUIStore.getState().startValleyTour();
              }}
              className="rpg-slot w-11 h-11 land-short:w-11 land-short:h-11 flex items-center justify-center rounded-[9px] bg-[#EFE4CE] hover:bg-[#FFF3DE] border border-[#3B2314]/65 shadow-[inset_0_1px_0_rgba(255,255,255,0.75),0_1.5px_0_rgba(36,20,9,0.4)] text-[#2D1A0E] hover:border-[#E86A17] cursor-pointer"
              title="Buka Panduan Lembah"
              aria-label="Buka Panduan Lembah"
            >
              <span className="rpg-slot-icon inline-flex items-center">
                <RpgPlayIcon size={20} />
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSidebarOpen(false);
                soundEffects.playTab();
                navigate("/settings");
              }}
              title="Buka Pengaturan"
              aria-label="Buka Pengaturan"
              className="rpg-slot w-11 h-11 land-short:w-11 land-short:h-11 flex items-center justify-center rounded-[9px] bg-[#EFE4CE] hover:bg-[#FFF3DE] border border-[#3B2314]/65 shadow-[inset_0_1px_0_rgba(255,255,255,0.75),0_1.5px_0_rgba(36,20,9,0.4)] text-[#2D1A0E] hover:border-[#E86A17] cursor-pointer"
            >
              <span className="rpg-slot-icon inline-flex items-center">
                <RpgGearIcon size={20} />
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
          title={sidebarOpen ? "Tutup menu" : "Menu cepat"}
          className={`console-btn-bevel w-8 h-16 land-short:w-8 land-short:h-15 rounded-r-[9px] bg-[#FAF3E3] hover:bg-[#FFF3DE] dark:bg-[#1C1917] border border-l-0 border-[#3B2314]/70 dark:border-[#4A3628] shadow-[inset_0_1px_0_#FFFFFF,1.5px_2px_0_rgba(36,20,9,0.4)] text-[#2D1A0E] dark:text-white hover:text-[#E86A17] inline-flex items-center justify-center cursor-pointer transition-colors ${
            sidebarOpen ? "-ml-[1px]" : ""
          } ${storyHighlight === "sidebar" ? "ring-2 ring-[#E86A17]/80" : ""}`}
        >
          <RpgChevronRightIcon
            size={18}
            className={`transition-transform duration-150 ${sidebarOpen ? "rotate-180" : ""}`}
          />
        </button>
      </div>

      {/* Top-Right HUD Instrument Column (Wallet + MiniMap Only) */}
      <div className="absolute top-2.5 sm:top-3 land-short:top-1.5 right-[max(0.75rem,env(safe-area-inset-right))] z-30 pointer-events-auto flex flex-col items-end gap-2 land-short:gap-1.5">
        <button
          type="button"
          onClick={() => {
            soundEffects.playClick();
            navigate("/topup");
          }}
          title="Top Up Berlian"
          aria-label={`Saldo: ${coins} Koin dan ${diamonds} Berlian`}
          className="console-btn-bevel w-full inline-flex items-center justify-center gap-2 land-short:gap-1.5 px-2.5 py-1 land-short:px-2 land-short:py-0.5 rounded-[8px] land-short:rounded-[6px] bg-[#3B2314] border border-[#D98B2B] shadow-[inset_0_1px_0_rgba(255,240,200,0.22),0_1.5px_0_#241409] text-[#FEF3C7] hover:bg-[#4F311D] hover:border-[#F5B951] cursor-pointer transition-colors whitespace-nowrap"
        >
          <span className="inline-flex items-center gap-1">
            <RpgCoinIcon size={13} />
            <span className="font-mono-hud text-[11px] land-short:text-[10px] font-bold text-[#FEF3C7]">
              {coins}
            </span>
          </span>
          <span className="w-0.5 h-3 land-short:h-2.5 bg-[#D98B2B]/65" aria-hidden="true" />
          <span className="inline-flex items-center gap-1">
            <RpgDiamondIcon size={12} />
            <span className="font-mono-hud text-[11px] land-short:text-[10px] font-bold text-sky-300">
              {diamonds}
            </span>
          </span>
        </button>

        <div className={storyHighlight === "minimap" ? "rounded-[10px] ring-2 ring-[#E86A17]/80" : ""}>
          <MiniMap
            playerX={0}
            playerZ={0}
            isPaused={isScenePaused}
            juroWorldPosRef={juroWorldPosRef}
            juroYawRef={juroYawRef}
            partnerPet={partnerPet}
            onNavigateToPoint={onNavigateToPoint}
            onActivateLandmarkPin={onActivateLandmarkPin}
          />
        </div>
      </div>

      {/* Analog Bulat 360° World Juro (khusus mobile/touch; desktop memakai klik tanah) */}
      {!isScenePaused && !isFishingOpen && (
        <JuroAnalogJoystick
          ariaLabel="Analog Jalan Juro"
          positionClassName={
            isDockMode
              ? "left-[max(3.5rem,calc(env(safe-area-inset-left)+3rem))] bottom-[max(6rem,calc(env(safe-area-inset-bottom)+5.5rem))] landscape:bottom-[max(2.75rem,calc(env(safe-area-inset-bottom)+2.35rem))]"
              : undefined
          }
          className={isActionTrayOpen ? "portrait:hidden" : ""}
          onMove={(x, y) => {
            const isEngaged = Math.hypot(x, y) > 0.08;
            if (isEngaged) {
              if (!analogEngagedRef.current) {
                analogEngagedRef.current = true;
                onAnalogEngage?.();
              }
            } else {
              analogEngagedRef.current = false;
            }
            setJuroAnalogInput(x, y);
          }}
        />
      )}

      {/* Tombol Aksi Kontekstual Jempol Kanan (muncul saat Juro dekat objek 3D) */}
      {onTriggerNearbyAction && (
        <ContextActionButton
          target={visibleNearbyTarget}
          isDockMode={isDockMode}
          onActivate={onTriggerNearbyAction}
        />
      )}
    </>
  );
};
