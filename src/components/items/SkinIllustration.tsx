import React from "react";
import type { JuroSkin } from "../../data/economyCatalog";

export interface SkinIllustrationProps {
  skin: JuroSkin;
  size?: number;
  className?: string;
}

const INK = "#18181B";

/**
 * Bespoke inline SVG illustrations for all Juro skins and bundled 3D costume sets.
 * Zero generic icons, zero circular dot swatches — every skin has its own crafted silhouette.
 */
export const SkinIllustration: React.FC<SkinIllustrationProps> = ({
  skin,
  size = 48,
  className = "",
}) => {
  const renderArt = () => {
    switch (skin.modelVariant) {
      case "honey-bee":
        return (
          <svg viewBox="0 0 48 48" width={size} height={size} className="shrink-0" aria-hidden="true">
            {/* Upper & lower translucent bee wings */}
            <path
              d="M12 24 C3 14, 3 8, 10 9 C15 10, 17 17, 15 24 Z"
              fill="#FEF9C3"
              fillOpacity="0.82"
              stroke="#EAB308"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <path d="M8 14 L13 18 M7 19 L14 21" stroke="#F59E0B" strokeWidth="1" opacity="0.7" />
            <path
              d="M36 24 C45 14, 45 8, 38 9 C33 10, 31 17, 33 24 Z"
              fill="#FEF9C3"
              fillOpacity="0.82"
              stroke="#EAB308"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <path d="M40 14 L35 18 M41 19 L34 21" stroke="#F59E0B" strokeWidth="1" opacity="0.7" />
            <path
              d="M11 29 C5 27, 5 22, 11 23 Z"
              fill="#FEF9C3"
              fillOpacity="0.78"
              stroke="#EAB308"
              strokeWidth="1.3"
            />
            <path
              d="M37 29 C43 27, 43 22, 37 23 Z"
              fill="#FEF9C3"
              fillOpacity="0.78"
              stroke="#EAB308"
              strokeWidth="1.3"
            />

            {/* Curved orange-brown antennae with bulbous tips */}
            <path d="M19 15 Q16 10 14 7" fill="none" stroke="#C2410C" strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="13.5" cy="6.8" r="2.7" fill="#EA580C" stroke={INK} strokeWidth="1.4" />
            <path d="M29 15 Q32 10 34 7" fill="none" stroke="#C2410C" strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="34.5" cy="6.8" r="2.7" fill="#EA580C" stroke={INK} strokeWidth="1.4" />

            {/* Plump pastel butter-yellow body */}
            <ellipse cx="24" cy="27.5" rx="13.5" ry="11.5" fill="#FEF08A" stroke={INK} strokeWidth="1.8" />
            {/* Side nub paws */}
            <circle cx="9.8" cy="31" r="3.4" fill="#FEF9C3" stroke={INK} strokeWidth="1.5" />
            <circle cx="38.2" cy="31" r="3.4" fill="#FEF9C3" stroke={INK} strokeWidth="1.5" />

            {/* Glossy dripping honey glaze cap */}
            <path
              d="M11.5 23.5 C11.5 16.5, 17 14, 24 14 C31 14, 36.5 16.5, 36.5 23.5 C34.8 25.2, 33 21.8, 30.8 23.6 C29 25.4, 27.6 21.6, 24.5 23.2 C21.8 24.8, 19.8 21.5, 17.4 23.8 C15.2 25.6, 13.2 22.2, 11.5 23.5 Z"
              fill="#FDE047"
              stroke="#CA8A04"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            <ellipse cx="23.5" cy="18.2" rx="6.2" ry="2.2" fill="#FFFFFF" opacity="0.65" />

            {/* Glossy eyes, blush & w-mouth */}
            <ellipse cx="16.5" cy="32.2" rx="2.4" ry="1.3" fill="#FB7185" opacity="0.58" />
            <ellipse cx="31.5" cy="32.2" rx="2.4" ry="1.3" fill="#FB7185" opacity="0.58" />
            <circle cx="19" cy="29.5" r="2.5" fill="#451A03" />
            <circle cx="19.8" cy="28.6" r="0.9" fill="#FFFFFF" />
            <circle cx="29" cy="29.5" r="2.5" fill="#451A03" />
            <circle cx="29.8" cy="28.6" r="0.9" fill="#FFFFFF" />
            <path d="M21.8 32 Q23 33.4 24 32 Q25 33.4 26.2 32" fill="none" stroke={INK} strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        );

      case "ninja-bao":
        return (
          <svg viewBox="0 0 48 48" width={size} height={size} className="shrink-0" aria-hidden="true">
            {/* Crimson stubby ninja boots */}
            <ellipse cx="17.5" cy="39.5" rx="4.2" ry="2.5" fill="#7F1D1D" stroke={INK} strokeWidth="1.5" />
            <ellipse cx="30.5" cy="39.5" rx="4.2" ry="2.5" fill="#7F1D1D" stroke={INK} strokeWidth="1.5" />

            {/* Headband ribbon tails flying right */}
            <path d="M35 20 L44 13 L45 17.5 L36.5 23 Z" fill="#18181B" stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />
            <path d="M36 22.5 L45.5 22 L44.8 26.2 L35.5 25.2 Z" fill="#18181B" stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />

            {/* Steamed white pleated bao body */}
            <path
              d="M11 29 C10.5 20, 16 14, 21.5 9 C23 7.4, 25 7.4, 26.5 9 C32 14, 37.5 20, 37 29 C36.5 36.5, 31.5 39.5, 24 39.5 C16.5 39.5, 11.5 36.5, 11 29 Z"
              fill="#FAF6F0"
              stroke={INK}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            {/* Bao crown pleats */}
            <path d="M24 8.5 Q21.5 14 19 18.5 M24 8.5 Q26.5 14 29 18.5 M24 8.5 V18.5" stroke="#D6CEC2" strokeWidth="1.3" strokeLinecap="round" fill="none" />

            {/* Black forehead ninja headband */}
            <path d="M11.6 19.5 Q24 23.2 36.4 19.5 L37.2 25.2 Q24 28.8 10.8 25.2 Z" fill="#18181B" />
            {/* Metallic forehead emblem plate */}
            <rect x="19" y="20.4" width="10" height="5.6" rx="1.4" fill="#CBD5E1" stroke="#475569" strokeWidth="1.1" />
            <path d="M21.2 22.2 H26.8 V24.4 H25.2 M21.2 22.2 V24.4 H22.8 M23 24 L24 22.8 L25 24" fill="none" stroke="#18181B" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" />

            {/* Black waist sash & front hanging knot */}
            <path d="M12.5 34.8 Q24 38.2 35.5 34.8 L34.6 37.4 Q24 40.4 13.4 37.4 Z" fill="#18181B" />
            <path d="M23.2 38 L21.5 42.5 M24.8 38 L26.5 42.5" stroke="#18181B" strokeWidth="2" strokeLinecap="round" />

            {/* Silver 4-point shuriken tucked on left hip */}
            <polygon points="10,30.5 12,33.5 15,35 12,36.5 10,39.5 8.5,36 5.5,35 8.5,33.5" fill="#94A3B8" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />

            {/* Determined eyes & rosy cheeks */}
            <ellipse cx="15.5" cy="31.5" rx="2.4" ry="1.5" fill="#F472B6" opacity="0.52" />
            <ellipse cx="32.5" cy="31.5" rx="2.4" ry="1.5" fill="#F472B6" opacity="0.52" />
            <circle cx="19" cy="29.8" r="2.1" fill={INK} />
            <circle cx="29" cy="29.8" r="2.1" fill={INK} />
            <path d="M16.5 27.6 L21.2 28.8 M31.5 27.6 L26.8 28.8" stroke={INK} strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        );

      case "pirate-captain":
        return (
          <svg viewBox="0 0 48 48" width={size} height={size} className="shrink-0" aria-hidden="true">
            {/* Little cream feet */}
            <ellipse cx="18" cy="40.5" rx="3.8" ry="2.2" fill="#FDE4C8" stroke={INK} strokeWidth="1.4" />
            <ellipse cx="30" cy="40.5" rx="3.8" ry="2.2" fill="#FDE4C8" stroke={INK} strokeWidth="1.4" />

            {/* Warm peach-cream round body */}
            <ellipse cx="24" cy="30.5" rx="13" ry="10" fill="#FDE4C8" stroke={INK} strokeWidth="1.8" />
            {/* Side nub */}
            <circle cx="10.2" cy="32" r="2.8" fill="#FDE4C8" stroke={INK} strokeWidth="1.5" />
            <circle cx="37.8" cy="32" r="2.8" fill="#FDE4C8" stroke={INK} strokeWidth="1.5" />

            {/* Red pirate bandana under hat */}
            <path d="M11 24.5 C12 19.5, 36 19.5, 37 24.5 L36.2 26.8 Q24 23.2 11.8 26.8 Z" fill="#DC2626" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />

            {/* Grand black pirate captain hat with golden trim */}
            <path
              d="M5.5 17.5 C12 12, 17 7.5, 24 7.5 C31 7.5, 36 12, 42.5 17.5 L38 22.8 Q24 19.5 10 22.8 Z"
              fill="#18181B"
              stroke="#EAB308"
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
            {/* Crisp white skull & crossbones emblem */}
            <path d="M19.5 17.5 L28.5 13.5 M19.5 13.5 L28.5 17.5" stroke="#F8FAFC" strokeWidth="1.8" strokeLinecap="round" />
            <circle cx="24" cy="14" r="3.4" fill="#FFFFFF" />
            <rect x="22.3" y="16.5" width="3.4" height="2" rx="0.6" fill="#FFFFFF" />
            <circle cx="22.8" cy="14" r="0.9" fill="#18181B" />
            <circle cx="25.2" cy="14" r="0.9" fill="#18181B" />

            {/* Left visible eye, w-mouth & right eyepatch with diagonal strap */}
            <circle cx="19" cy="33" r="2.2" fill={INK} />
            <circle cx="19.7" cy="32.2" r="0.7" fill="#FFFFFF" />
            <path d="M21.8 34.4 Q23 35.8 24 34.4 Q25 35.8 26.2 34.4" fill="none" stroke={INK} strokeWidth="1.4" strokeLinecap="round" />
            <path d="M17.5 24.8 L27.5 32.8 L36.5 31.8" fill="none" stroke={INK} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
            <ellipse cx="29.4" cy="33.4" rx="3.4" ry="2.7" fill="#18181B" />
          </svg>
        );

      case "swim-duck":
        return (
          <svg viewBox="0 0 48 48" width={size} height={size} className="shrink-0" aria-hidden="true">
            {/* Blue & white inflatable swim ring (back/outer halo) */}
            <ellipse cx="24" cy="33.5" rx="18" ry="8.5" fill="#0284C7" stroke={INK} strokeWidth="1.8" />
            <ellipse cx="24" cy="31.5" rx="17.2" ry="7.2" fill="#F8FAFC" stroke={INK} strokeWidth="1.6" />
            {/* Ring blue stripes */}
            <path d="M13 36.2 L15 32.5 M24 38.4 V34.8 M35 36.2 L33 32.5" stroke="#0284C7" strokeWidth="2.8" strokeLinecap="round" />

            {/* Yellow webbed duck flipper wings */}
            <path d="M11 26 L4.5 25.5 L6.5 29.8 L11.5 29.5 Z" fill="#FACC15" stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
            <path d="M37 26 L43.5 25.5 L41.5 29.8 L36.5 29.5 Z" fill="#FACC15" stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />

            {/* Bright duck-yellow pleated bao body */}
            <path
              d="M12 27.5 C11.5 19, 16.5 13, 21.8 9.2 C23.2 8, 24.8 8, 26.2 9.2 C31.5 13, 36.5 19, 36 27.5 C35.5 33, 30.5 34.8, 24 34.8 C17.5 34.8, 12.5 33, 12 27.5 Z"
              fill="#FDE047"
              stroke={INK}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            {/* Bao pleats */}
            <path d="M24 9.2 Q22 14.5 20 19 M24 9.2 Q26.5 14.5 29 19 M24 9.2 Q28.5 13.8 32 18.5" stroke="#CA8A04" strokeWidth="1.3" strokeLinecap="round" fill="none" />

            {/* Centered bigger blue duck swim cap sitting straight on top of head */}
            <g transform="translate(24, 13.8)">
              <ellipse cx="0" cy="4.4" rx="10.2" ry="3.1" fill="#E0F2FE" stroke="#0284C7" strokeWidth="1.4" />
              <path d="M-9 3.6 C-9 -6.2, 9 -6.2, 9 3.6 Z" fill="#38BDF8" stroke={INK} strokeWidth="1.6" />
              <circle cx="0" cy="0.2" r="3.4" fill="#FEF08A" />
              <circle cx="-1.3" cy="-0.4" r="0.85" fill={INK} />
              <circle cx="1.3" cy="-0.4" r="0.85" fill={INK} />
              <ellipse cx="0" cy="1.8" rx="2.2" ry="1.15" fill="#F97316" />
            </g>

            {/* Cute eyes, blush & 3D orange duck beak */}
            <circle cx="19" cy="29.2" r="2.1" fill={INK} />
            <circle cx="19.6" cy="28.6" r="0.7" fill="#FFFFFF" />
            <circle cx="29" cy="29.2" r="2.1" fill={INK} />
            <circle cx="29.6" cy="28.6" r="0.7" fill="#FFFFFF" />
            <ellipse cx="16.2" cy="31.5" rx="1.9" ry="1" fill="#FB7185" opacity="0.6" />
            <ellipse cx="31.8" cy="31.5" rx="1.9" ry="1" fill="#FB7185" opacity="0.6" />
            <path d="M20.5 31.2 Q24 28.8 27.5 31.2 Q24 34.4 20.5 31.2 Z" fill="#F97316" stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />
          </svg>
        );

      case "frog-hoodie":
        return (
          <svg viewBox="0 0 48 48" width={size} height={size} className="shrink-0" aria-hidden="true">
            {/* Protruding lime-green frog hoodie eye bumps */}
            <circle cx="14.5" cy="13.5" r="6.8" fill="#22C55E" stroke={INK} strokeWidth="1.8" />
            <circle cx="33.5" cy="13.5" r="6.8" fill="#22C55E" stroke={INK} strokeWidth="1.8" />

            {/* Vibrant lime-green frog onesie/hood body */}
            <ellipse cx="24" cy="28" rx="16" ry="14" fill="#22C55E" stroke={INK} strokeWidth="1.8" />
            {/* Inner highlight rim on green hood */}
            <ellipse cx="24" cy="29.5" rx="12.5" ry="10.2" fill="#4ADE80" />

            {/* Glossy frog eyes on top bumps */}
            <circle cx="14.5" cy="13.2" r="3.8" fill="#18181B" />
            <circle cx="13.5" cy="14" r="1.4" fill="#FFFFFF" />
            <circle cx="16" cy="11.6" r="0.8" fill="#FFFFFF" />
            <circle cx="33.5" cy="13.2" r="3.8" fill="#18181B" />
            <circle cx="32.5" cy="14" r="1.4" fill="#FFFFFF" />
            <circle cx="35" cy="11.6" r="0.8" fill="#FFFFFF" />

            {/* Wavy frog smile on green hood forehead */}
            <path d="M18.5 18 Q21.2 21 24 18.6 Q26.8 21 29.5 18" fill="none" stroke={INK} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />

            {/* Soft pastel pink inner face peeking through circular opening */}
            <ellipse cx="24" cy="30.5" rx="10.6" ry="8.4" fill="#FBCFE8" stroke="#16A34A" strokeWidth="1.4" />
            {/* Sleepy-cute face expression inside hood */}
            <path d="M18.2 31.2 H21.6 M26.4 31.2 H29.8" stroke={INK} strokeWidth="2.1" strokeLinecap="round" />
            <path d="M22.2 34 Q23.1 35.3 24 34 Q24.9 35.3 25.8 34" fill="none" stroke={INK} strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        );

      case "cat-cream-cake":
        return (
          <svg viewBox="0 0 48 48" width={size} height={size} className="shrink-0" aria-hidden="true">
            <ellipse cx="24" cy="37" rx="16" ry="5" fill="#EAA450" stroke={INK} strokeWidth="1.8" />
            <ellipse cx="24" cy="28" rx="14.5" ry="8.5" fill="#FFF9EE" stroke={INK} strokeWidth="1.8" />
            <circle cx="12.5" cy="29" r="4" fill="#DF2F2B" />
            <circle cx="35.5" cy="29" r="4" fill="#DF2F2B" />
            <path d="M9 25.5 C9 15.5, 16.5 12, 24 12 C31.5 12, 39 15.5, 39 25.5 Z" fill="#F2B463" stroke={INK} strokeWidth="1.8" />
            <polygon points="11.5,15.5 14,7 19,13" fill="#F0AA56" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
            <polygon points="36.5,15.5 34,7 29,13" fill="#F0AA56" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
            <ellipse cx="24" cy="11.5" rx="5.5" ry="3.2" fill="#FFFDF7" stroke={INK} strokeWidth="1.4" />
            <circle cx="24" cy="7.2" r="3.1" fill="#DF2F2B" stroke={INK} strokeWidth="1.3" />
            <circle cx="20.2" cy="20" r="1.3" fill="#4A2B18" />
            <circle cx="27.8" cy="20" r="1.3" fill="#4A2B18" />
            <path d="M21.5 22.4 Q22.8 23.8 24 22.4 Q25.2 23.8 26.5 22.4" fill="none" stroke="#4A2B18" strokeWidth="1.3" strokeLinecap="round" />
            <circle cx="19" cy="30" r="1.6" fill="#231814" />
            <circle cx="29" cy="30" r="1.6" fill="#231814" />
          </svg>
        );

      default: {
        const gradId = `skin-bao-${skin.id}`;
        return (
          <svg viewBox="0 0 48 48" width={size} height={size} className="shrink-0" aria-hidden="true">
            <defs>
              <radialGradient id={gradId} cx="42%" cy="38%" r="65%">
                <stop offset="0%" stopColor={skin.centerColor} />
                <stop offset="56%" stopColor={skin.midColor} />
                <stop offset="100%" stopColor={skin.edgeColor} />
              </radialGradient>
            </defs>
            {/* Classic dumpling silhouette (no circular dot swatch) */}
            <path
              d="M9.5 30.5 C9.2 21, 15.5 14.5, 21.5 9.5 C23 8.2, 25 8.2, 26.5 9.5 C32.5 14.5, 38.8 21, 38.5 30.5 C38 37.5, 32.5 40, 24 40 C15.5 40, 10 37.5, 9.5 30.5 Z"
              fill={`url(#${gradId})`}
              stroke={INK}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path d="M24 9.5 Q21.5 14.5 19.2 18.8 M24 9.5 Q26.5 14.5 28.8 18.8" stroke={skin.edgeColor} strokeWidth="1.3" strokeLinecap="round" opacity="0.65" fill="none" />
            <circle cx="18.5" cy="29.5" r="2.1" fill={INK} />
            <circle cx="29.5" cy="29.5" r="2.1" fill={INK} />
            <path d="M21.8 32 Q23 33.4 24 32 Q25 33.4 26.2 32" fill="none" stroke={INK} strokeWidth="1.4" strokeLinecap="round" />
          </svg>
        );
      }
    }
  };

  return (
    <div
      className={`inline-flex items-center justify-center select-none shrink-0 ${className}`}
      style={{ width: size, height: size }}
    >
      {renderArt()}
    </div>
  );
};
