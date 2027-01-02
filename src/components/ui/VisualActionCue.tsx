import React from "react";

export type VisualActionCueVariant =
  | "hold-ring"
  | "tap-burst"
  | "reel-oscillate"
  | "drag-up";

export interface VisualActionCueProps {
  variant: VisualActionCueVariant;
  active?: boolean;
  orientation?: "vertical" | "horizontal";
  /** When true, positions centered over its parent via `absolute inset-0` with no conflicting `relative` class. */
  overlay?: boolean;
  /** Whether to render the center touch dot (disable when framing an icon). */
  showDot?: boolean;
  className?: string;
}

/**
 * Pure non-text visual animation cue communicating touch/drag/hold/tap gestures
 * without instructional copy.
 */
export const VisualActionCue: React.FC<VisualActionCueProps> = ({
  variant,
  active = false,
  orientation = "vertical",
  overlay = false,
  showDot = true,
  className = "",
}) => {
  const positionClass = overlay
    ? "absolute inset-0"
    : "relative w-9 h-9";

  if (variant === "hold-ring") {
    return (
      <span
        aria-hidden="true"
        data-visual-cue="hold-ring"
        data-cue-active={active ? "true" : "false"}
        className={`pointer-events-none ${positionClass} inline-flex items-center justify-center ${className}`}
      >
        <span
          className={`animate-ux-hold-ripple absolute inset-0 rounded-full border-2 ${
            active ? "border-[#4ADE80]" : "border-[#FFF3DE]/90"
          }`}
        />
        <span
          style={{ animationDelay: "0.45s" }}
          className={`animate-ux-hold-ripple absolute inset-1 rounded-full border ${
            active ? "border-[#4ADE80]/80" : "border-[#FACC15]/85"
          }`}
        />
        {showDot && (
          <span
            className={`w-3 h-3 rounded-full border border-[#3B2314]/80 transition-transform duration-150 ${
              active
                ? "scale-125 bg-[#4ADE80]"
                : "bg-[#FFF9ED] shadow-[0_1px_2px_rgba(0,0,0,0.45)]"
            }`}
          />
        )}
      </span>
    );
  }

  if (variant === "tap-burst") {
    return (
      <span
        aria-hidden="true"
        data-visual-cue="tap-burst"
        data-cue-active={active ? "true" : "false"}
        className={`pointer-events-none ${positionClass} inline-flex items-center justify-center ${className}`}
      >
        <span
          className={`animate-ux-tap-burst absolute inset-0 rounded-full border-2 ${
            active ? "border-[#4ADE80]" : "border-[#FACC15]"
          }`}
        />
        {showDot && (
          <span
            className={`w-2.5 h-2.5 rounded-full border border-[#3B2314]/80 ${
              active ? "bg-[#4ADE80] scale-125" : "bg-[#FACC15]"
            } transition-transform duration-100`}
          />
        )}
      </span>
    );
  }

  if (variant === "reel-oscillate") {
    const isHorizontal = orientation === "horizontal";
    return (
      <span
        aria-hidden="true"
        data-visual-cue="reel-oscillate"
        data-cue-orientation={orientation}
        className={`pointer-events-none inline-flex items-center justify-center ${
          isHorizontal ? "animate-ux-reel-x" : "animate-ux-reel-y"
        } ${className}`}
      >
        <svg
          viewBox="0 0 24 24"
          width={20}
          height={20}
          fill="none"
          className="drop-shadow-[0_1px_2px_rgba(0,0,0,0.55)]"
        >
          {isHorizontal ? (
            <>
              <path
                d="M11 7L16 12L11 17"
                stroke="#FEF08A"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M6 7L11 12L6 17"
                stroke="#FFF9ED"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.78"
              />
            </>
          ) : (
            <>
              <path
                d="M7 13L12 8L17 13"
                stroke="#FEF08A"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M7 18L12 13L17 18"
                stroke="#FFF9ED"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.78"
              />
            </>
          )}
        </svg>
      </span>
    );
  }

  // drag-up
  return (
    <span
      aria-hidden="true"
      data-visual-cue="drag-up"
      className={`pointer-events-none inline-flex flex-col items-center justify-center animate-ux-drag-float-up ${className}`}
    >
      <svg
        viewBox="0 0 24 24"
        width={18}
        height={18}
        fill="none"
        className="drop-shadow-[0_1px_1.5px_rgba(59,35,20,0.4)]"
      >
        <path
          d="M6 14L12 8L18 14"
          stroke="#E86A17"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M7.5 19L12 14.5L16.5 19"
          stroke="#3B2314"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.6"
        />
      </svg>
    </span>
  );
};
