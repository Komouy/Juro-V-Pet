import React from "react";
import { ItemIllustration } from "../../items/ItemIllustration";
import { soundEffects } from "../../../engine/audio/soundEffects";

export interface ActionDockProps {
  activeTray: "none" | "food" | "toy" | "bath";
  onSelectTray: (tray: "food" | "toy" | "bath") => void;
  onToggleSleep: () => void;
  onPet?: () => void;
  onToggleBackpack: () => void;
  isBackpackOpen: boolean;
  onToggleChat: () => void;
  isChatOpen: boolean;
  currentState: string;
  hunger: number;
  energy: number;
  happiness: number;
  cleanliness: number;
  totalFoodStock: number;
}

const PixelBackpackIcon: React.FC<{ size?: number }> = ({ size = 24 }) => (
  <svg
    viewBox="0 0 32 32"
    width={size}
    height={size}
    shapeRendering="crispEdges"
    className="shrink-0"
    aria-hidden="true"
  >
    {/* Shadow */}
    <rect x="7" y="27" width="18" height="3" fill="#18181B" opacity="0.3" />
    {/* Outline */}
    <rect x="8" y="7" width="16" height="20" fill="#18181B" />
    <rect x="6" y="10" width="20" height="17" fill="#18181B" />
    {/* Handle / Top loop */}
    <rect x="12" y="4" width="8" height="4" fill="#18181B" />
    <rect x="14" y="5" width="4" height="2" fill="#EFE9DC" />
    {/* Main Rucksack Body */}
    <rect x="8" y="11" width="16" height="15" fill="#B45309" />
    <rect x="7" y="12" width="18" height="13" fill="#D97706" />
    {/* Top Flap */}
    <rect x="8" y="8" width="16" height="6" fill="#92400E" />
    {/* Front Pocket */}
    <rect x="10" y="18" width="12" height="7" fill="#18181B" />
    <rect x="11" y="19" width="10" height="5" fill="#F59E0B" />
    {/* Metal Buckles */}
    <rect x="11" y="14" width="2" height="3" fill="#FEF08A" />
    <rect x="19" y="14" width="2" height="3" fill="#FEF08A" />
  </svg>
);

const PixelChatIcon: React.FC<{ size?: number }> = ({ size = 24 }) => (
  <svg
    viewBox="0 0 32 32"
    width={size}
    height={size}
    shapeRendering="crispEdges"
    className="shrink-0"
    aria-hidden="true"
  >
    {/* Shadow */}
    <rect x="6" y="25" width="20" height="3" fill="#18181B" opacity="0.3" />
    {/* Outline */}
    <rect x="5" y="6" width="22" height="16" fill="#18181B" />
    <rect x="7" y="4" width="18" height="20" fill="#18181B" />
    {/* Speech Tail */}
    <rect x="8" y="22" width="6" height="4" fill="#18181B" />
    <rect x="6" y="24" width="4" height="3" fill="#18181B" />
    {/* Bubble Fill */}
    <rect x="7" y="6" width="18" height="15" fill="#FDE68A" />
    <rect x="8" y="21" width="4" height="3" fill="#FDE68A" />
    {/* Highlight */}
    <rect x="8" y="7" width="15" height="2" fill="#FEF3C7" />
    {/* 3 Dialog Dots */}
    <rect x="10" y="13" width="2" height="3" fill="#78350F" />
    <rect x="15" y="13" width="2" height="3" fill="#78350F" />
    <rect x="20" y="13" width="2" height="3" fill="#78350F" />
  </svg>
);

const PixelSunWakeIcon: React.FC<{ size?: number }> = ({ size = 24 }) => (
  <svg
    viewBox="0 0 32 32"
    width={size}
    height={size}
    shapeRendering="crispEdges"
    className="shrink-0"
    aria-hidden="true"
  >
    {/* Sun Outline */}
    <rect x="10" y="10" width="12" height="12" fill="#18181B" />
    {/* Sun Rays */}
    <rect x="15" y="4" width="2" height="4" fill="#F59E0B" />
    <rect x="15" y="24" width="2" height="4" fill="#F59E0B" />
    <rect x="4" y="15" width="4" height="2" fill="#F59E0B" />
    <rect x="24" y="15" width="4" height="2" fill="#F59E0B" />
    <rect x="7" y="7" width="3" height="3" fill="#F59E0B" />
    <rect x="22" y="7" width="3" height="3" fill="#F59E0B" />
    <rect x="7" y="22" width="3" height="3" fill="#F59E0B" />
    <rect x="22" y="22" width="3" height="3" fill="#F59E0B" />
    {/* Sun Core */}
    <rect x="11" y="11" width="10" height="10" fill="#FBBF24" />
    <rect x="13" y="13" width="4" height="4" fill="#FEF08A" />
  </svg>
);

