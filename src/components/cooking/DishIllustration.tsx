import React from "react";
import type { RecipeId } from "../../data/recipeCatalog";

export interface DishIllustrationProps {
  id: RecipeId;
  size?: number;
  className?: string;
}

const PANGSIT_RECIPE_IDS = new Set<RecipeId>([
  "pangsit-ayam-klasik",
  "pangsit-kuah-bawang",
  "pangsit-goreng-renyah",
  "pangsit-kuah-ikan",
  "pangsit-kuah-sawi",
  "pangsit-goreng-emas",
  "pangsit-goreng-pedas",
  "pangsit-kuah-rempah",
  "pangsit-kuah-rahasia",
  "pangsit-goreng-rahasia",
]);

const INK = "#241409";

/**
 * Miniature sculpted Juro-style pleated dumpling (without face) for crisp 2D dish icons.
 */
const MiniPangsitShape: React.FC<{
  cx: number;
  cy: number;
  fill: string;
  shade: string;
  scale?: number;
}> = ({ cx, cy, fill, shade, scale = 1 }) => (
  <g transform={`translate(${cx} ${cy}) scale(${scale})`}>
    <path
      d="M-5.5 1.8 C-5.8 -1.8 -3.6 -3.8 -1.6 -5 C-0.8 -5.8 0.8 -5.8 1.6 -5 C3.6 -3.8 5.8 -1.8 5.5 1.8 C5.2 3.4 2.8 4 0 4 C-2.8 4 -5.2 3.4 -5.5 1.8 Z"
      fill={fill}
      stroke={INK}
      strokeWidth="1.35"
      strokeLinejoin="round"
    />
    {/* Soft radial pleats */}
    <path
      d="M-1.5 -4.4 C-2.2 -2.6 -2.4 -1 -2.2 0.2 M0 -4.8 V0.4 M1.5 -4.4 C2.2 -2.6 2.4 -1 2.2 0.2"
      fill="none"
      stroke={shade}
      strokeWidth="1.05"
      strokeLinecap="round"
    />
  </g>
);

/**
 * Bold, unmistakably distinct signature icons for all 7 Toko Pangsit recipes.
 * Each recipe uses a unique silhouette and high-contrast color palette so players can
 * identify orders at a glance in both the Recipe Book and 3D customer bubbles.
 */
