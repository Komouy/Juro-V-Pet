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
  "pangsit-goreng-emas",
  "pangsit-kuah-rempah",
  "pangsit-kuah-rahasia",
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
 * Unmistakably distinct hand-shaded SVGs for all 7 Toko Pangsit recipes so players can
 * tell every recipe apart instantly both in the Recipe Book and in customer order bubbles.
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
    {/* 1. Pangsit Ayam Klasik: Warm wooden-cream bowl + clear golden chicken broth + plump cream pangsit + egg half */}
    {id === "pangsit-ayam-klasik" && (
      <>
        <path d="M12 8 C11.4 6.2 12.8 5.4 12.2 3.8 M18 7.4 C17.4 5.6 18.8 4.8 18.2 3.2" fill="none" stroke="#CBD5E1" strokeWidth="1.5" strokeLinecap="round" />
        {/* Warm amber wooden bowl */}
        <path d="M4.5 19 C5 27.5 10.5 31 18 31 C25.5 31 31 27.5 31.5 19 Z" fill="#C26D2D" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M8 24.5 H28" stroke="#FDE68A" strokeWidth="1.6" strokeLinecap="round" opacity="0.7" />
        <ellipse cx="18" cy="19" rx="13.5" ry="4.4" fill="#FDE68A" stroke={INK} strokeWidth="1.5" />
        {/* Two classic plump cream pangsit */}
        <MiniPangsitShape cx={12.5} cy={16.5} fill="#FFFBEB" shade="#D6B98C" scale={0.96} />
        <MiniPangsitShape cx={22} cy={16.8} fill="#FEF3C7" shade="#D6B98C" scale={0.96} />
        {/* Classic sliced boiled egg accent in front */}
        <ellipse cx="18" cy="20.2" rx="4.2" ry="2.4" fill="#FFFFFF" stroke={INK} strokeWidth="1.2" />
        <ellipse cx="18" cy="20.1" rx="2.1" ry="1.2" fill="#F59E0B" />
      </>
    )}

    {/* 2. Pangsit Kuah Bawang: Teal ceramic bowl + whole garlic clove + abundant green scallion rings */}
    {id === "pangsit-kuah-bawang" && (
      <>
        <path d="M13 7.5 C12.5 5.8 13.8 5 13.2 3.5 M21 7.5 C20.5 5.8 21.8 5 21.2 3.5" fill="none" stroke="#CBD5E1" strokeWidth="1.5" strokeLinecap="round" />
        {/* Distinct teal porcelain bowl */}
        <path d="M4.5 19 C5 27.5 10.5 31 18 31 C25.5 31 31 27.5 31.5 19 Z" fill="#0F766E" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M8.5 24.5 H27.5" stroke="#99F6E4" strokeWidth="1.6" strokeLinecap="round" />
        <ellipse cx="18" cy="19" rx="13.5" ry="4.4" fill="#FEF3C7" stroke={INK} strokeWidth="1.5" />
        <MiniPangsitShape cx={19} cy={15.8} fill="#FFFBEB" shade="#D6B98C" scale={1.0} />
        {/* Unmistakable garlic bulb on left */}
        <path
          d="M11.2 10.4 C11.8 13.2 14.5 14.6 14.5 17.6 C14.5 19.8 13 21 10.8 21 C8.6 21 7.1 19.8 7.1 17.6 C7.1 14.6 9.8 13.2 10.4 10.4 Z"
          fill="#FAF5EE"
          stroke={INK}
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <path d="M10.8 13.4 V20.4" stroke="#D6C7B2" strokeWidth="1.1" />
        {/* Bright green scallion rings on right */}
        <circle cx="24.5" cy="18.2" r="2.6" fill="#22C55E" stroke={INK} strokeWidth="1.2" />
        <circle cx="24.5" cy="18.2" r="1.0" fill="#DCFCE7" />
        <circle cx="27.4" cy="16.2" r="2.2" fill="#16A34A" stroke={INK} strokeWidth="1.1" />
        <circle cx="27.4" cy="16.2" r="0.8" fill="#DCFCE7" />
        <circle cx="21" cy="20.2" r="1.8" fill="#4ADE80" stroke={INK} strokeWidth="1.0" />
      </>
    )}

    {/* 3. Pangsit Goreng Renyah: Crisp white oval plate + golden-brown fried pangsit + bright orange carrot rounds + chili dip */}
    {id === "pangsit-goreng-renyah" && (
      <>
        {/* Clean white ceramic plate */}
        <ellipse cx="18" cy="24.8" rx="14.8" ry="6.2" fill="#E2E8F0" stroke={INK} strokeWidth="1.6" />
        <ellipse cx="18" cy="23.6" rx="12.2" ry="4.6" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.1" />
        {/* Crispy golden-amber fried pangsit */}
        <MiniPangsitShape cx={12.8} cy={18.8} fill="#F59E0B" shade="#B45309" scale={1.0} />
        <MiniPangsitShape cx={20.2} cy={16.5} fill="#EA580C" shade="#9A3412" scale={0.96} />
        {/* Prominent bright orange carrot coin + green leaf on right */}
        <circle cx="26.2" cy="21.4" r="3.6" fill="#FB923C" stroke={INK} strokeWidth="1.35" />
        <circle cx="26.2" cy="21.4" r="1.7" fill="#FDBA74" />
        <path d="M27.6 17.6 C29.4 15.2 31.4 15.6 31.8 17.2 C30.4 18.2 28.8 18.4 27.6 17.6 Z" fill="#22C55E" stroke={INK} strokeWidth="1.1" />
        {/* Small red chili dip cup in front */}
        <ellipse cx="16.5" cy="24.5" rx="3.4" ry="2.1" fill="#DC2626" stroke={INK} strokeWidth="1.25" />
      </>
    )}

    {/* 4. Pangsit Kuah Ikan Segar: Deep sky-blue ocean bowl + clear sea-broth + prominent blue fish fillet & tail */}
    {id === "pangsit-kuah-ikan" && (
      <>
        <path d="M12.5 7.5 C12 5.8 13.4 5 12.8 3.5 M22 7.5 C21.5 5.8 22.8 5 22.2 3.5" fill="none" stroke="#BAE6FD" strokeWidth="1.5" strokeLinecap="round" />
        {/* Deep ocean blue bowl */}
        <path d="M4.5 19 C5 27.5 10.5 31 18 31 C25.5 31 31 27.5 31.5 19 Z" fill="#0369A1" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M8.5 24.5 Q13 22.8 18 24.5 T27.5 24.5" fill="none" stroke="#BAE6FD" strokeWidth="1.5" strokeLinecap="round" />
        <ellipse cx="18" cy="19" rx="13.5" ry="4.4" fill="#E0F2FE" stroke={INK} strokeWidth="1.5" />
        <MiniPangsitShape cx={12.6} cy={16.5} fill="#FFFBEB" shade="#D6B98C" scale={0.96} />
        {/* Unmistakable bright blue river fish arcing out of the bowl */}
        <path
          d="M17.5 18.8 C19.5 13.2 25.5 12.6 28.4 16.5 C26.2 19.6 21.4 20.6 17.5 18.8 Z"
          fill="#38BDF8"
          stroke={INK}
          strokeWidth="1.45"
          strokeLinejoin="round"
        />
        <polygon points="27.2,16.4 31.6,13.6 31.2,19.4" fill="#0284C7" stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />
        <circle cx="21.4" cy="16.4" r="1.15" fill={INK} />
        <circle cx="16.6" cy="20.4" r="1.7" fill="#22C55E" stroke={INK} strokeWidth="1.0" />
      </>
    )}

    {/* 5. Pangsit Goreng Ikan Emas: Green banana-leaf platter + bright golden pangsit + golden-blue fish */}
    {id === "pangsit-goreng-emas" && (
      <>
        {/* Distinct lush green banana-leaf serving platter */}
        <path
          d="M3.2 24.2 C5 18.4 12.5 17.2 18.4 17.8 C25.2 18.4 31.2 20.2 33 24.2 C30.4 29 24.5 30.8 18 30.8 C11 30.8 5.2 28.6 3.2 24.2 Z"
          fill="#15803D"
          stroke={INK}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path d="M5.5 24.2 H30.5" stroke="#4ADE80" strokeWidth="1.1" opacity="0.65" />
        {/* Bright glittering golden-yellow fried pangsit */}
        <MiniPangsitShape cx={12.4} cy={18.8} fill="#FACC15" shade="#CA8A04" scale={1.0} />
        <MiniPangsitShape cx={20} cy={17.2} fill="#FDE047" shade="#CA8A04" scale={0.96} />
        {/* Crisp blue-gold fish accent on right */}
        <path
          d="M19 24.2 C21 20.6 26.2 20.4 28.8 23.2 C26.6 25.8 22 26.2 19 24.2 Z"
          fill="#38BDF8"
          stroke={INK}
          strokeWidth="1.35"
          strokeLinejoin="round"
        />
        <polygon points="28,23.2 31.5,21.2 31.2,25.4" fill="#F59E0B" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
        <circle cx="22.2" cy="23.0" r="1.0" fill={INK} />
      </>
    )}

    {/* 6. Pangsit Kuah Rempah Lembah: Warm terracotta clay pot + rich orange spice broth + leafy green cabbage + golden ginger */}
    {id === "pangsit-kuah-rempah" && (
      <>
        <path d="M12 7.4 C11.4 5.6 12.8 4.8 12.2 3.2 M18.5 6.8 C17.9 5 19.3 4.2 18.7 2.6 M24.5 7.6 C23.9 5.8 25.3 5 24.7 3.4" fill="none" stroke="#FDBA74" strokeWidth="1.5" strokeLinecap="round" />
        {/* Clay pot side handles */}
        <rect x="2.2" y="19.6" width="3.4" height="3.2" rx="1.2" fill="#7C2D12" stroke={INK} strokeWidth="1.3" />
        <rect x="30.4" y="19.6" width="3.4" height="3.2" rx="1.2" fill="#7C2D12" stroke={INK} strokeWidth="1.3" />
        {/* Warm terracotta clay bowl */}
        <path d="M4.8 19 C5.2 27.5 10.6 31 18 31 C25.4 31 30.8 27.5 31.2 19 Z" fill="#9A3412" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
        <ellipse cx="18" cy="19" rx="13.2" ry="4.4" fill="#EA580C" stroke={INK} strokeWidth="1.5" />
        {/* Fresh crisp green cabbage leaf tucking up on left */}
        <path
          d="M7.4 18.6 C5.8 13.8 8.2 10.2 11.8 11.2 C13.8 11.8 14.4 15.2 13.2 18.8 Z"
          fill="#4ADE80"
          stroke={INK}
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <path d="M10.4 18.4 C10.2 15.6 10.6 13.4 11.2 12.2" stroke="#FEFCE8" strokeWidth="1.4" strokeLinecap="round" />
        {/* Warm pangsit in center */}
        <MiniPangsitShape cx={17.8} cy={16.2} fill="#FEF3C7" shade="#D97706" scale={0.98} />
        {/* Golden ginger root slices on right */}
        <ellipse cx="26" cy="16.4" rx="3.4" ry="2.4" transform="rotate(-18 26 16.4)" fill="#FBBF24" stroke={INK} strokeWidth="1.35" />
        <ellipse cx="24" cy="19.6" rx="2.8" ry="1.9" transform="rotate(14 24 19.6)" fill="#D99B52" stroke={INK} strokeWidth="1.3" />
      </>
    )}

    {/* 7. Pangsit Kuah Rahasia Koki: Prestige black-and-gold bowl + fiery crimson broth + bold red valley chili */}
    {id === "pangsit-kuah-rahasia" && (
      <>
        <path d="M12.5 7.4 C11.8 5.4 13.4 4.6 12.8 3 M22.5 7.2 C21.8 5.2 23.4 4.4 22.8 2.8" fill="none" stroke="#FCA5A5" strokeWidth="1.6" strokeLinecap="round" />
        {/* Prestige lacquer black bowl with gold trim */}
        <path d="M4.5 19 C5 27.5 10.5 31 18 31 C25.5 31 31 27.5 31.5 19 Z" fill="#27272A" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M7.6 24.4 H28.4" stroke="#F59E0B" strokeWidth="2.0" strokeLinecap="round" />
        {/* Fiery crimson chili broth */}
        <ellipse cx="18" cy="19" rx="13.5" ry="4.4" fill="#DC2626" stroke="#F59E0B" strokeWidth="1.5" />
        <MiniPangsitShape cx={13.2} cy={16.2} fill="#FFFBEB" shade="#D97706" scale={0.96} />
        <MiniPangsitShape cx={21.8} cy={15.6} fill="#FEF3C7" shade="#D97706" scale={0.92} />
        {/* Large unmistakable curved red chili pepper in front */}
        <path
          d="M16.5 19.8 C20.8 21.4 26.8 19.6 29.2 14.8 C27.8 14.2 26.2 14.8 24.8 16.2 C22.5 18.2 19.6 18.4 16.5 19.8 Z"
          fill="#EF4444"
          stroke={INK}
          strokeWidth="1.45"
          strokeLinejoin="round"
        />
        {/* Chili green stem */}
        <path d="M28.6 14.8 C29.8 13 31 12.6 32 13.2" fill="none" stroke="#22C55E" strokeWidth="1.9" strokeLinecap="round" />
        <circle cx="11.2" cy="19.8" r="1.6" fill="#22C55E" stroke={INK} strokeWidth="1.0" />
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
        width="176"
        height="144"
        viewBox="0 0 88 72"
        shapeRendering="crispEdges"
        className="absolute inset-0 pointer-events-none"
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
