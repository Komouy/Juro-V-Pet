import React, { useEffect, useMemo, useState } from "react";
import { Html } from "@react-three/drei";
import { useCaregiverStore } from "../../stores/caregiverStore";

export interface JuroCaregiverNameplateProps {
  petName: string;
  caregiverName: string;
  isOnline?: boolean;
  hasHat?: boolean;
  hatId?: string | null;
}

const PET_REPLY_PREFIX = "pet_reply:";
const BUBBLE_TTL_MS = 6500;

const getNameplateOffsetY = (hasHat: boolean, hatId?: string | null): number => {
  if (!hasHat && (!hatId || hatId === "hat-none")) return 1.62;
  if (hatId === "hat-crown") return 1.72;
  if (hatId === "hat-party" || hatId === "hat-witch") return 2.02;
  return 1.88;
};

/**
 * Translucent glassmorphism nameplate displayed above Juro during Pairing Mode.
 * Also displays a compact transient 3D speech bubble whenever this Juro replies
 * inside the shared pairing chat (`itemUsedName: "pet_reply:<petName>"`).
 */
export const JuroCaregiverNameplate: React.FC<JuroCaregiverNameplateProps> = ({
  petName,
  caregiverName,
  isOnline = true,
  hasHat = false,
  hatId,
}) => {
  const cleanPet = petName.trim() || "Juro";
  const cleanOwner = caregiverName.trim();
  const label = cleanOwner ? `${cleanPet} · ${cleanOwner}` : cleanPet;
  const offsetY = getNameplateOffsetY(hasHat, hatId);

  const activityLogs = useCaregiverStore((s) => s.activityLogs);
  const [now, setNow] = useState(() => Date.now());

  const latestReply = useMemo(() => {
    const targetTag = `${PET_REPLY_PREFIX}${cleanPet}`;
    return (
      activityLogs.find(
        (log) => log.actionType === "message" && log.itemUsedName === targetTag
      ) ?? null
    );
  }, [activityLogs, cleanPet]);

  const replyAge = latestReply ? now - latestReply.timestamp : Infinity;
  const showBubble = Boolean(latestReply && replyAge >= -2000 && replyAge < BUBBLE_TTL_MS);

  useEffect(() => {
    if (!latestReply) return;
    const remaining = latestReply.timestamp + BUBBLE_TTL_MS - Date.now();
    if (remaining <= 0) return;
    const showTimer = window.setTimeout(() => setNow(Date.now()), 0);
    const hideTimer = window.setTimeout(() => setNow(Date.now()), remaining + 50);
    return () => {
      window.clearTimeout(showTimer);
      window.clearTimeout(hideTimer);
    };
  }, [latestReply]);

  return (
    <Html
      position={[0, offsetY, 0]}
      center
      zIndexRange={[10, 0]}
      style={{ pointerEvents: "none" }}
    >
      <div className="flex flex-col items-center gap-1.5 select-none">
        {showBubble && latestReply && (
          <div className="animate-scale-up max-w-[180px] px-2.5 py-1 rounded-[6px] bg-[#FDFBF7] dark:bg-[#121216] border-2 border-charcoal dark:border-[#232328] shadow-[0_3px_0_#18181B] text-[10px] leading-snug font-sans font-medium text-charcoal dark:text-neutral-100 text-center break-words">
            {latestReply.description}
          </div>
        )}
        <div
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-neutral-800/38 backdrop-blur-md border border-neutral-300/35 shadow-[0_2px_10px_rgba(0,0,0,0.22)] whitespace-nowrap"
          aria-label={label}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
              isOnline ? "bg-emerald-400" : "bg-neutral-400"
            }`}
            aria-hidden="true"
          />
          <span className="font-sans text-[11px] font-semibold text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.55)] tracking-tight leading-none">
            {label}
          </span>
        </div>
      </div>
    </Html>
  );
};
