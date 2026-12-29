import React, { useMemo, useEffect, useState } from "react";
import { useCaregiverStore } from "../../../stores/caregiverStore";

export interface PairingChatOverlayProps {
  visible: boolean;
  isDockMode?: boolean;
}

const MAX_VISIBLE_MESSAGES = 4;
const MESSAGE_TTL_MS = 20_000;

/**
 * Translucent glassmorphism live chat feed pinned to the bottom-left corner
 * during Pairing Mode so messages sent from the context menu or chat modal
 * appear immediately without blocking 3D camera gestures.
 */
export const PairingChatOverlay: React.FC<PairingChatOverlayProps> = ({
  visible,
  isDockMode = false,
}) => {
  const activeRoomCode = useCaregiverStore((s) => s.activeRoomCode);
  const myProfile = useCaregiverStore((s) => s.myProfile);
  const activityLogs = useCaregiverStore((s) => s.activityLogs);

  const [now, setNow] = useState(() => Date.now());

  const recentMessages = useMemo(
    () =>
      activityLogs
        .filter((log) => log.actionType === "message")
        .slice(0, MAX_VISIBLE_MESSAGES)
        .reverse(),
    [activityLogs]
  );

  const newestTimestamp =
    recentMessages.length > 0
      ? recentMessages[recentMessages.length - 1].timestamp
      : 0;

  useEffect(() => {
    if (!visible || !activeRoomCode || newestTimestamp === 0) return;
    const immediate = window.setTimeout(() => setNow(Date.now()), 0);
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 2000);
    return () => {
      window.clearTimeout(immediate);
      window.clearInterval(timer);
    };
  }, [visible, activeRoomCode, newestTimestamp]);

  if (!visible || !activeRoomCode || recentMessages.length === 0) {
    return null;
  }

  const activeMessages = recentMessages.filter(
    (msg) => now - msg.timestamp < MESSAGE_TTL_MS
  );

  if (activeMessages.length === 0) {
    return null;
  }

  return (
    <div
      data-pairing-chat-overlay="true"
      className={`pointer-events-none select-none absolute left-2.5 sm:left-3 z-20 flex flex-col items-start gap-1.5 w-[min(270px,calc(100vw-2rem))] sm:w-[300px] ${
        isDockMode ? "bottom-[120px] md:bottom-16" : "bottom-14 sm:bottom-16"
      }`}
      aria-live="polite"
      aria-label="Obrolan perawat terbaru"
    >
      {activeMessages.map((msg) => {
        const isPetReply = Boolean(msg.itemUsedName?.startsWith("pet_reply:"));
        const senderName = isPetReply
          ? (msg.itemUsedName ?? "").slice("pet_reply:".length) || "Juro"
          : msg.caregiverName;
        const isMine = !isPetReply && msg.caregiverId === myProfile?.id;
        const ageMs = now - msg.timestamp;
        const isFading = ageMs > MESSAGE_TTL_MS - 4000;

        return (
          <div
            key={msg.id}
            className={`max-w-full px-2.5 py-1.5 rounded-[10px] bg-neutral-900/38 backdrop-blur-md border border-neutral-200/25 shadow-[0_2px_10px_rgba(0,0,0,0.22)] transition-opacity duration-500 ${
              isFading ? "opacity-40" : "opacity-100"
            }`}
          >
            <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 text-[11px] sm:text-xs leading-snug">
              <span
                className={`font-sans font-bold shrink-0 drop-shadow-[0_1px_1px_rgba(0,0,0,0.55)] ${
                  isPetReply
                    ? "text-amber-300"
                    : isMine
                    ? "text-neutral-200"
                    : "text-orange-300"
                }`}
              >
                {senderName}:
              </span>
              <span className="font-sans font-medium text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.55)] break-words">
                {msg.description}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
};
