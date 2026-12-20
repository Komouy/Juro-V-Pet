import React from "react";
import { soundEffects } from "../../../engine/audio/soundEffects";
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
      className="absolute bottom-2.5 sm:bottom-3.5 left-1/2 -translate-x-1/2 z-20 flex items-center justify-center gap-1.5 sm:gap-2 p-1.5 rounded-[10px] bg-[#EFE9DC]/95 dark:bg-[#09090B]/95 border-2 border-charcoal dark:border-[#232328] shadow-[0_4px_0_#18181B] dark:shadow-[0_4px_0_#000000] max-w-[calc(100vw-0.75rem)] overflow-x-auto select-none"
    >
      <RpgSlot
        active={activeTray === "food"}
        badge={totalFoodStock > 0 ? totalFoodStock : undefined}
        alertDotColor={hunger < 35 ? "bg-rose-500" : undefined}
        onClick={() => handleTrayClick("food")}
        aria-label="Beri Makan Juro"
        title="Makan"
      >
        <RpgFoodIcon size={30} />
      </RpgSlot>

      <RpgSlot
        active={activeTray === "toy"}
        alertDotColor={happiness < 35 ? "bg-rose-500" : undefined}
        onClick={() => handleTrayClick("toy")}
        aria-label="Ajak Juro Main"
        title="Main"
      >
        <RpgToyIcon size={30} />
      </RpgSlot>

      <RpgSlot
        active={activeTray === "bath"}
        alertDotColor={cleanliness < 35 ? "bg-sky-500" : undefined}
        onClick={() => handleTrayClick("bath")}
        aria-label="Mandikan Juro"
        title="Mandi"
      >
        <RpgBathIcon size={30} />
      </RpgSlot>

      <RpgSlot
        active={isSleeping}
        alertDotColor={energy < 30 && !isSleeping ? "bg-amber-400" : undefined}
        onClick={onToggleSleep}
        aria-label={isSleeping ? "Bangunkan Juro" : "Tidurkan Juro"}
        title={isSleeping ? "Bangun" : "Tidur"}
      >
        {isSleeping ? <RpgSunWakeIcon size={30} /> : <RpgSleepIcon size={30} />}
      </RpgSlot>

      <RpgSlot
        active={isBackpackOpen}
        onClick={() => {
          soundEffects.playPop();
          onToggleBackpack();
        }}
        aria-label="Buka Ransel"
        title="Ransel"
      >
        <RpgBackpackIcon size={30} />
      </RpgSlot>

      <RpgSlot
        active={isChatOpen}
        onClick={onToggleChat}
        aria-label="Bicara dengan Juro"
        title="Bicara"
      >
        <RpgChatIcon size={30} />
      </RpgSlot>
    </nav>
  );
};
