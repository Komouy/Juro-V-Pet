import React from "react";
import { Html } from "@react-three/drei";

export interface JuroCaregiverNameplateProps {
  petName: string;
  caregiverName: string;
  isOnline?: boolean;
  hasHat?: boolean;
}

/**
 * Translucent glassmorphism nameplate displayed above Juro during Pairing Mode.
 * Shows both Juro's name and the caregiver's name with a subtle online/offline dot.
 */
export const JuroCaregiverNameplate: React.FC<JuroCaregiverNameplateProps> = ({
  petName,
  caregiverName,
  isOnline = true,
  hasHat = false,
}) => {
  const cleanPet = petName.trim() || "Juro";
  const cleanOwner = caregiverName.trim();
  const label = cleanOwner ? `${cleanPet} · ${cleanOwner}` : cleanPet;

  return (
    <Html
      position={[0, hasHat ? 1.88 : 1.56, 0]}
      center
      zIndexRange={[10, 0]}
      style={{ pointerEvents: "none" }}
    >
      <div
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-neutral-800/38 backdrop-blur-md border border-neutral-300/35 shadow-[0_2px_10px_rgba(0,0,0,0.22)] whitespace-nowrap select-none"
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
    </Html>
  );
};