export const ActionDock: React.FC<ActionDockProps> = ({
  activeTray,
  onSelectTray,
  onToggleSleep,
  onToggleBackpack,
  isBackpackOpen,
  onToggleChat,
  isChatOpen,
  currentState,
  hunger,
  energy,
  happiness,
  cleanliness,
  totalFoodStock,
}) => {
  const isSleeping = currentState === "sleep";

  const handleTrayClick = (tray: "food" | "toy" | "bath") => {
    soundEffects.playPop();
    onSelectTray(tray);
  };

  return (
    <nav
      aria-label="Aksi Perawatan Juro"
      className="absolute bottom-2.5 sm:bottom-3.5 left-1/2 -translate-x-1/2 z-20 flex items-center justify-center gap-1 sm:gap-1.5 p-1.5 rounded-[6px] bg-[#EFE9DC] dark:bg-[#141519] border-2 border-charcoal dark:border-[#4A4E5E] shadow-[0_4px_0_#18181B] dark:shadow-[0_4px_0_#09090B] max-w-[calc(100vw-0.75rem)] overflow-x-auto select-none"
    >
      {/* 1. Makan (SVG Orange Slice) */}
      <button
        type="button"
        onClick={() => handleTrayClick("food")}
        className={`console-btn-bevel relative flex flex-col items-center justify-center min-w-[50px] sm:min-w-[60px] h-12 sm:h-13 px-1.5 rounded-[4px] border-2 cursor-pointer transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-juro-orange ${
          activeTray === "food"
            ? "bg-juro-orange text-white border-charcoal shadow-[0_1px_0_#18181B] translate-y-[1px]"
            : "bg-[#FDFBF7] text-charcoal border-charcoal shadow-[0_2px_0_#18181B] hover:border-juro-orange hover:translate-y-[-1px] dark:bg-[#1E2028] dark:text-neutral-100 dark:border-[#3F424E] dark:shadow-[0_2px_0_#09090B]"
        }`}
        aria-label="Beri Makan Juro"
        title="Beri Makan"
      >
        <div className="w-6 h-6 flex items-center justify-center shrink-0">
          <ItemIllustration id="orange-slice" size={24} />
        </div>
        <span className="font-pixel text-[9px] font-bold uppercase mt-0.5 leading-none tracking-tight">
          Makan
        </span>
        {hunger < 35 && (
          <span
            className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-[2px] bg-rose-500 border border-charcoal animate-pulse"
            aria-label="Juro lapar"
          />
        )}
        {totalFoodStock > 0 && activeTray !== "food" && (
          <span className="font-mono-hud absolute top-0.5 right-1 px-1 py-0.2 rounded-[2px] bg-amber-100 dark:bg-amber-950 text-juro-orange-deep dark:text-amber-300 text-[9px] font-bold leading-none border border-amber-300/60 dark:border-amber-700/60">
            {totalFoodStock}
          </span>
        )}
      </button>

      {/* 2. Main (SVG Bounce Ball) */}
      <button
        type="button"
        onClick={() => handleTrayClick("toy")}
        className={`console-btn-bevel relative flex flex-col items-center justify-center min-w-[50px] sm:min-w-[60px] h-12 sm:h-13 px-1.5 rounded-[4px] border-2 cursor-pointer transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 ${
          activeTray === "toy"
            ? "bg-rose-600 text-white border-charcoal shadow-[0_1px_0_#18181B] translate-y-[1px]"
            : "bg-[#FDFBF7] text-charcoal border-charcoal shadow-[0_2px_0_#18181B] hover:border-rose-500 hover:translate-y-[-1px] dark:bg-[#1E2028] dark:text-neutral-100 dark:border-[#3F424E] dark:shadow-[0_2px_0_#09090B]"
        }`}
        aria-label="Ajak Juro Main"
        title="Main Bersama"
      >
        <div className="w-6 h-6 flex items-center justify-center shrink-0">
          <ItemIllustration id="bounce-ball" size={24} />
        </div>
        <span className="font-pixel text-[9px] font-bold uppercase mt-0.5 leading-none tracking-tight">
          Main
        </span>
        {happiness < 35 && (
          <span
            className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-[2px] bg-rose-500 border border-charcoal animate-pulse"
            aria-label="Juro bosan"
          />
        )}
      </button>

      {/* 3. Mandi (SVG Soap Bar) */}
      <button
        type="button"
        onClick={() => handleTrayClick("bath")}
        className={`console-btn-bevel relative flex flex-col items-center justify-center min-w-[50px] sm:min-w-[60px] h-12 sm:h-13 px-1.5 rounded-[4px] border-2 cursor-pointer transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
          activeTray === "bath"
            ? "bg-sky-600 text-white border-charcoal shadow-[0_1px_0_#18181B] translate-y-[1px]"
            : "bg-[#FDFBF7] text-charcoal border-charcoal shadow-[0_2px_0_#18181B] hover:border-sky-500 hover:translate-y-[-1px] dark:bg-[#1E2028] dark:text-neutral-100 dark:border-[#3F424E] dark:shadow-[0_2px_0_#09090B]"
        }`}
        aria-label="Mandikan Juro"
        title="Mandikan"
      >
        <div className="w-6 h-6 flex items-center justify-center shrink-0">
          <ItemIllustration id="soap-bar" size={24} />
        </div>
        <span className="font-pixel text-[9px] font-bold uppercase mt-0.5 leading-none tracking-tight">
          Mandi
        </span>
        {cleanliness < 35 && (
          <span
            className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-[2px] bg-sky-500 border border-charcoal animate-pulse"
            aria-label="Juro kotor"
          />
        )}
      </button>

      {/* 4. Tidur / Bangun (SVG Cloud Sleep / Sun Wake) */}
      <button
        type="button"
        onClick={onToggleSleep}
        className={`console-btn-bevel relative flex flex-col items-center justify-center min-w-[50px] sm:min-w-[60px] h-12 sm:h-13 px-1.5 rounded-[4px] border-2 cursor-pointer transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
          isSleeping
            ? "bg-indigo-600 text-white border-charcoal shadow-[0_1px_0_#18181B] translate-y-[1px]"
            : "bg-[#FDFBF7] text-charcoal border-charcoal shadow-[0_2px_0_#18181B] hover:border-indigo-500 hover:translate-y-[-1px] dark:bg-[#1E2028] dark:text-neutral-100 dark:border-[#3F424E] dark:shadow-[0_2px_0_#09090B]"
        }`}
        aria-label={isSleeping ? "Bangunkan Juro" : "Tidurkan Juro"}
        title={isSleeping ? "Bangunkan Juro" : "Tidurkan Juro"}
      >
        <div className="w-6 h-6 flex items-center justify-center shrink-0">
          {isSleeping ? (
            <PixelSunWakeIcon size={24} />
          ) : (
            <ItemIllustration id="cloud-sleep" size={24} />
          )}
        </div>
        <span className="font-pixel text-[9px] font-bold uppercase mt-0.5 leading-none tracking-tight">
          {isSleeping ? "Bangun" : "Tidur"}
        </span>
        {energy < 30 && !isSleeping && (
          <span
            className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-[2px] bg-amber-400 border border-charcoal animate-pulse"
            aria-label="Juro mengantuk"
          />
        )}
      </button>

      {/* 5. Ransel (SVG Pixel Backpack) */}
      <button
        type="button"
        onClick={() => {
          soundEffects.playPop();
          onToggleBackpack();
        }}
        className={`console-btn-bevel relative flex flex-col items-center justify-center min-w-[50px] sm:min-w-[60px] h-12 sm:h-13 px-1.5 rounded-[4px] border-2 cursor-pointer transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-juro-orange ${
          isBackpackOpen
            ? "bg-juro-orange text-white border-charcoal shadow-[0_1px_0_#18181B] translate-y-[1px]"
            : "bg-[#FDFBF7] text-charcoal border-charcoal shadow-[0_2px_0_#18181B] hover:border-juro-orange hover:translate-y-[-1px] dark:bg-[#1E2028] dark:text-neutral-100 dark:border-[#3F424E] dark:shadow-[0_2px_0_#09090B]"
        }`}
        aria-label="Buka Ransel Inventori"
        title="Ransel"
      >
        <div className="w-6 h-6 flex items-center justify-center shrink-0">
          <PixelBackpackIcon size={24} />
        </div>
        <span className="font-pixel text-[9px] font-bold uppercase mt-0.5 leading-none tracking-tight">
          Ransel
        </span>
      </button>

      {/* 6. Bicara (SVG Pixel Chat) */}
      <button
        type="button"
        onClick={onToggleChat}
        className={`console-btn-bevel relative flex flex-col items-center justify-center min-w-[50px] sm:min-w-[60px] h-12 sm:h-13 px-1.5 rounded-[4px] border-2 cursor-pointer transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
          isChatOpen
            ? "bg-amber-500 text-charcoal border-charcoal shadow-[0_1px_0_#18181B] translate-y-[1px]"
            : "bg-[#FDFBF7] text-charcoal border-charcoal shadow-[0_2px_0_#18181B] hover:border-amber-500 hover:translate-y-[-1px] dark:bg-[#1E2028] dark:text-neutral-100 dark:border-[#3F424E] dark:shadow-[0_2px_0_#09090B]"
        }`}
        aria-label="Bicara dengan Juro"
        title="Ngobrol dengan Juro"
      >
        <div className="w-6 h-6 flex items-center justify-center shrink-0">
          <PixelChatIcon size={24} />
        </div>
        <span className="font-pixel text-[9px] font-bold uppercase mt-0.5 leading-none tracking-tight">
          Bicara
        </span>
      </button>
    </nav>
  );
};
