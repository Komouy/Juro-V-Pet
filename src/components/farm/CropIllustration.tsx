import React from "react";
import { MUTATION_CATALOG, type CropMutation, type SeedId } from "../../data/farmCatalog";

export interface CropIllustrationProps {
  seedId: SeedId | string;
  size?: number;
  variant?: "seed" | "crop";
  mutation?: CropMutation;
  className?: string;
}

const CROP_GLYPHS: Record<SeedId, (tint?: string) => React.ReactNode> = {
  carrot: (tint) => (
    <g>
      <path
        d="M12 8.5 C15 8.5 16.6 10.4 15.8 13.3 L12.8 20.8 C12.5 21.4 11.5 21.4 11.2 20.8 L8.2 13.3 C7.4 10.4 9 8.5 12 8.5 Z"
        fill={tint ?? "#F97316"}
        stroke="#18181B"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M10.2 12.2 H13.8" stroke="#C2410C" strokeWidth="1.1" strokeLinecap="round" opacity="0.6" />
      <path d="M10.8 15.2 H13.2" stroke="#C2410C" strokeWidth="1.1" strokeLinecap="round" opacity="0.6" />
      <path
        d="M12 8.5 C10.6 5.8 8.5 4.6 7.5 5.4 C8.2 7 10 7.9 12 8.5 Z"
        fill="#22C55E"
        stroke="#18181B"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <path
        d="M12 8.5 C13.4 5.8 15.5 4.6 16.5 5.4 C15.8 7 14 7.9 12 8.5 Z"
        fill="#16A34A"
        stroke="#18181B"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <path
        d="M12 8.5 V3.6"
        stroke="#15803D"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
    </g>
  ),
  garlic: (tint) => (
    <g>
      <path d="M12 6.8 V3.6" stroke="#16A34A" strokeWidth="1.9" strokeLinecap="round" />
      <path
        d="M12 6.4 C10.4 6.4 9.5 8 8.3 9.4 C6.4 11.4 5.8 14.5 7 17.2 C8.1 19.6 10 20.6 12 20.6 C14 20.6 15.9 19.6 17 17.2 C18.2 14.5 17.6 11.4 15.7 9.4 C14.5 8 13.6 6.4 12 6.4 Z"
        fill={tint ?? "#F5EFE6"}
        stroke="#18181B"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M12 7.2 V20.2" stroke="#C8B6A0" strokeWidth="1.2" opacity="0.8" />
      <path d="M9.6 9.5 C8.6 12.6 8.8 16.4 10.2 19.6" stroke="#C8B6A0" strokeWidth="1.1" fill="none" opacity="0.8" />
      <path d="M14.4 9.5 C15.4 12.6 15.2 16.4 13.8 19.6" stroke="#C8B6A0" strokeWidth="1.1" fill="none" opacity="0.8" />
      <path d="M10.4 20.6 L11.4 22 M12 20.6 V22.2 M13.6 20.6 L12.6 22" stroke="#A89078" strokeWidth="1.1" strokeLinecap="round" />
    </g>
  ),
  scallion: (tint) => (
    <g>
      <path
        d="M8.5 19.2 L10.2 12.4 L7.6 4.4 L10.6 4 L12.5 11.6 L15.4 4.2 L18.2 5.4 L14.4 13 L15.6 19.2 Z"
        fill={tint ?? "#22C55E"}
        stroke="#18181B"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M8.5 19.2 C8.5 20.8 10 21.6 12 21.6 C14 21.6 15.6 20.8 15.6 19.2 L14.8 14.8 H9.3 Z"
        fill="#F8FAFC"
        stroke="#18181B"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M11.6 14.8 V21.2" stroke="#CBD5E1" strokeWidth="1.1" />
      <path d="M9.6 6.2 L11.2 11.8" stroke="#86EFAC" strokeWidth="1.1" strokeLinecap="round" opacity="0.7" />
    </g>
  ),
  cabbage: (tint) => (
    <g>
      <path
        d="M6.4 12.6 C5.4 8.8 7.8 5.2 12 5.2 C16.2 5.2 18.6 8.8 17.6 12.6 C18.4 16 15.8 20.6 12 20.6 C8.2 20.6 5.6 16 6.4 12.6 Z"
        fill={tint ?? "#4ADE80"}
        stroke="#18181B"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M8.8 14.5 C8.5 11.2 9.8 8.4 12 8.4 C14.2 8.4 15.5 11.2 15.2 14.5 L14 20.4 H10 Z"
        fill="#FEFCE8"
        stroke="#18181B"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <path d="M12 9.2 V20" stroke="#CBD5E1" strokeWidth="1.1" />
      <path d="M9.6 12.8 L12 14.5 L14.4 12.8" stroke="#86EFAC" strokeWidth="1.2" fill="none" strokeLinecap="round" />
    </g>
  ),
  ginger: (tint) => (
    <g>
      <path
        d="M6.2 14.8 C5.8 12.4 7.6 10.6 9.8 11.2 L10.8 8.2 C11.4 6.6 13.8 6.8 14.2 8.6 L14.6 10.6 C16.8 9.8 19 11.6 18.4 14.2 C18 16.2 16 17.2 14.4 17.2 C13.8 19 11.4 19.6 9.8 18.4 C7.6 18.6 6.4 16.8 6.2 14.8 Z"
        fill={tint ?? "#D99B52"}
        stroke="#18181B"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M9.2 14.4 C10.4 13.8 11.6 14 12.4 14.8" stroke="#92400E" strokeWidth="1.2" fill="none" strokeLinecap="round" opacity="0.65" />
      <path d="M13.6 13.4 C14.6 12.8 15.8 13 16.4 13.8" stroke="#92400E" strokeWidth="1.2" fill="none" strokeLinecap="round" opacity="0.65" />
      <circle cx="12.4" cy="9.2" r="1.2" fill="#FDE68A" opacity="0.7" />
    </g>
  ),
  "rainbow-mushroom": (tint) => (
    <g>
      <rect
        x="9"
        y="12.6"
        width="6"
        height="7.6"
        rx="2.2"
        fill="#FEF3C7"
        stroke="#18181B"
        strokeWidth="1.5"
      />
      <path
        d="M3.8 13.6 C3.8 8 7.4 4.2 12 4.2 C16.6 4.2 20.2 8 20.2 13.6 Z"
        fill={tint ?? "#A855F7"}
        stroke="#18181B"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <circle cx="8.6" cy="9.8" r="1.6" fill="#F472B6" stroke="#18181B" strokeWidth="0.9" />
      <circle cx="13.2" cy="7.5" r="1.4" fill="#FACC15" stroke="#18181B" strokeWidth="0.9" />
      <circle cx="15.8" cy="11" r="1.3" fill="#38BDF8" stroke="#18181B" strokeWidth="0.9" />
    </g>
  ),
  chili: (tint) => (
    <g>
      <path
        d="M15.4 7.4 C16 5.4 17.4 4.4 18.6 4.6"
        stroke="#15803D"
        strokeWidth="1.9"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M13.2 7.6 L16.8 9.2 L15.6 10.8 L12.4 9.2 Z"
        fill="#22C55E"
        stroke="#18181B"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path
        d="M13 8.8 C15.8 9.8 16.4 13.4 13.6 16.8 C11.4 19.4 8.2 20.6 5.6 20.4 C7.4 18.6 8.8 16.6 9.8 14.2 C10.6 12 11 9.6 13 8.8 Z"
        fill={tint ?? "#DC2626"}
        stroke="#18181B"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M13.2 11.4 C12.8 13.2 11.8 15 10.4 16.4"
        stroke="#FCA5A5"
        strokeWidth="1.2"
        strokeLinecap="round"
        fill="none"
        opacity="0.75"
      />
    </g>
  ),
};

