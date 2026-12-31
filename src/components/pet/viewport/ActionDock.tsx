import React, { useState } from "react";
import { soundEffects } from "../../../engine/audio/soundEffects";
import { isTouchMobileDevice } from "../../../utils/deviceInput";
import { RpgSlot } from "../../ui/RpgSlot";
import {
  RpgBackpackIcon,
  RpgBathIcon,
  RpgChatIcon,
  RpgFoodIcon,
  RpgSleepIcon,
  RpgSunWakeIcon,
  RpgToyIcon,
} from "../../ui/JuroRpgIcons";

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

const DOCK_SLOT_CLASS =
  "flex-col gap-0.5 min-w-[48px] sm:min-w-[54px] h-11 sm:h-12 px-1.5 py-1 land-short:min-w-[36px] land-short:h-8.5 land-short:px-1.5 land-short:py-0.5";
const DOCK_LABEL_CLASS =
  "font-sans text-[9px] sm:text-[10px] font-bold leading-none tracking-tight land-short:hidden";

export const ActionDock: React.FC<ActionDockProps> = ({
  activeTray,
  onSelectTray,
  onToggleSleep,
  onToggleBackpack,
  isBackpackOpen,
  onToggleChat,
  isChatOpen,
  currentState,
  totalFoodStock: _totalFoodStock,
}) => {
  const isSleeping = currentState === "sleep";
  const [hasTouchAnalog] = useState(isTouchMobileDevice);

  const handleTrayClick = (tray: "food" | "toy" | "bath") => {
    soundEffects.playPop();
    onSelectTray(tray);
  };

  return (
    <nav
      aria-label="Aksi Perawatan Juro"
      className={`ui-wood-shell pointer-events-auto absolute bottom-[max(0.75rem,calc(env(safe-area-inset-bottom)+0.4rem))] sm:bottom-3.5 land-short:bottom-[max(0.5rem,calc(env(safe-area-inset-bottom)+0.25rem))] left-1/2 -translate-x-1/2 z-30 flex items-center justify-center gap-1.5 sm:gap-2 land-short:gap-1 px-2 py-1.5 land-short:px-1.5 land-short:py-1 rounded-[12px] land-short:rounded-[10px] max-w-[calc(100vw-1.25rem)] overflow-x-auto select-none ${
        hasTouchAnalog
          ? "landscape:left-auto landscape:translate-x-0 landscape:right-[max(1rem,calc(env(safe-area-inset-right)+0.5rem))] landscape:max-w-[calc(100vw-10.5rem-env(safe-area-inset-left)-env(safe-area-inset-right))]"
          : ""
      }`}
    >
      <RpgSlot
        active={activeTray === "food"}
        onClick={() => handleTrayClick("food")}
        aria-label="Beri Makan Juro"
        title="Makan"
        className={DOCK_SLOT_CLASS}
      >
        <span className="flex flex-col items-center gap-0.5">
          <RpgFoodIcon size={20} />
          <span className={DOCK_LABEL_CLASS}>Makan</span>
        </span>
      </RpgSlot>

      <RpgSlot
        active={activeTray === "toy"}
        onClick={() => handleTrayClick("toy")}
        aria-label="Ajak Juro Main"
        title="Main"
        className={DOCK_SLOT_CLASS}
      >
        <span className="flex flex-col items-center gap-0.5">
          <RpgToyIcon size={20} />
          <span className={DOCK_LABEL_CLASS}>Main</span>
        </span>
      </RpgSlot>

      <RpgSlot
        active={activeTray === "bath"}
        onClick={() => handleTrayClick("bath")}
        aria-label="Mandikan Juro"
        title="Mandi"
        className={DOCK_SLOT_CLASS}
      >
        <span className="flex flex-col items-center gap-0.5">
          <RpgBathIcon size={20} />
          <span className={DOCK_LABEL_CLASS}>Mandi</span>
        </span>
      </RpgSlot>

      <RpgSlot
        active={isSleeping}
        onClick={onToggleSleep}
        aria-label={isSleeping ? "Bangunkan Juro" : "Tidurkan Juro"}
        title={isSleeping ? "Bangun" : "Tidur"}
        className={DOCK_SLOT_CLASS}
      >
        <span className="flex flex-col items-center gap-0.5">
          {isSleeping ? <RpgSunWakeIcon size={20} /> : <RpgSleepIcon size={20} />}
          <span className={DOCK_LABEL_CLASS}>{isSleeping ? "Bangun" : "Tidur"}</span>
        </span>
      </RpgSlot>

      <RpgSlot
        active={isBackpackOpen}
        onClick={() => {
          soundEffects.playPop();
          onToggleBackpack();
        }}
        aria-label="Buka Ransel"
        title="Ransel"
        className={DOCK_SLOT_CLASS}
      >
        <span className="flex flex-col items-center gap-0.5">
          <RpgBackpackIcon size={20} />
          <span className={DOCK_LABEL_CLASS}>Tas</span>
        </span>
      </RpgSlot>

      <RpgSlot
        active={isChatOpen}
        onClick={onToggleChat}
        aria-label="Chat Perawat"
        title="Chat"
        className={DOCK_SLOT_CLASS}
      >
        <span className="flex flex-col items-center gap-0.5">
          <RpgChatIcon size={20} />
          <span className={DOCK_LABEL_CLASS}>Chat</span>
        </span>
      </RpgSlot>
    </nav>
  );
};
