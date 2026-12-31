import React, { useEffect, useState } from "react";
import { RpgCloseIcon, RpgSendIcon } from "../../ui/JuroRpgIcons";
import { NotchedSlot } from "../../ui/CartridgeFrame";
import { soundEffects } from "../../../engine/audio/soundEffects";

export interface SoloDockChatBarProps {
  petName: string;
  onSend: (message: string) => void;
  onClose: () => void;
  isLoading?: boolean;
}

/**
 * Compact single-line prompt bar shown above ActionDock in Solo Dock mode.
 * Replies appear directly in JuroSpeechBubble above Juro's head instead of a chat history modal.
 */
export const SoloDockChatBar: React.FC<SoloDockChatBarProps> = ({
  petName,
  onSend,
  onClose,
  isLoading = false,
}) => {
  const [input, setInput] = useState("");

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        soundEffects.playDismiss();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isLoading) return;
    setInput("");
    onSend(trimmed);
  };

  return (
    <form
      onSubmit={handleSubmit}
      data-back-dismissable="true"
      className="animate-tray-enter absolute bottom-[88px] sm:bottom-[96px] land-short:bottom-[calc(52px+env(safe-area-inset-bottom,0px))] left-1/2 -translate-x-1/2 z-30 w-80 sm:w-96 max-w-[calc(100vw-1.5rem)] rounded-[10px] bg-[#F5EFE2] dark:bg-[#121216] border-2 border-[#3E2411] dark:border-[#4A3728] shadow-[inset_0_2px_0_rgba(255,255,255,0.7),0_4px_0_#241409] p-2 flex items-center gap-1.5 select-none"
    >
      <NotchedSlot className="flex-1 min-w-0" innerClassName="px-2.5 py-1.5 gap-1.5">
        <span className="font-sans text-xs font-bold text-juro-orange shrink-0 leading-none">
          &gt;
        </span>
        <input
          type="text"
          autoFocus
          value={input}
          onChange={(e) => {
            soundEffects.playKeyTap();
            setInput(e.target.value);
          }}
          placeholder={`Sapa ${petName}...`}
          maxLength={140}
          disabled={isLoading}
          className="font-mono-hud text-xs sm:text-sm bg-transparent text-charcoal placeholder:text-neutral-500 caret-juro-orange focus:outline-none flex-1 min-w-0"
        />
      </NotchedSlot>

      <button
        type="submit"
        disabled={!input.trim() || isLoading}
        className={`console-btn-bevel h-9 px-2.5 rounded-[4px] border-2 border-charcoal inline-flex items-center justify-center shrink-0 ${
          input.trim() && !isLoading
            ? "bg-juro-orange text-white shadow-[0_2px_0_#18181B] hover:bg-[#EA580C] cursor-pointer"
            : "bg-[#EFE9DC] text-neutral-400 cursor-not-allowed opacity-60"
        }`}
        aria-label="Kirim pesan"
        title="Kirim pesan"
      >
        <RpgSendIcon size={13} />
      </button>

      <button
        type="button"
        onClick={() => {
          soundEffects.playDismiss();
          onClose();
        }}
        className="console-btn-bevel h-9 w-9 rounded-[4px] border-2 border-charcoal bg-[#EFE9DC] text-charcoal hover:border-juro-orange inline-flex items-center justify-center shrink-0 cursor-pointer"
        aria-label="Tutup"
        title="Tutup"
      >
        <RpgCloseIcon size={13} />
      </button>
    </form>
  );
};