/**
 * Hand-crafted retro-RPG SVG illustrations for Kebun Lembah seeds and harvested crops.
 */
export const CropIllustration: React.FC<CropIllustrationProps> = ({
  seedId,
  size = 28,
  variant = "crop",
  mutation = "normal",
  className = "",
}) => {
  const mutSpec = MUTATION_CATALOG[mutation] ?? MUTATION_CATALOG.normal;
  const tint = mutation === "normal" ? undefined : mutSpec.tintColor;
  const renderGlyph = CROP_GLYPHS[seedId as SeedId] ?? CROP_GLYPHS.garlic;

  if (variant === "seed") {
    return (
      <svg
        viewBox="0 0 24 24"
        width={size}
        height={size}
        className={`shrink-0 ${className}`}
        aria-hidden="true"
      >
        {/* Kraft paper seed packet */}
        <path
          d="M5 4 H19 L20 20.5 C20 21.1 19.5 21.6 18.9 21.6 H5.1 C4.5 21.6 4 21.1 4 20.5 L5 4 Z"
          fill="#F5E6C8"
          stroke="#18181B"
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
        <path
          d="M5 4 H19 L18.6 7.4 H5.4 Z"
          fill="#D4A373"
          stroke="#18181B"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
        <g transform="translate(4.8, 7.6) scale(0.6)">
          {renderGlyph(undefined)}
        </g>
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      {renderGlyph(tint)}
    </svg>
  );
};
