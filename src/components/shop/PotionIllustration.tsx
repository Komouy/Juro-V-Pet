import React from "react";
import type { StatPotionItem } from "../../data/economyCatalog";

export interface PotionIllustrationProps {
  potion: StatPotionItem;
  size?: number;
  className?: string;
}

/**
 * Hand-crafted retro-RPG glass flask SVG illustration for stat potions.
 */
export const PotionIllustration: React.FC<PotionIllustrationProps> = ({
  potion,
  size = 42,
  className = "",
}) => (
  <svg
    viewBox="0 0 32 32"
    width={size}
    height={size}
    className={`shrink-0 ${className}`}
    aria-hidden="true"
  >
    {/* Cork stopper */}
    <rect
      x="12.5"
      y="3.5"
      width="7"
      height="4.2"
      rx="1.2"
      fill="#C28E5C"
      stroke="#18181B"
      strokeWidth="1.8"
    />
    {/* Glass rim */}
    <rect
      x="11"
      y="7.2"
      width="10"
      height="2.6"
      rx="1.1"
      fill="#E2E8F0"
      stroke="#18181B"
      strokeWidth="1.6"
    />
    {/* Outer glass flask */}
    <path
      d="M13 9.8 V13.4 L6.4 24.4 C5.4 26.1 6.6 28.5 8.6 28.5 H23.4 C25.4 28.5 26.6 26.1 25.6 24.4 L19 13.4 V9.8 Z"
      fill="#F8FAFC"
      stroke="#18181B"
      strokeWidth="2"
      strokeLinejoin="round"
    />
    {/* Liquid fill */}
    <path
      d="M10.4 18.8 L7.4 24 C6.8 25.1 7.6 27 8.9 27 H23.1 C24.4 27 25.2 25.1 24.6 24 L21.6 18.8 Z"
      fill={potion.liquidColor}
    />
    {/* Liquid meniscus highlight */}
    <ellipse cx="16" cy="18.8" rx="5.6" ry="1.4" fill={potion.highlightColor} />
    {/* Glass reflection */}
    <path
      d="M10.8 20.6 L9 24.2"
      stroke="#FFFFFF"
      strokeWidth="1.8"
      strokeLinecap="round"
      opacity="0.72"
    />
    <circle cx="19.5" cy="23.2" r="1.4" fill="#FFFFFF" opacity="0.48" />
  </svg>
);
