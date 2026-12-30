import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import type * as THREE from "three";
import type { PetBehaviorState } from "../../../types/pet";
import type { PartnerPetState } from "../../../types/caregiver";
import {
  RpgBellIcon,
  RpgCoinIcon,
  RpgDiamondIcon,
  RpgGearIcon,
  RpgQuestScrollIcon,
} from "../../ui/JuroRpgIcons";
import { soundEffects } from "../../../engine/audio/soundEffects";
import { notificationService } from "../../../services/notificationService";
import { useGameStore } from "../../../stores/gameStore";
import { StatBars } from "./StatBars";
import { MiniMap } from "./MiniMap";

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
  onOpenTray: (action: "food" | "toy" | "sleep" | "bath" | "backpack") => void;
  isScenePaused: boolean;
  juroWorldPosRef: React.RefObject<THREE.Vector3>;
  juroYawRef: React.RefObject<number>;
  onNavigateToPoint?: (point: { x: number; z: number }) => void;
  onActivateLandmarkPin?: (pinId: string, target: { x: number; z: number }) => void;
  openJournal: () => void;
  pendingQuestsCount: number;
  partnerPet: PartnerPetState | null;
}

/**
 * Overlay HUD for the 3D valley viewport: StatBars (left) and
 * MiniMap + Wallet + Misi + Notification + Settings controls (right).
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
  onOpenTray,
  isScenePaused,
  juroWorldPosRef,
  juroYawRef,
  onNavigateToPoint,
  onActivateLandmarkPin,
  openJournal,
  pendingQuestsCount,
  partnerPet,
}) => {
  const navigate = useNavigate();
  const coins = useGameStore((s) => s.coins);
  const diamonds = useGameStore((s) => s.crystals.diamond ?? 0);
  const [notifEnabled, setNotifEnabled] = useState(() =>
    notificationService.isEnabled()
  );

  const handleToggleNotifications = async () => {
    if (!notifEnabled) {
      const granted = await notificationService.requestPermission();
      if (granted) {
        setNotifEnabled(true);
        notificationService.setEnabled(true);
        soundEffects.playSuccess();
      } else {
        soundEffects.playWarning();
      }
    } else {
      setNotifEnabled(false);
      notificationService.setEnabled(false);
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
        onOpenTray={onOpenTray}
      />

      {/* Top-Right HUD Instrument Column (Wallet + MiniMap + Misi + Notifikasi/Pengaturan + Partner) */}
      <div className="absolute top-2.5 sm:top-3 right-2.5 sm:right-3 z-30 pointer-events-auto flex flex-col items-end gap-1.5">
        <button
          type="button"
          onClick={() => {
            soundEffects.playClick();
            navigate("/topup");
          }}
          title="Top Up Berlian (Segera Hadir)"
          aria-label={`Saldo: ${coins} Koin dan ${diamonds} Berlian`}
          className="console-btn-bevel w-full inline-flex items-center justify-center gap-2 px-2.5 py-1 rounded-[8px] bg-[#3B2314] border-2 border-[#D98B2B] shadow-[inset_0_1px_0_rgba(255,240,200,0.22),0_3px_0_#241409] text-[#FEF3C7] hover:bg-[#4F311D] hover:border-[#F5B951] cursor-pointer transition-colors whitespace-nowrap"
        >
          <span className="inline-flex items-center gap-1">
            <RpgCoinIcon size={13} />
            <span className="font-mono-hud text-[11px] font-bold text-[#FEF3C7]">
              {coins}
            </span>
          </span>
          <span className="w-0.5 h-3 bg-[#D98B2B]/65" aria-hidden="true" />
          <span className="inline-flex items-center gap-1">
            <RpgDiamondIcon size={12} />
            <span className="font-mono-hud text-[11px] font-bold text-sky-300">
              {diamonds}
            </span>
          </span>
        </button>

        <MiniMap
          playerX={0}
          playerZ={0}
          isPaused={isScenePaused}
          juroWorldPosRef={juroWorldPosRef}
          juroYawRef={juroYawRef}
          onNavigateToPoint={onNavigateToPoint}
          onActivateLandmarkPin={onActivateLandmarkPin}
        />

        <button
          type="button"
          onClick={() => openJournal()}
          className="rpg-slot w-full flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-[8px] bg-[#FAF3E3] border-2 border-[#3B2314] shadow-[inset_0_2px_0_#FFFFFF,0_3px_0_#241409] text-[#2D1A0E] hover:border-[#E86A17] cursor-pointer"
          title="Pratinjau Misi Harian & Pesanan (klaim di Papan Pengumuman)"
          aria-label="Buka Misi Harian"
        >
          <span className="rpg-slot-icon inline-flex items-center">
            <RpgQuestScrollIcon size={16} />
          </span>
          {pendingQuestsCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-[4px] bg-[#E86A17] text-white border border-[#3B2314] font-mono-hud text-[10px] font-bold leading-none">
              {pendingQuestsCount}
            </span>
          )}
        </button>

        <div className="w-full grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={handleToggleNotifications}
            title={notifEnabled ? "Matikan Notifikasi" : "Aktifkan Notifikasi"}
            aria-label={notifEnabled ? "Matikan Notifikasi" : "Aktifkan Notifikasi"}
            className="rpg-slot flex items-center justify-center py-1.5 rounded-[8px] bg-[#FAF3E3] border-2 border-[#3B2314] shadow-[inset_0_2px_0_#FFFFFF,0_3px_0_#241409] text-[#2D1A0E] hover:border-[#E86A17] cursor-pointer"
          >
            <span className="rpg-slot-icon relative inline-flex items-center justify-center">
              <RpgBellIcon
                size={15}
                className={notifEnabled ? "opacity-100" : "opacity-65"}
              />
              {!notifEnabled && (
                <svg
                  viewBox="0 0 16 16"
                  width={16}
                  height={16}
                  className="absolute inset-0 m-auto pointer-events-none"
                  aria-hidden="true"
                >
                  <line
                    x1="2.5"
                    y1="2.5"
                    x2="13.5"
                    y2="13.5"
                    stroke="#FAF3E3"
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

          <button
            type="button"
            onClick={() => {
              soundEffects.playTab();
              navigate("/settings");
            }}
            title="Buka Pengaturan"
            aria-label="Buka Pengaturan"
            className="rpg-slot flex items-center justify-center py-1.5 rounded-[8px] bg-[#FAF3E3] border-2 border-[#3B2314] shadow-[inset_0_2px_0_#FFFFFF,0_3px_0_#241409] text-[#2D1A0E] hover:border-[#E86A17] cursor-pointer"
          >
            <span className="rpg-slot-icon inline-flex items-center">
              <RpgGearIcon size={15} />
            </span>
          </button>
        </div>

        {partnerPet && (
          <div className="w-full flex items-center justify-center gap-1.5 px-2 py-1 rounded-[7px] bg-[#FAF3E3] dark:bg-[#1C1917] border-2 border-[#3B2314] dark:border-[#4A3628] shadow-[0_3px_0_#241409]">
            <span
              className={`w-2 h-2 rounded-full border border-[#3B2314] shrink-0 ${
                partnerPet.isOnline ? "bg-emerald-500" : "bg-amber-400"
              }`}
              aria-hidden="true"
            />
            <span className="font-mono-hud text-[10px] font-bold text-[#2D1A0E] dark:text-neutral-100 truncate">
              {partnerPet.name} · Lv.{partnerPet.level} · {partnerPet.isOnline ? "Aktif" : "Jeda"}
            </span>
          </div>
        )}
      </div>
    </>
  );
};
