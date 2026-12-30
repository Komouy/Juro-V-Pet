import React from "react";
import type { RecipeId } from "../../data/recipeCatalog";

export interface DishIllustrationProps {
  id: RecipeId;
  size?: number;
  className?: string;
}

/**
 * Crisp retro pixel-art SVG illustrations for campfire dishes and the live hearth skillet scene.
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
      {(id === "pangsit-ayam-klasik" ||
        id === "pangsit-kuah-bawang" ||
        id === "pangsit-kuah-ikan" ||
        id === "pangsit-kuah-rempah" ||
        id === "pangsit-kuah-rahasia") && (
        <>
          {/* Rising steam */}
          <rect x="8" y="4" width="1" height="3" fill="#E2E8F0" />
          <rect x="12" y="3" width="1" height="4" fill="#F8FAFC" />
          <rect x="16" y="4" width="1" height="3" fill="#E2E8F0" />
          {/* Ceramic bowl */}
          <rect x="4" y="13" width="16" height="5" fill="#B45309" />
          <rect x="6" y="18" width="12" height="2" fill="#78350F" />
          <rect x="8" y="20" width="8" height="1" fill="#451A03" />
          {/* Savory broth */}
          <rect
            x="5"
            y="11"
            width="14"
            height="3"
            fill={
              id === "pangsit-kuah-rempah"
                ? "#EA580C"
                : id === "pangsit-kuah-rahasia"
                ? "#F43F5E"
                : "#F59E0B"
            }
          />
          {/* Plump pleated pangsit dumplings */}
          <rect x="6" y="9" width="5" height="4" fill="#FEF3C7" />
          <rect x="7" y="8" width="3" height="1" fill="#FDE68A" />
          <rect x="12" y="9" width="6" height="4" fill="#FFFBEB" />
          <rect x="13" y="8" width="4" height="1" fill="#FDE68A" />
          {/* Scallion & garnish specks */}
          <rect x="9" y="11" width="2" height="1" fill="#22C55E" />
          <rect x="15" y="11" width="2" height="1" fill="#16A34A" />
          {id === "pangsit-kuah-ikan" && <rect x="11" y="12" width="2" height="1" fill="#38BDF8" />}
        </>
      )}
      {(id === "pangsit-goreng-renyah" || id === "pangsit-goreng-emas") && (
        <>
          {/* Serving plate */}
          <rect x="3" y="16" width="18" height="3" fill="#E5E7EB" />
          <rect x="5" y="19" width="14" height="1" fill="#9CA3AF" />
          {/* Crispy golden fried pangsit triangles */}
          <rect x="5" y="11" width="6" height="5" fill="#D97706" />
          <rect x="6" y="10" width="4" height="4" fill="#F59E0B" />
          <rect x="7" y="9" width="2" height="2" fill="#FDE047" />
          <rect x="12" y="10" width="7" height="6" fill="#B45309" />
          <rect x="13" y="9" width="5" height="5" fill={id === "pangsit-goreng-emas" ? "#FACC15" : "#F59E0B"} />
          <rect x="14" y="8" width="3" height="2" fill="#FEF08A" />
          {/* Dipping chili sauce dot */}
          <rect x="10" y="14" width="3" height="2" fill="#DC2626" />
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
