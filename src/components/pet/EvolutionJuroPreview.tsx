import React, { useState } from "react";
import { SKIN_CATALOG } from "../../data/economyCatalog";

export interface EvolutionJuroPreviewProps {
  level: number;
  activeSkin: string;
  activeHat: string;
}

/**
 * Zero-WebGL interactive 2.5D soft-clay Juro dumpling preview for EvolutionPage.
 * Keeps the application strictly at 1 active WebGL context (eliminating dual-Canvas GPU pressure)
 * while preserving live skin palette, evolution scale, headwear, breathing motion, and pointer tilt.
 */
export const EvolutionJuroPreview: React.FC<EvolutionJuroPreviewProps> = ({
  level,
  activeSkin,
  activeHat,
}) => {
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const skin = SKIN_CATALOG.find((s) => s.id === activeSkin) ?? SKIN_CATALOG[0];
  const effectiveHat = skin.hidesHat ? "hat-none" : activeHat;
  const stageScale = level >= 10 ? 1.06 : level >= 5 ? 0.96 : 0.86;
  const gradId = `evo-dumpling-${skin.id}`;

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
    setTilt({ x: nx * 9, y: ny * 6 });
  };

  return (
    <div
      onPointerMove={handlePointerMove}
      onPointerLeave={() => setTilt({ x: 0, y: 0 })}
      className="relative w-full h-44 sm:h-52 rounded-[9px] bg-gradient-to-b from-[#D7ECFB] via-[#EAF5FC] to-[#EFE4CE] border border-[#3B2314]/65 shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] overflow-hidden select-none flex items-center justify-center cursor-grab active:cursor-grabbing"
      aria-label="Pratinjau model 3D Juro"
    >
      {/* Soft hilltop horizon */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-10 left-1/2 -translate-x-1/2 w-[140%] h-24 rounded-[50%] bg-[#9AD074]/70 border-t border-[#5A923D]/35"
      />

      {/* Interactive 2.5D Soft-Clay Dumpling Stage */}
      <div
        className="relative flex flex-col items-center justify-center transition-transform duration-200 ease-out"
        style={{
          transform: `translate3d(${tilt.x * 0.45}px, ${tilt.y * 0.35}px, 0) rotate(${tilt.x * 0.45}deg) scale(${stageScale})`,
        }}
      >
        <svg
          viewBox="0 0 180 156"
          width={158}
          height={138}
          className="animate-ui-bob drop-shadow-[0_6px_8px_rgba(42,21,8,0.16)]"
          aria-hidden="true"
        >
          <defs>
            <radialGradient id={gradId} cx="48%" cy="34%" r="64%">
              <stop offset="0%" stopColor={skin.centerColor} />
              <stop offset="56%" stopColor={skin.midColor} />
              <stop offset="100%" stopColor={skin.edgeColor} />
            </radialGradient>
          </defs>

          {/* Soft Ground Contact Shadow */}
          <ellipse cx="90" cy="138" rx="46" ry="10" fill="#2A1508" opacity="0.16" />

          {/* Tiny Round Dumpling Arms */}
          <ellipse
            cx="36"
            cy="98"
            rx="11"
            ry="10"
            fill={skin.limbColor}
            stroke="#3B2314"
            strokeWidth="2.4"
          />
          <ellipse
            cx="144"
            cy="98"
            rx="11"
            ry="10"
            fill={skin.limbColor}
            stroke="#3B2314"
            strokeWidth="2.4"
          />

          {/* Sculpted Bao / Dumpling Body */}
          <path
            d="M42 104 C40 72, 56 46, 78 40 C83 34, 97 34, 102 40 C124 46, 140 72, 138 104 C137 126, 118 134, 90 134 C62 134, 43 126, 42 104 Z"
            fill={`url(#${gradId})`}
            stroke="#3B2314"
            strokeWidth="2.6"
            strokeLinejoin="round"
          />

          {/* Top Dumpling Pleat Crest */}
          <path
            d="M78 43 Q90 36 102 43 M83 47 Q90 41 97 47"
            fill="none"
            stroke={skin.edgeColor}
            strokeWidth="2.4"
            strokeLinecap="round"
            opacity="0.72"
          />

          {/* Soft Rosy Cheeks */}
          <ellipse cx="62" cy="96" rx="9" ry="5.5" fill="#F48A9E" opacity="0.52" />
          <ellipse cx="118" cy="96" rx="9" ry="5.5" fill="#F48A9E" opacity="0.52" />

          {/* Expressive Eyes with Catchlights */}
          <circle cx="72" cy="86" r="6.2" fill="#2B1E18" />
          <circle cx="74" cy="83.6" r="2.1" fill="#FFFFFF" />
          <circle cx="108" cy="86" r="6.2" fill="#2B1E18" />
          <circle cx="110" cy="83.6" r="2.1" fill="#FFFFFF" />

          {/* Cute "w" Smile */}
          <path
            d="M82 95 Q86 100 90 95 Q94 100 98 95"
            fill="none"
            stroke="#3B241A"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Optional Headwear Overlay */}
          {effectiveHat === "hat-crown" && (
            <path
              d="M68 42 L72 22 L83 32 L90 18 L97 32 L108 22 L112 42 Z"
              fill="#FACC15"
              stroke="#3B2314"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
          )}
          {effectiveHat === "hat-leaf" && (
            <g>
              <path d="M90 38 Q92 24 98 18" fill="none" stroke="#15803D" strokeWidth="2.8" strokeLinecap="round" />
              <ellipse cx="104" cy="18" rx="14" ry="7" transform="rotate(-14 104 18)" fill="#22C55E" stroke="#14532D" strokeWidth="2" />
            </g>
          )}
          {effectiveHat === "hat-party" && (
            <g>
              <polygon points="90,10 72,42 108,42" fill="#FB7185" stroke="#3B2314" strokeWidth="2.2" strokeLinejoin="round" />
              <circle cx="90" cy="10" r="4.5" fill="#FDE047" stroke="#3B2314" strokeWidth="1.8" />
            </g>
          )}
          {effectiveHat === "hat-witch" && (
            <g>
              <ellipse cx="90" cy="40" rx="34" ry="7" fill="#312E81" stroke="#1E1B4B" strokeWidth="2.2" />
              <polygon points="90,8 70,40 110,40" fill="#4338CA" stroke="#1E1B4B" strokeWidth="2.2" strokeLinejoin="round" />
              <rect x="75" y="33" width="30" height="5" rx="2" fill="#F59E0B" />
            </g>
          )}
          {effectiveHat !== "hat-none" &&
            effectiveHat !== "hat-crown" &&
            effectiveHat !== "hat-leaf" &&
            effectiveHat !== "hat-party" &&
            effectiveHat !== "hat-witch" && (
              <path
                d="M66 42 C68 24, 112 24, 114 42 Z"
                fill="#E86A17"
                stroke="#3B2314"
                strokeWidth="2.2"
              />
            )}
        </svg>
      </div>
    </div>
  );
};
