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
      <div className="animate-tray-enter relative flex flex-col gap-2 p-2.5 rounded-[10px] bg-[#F5EFE2] dark:bg-[#121216] border-2 border-[#3E2411] dark:border-[#4A3728] shadow-[inset_0_2px_0_rgba(255,255,255,0.72),0_5px_0_#241409] dark:shadow-[0_4px_0_#000000] max-w-[calc(100vw-20px)] sm:max-w-none">
        <div
          ref={tailRef}
          style={{ left: "50%" }}
          className={`absolute -translate-x-1/2 w-3 h-3 bg-[#F5EFE2] dark:bg-[#121216] rotate-45 pointer-events-none transition-[left] duration-75 ${isNearTop
              ? "-top-2 border-l-2 border-t-2 border-[#3E2411] dark:border-[#4A3728]"
              : "-bottom-2 border-r-2 border-b-2 border-[#3E2411] dark:border-[#4A3728]"
            }`}
          aria-hidden="true"
        />

        {/* Notched Cartridge Chat Input Box */}
        <form onSubmit={handleChatSubmit} className="flex items-center gap-1.5 w-full">
          <NotchedSlot className="flex-1 min-w-0" innerClassName="px-2.5 py-1.5 gap-1.5">
            <span className="font-sans text-xs font-bold text-juro-orange shrink-0 leading-none">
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
              className="font-mono-hud text-xs sm:text-sm bg-transparent text-charcoal dark:text-white placeholder:text-neutral-500 caret-juro-orange focus:outline-none flex-1 min-w-0"
            />
          </NotchedSlot>

          {chatInput.trim() || !onOpenChat ? (
            <button
              type="submit"
              disabled={!chatInput.trim() || isChatLoading}
              className={`console-btn-bevel h-9 px-2.5 rounded-[4px] border-2 border-charcoal transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-juro-orange inline-flex items-center justify-center shrink-0 ${chatInput.trim() && !isChatLoading
                  ? "bg-juro-orange text-white shadow-[0_2px_0_#18181B] hover:bg-[#EA580C] cursor-pointer"
                  : "bg-[#EFE9DC] dark:bg-[#09090B] text-neutral-400 cursor-not-allowed opacity-60"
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
              className="console-btn-bevel h-9 px-2.5 rounded-[4px] border-2 border-charcoal bg-[#EFE9DC] text-charcoal shadow-[0_2px_0_#18181B] hover:border-juro-orange hover:text-juro-orange transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-juro-orange inline-flex items-center justify-center shrink-0 cursor-pointer"
              aria-label="Buka ruang obrolan"
              title="Buka obrolan"
            >
              <RpgChatIcon size={14} />
            </button>
          )}
        </form>

        {/* 4 Bottom Console Keycaps: Makan | Main | Tidur/Bangun | Mandi */}
        <div className="flex items-center justify-center gap-1.5">
          <button
            type="button"
            onClick={() => onAction("food")}
            className="console-btn-bevel relative flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-2 rounded-[4px] min-h-[42px] sm:min-h-[38px] bg-[#EFE9DC] dark:bg-[#09090B] text-charcoal dark:text-white border-2 border-charcoal dark:border-[#232328] shadow-[0_2px_0_#18181B] hover:border-juro-orange hover:text-juro-orange focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-juro-orange font-sans text-[11px] font-bold uppercase cursor-pointer select-none min-w-[54px] sm:min-w-0"
          >
            <RpgFoodIcon size={16} />
            <span className="leading-none">Makan</span>
          </button>

          <button
            type="button"
            onClick={() => onAction("toy")}
            className="console-btn-bevel relative flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-2 rounded-[4px] min-h-[42px] sm:min-h-[38px] bg-[#EFE9DC] dark:bg-[#09090B] text-charcoal dark:text-white border-2 border-charcoal dark:border-[#232328] shadow-[0_2px_0_#18181B] hover:border-rose-500 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 font-sans text-[11px] font-bold uppercase cursor-pointer select-none min-w-[54px] sm:min-w-0"
          >
            <RpgToyIcon size={16} />
            <span className="leading-none">Main</span>
          </button>

          <button
            type="button"
            onClick={() => onAction("sleep")}
            className="console-btn-bevel relative flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-2 rounded-[4px] min-h-[42px] sm:min-h-[38px] bg-[#EFE9DC] dark:bg-[#09090B] text-charcoal dark:text-white border-2 border-charcoal dark:border-[#232328] shadow-[0_2px_0_#18181B] hover:border-indigo-500 hover:text-indigo-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 font-sans text-[11px] font-bold uppercase cursor-pointer select-none min-w-[54px] sm:min-w-0"
          >
            {currentState === "sleep" ? (
              <>
                <RpgSunWakeIcon size={16} />
                <span className="leading-none">Bangun</span>
              </>
            ) : (
              <>
                <RpgMoonIcon size={15} />
                <span className="leading-none">Tidur</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => onAction("bath")}
            className="console-btn-bevel relative flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-2 rounded-[4px] min-h-[42px] sm:min-h-[38px] bg-[#EFE9DC] dark:bg-[#09090B] text-charcoal dark:text-white border-2 border-charcoal dark:border-[#232328] shadow-[0_2px_0_#18181B] hover:border-sky-500 hover:text-sky-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 font-sans text-[11px] font-bold uppercase cursor-pointer select-none min-w-[54px] sm:min-w-0"
          >
            <RpgBathIcon size={16} />
            <span className="leading-none">Mandi</span>
          </button>

          <button
            type="button"
            onClick={() => onAction("backpack")}
            className="console-btn-bevel relative flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-2 rounded-[4px] min-h-[42px] sm:min-h-[38px] bg-[#EFE9DC] dark:bg-[#09090B] text-charcoal dark:text-white border-2 border-charcoal dark:border-[#232328] shadow-[0_2px_0_#18181B] hover:border-juro-orange hover:text-juro-orange focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-juro-orange font-sans text-[11px] font-bold uppercase cursor-pointer select-none min-w-[54px] sm:min-w-0"
          >
            <RpgBackpackIcon size={16} />
            <span className="leading-none">Ransel</span>
          </button>
        </div>
      </div>
    </div>
  );
};
