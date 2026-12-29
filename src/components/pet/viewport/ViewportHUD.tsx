import React from "react";
import { useNavigate } from "react-router-dom";
import type * as THREE from "three";
import type { PetBehaviorState } from "../../../types/pet";
import type { PartnerPetState } from "../../../types/caregiver";
import {
  RpgCoinIcon,
  RpgDiamondIcon,
  RpgGearIcon,
  RpgQuestScrollIcon,
  RpgSoundOffIcon,
  RpgSoundOnIcon,
} from "../../ui/JuroRpgIcons";
import { soundEffects } from "../../../engine/audio/soundEffects";
import { useGameStore } from "../../../stores/gameStore";
import { useUIStore } from "../../../stores/uiStore";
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
 * MiniMap + Wallet + Misi + Sound + Settings controls (right).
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
  const soundEnabled = useUIStore((s) => s.soundEnabled);
  const toggleSound = useUIStore((s) => s.toggleSound);

  const handleToggleSound = () => {
    soundEffects.unlockAudio();
    if (!soundEnabled) {
      toggleSound();
      soundEffects.playToggle(true);
    } else {
      soundEffects.playToggle(false);
      toggleSound();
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

      {/* Top-Right HUD Instrument Column (Wallet + MiniMap + Misi + Suara/Pengaturan + Partner) */}
      <div className="absolute top-2.5 sm:top-3 right-2.5 sm:right-3 z-30 pointer-events-auto flex flex-col items-end gap-1.5">
        <button
          type="button"
          onClick={() => {
            soundEffects.playClick();
            navigate("/topup");
          }}
          title="Top Up Berlian (Segera Hadir)"
          aria-label={`Saldo: ${coins} Koin dan ${diamonds} Berlian`}
          className="console-btn-bevel w-full inline-flex items-center justify-center gap-2 px-2.5 py-1 rounded-full bg-[#3E2411] dark:bg-[#09090B] border-2 border-[#D97706] shadow-[0_3px_0_#241409] text-[#FEF3C7] hover:border-[#FDE047] hover:-translate-y-[1px] cursor-pointer transition-all whitespace-nowrap"
        >
          <span className="inline-flex items-center gap-1">
            <RpgCoinIcon size={13} />
            <span className="font-mono-hud text-[11px] font-bold text-[#FEF3C7]">
              {coins}
            </span>
          </span>
          <span className="w-0.5 h-3 bg-[#D97706]/50" aria-hidden="true" />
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
          className="rpg-slot w-full flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-[7px] bg-[#F5EFE2] dark:bg-[#121216] border-2 border-[#3E2411] dark:border-[#4A3728] shadow-[inset_0_1.5px_0_rgba(255,255,255,0.75),0_3px_0_#241409] text-[#3E2411] dark:text-neutral-100 hover:border-juro-orange cursor-pointer"
          title="Pratinjau Misi Harian & Pesanan (klaim di Papan Pengumuman)"
          aria-label="Buka Misi Harian"
        >
          <span className="rpg-slot-icon inline-flex items-center">
            <RpgQuestScrollIcon size={16} />
          </span>
          {pendingQuestsCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-[3px] bg-juro-orange text-white border border-[#3E2411] font-mono-hud text-[10px] font-bold leading-none">
              {pendingQuestsCount}
            </span>
          )}
        </button>

        <div className="w-full grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={handleToggleSound}
            title={soundEnabled ? "Matikan Suara" : "Aktifkan Suara"}
            aria-label={soundEnabled ? "Matikan Suara" : "Aktifkan Suara"}
            className="rpg-slot flex items-center justify-center py-1.5 rounded-[7px] bg-[#F5EFE2] dark:bg-[#121216] border-2 border-[#3E2411] dark:border-[#4A3728] shadow-[inset_0_1.5px_0_rgba(255,255,255,0.75),0_3px_0_#241409] text-[#3E2411] dark:text-neutral-100 hover:border-juro-orange cursor-pointer"
          >
            <span className="rpg-slot-icon inline-flex items-center">
              {soundEnabled ? (
                <RpgSoundOnIcon size={15} className="text-emerald-600" />
              ) : (
                <RpgSoundOffIcon size={15} className="text-neutral-400" />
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
            className="rpg-slot flex items-center justify-center py-1.5 rounded-[7px] bg-[#F5EFE2] dark:bg-[#121216] border-2 border-[#3E2411] dark:border-[#4A3728] shadow-[inset_0_1.5px_0_rgba(255,255,255,0.75),0_3px_0_#241409] text-[#3E2411] dark:text-neutral-100 hover:border-juro-orange cursor-pointer"
          >
            <span className="rpg-slot-icon inline-flex items-center">
              <RpgGearIcon size={15} />
            </span>
          </button>
        </div>

        {partnerPet && (
          <div className="w-full flex items-center justify-center gap-1.5 px-2 py-1 rounded-[6px] bg-[#F5EFE2] dark:bg-[#121216] border-2 border-[#3E2411] dark:border-[#4A3728] shadow-[0_3px_0_#241409]">
            <span
              className={`w-2 h-2 rounded-full border border-[#3E2411] shrink-0 ${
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
