import React from "react";
import type { RecipeId } from "../../data/recipeCatalog";

export interface DishIllustrationProps {
  id: RecipeId;
  size?: number;
  className?: string;
}

/**
 * Crisp retro pixel-art SVG illustrations for campfire dishes and the skillet flame.
 */
export const DishIllustration: React.FC<DishIllustrationProps> = ({
  id,
  size = 38,
  className = "",
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      shapeRendering="crispEdges"
      className={className}
      aria-hidden="true"
    >
      {id === "strawberry-jam" && (
        <>
          <rect x="7" y="4" width="10" height="3" fill="#B45309" />
          <rect x="6" y="7" width="12" height="2" fill="#FEF3C7" />
          <rect x="5" y="9" width="14" height="11" fill="#EF4444" />
          <rect x="6" y="10" width="3" height="8" fill="#FCA5A5" />
          <rect x="8" y="13" width="8" height="4" fill="#FDFBF7" />
          <rect x="10" y="14" width="4" height="2" fill="#DC2626" />
          <rect x="5" y="20" width="14" height="1" fill="#18181B" />
        </>
      )}
      {id === "roasted-carrot" && (
        <>
          <rect x="16" y="4" width="3" height="3" fill="#16A34A" />
          <rect x="14" y="6" width="3" height="3" fill="#22C55E" />
          <rect x="6" y="14" width="3" height="4" fill="#EA580C" />
          <rect x="8" y="11" width="5" height="5" fill="#F97316" />
          <rect x="10" y="9" width="5" height="5" fill="#FB923C" />
          <rect x="9" y="13" width="2" height="1" fill="#7C2D12" />
          <rect x="12" y="10" width="2" height="1" fill="#7C2D12" />
          <rect x="5" y="16" width="2" height="2" fill="#C2410C" />
        </>
      )}
      {id === "honey-pumpkin-soup" && (
        <>
          <rect x="5" y="12" width="14" height="3" fill="#F59E0B" />
          <rect x="7" y="11" width="10" height="2" fill="#FDE047" />
          <rect x="4" y="14" width="16" height="5" fill="#78350F" />
          <rect x="6" y="19" width="12" height="2" fill="#451A03" />
          <rect x="9" y="6" width="1" height="4" fill="#E5E7EB" />
          <rect x="14" y="5" width="1" height="4" fill="#E5E7EB" />
        </>
      )}
      {id === "grilled-river-fish" && (
        <>
          <rect x="4" y="11" width="3" height="4" fill="#B45309" />
          <rect x="7" y="9" width="10" height="8" fill="#D97706" />
          <rect x="8" y="10" width="8" height="4" fill="#F59E0B" />
          <rect x="17" y="10" width="3" height="6" fill="#92400E" />
          <rect x="10" y="10" width="1" height="6" fill="#78350F" />
          <rect x="13" y="10" width="1" height="6" fill="#78350F" />
          <rect x="16" y="12" width="2" height="2" fill="#18181B" />
        </>
      )}
      {id === "valley-feast-skewer" && (
        <>
          <rect x="4" y="18" width="16" height="2" fill="#92400E" />
          <rect x="6" y="13" width="4" height="4" fill="#F97316" />
          <rect x="10" y="9" width="4" height="4" fill="#EF4444" />
          <rect x="14" y="5" width="4" height="4" fill="#FACC15" />
          <rect x="7" y="14" width="1" height="2" fill="#FDBA74" />
          <rect x="11" y="10" width="1" height="2" fill="#FCA5A5" />
          <rect x="15" y="6" width="1" height="2" fill="#FEF08A" />
        </>
      )}
    </svg>
  );
};

export const CampfireFlameSvg: React.FC<{ size?: number; active?: boolean }> = ({
  size = 56,
  active = false,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 32 32"
    shapeRendering="crispEdges"
    aria-hidden="true"
    className={active ? "scale-105 transition-transform" : ""}
  >
    {/* Logs */}
    <rect x="6" y="23" width="20" height="4" fill="#78350F" />
    <rect x="8" y="21" width="16" height="3" fill="#92400E" />
    {/* Stones */}
    <rect x="4" y="25" width="5" height="3" fill="#6B7280" />
    <rect x="23" y="25" width="5" height="3" fill="#6B7280" />
    {/* Outer Flame */}
    <rect x="11" y="11" width="10" height="10" fill="#F97316" />
    <rect x="13" y="7" width="6" height="5" fill="#F97316" />
    <rect x="15" y="4" width="2" height="4" fill="#FB923C" />
    {/* Inner Flame */}
    <rect x="13" y="13" width="6" height="8" fill="#FACC15" />
    <rect x="15" y="10" width="2" height="4" fill="#FEF08A" />
  </svg>
);
