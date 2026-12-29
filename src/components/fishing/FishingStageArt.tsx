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
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - Math.max(0, Math.min(1, biteRemainingRatio)));

  return (
    <div className="relative w-24 h-24 flex items-center justify-center">
      {/* Expanding water ripple aura when fish nibbles or bites */}
      {(isBite || nibbleActive) && (
        <span
          aria-hidden="true"
          className={`animate-water-ripple pointer-events-none absolute inset-2 rounded-full border-2 ${
            isBite ? "border-[#FACC15]" : "border-[#BAE6FD]"
          }`}
        />
      )}
      {/* Water ripple & bite countdown ring SVG */}
      <svg
        width={96}
        height={96}
        viewBox="0 0 96 96"
        className="absolute inset-0 overflow-visible"
        aria-hidden="true"
      >
        {/* Outer soft ripple */}
        <circle
          cx="48"
          cy="48"
          r={isBite ? 42 : nibbleActive ? 39 : 34}
          fill="none"
          stroke={isBite ? "#FACC15" : "#E0F2FE"}
          strokeWidth={isBite ? 2.5 : 1.5}
          strokeOpacity={isBite ? 0.9 : nibbleActive ? 0.75 : 0.45}
          className="transition-all duration-150"
        />
        {/* Inner water ring */}
        <circle
          cx="48"
          cy="48"
          r="26"
          fill={isBite ? "rgba(250,204,21,0.22)" : "rgba(56,189,248,0.22)"}
          stroke={isBite ? "#FDE047" : "#BAE6FD"}
          strokeWidth="2"
        />
        {/* Bite countdown arc */}
        {isBite && (
          <circle
            cx="48"
            cy="48"
            r={radius}
            fill="none"
            stroke="#F97316"
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            transform="rotate(-90 48 48)"
          />
        )}
        {/* Splash droplets on bite or nibble */}
        {(isBite || nibbleActive) && (
          <g fill={isBite ? "#FEF08A" : "#E0F2FE"} stroke="#18181B" strokeWidth="1">
            <rect x="18" y="26" width="5" height="5" />
            <rect x="73" y="24" width="5" height="5" />
            <rect x="14" y="56" width="4" height="4" />
            <rect x="78" y="54" width="4" height="4" />
          </g>
        )}
      </svg>

      {/* Pixel bobber */}
      <svg
        width={42}
        height={42}
        viewBox="0 0 28 28"
        shapeRendering="crispEdges"
        aria-hidden="true"
        className={`relative z-10 transition-transform duration-100 ${
          isBite
            ? "translate-y-2.5 scale-110"
            : nibbleActive
            ? "translate-y-1.5 scale-95"
            : "translate-y-0"
        }`}
      >
        {/* Antenna stem */}
        <rect x="13" y="2" width="2" height="7" fill="#F59E0B" />
        <rect x="12" y="1" width="4" height="3" fill="#EF4444" />
        {/* Bobber outline */}
        <rect x="8" y="8" width="12" height="12" fill="#18181B" />
        {/* Top red half */}
        <rect x="9" y="9" width="10" height="5" fill="#EF4444" />
        <rect x="10" y="10" width="3" height="2" fill="#FCA5A5" />
        {/* Dividing band */}
        <rect x="9" y="14" width="10" height="1" fill="#18181B" />
        {/* Bottom white half */}
        <rect x="9" y="15" width="10" height="4" fill="#F8FAFC" />
        <rect x="10" y="17" width="8" height="2" fill="#CBD5E1" />
      </svg>
    </div>
  );
};
