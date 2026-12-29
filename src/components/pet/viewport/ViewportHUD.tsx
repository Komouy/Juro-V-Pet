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
            navigate("/shop?tab=skins");
          }}
          title="Buka Toko & Dompet"
          aria-label={`Saldo: ${coins} Koin dan ${diamonds} Berlian`}
          className="console-btn-bevel w-full inline-flex items-center justify-center gap-2 px-2 py-1 rounded-[4px] bg-[#FDFBF7] border-2 border-charcoal shadow-[0_2px_0_#18181B] text-charcoal hover:border-juro-orange cursor-pointer transition-colors whitespace-nowrap"
        >
          <span className="inline-flex items-center gap-1">
            <RpgCoinIcon size={13} />
            <span className="font-mono-hud text-[11px] font-bold text-charcoal">
              {coins}
            </span>
          </span>
          <span className="w-0.5 h-3 bg-charcoal/25" aria-hidden="true" />
          <span className="inline-flex items-center gap-1">
            <RpgDiamondIcon size={12} />
            <span className="font-mono-hud text-[11px] font-bold text-cyan-700">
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
        />

        <button
          type="button"
          onClick={openJournal}
          className="console-btn-bevel w-full flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-[4px] bg-[#FDFBF7] border-2 border-charcoal shadow-[0_2px_0_#18181B] text-charcoal hover:border-juro-orange cursor-pointer transition-colors"
          title="Buka Misi Harian Lembah"
          aria-label="Buka Misi Harian"
        >
          <RpgQuestScrollIcon size={16} />
          {pendingQuestsCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-[2px] bg-juro-orange text-white font-mono-hud text-[10px] font-bold leading-none">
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
            className="console-btn-bevel flex items-center justify-center py-1.5 rounded-[4px] bg-[#FDFBF7] border-2 border-charcoal shadow-[0_2px_0_#18181B] text-charcoal hover:border-juro-orange cursor-pointer transition-colors"
          >
            {soundEnabled ? (
              <RpgSoundOnIcon size={15} className="text-emerald-600" />
            ) : (
              <RpgSoundOffIcon size={15} className="text-neutral-400" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              soundEffects.playTab();
              navigate("/settings");
            }}
            title="Buka Pengaturan"
            aria-label="Buka Pengaturan"
            className="console-btn-bevel flex items-center justify-center py-1.5 rounded-[4px] bg-[#FDFBF7] border-2 border-charcoal shadow-[0_2px_0_#18181B] text-charcoal hover:border-juro-orange cursor-pointer transition-colors"
          >
            <RpgGearIcon size={15} />
          </button>
        </div>

        {partnerPet && (
          <div className="w-full flex items-center justify-center gap-1.5 px-2 py-1 rounded-[4px] bg-[#FDFBF7] border-2 border-charcoal shadow-[0_2px_0_#18181B]">
            <span className="font-mono-hud text-[10px] font-bold text-charcoal truncate">
              {partnerPet.name} · Lv.{partnerPet.level} · {partnerPet.isOnline ? "Aktif" : "Jeda"}
            </span>
          </div>
        )}
      </div>
    </>
  );
};
