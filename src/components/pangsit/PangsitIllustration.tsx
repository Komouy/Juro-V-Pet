import React from "react";
import type { PangsitCookMethod, PangsitPantryIngredientId } from "../../data/recipeCatalog";

export type PangsitPantryVisualId = PangsitPantryIngredientId | "wrapper";

export const PangsitPantryIcon: React.FC<{
  id: PangsitPantryVisualId;
  size?: number;
  className?: string;
}> = ({ id, size = 28, className = "" }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    shapeRendering="crispEdges"
    className={`shrink-0 ${className}`}
    aria-hidden="true"
  >
    {id === "chicken" && (
      <>
        <rect x="4" y="13" width="16" height="6" fill="#3B2314" />
        <rect x="5" y="14" width="14" height="4" fill="#E7D8C5" />
        <rect x="6" y="8" width="12" height="6" fill="#EA580C" />
        <rect x="7" y="7" width="10" height="5" fill="#F4A261" />
        <rect x="8" y="9" width="3" height="2" fill="#FED7AA" />
        <rect x="13" y="8" width="3" height="2" fill="#FDBA74" />
      </>
    )}
    {id === "egg" && (
      <>
        <rect x="8" y="4" width="8" height="16" fill="#3B2314" />
        <rect x="6" y="7" width="12" height="11" fill="#3B2314" />
        <rect x="9" y="5" width="6" height="14" fill="#FEF3C7" />
        <rect x="7" y="8" width="10" height="9" fill="#FFFBEB" />
        <rect x="9" y="10" width="6" height="5" fill="#FACC15" />
        <rect x="10" y="11" width="2" height="2" fill="#FEF08A" />
      </>
    )}
    {id === "tapioca" && (
      <>
        <rect x="5" y="6" width="14" height="14" fill="#3B2314" />
        <rect x="6" y="7" width="12" height="12" fill="#E7D8C5" />
        <rect x="7" y="5" width="10" height="3" fill="#B45309" />
        <rect x="8" y="10" width="8" height="6" fill="#FFFFFF" />
        <rect x="10" y="12" width="4" height="2" fill="#D6C7B2" />
      </>
    )}
    {id === "seasoning" && (
      <>
        <rect x="7" y="5" width="10" height="15" fill="#3B2314" />
        <rect x="8" y="4" width="8" height="3" fill="#78350F" />
        <rect x="8" y="8" width="8" height="11" fill="#D97706" />
        <rect x="9" y="11" width="6" height="5" fill="#FEF3C7" />
        <rect x="10" y="13" width="4" height="1" fill="#92400E" />
      </>
    )}
    {id === "wrapper" && (
      <>
        <rect x="4" y="6" width="16" height="12" fill="#3B2314" />
        <rect x="5" y="7" width="14" height="10" fill="#FDE68A" />
        <rect x="6" y="8" width="12" height="8" fill="#FEF9C3" />
        <rect x="8" y="10" width="8" height="1" fill="#F59E0B" opacity="0.45" />
        <rect x="8" y="13" width="8" height="1" fill="#F59E0B" opacity="0.45" />
      </>
    )}
  </svg>
);

export const PangsitMethodBadgeIcon: React.FC<{
  method: PangsitCookMethod;
  size?: number;
  className?: string;
}> = ({ method, size = 18, className = "" }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    shapeRendering="crispEdges"
    className={`shrink-0 ${className}`}
    aria-hidden="true"
  >
    {method === "boil" ? (
      <>
        <rect x="8" y="3" width="2" height="4" fill="#93C5FD" />
        <rect x="14" y="2" width="2" height="5" fill="#BFDBFE" />
        <rect x="4" y="9" width="16" height="10" fill="#3B2314" />
        <rect x="2" y="11" width="2" height="3" fill="#3B2314" />
        <rect x="20" y="11" width="2" height="3" fill="#3B2314" />
        <rect x="5" y="10" width="14" height="8" fill="#64748B" />
        <rect x="6" y="10" width="12" height="3" fill="#38BDF8" />
        <rect x="8" y="11" width="3" height="2" fill="#FEF3C7" />
        <rect x="13" y="11" width="3" height="2" fill="#FFFBEB" />
      </>
    ) : (
      <>
        <rect x="3" y="11" width="14" height="7" fill="#3B2314" />
        <rect x="17" y="12" width="5" height="3" fill="#3B2314" />
        <rect x="18" y="13" width="3" height="1" fill="#92400E" />
        <rect x="4" y="12" width="12" height="5" fill="#3F3F46" />
        <rect x="5" y="12" width="10" height="2" fill="#F59E0B" />
        <rect x="6" y="9" width="4" height="4" fill="#FACC15" />
        <rect x="11" y="9" width="4" height="4" fill="#F59E0B" />
        <rect x="7" y="6" width="2" height="2" fill="#FB923C" />
        <rect x="12" y="5" width="2" height="2" fill="#FDE047" />
      </>
    )}
  </svg>
);

export const RawPangsitVisual: React.FC<{
  foldProgress: number; // 0..3
  hasFilling: boolean;
  cookColor?: string;
  size?: number;
}> = ({ foldProgress, hasFilling, cookColor, size = 108 }) => {
  const fillSkin = cookColor ?? "#FEF3C7";
  const edgeSkin = cookColor ? "#92400E" : "#D97706";

  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {foldProgress < 3 ? (
        <>
          {/* Square wrapper on wooden board */}
          <polygon
            points="32,8 56,32 32,56 8,32"
            fill={fillSkin}
            stroke="#3B2314"
            strokeWidth="3"
          />
          <polygon
            points="32,12 52,32 32,52 12,32"
            fill="#FFFBEB"
            opacity="0.7"
          />
          {hasFilling && (
            <>
              <circle cx="32" cy="32" r="10" fill="#EA580C" stroke="#3B2314" strokeWidth="2.5" />
              <circle cx="29" cy="29" r="3" fill="#22C55E" />
              <circle cx="35" cy="33" r="2.5" fill="#FDE68A" />
            </>
          )}
          {foldProgress >= 1 && (
            <polygon
              points="8,32 32,8 32,32"
              fill={fillSkin}
              stroke="#3B2314"
              strokeWidth="2.5"
            />
          )}
          {foldProgress >= 2 && (
            <polygon
              points="56,32 32,8 32,32"
              fill={fillSkin}
              stroke="#3B2314"
              strokeWidth="2.5"
            />
          )}
        </>
      ) : (
        <>
          {/* Pleated finished dumpling silhouette */}
          <path
            d="M12 40 C12 24 22 14 32 14 C42 14 52 24 52 40 C52 48 44 52 32 52 C20 52 12 48 12 40 Z"
            fill={fillSkin}
            stroke="#3B2314"
            strokeWidth="3"
          />
          {/* Pleated top crest */}
          <path
            d="M22 18 L27 27 M32 15 L32 26 M42 18 L37 27"
            stroke={edgeSkin}
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          {/* Soft highlight */}
          <rect x="20" y="34" width="10" height="4" rx="2" fill="#FFFFFF" opacity="0.45" />
        </>
      )}
    </svg>
  );
};