const PangsitDishSvg: React.FC<{ id: RecipeId; size: number; className: string }> = ({
  id,
  size,
  className,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 36 36"
    className={`shrink-0 ${className}`}
    aria-hidden="true"
  >
    {/* 1. Pangsit Ayam Klasik: Jumbo plump cream pangsit centerpiece + sunny egg yolk badge */}
    {id === "pangsit-ayam-klasik" && (
      <>
        <circle cx="18" cy="18.5" r="14.5" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.5" />
        {/* Large iconic pleated dumpling */}
        <MiniPangsitShape cx={17.5} cy={17.5} fill="#FFFBEB" shade="#C89B5E" scale={2.05} />
        {/* Sunny half-egg badge bottom-right */}
        <circle cx="26.2" cy="25.5" r="5.6" fill="#FFFFFF" stroke={INK} strokeWidth="1.5" />
        <circle cx="26.2" cy="25.5" r="2.9" fill="#F59E0B" />
      </>
    )}

    {/* 2. Pangsit Kuah Bawang: Vivid emerald backdrop + big white garlic bulb + diagonal green scallion stalks */}
    {id === "pangsit-kuah-bawang" && (
      <>
        <circle cx="18" cy="18.5" r="14.5" fill="#CCFBF1" stroke="#0F766E" strokeWidth="1.5" />
        {/* Big green scallion stalks crossing behind */}
        <path
          d="M21 26 L30 9.5"
          stroke="#15803D"
          strokeWidth="5.2"
          strokeLinecap="round"
        />
        <path
          d="M21 26 L30 9.5"
          stroke="#4ADE80"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <path
          d="M17.5 27.5 L25.5 7.5"
          stroke="#166534"
          strokeWidth="4.6"
          strokeLinecap="round"
        />
        <path
          d="M17.5 27.5 L25.5 7.5"
          stroke="#22C55E"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        {/* Large unmistakable white garlic bulb in front-left */}
        <path
          d="M13.2 8.2 C14.4 13 19.6 15.2 19.6 21.4 C19.6 26.2 16.8 28.8 12.6 28.8 C8.4 28.8 5.6 26.2 5.6 21.4 C5.6 15.2 10.8 13 12 8.2 Z"
          fill="#FFFDF9"
          stroke={INK}
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
        <path d="M12.6 14.5 V28.2" stroke="#D6C7B2" strokeWidth="1.3" strokeLinecap="round" />
        <path d="M9.4 17.5 C8.6 21 8.8 24.5 10 27.4" fill="none" stroke="#D6C7B2" strokeWidth="1.15" strokeLinecap="round" />
        <path d="M15.8 17.5 C16.6 21 16.4 24.5 15.2 27.4" fill="none" stroke="#D6C7B2" strokeWidth="1.15" strokeLinecap="round" />
      </>
    )}

    {/* 3. Pangsit Goreng Renyah: Crisp fiery-orange fried crescent + big bright orange carrot */}
    {id === "pangsit-goreng-renyah" && (
      <>
        <circle cx="18" cy="18.5" r="14.5" fill="#FFEDD5" stroke="#EA580C" strokeWidth="1.5" />
        {/* Large diagonal bright orange carrot */}
        <path
          d="M8.5 28.2 L19 10.8 C20.8 8.4 24.6 9.8 25.4 12.6 C26.2 15.2 24.6 17.6 22.8 18.8 L11.5 29.4 C9.6 30.2 7.8 29.4 8.5 28.2 Z"
          fill="#F97316"
          stroke={INK}
          strokeWidth="1.65"
          strokeLinejoin="round"
        />
        <path d="M16.5 17.2 L20.5 19.6 M13.4 21.8 L16.8 23.8" stroke="#9A3412" strokeWidth="1.3" strokeLinecap="round" />
        {/* Green carrot leafy top */}
        <path
          d="M23.2 10.6 C24.2 6.2 27.8 4.8 29.4 6.8 C27.8 8.8 26 9.8 23.2 10.6 Z"
          fill="#22C55E"
          stroke={INK}
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
        <path
          d="M24.6 12.2 C28.2 10.2 31.4 11.4 31.2 13.8 C29 14.6 26.8 14 24.6 12.2 Z"
          fill="#16A34A"
          stroke={INK}
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
        {/* Crispy golden-amber fried pangsit in front-right */}
        <MiniPangsitShape cx={22.8} cy={24.2} fill="#F59E0B" shade="#9A3412" scale={1.25} />
      </>
    )}

    {/* 4. Pangsit Kuah Ikan Segar: Ocean-blue medallion + big jumping sky-blue river fish */}
    {id === "pangsit-kuah-ikan" && (
      <>
        <circle cx="18" cy="18.5" r="14.5" fill="#E0F2FE" stroke="#0284C7" strokeWidth="1.5" />
        {/* Ocean wave stripe at bottom */}
        <path
          d="M6.5 25.5 Q12 22.8 18 25.5 T29.5 25.5"
          fill="none"
          stroke="#0284C7"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        {/* Large unmistakable blue river fish */}
        <path
          d="M5.6 18.2 C9.2 10.2 20 9.6 24.8 16.8 C21.2 23.4 10.8 24.2 5.6 18.2 Z"
          fill="#38BDF8"
          stroke={INK}
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
        <path
          d="M9.5 15.2 C13.5 13 18.2 13.2 21.2 16"
          fill="none"
          stroke="#BAE6FD"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <polygon
          points="23.4,16.8 31.4,11.2 30.6,22.4"
          fill="#0369A1"
          stroke={INK}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <circle cx="11.4" cy="16.4" r="1.8" fill={INK} />
        <circle cx="10.8" cy="15.8" r="0.6" fill="#FFFFFF" />
      </>
    )}

    {/* 5. Pangsit Goreng Ikan Emas: Rich green leaf badge + shining golden fish & golden crown */}
    {id === "pangsit-goreng-emas" && (
      <>
        <circle cx="18" cy="18.5" r="14.5" fill="#DCFCE7" stroke="#15803D" strokeWidth="1.5" />
        {/* Golden fish silhouette */}
        <path
          d="M6.2 20.6 C9.6 13.2 19.8 12.6 24.4 19.2 C21 25.4 11 26.2 6.2 20.6 Z"
          fill="#FACC15"
          stroke={INK}
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
        <polygon
          points="23.2,19.2 31,14 30.4,24.4"
          fill="#F59E0B"
          stroke={INK}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <circle cx="11.8" cy="18.8" r="1.7" fill={INK} />
        {/* Little golden crown on top to distinguish from Kuah Ikan immediately */}
        <path
          d="M11 11.4 L12.4 5.8 L16.2 9.2 L18 5.2 L19.8 9.2 L23.6 5.8 L25 11.4 Z"
          fill="#FDE047"
          stroke={INK}
          strokeWidth="1.45"
          strokeLinejoin="round"
        />
      </>
    )}

    {/* 6. Pangsit Kuah Rempah Lembah: Terracotta spice clay-pot + big leafy cabbage + golden ginger */}
    {id === "pangsit-kuah-rempah" && (
      <>
        <circle cx="18" cy="18.5" r="14.5" fill="#FDE68A" stroke="#9A3412" strokeWidth="1.5" />
        {/* Big crisp green cabbage leaf on left */}
        <path
          d="M9.6 25.2 C5.2 18.8 7.8 9.2 15.2 8.2 C19.8 7.6 22 13.5 19.2 21.8 Z"
          fill="#22C55E"
          stroke={INK}
          strokeWidth="1.65"
          strokeLinejoin="round"
        />
        <path d="M12.2 22.8 C12.4 17.6 13.4 13.6 15 10.6" stroke="#FEFCE8" strokeWidth="1.8" strokeLinecap="round" />
        {/* Warm golden ginger root on right */}
        <path
          d="M17.5 17.6 C20.4 13.4 26.8 13.2 28.8 17.4 C30.4 20.8 27.6 26.4 22.4 26.6 C18.2 26.8 15.4 21.4 17.5 17.6 Z"
          fill="#D97706"
          stroke={INK}
          strokeWidth="1.65"
          strokeLinejoin="round"
        />
        <ellipse cx="23.5" cy="19.6" rx="3.2" ry="2.2" fill="#FCD34D" />
        {/* Small terracotta pot rim at bottom */}
        <path
          d="M9.2 26.4 H26.8 C25.6 29.8 22.2 31.2 18 31.2 C13.8 31.2 10.4 29.8 9.2 26.4 Z"
          fill="#9A3412"
          stroke={INK}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </>
    )}

    {/* 7. Pangsit Kuah Rahasia Koki: Obsidian & gold chef medallion + huge fiery red chili pepper */}
    {id === "pangsit-kuah-rahasia" && (
      <>
        <circle cx="18" cy="18.5" r="14.5" fill="#27272A" stroke="#F59E0B" strokeWidth="2.0" />
        {/* Huge unmistakable curved red chili pepper */}
        <path
          d="M8.4 25.4 C14.6 28.8 24.8 24.6 27.4 13.8 C25.2 11.4 21.4 12.2 19.4 15.4 C16.6 19.8 12.6 22.2 8.4 25.4 Z"
          fill="#EF4444"
          stroke="#FEF3C7"
          strokeWidth="1.35"
          strokeLinejoin="round"
        />
        <path
          d="M15.8 22.2 C19.4 20.6 22.2 18 24 14.6"
          fill="none"
          stroke="#FCA5A5"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        {/* Green chili stem */}
        <path
          d="M25.6 12.8 C27.2 9.4 29.2 8.2 31 9.2"
          fill="none"
          stroke="#4ADE80"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        {/* Chef's golden flame dot accent */}
        <circle cx="11.8" cy="13.2" r="2.6" fill="#F59E0B" stroke="#FEF3C7" strokeWidth="1.1" />
      </>
    )}

    {/* 8. Pangsit Goreng Istana: Crimson & gold medallion + golden crispy dumpling & chili-ginger crest */}
    {id === "pangsit-goreng-rahasia" && (
      <>
        <circle cx="18" cy="18.5" r="14.5" fill="#7F1D1D" stroke="#F59E0B" strokeWidth="2.0" />
        <MiniPangsitShape cx={17.5} cy={19.5} fill="#FCD34D" shade="#B45309" scale={1.95} />
        <path
          d="M23.5 12.2 C25.2 9.4 28.4 9.6 29.2 12 C28.2 14.4 25.6 15.2 23.5 12.2 Z"
          fill="#EF4444"
          stroke="#FEF3C7"
          strokeWidth="1.2"
        />
        <circle cx="11.5" cy="12.6" r="2.4" fill="#FBBF24" stroke="#FEF3C7" strokeWidth="1.1" />
      </>
    )}

    {/* 9. Pangsit Kuah Sawi: Soft jade-leaf medallion + crisp cabbage leaf & warm dumpling */}
    {id === "pangsit-kuah-sawi" && (
      <>
        <circle cx="18" cy="18.5" r="14.5" fill="#ECFCCB" stroke="#4D7C0F" strokeWidth="1.5" />
        <path
          d="M9 26.2 C5.6 18.8 8.8 9.2 16.5 8.2 C22.5 7.4 26.8 13.6 24.4 22.8 C22.8 27.6 13 29.4 9 26.2 Z"
          fill="#4ADE80"
          stroke={INK}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path d="M14.2 25.4 C15.2 19.6 16.2 14.6 17.6 10.6" stroke="#FEFCE8" strokeWidth="2.1" strokeLinecap="round" />
        <MiniPangsitShape cx={21.5} cy={22.2} fill="#FFFBEB" shade="#C89B5E" scale={1.38} />
      </>
    )}

    {/* 10. Pangsit Goreng Pedas: Warm chili-amber medallion + crisp fried dumpling & bright red chili */}
    {id === "pangsit-goreng-pedas" && (
      <>
        <circle cx="18" cy="18.5" r="14.5" fill="#FEE2E2" stroke="#DC2626" strokeWidth="1.5" />
        <MiniPangsitShape cx={15.2} cy={19.6} fill="#F59E0B" shade="#9A3412" scale={1.65} />
        <path
          d="M17.2 26.8 C22.4 27.2 28.4 22.6 29.2 14.4 C27.2 12.6 24.4 13.8 23.2 16.8 C21.8 20.6 19.8 23.8 17.2 26.8 Z"
          fill="#EF4444"
          stroke={INK}
          strokeWidth="1.45"
          strokeLinejoin="round"
        />
        <path d="M27.6 13.6 C28.6 11.2 30.2 10.4 31.4 11" fill="none" stroke="#16A34A" strokeWidth="2.1" strokeLinecap="round" />
      </>
    )}
  </svg>
);

/**
 * Crisp retro pixel-art SVG illustrations for campfire dishes and distinct hand-shaded SVGs for Pangsit recipes.
 */
export const DishIllustration: React.FC<DishIllustrationProps> = ({
  id,
  size = 38,
  className = "",
}) => {
  if (PANGSIT_RECIPE_IDS.has(id)) {
    return <PangsitDishSvg id={id} size={size} className={className} />;
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      shapeRendering="crispEdges"
      className={className}
      aria-hidden="true"
    >
      {id === "roasted-garlic-skewers" && (
        <>
          <rect x="4" y="18" width="16" height="2" fill="#92400E" />
          <rect x="6" y="12" width="4" height="5" fill="#F5EFE6" />
          <rect x="7" y="11" width="2" height="1" fill="#D97706" />
          <rect x="11" y="9" width="4" height="5" fill="#FAF3E3" />
          <rect x="12" y="8" width="2" height="1" fill="#B45309" />
          <rect x="15" y="6" width="4" height="5" fill="#F5EFE6" />
          <rect x="16" y="5" width="2" height="1" fill="#16A34A" />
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
      {id === "cabbage-warm-soup" && (
        <>
          <rect x="5" y="12" width="14" height="3" fill="#86EFAC" />
          <rect x="7" y="11" width="10" height="2" fill="#DCFCE7" />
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
      {id === "ginger-herb-tea" && (
        <>
          {/* Ceramic mug */}
          <rect x="6" y="10" width="11" height="10" fill="#B45309" />
          <rect x="17" y="12" width="3" height="6" fill="#92400E" />
          <rect x="18" y="13" width="1" height="4" fill="#FAF3E3" />
          {/* Warm amber ginger brew */}
          <rect x="7" y="11" width="9" height="3" fill="#F59E0B" />
          <rect x="8" y="11" width="7" height="1" fill="#FDE68A" />
          {/* Rising herbal steam */}
          <rect x="9" y="5" width="1" height="4" fill="#E5E7EB" />
          <rect x="13" y="4" width="1" height="5" fill="#E5E7EB" />
        </>
      )}
      {id === "grilled-mushroom-skewer" && (
        <>
          {/* Bamboo skewer */}
          <rect x="4" y="18" width="16" height="2" fill="#78350F" />
          {/* Rainbow mushroom cap 1 */}
          <rect x="6" y="11" width="5" height="4" fill="#A855F7" />
          <rect x="7" y="10" width="3" height="2" fill="#F472B6" />
          <rect x="7" y="15" width="3" height="2" fill="#FEF3C7" />
          {/* Grilled carrot chunk */}
          <rect x="11" y="9" width="4" height="4" fill="#F97316" />
          <rect x="12" y="10" width="2" height="1" fill="#7C2D12" />
          {/* Rainbow mushroom cap 2 */}
          <rect x="14" y="6" width="5" height="4" fill="#38BDF8" />
          <rect x="15" y="5" width="3" height="2" fill="#FACC15" />
          <rect x="15" y="10" width="3" height="2" fill="#FEF3C7" />
        </>
      )}
      {id === "spicy-fish-stew" && (
        <>
          {/* Stew pot */}
          <rect x="4" y="13" width="16" height="6" fill="#334155" />
          <rect x="6" y="19" width="12" height="2" fill="#1E293B" />
          <rect x="2" y="14" width="2" height="2" fill="#475569" />
          <rect x="20" y="14" width="2" height="2" fill="#475569" />
          {/* Rich spicy crimson broth */}
          <rect x="5" y="11" width="14" height="3" fill="#DC2626" />
          <rect x="6" y="11" width="12" height="2" fill="#EF4444" />
          {/* Fish fillet & chili garnish */}
          <rect x="7" y="10" width="5" height="2" fill="#F59E0B" />
          <rect x="13" y="9" width="4" height="2" fill="#B91C1C" />
          <rect x="16" y="8" width="2" height="2" fill="#22C55E" />
          {/* Rising steam */}
          <rect x="8" y="5" width="1" height="4" fill="#FEE2E2" />
          <rect x="15" y="4" width="1" height="3" fill="#FCA5A5" />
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

export interface CampfireSkilletSceneProps {
  recipeId: RecipeId;
  heat: number;
  inIdealZone: boolean;
  isScorching: boolean;
  tossActive: boolean;
  phase: "heat" | "flip" | "done";
}

/**
 * Animated retro pixel-art campfire hearth with live flame scale, cast-iron skillet,
 * tossing dish, and rising steam/smoke wisps.
 */
export const CampfireSkilletScene: React.FC<CampfireSkilletSceneProps> = ({
  recipeId,
  heat,
  inIdealZone,
  isScorching,
  tossActive,
  phase,
}) => {
  const flameScale = 0.65 + (Math.max(10, Math.min(100, heat)) / 100) * 0.65;

  return (
    <div className="relative w-44 h-36 flex items-end justify-center select-none">
      {/* Steam / Smoke wisps */}
      <svg
        viewBox="0 0 88 72"
        shapeRendering="crispEdges"
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        {/* Subtle animated pixel ember specks around the hearth */}
        <g
          className="animate-ember-flicker"
          style={{ transformOrigin: "44px 48px" }}
          fill={isScorching ? "#EF4444" : "#F59E0B"}
          fillOpacity={inIdealZone || isScorching ? 0.9 : 0.45}
        >
          <rect x="26" y={tossActive ? 34 : 38} width="2" height="2" />
          <rect x="60" y={tossActive ? 32 : 36} width="2" height="2" />
          <rect x="30" y="48" width="2" height="2" />
          <rect x="56" y="46" width="2" height="2" />
        </g>

        {/* Rising animated steam or dark scorch smoke */}
        {(inIdealZone || isScorching || phase === "flip") && (
          <g
            className="animate-steam-rise"
            fill={isScorching ? "#52525B" : "#FFFFFF"}
            fillOpacity={isScorching ? 0.72 : 0.85}
          >
            <rect x="33" y={tossActive ? 4 : 8} width="3" height="6" />
            <rect x="43" y={tossActive ? 2 : 5} width="3" height="7" />
            <rect x="52" y={tossActive ? 5 : 9} width="3" height="6" />
          </g>
        )}

        {/* Cast-Iron Skillet & Handle */}
        <g transform={tossActive ? "translate(0, -4)" : "translate(0, 0)"}>
          <rect x="24" y="34" width="40" height="6" fill="#27272A" />
          <rect x="26" y="39" width="36" height="3" fill="#18181B" />
          <rect x="26" y="34" width="36" height="2" fill="#52525B" />
          {/* Skillet handle on right */}
          <rect x="64" y="34" width="16" height="4" fill="#18181B" />
          <rect x="65" y="35" width="13" height="2" fill="#3F3F46" />
          <rect x="75" y="35" width="3" height="2" fill="#78350F" />
        </g>

        {/* Campfire Flame (scaled dynamically from bottom anchor) */}
        <g
          style={{
            transformOrigin: "44px 60px",
            transform: `scale(${flameScale.toFixed(2)})`,
          }}
        >
          <rect x="36" y="47" width="16" height="12" fill={isScorching ? "#DC2626" : "#F97316"} />
          <rect x="39" y="43" width="10" height="5" fill={isScorching ? "#EF4444" : "#FB923C"} />
          <rect x="42" y="40" width="4" height="4" fill="#FDE047" />
          <rect x="39" y="50" width="10" height="9" fill="#FACC15" />
          <rect x="42" y="47" width="4" height="8" fill="#FEF08A" />
        </g>

        {/* Logs & Hearth Stones */}
        <rect x="22" y="58" width="44" height="5" fill="#78350F" />
        <rect x="26" y="56" width="36" height="3" fill="#92400E" />
        <rect x="18" y="60" width="9" height="6" fill="#71717A" />
        <rect x="20" y="61" width="5" height="2" fill="#A1A1AA" />
        <rect x="61" y="60" width="9" height="6" fill="#71717A" />
        <rect x="63" y="61" width="5" height="2" fill="#A1A1AA" />
        <rect x="38" y="62" width="12" height="5" fill="#52525B" />
      </svg>

      {/* Pixel Dish resting or tossing above the skillet */}
      <div
        className={`relative z-10 mb-[68px] transition-transform duration-150 ${
          tossActive
            ? "-translate-y-7 rotate-12 scale-110"
            : inIdealZone
            ? "-translate-y-0.5 scale-105"
            : "translate-y-0"
        }`}
      >
        <DishIllustration id={recipeId} size={46} />
      </div>
    </div>
  );
};
