import React from "react";

export type ProgressBarIcon = React.ComponentType<{
  size?: number;
  strokeWidth?: number;
  className?: string;
}>;

export interface ProgressBarProps {
  label: string;
  value: number; // 0 to 100
  icon: ProgressBarIcon;
  color?: string; // tailwind bg class
  unit?: string;
}

const TOTAL_SEGMENTS = 10;

export const ProgressBar: React.FC<ProgressBarProps> = ({
  label,
  value,
  icon: Icon,
  color = "bg-juro-orange",
  unit = "%",
}) => {
  const safeValue = Math.max(0, Math.min(100, Math.round(value)));
  const filledSegments = Math.round((safeValue / 100) * TOTAL_SEGMENTS);

  return (
    <div className="space-y-1.5 select-none">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Icon size={14} strokeWidth={2.2} className="text-charcoal dark:text-neutral-300 shrink-0" />
          <span className="text-xs font-semibold text-charcoal dark:text-neutral-200 truncate">
            {label}
          </span>
        </div>
        <span className="font-mono-hud text-xs font-bold text-charcoal/80 dark:text-neutral-300 shrink-0">
          {safeValue}{unit}
        </span>
      </div>

      {/* Segmented 10-Cell Backlit Gauge Bar */}
      <div
        role="progressbar"
        aria-valuenow={safeValue}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label}
        className="relative h-4 w-full rounded-[5px] border-2 border-charcoal dark:border-[#232328] bg-[#E5DEC9] dark:bg-[#09090B] shadow-[inset_0_2px_0_rgba(24,24,27,0.12)] p-[2px] grid grid-cols-10 gap-[2px] overflow-hidden"
      >
        {Array.from({ length: TOTAL_SEGMENTS }, (_, idx) => {
          const isFilled = idx < filledSegments;
          return (
            <span
              key={idx}
              className={`h-full rounded-[1.5px] transition-all duration-200 ${
                isFilled
                  ? `${color} shadow-[inset_0_1.5px_0_rgba(255,255,255,0.42)] scale-y-100`
                  : "bg-charcoal/12 dark:bg-white/10 scale-y-90"
              }`}
            />
          );
        })}
        <span
          aria-hidden="true"
          className="ui-bar-gloss pointer-events-none absolute inset-x-0 top-0 h-1/2 opacity-55"
        />
      </div>
    </div>
  );
};
