import React, { useState, useEffect, useRef, useMemo } from "react";
import { RpgChatIcon, RpgCloseIcon, RpgSendIcon, RpgUsersIcon } from "../../ui/JuroRpgIcons";
import { soundEffects } from "../../../engine/audio/soundEffects";
import { PixelInput } from "../../ui/PixelInput";
import { useCaregiverStore } from "../../../stores/caregiverStore";

export interface JuroChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  isDockMode?: boolean;
}

/**
 * Pairing Room Caregiver Chat.
 * Displays live `actionType === "message"` entries shared between paired caregivers.
 * Juro continues to speak autonomously via its own 3D speech bubble.
 */
export const JuroChatModal: React.FC<JuroChatModalProps> = ({
  isOpen,
  onClose,
  isDockMode = true,
}) => {
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const scrollEndRef = useRef<HTMLDivElement>(null);

  const activeRoomCode = useCaregiverStore((s) => s.activeRoomCode);
  const myProfile = useCaregiverStore((s) => s.myProfile);
  const partnerProfile = useCaregiverStore((s) => s.partnerProfile);
  const connectionState = useCaregiverStore((s) => s.connectionState);
  const activityLogs = useCaregiverStore((s) => s.activityLogs);
  const openHubModal = useCaregiverStore((s) => s.openHubModal);
  const recordAction = useCaregiverStore((s) => s.recordAction);

  const roomMessages = useMemo(
    () =>
      activityLogs
        .filter((log) => log.actionType === "message")
        .slice(0, 40)
        .reverse(),
    [activityLogs]
  );

  useEffect(() => {
    if (!isOpen) return;
    scrollEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [isOpen, roomMessages.length]);

  if (!isOpen) return null;

  const isPaired = Boolean(activeRoomCode);
  const isOnline = connectionState === "connected";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isSending || !isPaired) return;
    setInput("");
    setIsSending(true);
    try {
      soundEffects.playPop();
      await recordAction("message", trimmed);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div
      className={`animate-tray-enter absolute ${isDockMode ? "bottom-[88px] sm:bottom-[96px]" : "bottom-4 sm:bottom-6"
        } left-1/2 -translate-x-1/2 z-30 w-88 sm:w-[400px] max-w-[calc(100vw-1.5rem)] rounded-[8px] bg-[#FDFBF7] dark:bg-[#121216] border-2 border-charcoal dark:border-[#232328] shadow-[0_5px_0_#18181B] dark:shadow-[0_5px_0_#000000] p-3.5 select-none`}
    >
      <div className="flex items-center justify-between border-b-2 border-dashed border-charcoal/20 dark:border-[#232328] pb-2 mb-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <RpgChatIcon size={18} />
          <span className="font-sans text-xs font-bold uppercase text-charcoal dark:text-white truncate">
            {isPaired ? `Chat · ${activeRoomCode}` : "Chat Perawat"}
          </span>
          {isPaired && (
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${isOnline ? "bg-emerald-500" : "bg-amber-400"
                }`}
              title={isOnline ? "Terhubung" : "Menyambung"}
            />
          )}
        </div>
        <button
          type="button"
          onClick={() => {
            soundEffects.playDismiss();
            onClose();
          }}
          className="rpg-slot p-1 rounded-[6px] border-2 border-transparent hover:border-charcoal text-charcoal/70 hover:text-charcoal hover:bg-[#EFE9DC] dark:text-neutral-300 dark:hover:bg-[#09090B] cursor-pointer"
          aria-label="Tutup obrolan"
        >
          <RpgCloseIcon size={14} />
        </button>
      </div>

      {!isPaired ? (
        <div className="py-5 px-3 text-center space-y-3 rounded-[6px] bg-[#F5F0E4] dark:bg-[#09090B] border-2 border-dashed border-charcoal/25 dark:border-[#232328]">
          <p className="text-xs font-semibold text-neutral-600 dark:text-neutral-400">
            Hubungkan Mode Pairing untuk mengobrol dengan perawat lain.
          </p>
          <button
            type="button"
            onClick={() => {
              soundEffects.playClick();
              onClose();
              openHubModal();
            }}
            className="rpg-slot inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[6px] bg-juro-orange text-white border-2 border-charcoal shadow-[0_2px_0_#18181B] font-sans text-xs font-bold uppercase cursor-pointer"
          >
            <RpgUsersIcon size={15} />
            <span>Pairing</span>
          </button>
        </div>
      ) : (
        <>
          <div className="max-h-52 overflow-y-auto rounded-[6px] bg-[#F5F0E4] dark:bg-[#09090B] border-2 border-charcoal/20 dark:border-[#232328] p-2.5 mb-2.5">
            {roomMessages.length === 0 ? (
              <div className="py-5 px-3 text-xs text-neutral-500 dark:text-neutral-400 text-center">
                {partnerProfile
                  ? `Kirim pesan pertama ke ${partnerProfile.name}.`
                  : "Menunggu perawat lain bergabung."}
              </div>
            ) : (
              <div className="flex flex-col">
                {roomMessages.map((msg, idx) => {
                  const isMine = msg.caregiverId === myProfile?.id;
                  const prevMsg = idx > 0 ? roomMessages[idx - 1] : null;
                  const isFirstInGroup = !prevMsg || prevMsg.caregiverId !== msg.caregiverId;

                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isMine ? "items-end" : "items-start"} ${idx === 0 ? "" : isFirstInGroup ? "mt-2.5" : "mt-1"
                        }`}
                    >
                      {isFirstInGroup && (
                        <span
                          className={`font-sans text-[10px] font-bold mb-0.5 px-1 ${isMine
                              ? "text-neutral-500 dark:text-neutral-400"
                              : "text-juro-orange"
                            }`}
                        >
                          {msg.caregiverName}
                        </span>
                      )}
                      <div
                        className={`max-w-[82%] px-3 py-1.5 rounded-[8px] border-2 text-xs leading-relaxed ${isMine
                            ? "bg-juro-orange text-white border-charcoal shadow-[0_2px_0_#18181B] font-medium"
                            : "bg-[#FDFBF7] dark:bg-[#121216] text-charcoal dark:text-neutral-100 border-charcoal/70 dark:border-[#232328] shadow-[0_2px_0_rgba(24,24,27,0.14)]"
                          }`}
                      >
                        <span className="select-text break-words">{msg.description}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            <div ref={scrollEndRef} />
          </div>

          <form onSubmit={handleSubmit} className="flex items-center gap-2">
            <div className="flex-1 min-w-0">
              <PixelInput
                type="text"
                compact
                hideCounter
                autoFocus
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Mulai Mengobrol..."
                maxLength={140}
                disabled={isSending}
              />
            </div>
            <button
              type="submit"
              disabled={!input.trim() || isSending}
              className={`rpg-slot h-[36px] px-3 rounded-[6px] border-2 border-charcoal font-sans text-xs font-bold uppercase inline-flex items-center gap-1.5 shrink-0 ${input.trim() && !isSending
                  ? "bg-juro-orange text-white shadow-[0_2px_0_#18181B] cursor-pointer"
                  : "bg-[#EFE9DC] dark:bg-[#09090B] text-neutral-400 cursor-not-allowed opacity-60"
                }`}
            >
              <RpgSendIcon size={14} />
              <span>Kirim</span>
            </button>
          </form>
        </>
      )}
    </div>
  );
};
