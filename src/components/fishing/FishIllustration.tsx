import React from "react";
import { getFishById } from "../../engine/fishing/fishCatalog";
import iwakTempeImg from "../../assets/fish/iwaktempe.png";

export interface FishIllustrationProps {
  fishId: string;
  size?: number;
  className?: string;
  /** Sembunyikan wujud stiker rahasia (tampilkan sebagai siluet/ikan SVG biasa selama minigame) */
  mysteryHidden?: boolean;
}

/**
 * Crisp retro SVG fish artwork for the Fishing Minigame, Catch Summary, and Backpack Inventory.
 */
export const FishIllustration: React.FC<FishIllustrationProps> = ({
  fishId,
  size = 40,
  className = "",
  mysteryHidden = false,
}) => {
  if (fishId === "iwak-tempe" && !mysteryHidden) {
    return (
      <img
        src={iwakTempeImg}
        alt="Iwak Tempe"
        width={size}
        height={size}
        style={{ width: `${size}px`, height: `${size}px` }}
        className={`object-contain select-none pointer-events-none drop-shadow-[0_2px_4px_rgba(0,0,0,0.3)] ${className}`}
        loading="lazy"
        draggable={false}
        onError={(e) => {
          e.currentTarget.src = "/assets/fish/iwaktempe.png";
        }}
      />
    );
  }

  const fish = getFishById(fishId);
  const body = fish?.accentColor ?? "#38BDF8";
  const belly = fish?.bellyColor ?? "#E0F2FE";
  const isCatfish = fishId === "lele-jeram";
  const isRainbow = fishId === "pelangi-air-terjun";
  const isKoi = fishId === "koi-mistis";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Tail Fin */}
      <path
        d="M5 13L11 18L5 23L7 18L5 13Z"
        fill={body}
        stroke="#18181B"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      {/* Top Dorsal Fin */}
      <path
        d="M15 11L19 6.5L23 11.5"
        fill={belly}
        stroke="#18181B"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      {/* Main Body */}
      <ellipse
        cx="20"
        cy="18"
        rx="10.5"
        ry="6.6"
        fill={body}
        stroke="#18181B"
        strokeWidth="1.8"
      />
      {/* Pale Belly Highlight */}
      <path
        d="M12 19.5C14.5 23 24.5 23 28 19.5C24.5 20.8 15.5 20.8 12 19.5Z"
        fill={belly}
      />
      {/* Species Markings */}
      {isRainbow && (
        <>
          <rect x="14" y="15" width="4" height="2" rx="1" fill="#FBBF24" />
          <rect x="19" y="14.5" width="4.5" height="2" rx="1" fill="#38BDF8" />
        </>
      )}
      {isKoi && (
        <>
          <circle cx="17" cy="15.5" r="2.2" fill="#FFFBEB" />
          <circle cx="22.5" cy="16" r="1.8" fill="#18181B" />
        </>
      )}
      {isCatfish && (
        <>
          <path d="M29.5 19.5L33.5 21.5" stroke="#18181B" strokeWidth="1.4" strokeLinecap="round" />
          <path d="M29.5 18L34 18" stroke="#18181B" strokeWidth="1.4" strokeLinecap="round" />
        </>
      )}
      {/* Side Fin */}
      <path
        d="M18.5 19.5L15.5 23L19.5 22"
        fill={belly}
        stroke="#18181B"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      {/* Eye */}
      <circle cx="25.5" cy="16.2" r="1.8" fill="#18181B" />
      <circle cx="26.1" cy="15.6" r="0.6" fill="#FFFFFF" />
    </svg>
  );
};
