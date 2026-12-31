import React, { useState } from "react";
import {
  RpgBackpackIcon,
  RpgBathIcon,
  RpgChatIcon,
  RpgFoodIcon,
  RpgMoonIcon,
  RpgSendIcon,
  RpgSunWakeIcon,
  RpgToyIcon,
} from "../../ui/JuroRpgIcons";
import { soundEffects } from "../../../engine/audio/soundEffects";
import { NotchedSlot } from "../../ui/CartridgeFrame";

export interface JuroContextMenuProps {
  open: boolean;
  x: number;
  y: number;
  isNearTop: boolean;
  currentState: string;
  totalFoodStock: number;
  onAction: (action: "food" | "toy" | "sleep" | "bath" | "backpack") => void;
  onSendMessage?: (message: string) => void;
  onOpenChat?: () => void;
  isChatLoading?: boolean;
  menuRef?: React.RefObject<HTMLDivElement | null>;
  tailRef?: React.RefObject<HTMLDivElement | null>;
}

export const JuroContextMenu: React.FC<JuroContextMenuProps> = ({
  open,
  x,
  y,
  isNearTop,
  currentState,
  onAction,
  onSendMessage,
  onOpenChat,
  isChatLoading = false,
  menuRef,
  tailRef,
}) => {
  const [chatInput, setChatInput] = useState("");

  if (!open) return null;

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (trimmed && !isChatLoading) {
      onSendMessage?.(trimmed);
      setChatInput("");
    }
  };

  return (
    <div
      ref={menuRef}
      data-juro-menu="true"
      style={{
        left: `${x}px`,
        top: `${y}px`,
      }}
      className={`absolute z-40 pointer-events-auto -translate-x-1/2 ${isNearTop ? "translate-y-2" : "-translate-y-full"
        }`}
    >
      <div className="animate-tray-enter relative flex flex-col gap-2 p-2.5 rounded-[10px] bg-[#FAF3E3] dark:bg-[#1C1917] border-2 border-[#3B2314] dark:border-[#4A3628] shadow-[inset_0_2px_0_#FFFFFF,0_4px_0_#241409] dark:shadow-[0_4px_0_#000000] max-w-[calc(100vw-20px)] sm:max-w-none">
        <div
          ref={tailRef}
          style={{ left: "50%" }}
          className={`absolute -translate-x-1/2 w-3 h-3 bg-[#FAF3E3] dark:bg-[#1C1917] rotate-45 pointer-events-none transition-[left] duration-75 ${isNearTop
              ? "-top-2 border-l-2 border-t-2 border-[#3B2314] dark:border-[#4A3628]"
              : "-bottom-2 border-r-2 border-b-2 border-[#3B2314] dark:border-[#4A3628]"
            }`}
          aria-hidden="true"
        />

        {/* Dense Cartridge Chat Input Box */}
        <form onSubmit={handleChatSubmit} className="flex items-center gap-1.5 w-full">
          <NotchedSlot className="flex-1 min-w-0" innerClassName="px-2.5 py-1.5 gap-1.5">
            <span className="font-sans text-xs font-bold text-[#E86A17] shrink-0 leading-none">
              &gt;
            </span>
            <input
              type="text"
              value={chatInput}
              onChange={(e) => {
                soundEffects.playKeyTap();
                setChatInput(e.target.value);
              }}
              placeholder="Mulai Mengobrol..."
              maxLength={140}
              disabled={isChatLoading}
              className="font-mono-hud text-xs sm:text-sm bg-transparent text-[#2D1A0E] dark:text-white placeholder:text-[#7C6046] caret-[#E86A17] focus:outline-none flex-1 min-w-0"
            />
          </NotchedSlot>

          {chatInput.trim() || !onOpenChat ? (
            <button
              type="submit"
              disabled={!chatInput.trim() || isChatLoading}
              className={`console-btn-bevel h-9 px-2.5 rounded-[7px] border-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-juro-orange inline-flex items-center justify-center shrink-0 ${chatInput.trim() && !isChatLoading
                  ? "bg-[#E86A17] text-white border-[#3B2314] shadow-[inset_0_2px_0_rgba(255,255,255,0.28),0_2px_0_#241409] hover:bg-[#D85E10] cursor-pointer"
                  : "bg-[#E5D7BC] dark:bg-[#141210] border-[#7C6046] text-[#7C6046] cursor-not-allowed opacity-70"
                }`}
              aria-label="Kirim pesan"
              title="Kirim pesan"
            >
              <RpgSendIcon size={13} />
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenChat}
              className="console-btn-bevel h-9 px-2.5 rounded-[7px] border-2 border-[#3B2314] bg-[#EFE4CE] hover:bg-[#E5D6B8] text-[#2D1A0E] shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_2px_0_#241409] hover:border-[#E86A17] hover:text-[#B84D0D] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-juro-orange inline-flex items-center justify-center shrink-0 cursor-pointer"
              aria-label="Buka ruang obrolan"
              title="Buka obrolan"
            >
              <RpgChatIcon size={14} />
            </button>
          )}
        </form>

        {/* 5 Icon-Only Tactile Console Keycaps: Makan | Main | Tidur/Bangun | Mandi | Ransel */}
        <div className="flex items-center justify-center gap-1.5">
          <button
            type="button"
            onClick={() => onAction("food")}
            aria-label="Makan"
            title="Makan"
            className="console-btn-bevel relative inline-flex items-center justify-center w-11 h-10 rounded-[7px] bg-[#EFE4CE] hover:bg-[#FFF3DE] dark:bg-[#141210] text-[#2D1A0E] dark:text-white border-2 border-[#3B2314] dark:border-[#4A3628] shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_2px_0_#241409] hover:border-[#E86A17] hover:text-[#B84D0D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-juro-orange cursor-pointer select-none transition-colors"
          >
            <RpgFoodIcon size={18} />
          </button>

          <button
            type="button"
            onClick={() => onAction("toy")}
            aria-label="Main"
            title="Main"
            className="console-btn-bevel relative inline-flex items-center justify-center w-11 h-10 rounded-[7px] bg-[#EFE4CE] hover:bg-[#FFF0F0] dark:bg-[#141210] text-[#2D1A0E] dark:text-white border-2 border-[#3B2314] dark:border-[#4A3628] shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_2px_0_#241409] hover:border-[#C83E43] hover:text-[#9E2B30] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 cursor-pointer select-none transition-colors"
          >
            <RpgToyIcon size={18} />
          </button>

          <button
            type="button"
            onClick={() => onAction("sleep")}
            aria-label={currentState === "sleep" ? "Bangun" : "Tidur"}
            title={currentState === "sleep" ? "Bangun" : "Tidur"}
            className="console-btn-bevel relative inline-flex items-center justify-center w-11 h-10 rounded-[7px] bg-[#EFE4CE] hover:bg-[#EEF0FF] dark:bg-[#141210] text-[#2D1A0E] dark:text-white border-2 border-[#3B2314] dark:border-[#4A3628] shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_2px_0_#241409] hover:border-indigo-600 hover:text-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 cursor-pointer select-none transition-colors"
          >
            {currentState === "sleep" ? (
              <RpgSunWakeIcon size={18} />
            ) : (
              <RpgMoonIcon size={17} />
            )}
          </button>

          <button
            type="button"
            onClick={() => onAction("bath")}
            aria-label="Mandi"
            title="Mandi"
            className="console-btn-bevel relative inline-flex items-center justify-center w-11 h-10 rounded-[7px] bg-[#EFE4CE] hover:bg-[#EAF5FF] dark:bg-[#141210] text-[#2D1A0E] dark:text-white border-2 border-[#3B2314] dark:border-[#4A3628] shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_2px_0_#241409] hover:border-sky-600 hover:text-sky-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 cursor-pointer select-none transition-colors"
          >
            <RpgBathIcon size={18} />
          </button>

          <button
            type="button"
            onClick={() => onAction("backpack")}
            aria-label="Ransel"
            title="Ransel"
            className="console-btn-bevel relative inline-flex items-center justify-center w-11 h-10 rounded-[7px] bg-[#EFE4CE] hover:bg-[#FFF3DE] dark:bg-[#141210] text-[#2D1A0E] dark:text-white border-2 border-[#3B2314] dark:border-[#4A3628] shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_2px_0_#241409] hover:border-[#E86A17] hover:text-[#B84D0D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-juro-orange cursor-pointer select-none transition-colors"
          >
            <RpgBackpackIcon size={18} />
          </button>
        </div>
      </div>
    </div>
  );
};
