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
  strawberry: (tint) => (
    <g>
      <path
        d="M12 7.5 C7.6 7.5 5.4 10.6 6.2 14.4 C6.9 17.8 9.9 20.5 12 21 C14.1 20.5 17.1 17.8 17.8 14.4 C18.6 10.6 16.4 7.5 12 7.5 Z"
        fill={tint ?? "#EF4444"}
        stroke="#18181B"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M9 10.2 C8.5 11.4 8.5 12.8 9.1 13.8"
        stroke="#FFFFFF"
        strokeWidth="1.3"
        strokeLinecap="round"
        opacity="0.55"
        fill="none"
      />
      <circle cx="10" cy="13.8" r="0.8" fill="#FEF08A" />
      <circle cx="13.8" cy="12.6" r="0.8" fill="#FEF08A" />
      <circle cx="12.2" cy="16.4" r="0.8" fill="#FEF08A" />
      <circle cx="14.6" cy="16" r="0.7" fill="#FEF08A" />
      <path
        d="M8.2 7.8 L10.2 5.4 L12 7.2 L13.8 5.4 L15.8 7.8 L13.2 8.9 L12 8.1 L10.8 8.9 Z"
        fill="#22C55E"
        stroke="#18181B"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <path d="M12 5.4 V3.6" stroke="#15803D" strokeWidth="1.7" strokeLinecap="round" />
    </g>
  ),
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
  "honey-pumpkin": (tint) => (
    <g>
      <path d="M12 6.8 V4.2 C12.6 3.7 13.6 3.8 14.1 4.4" stroke="#15803D" strokeWidth="2.1" strokeLinecap="round" fill="none" />
      <ellipse
        cx="8.6"
        cy="13.8"
        rx="4.4"
        ry="5.8"
        fill={tint ?? "#D97706"}
        stroke="#18181B"
        strokeWidth="1.5"
      />
      <ellipse
        cx="15.4"
        cy="13.8"
        rx="4.4"
        ry="5.8"
        fill={tint ?? "#D97706"}
        stroke="#18181B"
        strokeWidth="1.5"
      />
      <ellipse
        cx="12"
        cy="14"
        rx="4.2"
        ry="6.1"
        fill={tint ?? "#F59E0B"}
        stroke="#18181B"
        strokeWidth="1.5"
      />
      <path
        d="M9.8 10.6 C9.3 12.1 9.3 14.2 9.8 15.8"
        stroke="#FEF3C7"
        strokeWidth="1.3"
        strokeLinecap="round"
        opacity="0.7"
        fill="none"
      />
    </g>
  ),
  melon: (tint) => (
    <g>
      <path d="M12 5.4 V3.4 C13.2 3.2 14.2 3.8 14.5 4.6" stroke="#166534" strokeWidth="1.9" strokeLinecap="round" fill="none" />
      <circle
        cx="12"
        cy="13"
        r="7.4"
        fill={tint ?? "#22C55E"}
        stroke="#18181B"
        strokeWidth="1.6"
      />
      <path
        d="M8.5 6.8 C6.8 10.2 6.8 15.8 8.5 19.2"
        stroke="#065F46"
        strokeWidth="1.5"
        fill="none"
        opacity="0.75"
      />
      <path
        d="M15.5 6.8 C17.2 10.2 17.2 15.8 15.5 19.2"
        stroke="#065F46"
        strokeWidth="1.5"
        fill="none"
        opacity="0.75"
      />
      <path d="M12 5.8 V20.2" stroke="#065F46" strokeWidth="1.3" opacity="0.65" />
      <ellipse cx="9.6" cy="9.6" rx="1.6" ry="0.9" fill="#DCFCE7" opacity="0.7" transform="rotate(-25 9.6 9.6)" />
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
  "star-flower": (tint) => (
    <g>
      <path d="M12 13.6 V21" stroke="#15803D" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M12 18 C9.4 17.8 7.6 16.4 7.5 14.8 C9.6 14.8 11.2 16 12 18 Z" fill="#22C55E" stroke="#18181B" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M12 17.2 C14.6 17 16.4 15.6 16.5 14 C14.4 14 12.8 15.2 12 17.2 Z" fill="#16A34A" stroke="#18181B" strokeWidth="1.2" strokeLinejoin="round" />
      <circle cx="12" cy="5.6" r="2.7" fill={tint ?? "#FACC15"} stroke="#18181B" strokeWidth="1.3" />
      <circle cx="7.4" cy="9.1" r="2.7" fill={tint ?? "#FACC15"} stroke="#18181B" strokeWidth="1.3" />
      <circle cx="16.6" cy="9.1" r="2.7" fill={tint ?? "#FACC15"} stroke="#18181B" strokeWidth="1.3" />
      <circle cx="9.2" cy="13.6" r="2.5" fill={tint ?? "#FDE047"} stroke="#18181B" strokeWidth="1.3" />
      <circle cx="14.8" cy="13.6" r="2.5" fill={tint ?? "#FDE047"} stroke="#18181B" strokeWidth="1.3" />
      <circle cx="12" cy="9.8" r="2.8" fill="#FEF9C3" stroke="#18181B" strokeWidth="1.4" />
      <circle cx="11.2" cy="9.1" r="0.8" fill="#FFFFFF" opacity="0.8" />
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
  const renderGlyph = CROP_GLYPHS[seedId as SeedId] ?? CROP_GLYPHS.strawberry;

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
