import React, { useEffect, useState } from "react";
import { WorldOverlay } from "../../components/pet/viewport/WorldOverlay";
import { getEmoteById, type EmoteId } from "../../data/emoteCatalog";
import { isEmoteActiveAt, type ActivePetEmote } from "../../domain/pet/emoteEngine";

interface JuroEmoteBubbleProps {
  emote: ActivePetEmote | null;
  hasHat?: boolean;
  hatId?: string | null;
}

const getBubbleOffsetY = (hasHat: boolean, hatId?: string | null): number => {
  if (!hasHat && (!hatId || hatId === "hat-none")) return 1.56;
  if (hatId === "hat-crown") return 1.66;
  if (hatId === "hat-party" || hatId === "hat-witch") return 1.94;
  return 1.82;
};

/**
 * Renders an expressive SVG icon inside a compact 3D speech bubble above Juro
 * for gesture-based emotes (such as Tos and Peluk) without moving Juro's body.
 */
const BubbleEmoteSvg: React.FC<{ id: EmoteId }> = ({ id }) => {
  if (id === "pair-highfive") {
    return (
      <svg viewBox="0 0 28 28" className="w-7 h-7" fill="none" aria-hidden="true">
        <path
          d="M7.5 21.5 11.8 12.2a1.7 1.7 0 0 1 3.1 1.4l-2.2 4.8"
          stroke="#3B2314"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M20.5 21.5 16.2 12.2a1.7 1.7 0 0 0-3.1 1.4l2.2 4.8"
          stroke="#3B2314"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M14 4.5v3M9.5 6.4l1.6 2M18.5 6.4l-1.6 2"
          stroke="#EA580C"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (id === "pair-hug") {
    return (
      <svg viewBox="0 0 28 28" className="w-7 h-7" fill="none" aria-hidden="true">
        <path
          d="M14 22.8s-8-4.9-8-10.4a4.4 4.4 0 0 1 8-2.6 4.4 4.4 0 0 1 8 2.6c0 5.5-8 10.4-8 10.4Z"
          fill="#FDA4AF"
          stroke="#3B2314"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M10.4 13.4c.5-.8 1.4-.8 1.9 0m3.4 0c.5-.8 1.4-.8 1.9 0"
          stroke="#3B2314"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  return null;
};

export const JuroEmoteBubble: React.FC<JuroEmoteBubbleProps> = ({
  emote,
  hasHat = false,
  hatId,
}) => {
  const [now, setNow] = useState(() => Date.now());

  const isGestureBubble =
    emote !== null && (emote.id === "pair-highfive" || emote.id === "pair-hug");

  useEffect(() => {
    if (!emote || !isGestureBubble) return;
    const spec = getEmoteById(emote.id);
    if (!spec) return;
    const remaining = emote.startedAt + spec.durationMs - Date.now();
    if (remaining <= 0) return;
    const showTimer = window.setTimeout(() => setNow(Date.now()), 0);
    const hideTimer = window.setTimeout(() => setNow(Date.now()), remaining + 60);
    return () => {
      window.clearTimeout(showTimer);
      window.clearTimeout(hideTimer);
    };
  }, [emote, isGestureBubble]);

  if (!emote || !isGestureBubble || !isEmoteActiveAt(emote, now)) {
    return null;
  }

  const offsetY = getBubbleOffsetY(hasHat, hatId);

  return (
    <WorldOverlay position={[0, offsetY, 0]} zIndex={34}>
      <div className="relative pointer-events-none animate-keycap-settle flex items-center justify-center w-11 h-11 rounded-2xl bg-[#FFFDF7]/95 border border-[#3B2314]/70 shadow-[0_2px_0_rgba(59,35,20,0.22)]">
        <BubbleEmoteSvg id={emote.id} />
        <span
          aria-hidden="true"
          className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-2.5 h-2.5 rotate-45 bg-[#FFFDF7]/95 border-r border-b border-[#3B2314]/70"
        />
      </div>
    </WorldOverlay>
  );
};
