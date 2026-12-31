import React from "react";

export const TreasureChestSvg: React.FC<{
  size?: number;
  captured?: boolean;
  className?: string;
}> = ({ size = 24, captured = false, className = "" }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    shapeRendering="crispEdges"
    className={className}
    aria-hidden="true"
  >
    {/* Outline shadow */}
    <rect x="3" y="6" width="18" height="14" fill="#18181B" />
    {/* Wood body */}
    <rect x="4" y="7" width="16" height="12" fill={captured ? "#F59E0B" : "#92400E"} />
    {/* Lid highlight */}
    <rect x="4" y="7" width="16" height="4" fill={captured ? "#FDE047" : "#B45309"} />
    {/* Horizontal band */}
    <rect x="4" y="11" width="16" height="2" fill="#18181B" />
    {/* Gold corner straps */}
    <rect x="4" y="7" width="2" height="12" fill="#FACC15" />
    <rect x="18" y="7" width="2" height="12" fill="#FACC15" />
    {/* Center brass lock */}
    <rect x="10" y="10" width="4" height="4" fill="#FEF08A" />
    <rect x="11" y="11" width="2" height="2" fill="#78350F" />
  </svg>
);

export const DiamondGemSvg: React.FC<{ size?: number; className?: string }> = ({
  size = 16,
  className = "",
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 20 20"
    fill="none"
    className={className}
    aria-hidden="true"
  >
    <polygon
      points="10,2 17,7.5 10,18 3,7.5"
      fill="#38BDF8"
      stroke="#18181B"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    <polygon points="10,2 14,7.5 10,18 6,7.5" fill="#7DD3FC" />
    <polygon points="10,2 12.5,7.5 7.5,7.5" fill="#E0F2FE" />
  </svg>
);

export const FishingBobberSvg: React.FC<{
  stage: "waiting" | "bite";
  nibbleActive: boolean;
  biteRemainingRatio: number;
}> = ({ stage, nibbleActive, biteRemainingRatio }) => {
  const isBite = stage === "bite";
  const ringRadius = 34;
  const circumference = 2 * Math.PI * ringRadius;
  const clamped = Math.max(0, Math.min(1, biteRemainingRatio));
  const strokeDashoffset = circumference * (1 - clamped);

  return (
    <div className="relative w-20 h-20 flex items-center justify-center">
      {/* Subtle expanding ripple ring on nibble/bite */}
      {(isBite || nibbleActive) && (
        <span
          aria-hidden="true"
          className={`animate-water-ripple pointer-events-none absolute inset-1 rounded-full border ${
            isBite ? "border-[#FACC15]/80" : "border-[#BAE6FD]/70"
          }`}
        />
      )}

      {/* Clean concentric water ring & aligned bite countdown arc */}
      <svg
        width={80}
        height={80}
        viewBox="0 0 80 80"
        className="absolute inset-0"
        aria-hidden="true"
      >
        <circle
          cx="40"
          cy="40"
          r={ringRadius}
          fill={isBite ? "rgba(250,204,21,0.12)" : "rgba(56,189,248,0.12)"}
          stroke={isBite ? "#FDE047" : "#BAE6FD"}
          strokeWidth={isBite ? 2 : 1.5}
          strokeOpacity={isBite ? 0.55 : nibbleActive ? 0.75 : 0.45}
        />
        <circle
          cx="40"
          cy="40"
          r="21"
          fill="none"
          stroke={isBite ? "#FEF08A" : "#E0F2FE"}
          strokeWidth="1.25"
          strokeOpacity={isBite ? 0.7 : 0.4}
        />
        {isBite && (
          <circle
            cx="40"
            cy="40"
            r={ringRadius}
            fill="none"
            stroke="#F97316"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            transform="rotate(-90 40 40)"
          />
        )}
        {/* Centered bobber body mathematically centered at (40, 40) */}
        <g
          className={`transition-transform duration-100 origin-[40px_40px] ${
            isBite
              ? "scale-110"
              : nibbleActive
              ? "scale-95"
              : "scale-100"
          }`}
        >
          {/* Antenna stem */}
          <rect x="39" y="25" width="2" height="7" rx="1" fill="#F59E0B" />
          <circle cx="40" cy="25" r="2" fill="#EF4444" stroke="#3B2314" strokeWidth="1" />
          {/* Round bobber body centered at (40, 40) */}
          <clipPath id="bobber-clip">
            <circle cx="40" cy="40" r="8.5" />
          </clipPath>
          <g clipPath="url(#bobber-clip)">
            <rect x="31" y="31" width="18" height="9" fill="#EF4444" />
            <rect x="31" y="40" width="18" height="9" fill="#F8FAFC" />
            <ellipse cx="36.5" cy="36" rx="2.2" ry="1.3" fill="#FCA5A5" />
            <rect x="31" y="39.3" width="18" height="1.4" fill="#3B2314" />
          </g>
          <circle cx="40" cy="40" r="8.5" fill="none" stroke="#3B2314" strokeWidth="1.6" />
        </g>
      </svg>
    </div>
  );
};
