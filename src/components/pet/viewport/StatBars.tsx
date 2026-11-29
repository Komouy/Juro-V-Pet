import React from "react";
import { Utensils, Moon, Heart, Droplets, ChevronRight } from "lucide-react";
import { soundEffects } from "../../../engine/audio/soundEffects";

export interface StatBarsProps {
  name: string;
  level: number;
  hunger: number;
  energy: number;
  happiness: number;
  cleanliness: number;
  affection?: number;
  currentState: string;
  showStatDetails: boolean;
  onToggleStatDetails: () => void;
  onOpenTray?: (tray: "food" | "toy" | "bath" | "sleep") => void;
}

const MINI_SEGMENTS = 4;
const DETAIL_SEGMENTS = 8;

interface SlimeAvatarProps {
  currentState: string;
  hunger: number;
  energy: number;
  happiness: number;
  cleanliness: number;
}

const SlimeEmotionAvatar: React.FC<SlimeAvatarProps> = ({
  currentState,
  hunger,
  energy,
  happiness,
  cleanliness,
}) => {
  const isSleep = currentState === "sleep";
  const isHungry = hunger < 30;
  const isDirty = cleanliness < 30;
  const isSad = happiness < 30 || (energy < 25 && !isSleep);

  // Determine palette & expression
  const slimeColor = isSleep
    ? "#818CF8" // Soft lavender
    : isDirty
    ? "#B45309" // Earthy splotch
    : isSad
    ? "#94A3B8" // Muted slate
    : isHungry
    ? "#F97316" // Juro orange
    : "#F97316"; // Bright vibrant orange

  return (
    <svg
      viewBox="0 0 24 24"
      width={18}
      height={18}
      shapeRendering="crispEdges"
      className="shrink-0 drop-shadow-sm"
      aria-hidden="true"
    >
      {/* Base Slime Body */}
      <rect x="5" y="8" width="14" height="11" fill={slimeColor} />
      <rect x="7" y="6" width="10" height="14" fill={slimeColor} />
      <rect x="6" y="7" width="12" height="13" fill={slimeColor} />
      {/* Outline */}
      <rect x="4" y="9" width="1" height="9" fill="#18181B" />
      <rect x="19" y="9" width="1" height="9" fill="#18181B" />
      <rect x="5" y="7" width="2" height="2" fill="#18181B" />
      <rect x="17" y="7" width="2" height="2" fill="#18181B" />
      <rect x="7" y="5" width="10" height="1" fill="#18181B" />
      <rect x="5" y="19" width="14" height="1" fill="#18181B" />
      {/* Cheeks */}
      <rect x="6" y="13" width="2" height="1" fill="#F43F5E" opacity="0.6" />
      <rect x="16" y="13" width="2" height="1" fill="#F43F5E" opacity="0.6" />

      {/* Eyes & Mouth per state */}
      {isSleep ? (
        <>
          {/* Sleeping closed eyes */}
          <rect x="7" y="11" width="3" height="1" fill="#18181B" />
          <rect x="14" y="11" width="3" height="1" fill="#18181B" />
          <rect x="11" y="13" width="2" height="1" fill="#18181B" />
        </>
      ) : isHungry ? (
        <>
          {/* Hungry wide eyes & open mouth */}
          <rect x="8" y="10" width="2" height="2" fill="#18181B" />
          <rect x="14" y="10" width="2" height="2" fill="#18181B" />
          <rect x="8" y="10" width="1" height="1" fill="#FFFFFF" />
          <rect x="14" y="10" width="1" height="1" fill="#FFFFFF" />
          <rect x="11" y="13" width="2" height="2" fill="#18181B" />
        </>
      ) : isSad ? (
        <>
          {/* Droopy eyes & downturned mouth */}
          <rect x="8" y="11" width="2" height="2" fill="#18181B" />
          <rect x="14" y="11" width="2" height="2" fill="#18181B" />
          <rect x="10" y="14" width="4" height="1" fill="#18181B" />
        </>
      ) : (
        <>
          {/* Happy bright eyes & smile */}
          <rect x="8" y="10" width="2" height="2" fill="#18181B" />
          <rect x="14" y="10" width="2" height="2" fill="#18181B" />
          <rect x="8" y="10" width="1" height="1" fill="#FFFFFF" />
          <rect x="14" y="10" width="1" height="1" fill="#FFFFFF" />
          <rect x="10" y="13" width="4" height="1" fill="#18181B" />
          <rect x="11" y="14" width="2" height="1" fill="#18181B" />
        </>
      )}
    </svg>
  );
};

export const StatBars: React.FC<StatBarsProps> = ({
  name,
  level,
  hunger,
  energy,
  happiness,
  cleanliness,
  currentState,
  showStatDetails,
  onToggleStatDetails,
  onOpenTray,
}) => {
  const compactStats = [
    {
      key: "hunger" as const,
      label: "Lapar",
      trayAction: "food" as const,
      value: Math.round(hunger),
      icon: Utensils,
      barColor: "bg-juro-orange",
      iconColor: "text-juro-orange",
    },
    {
      key: "energy" as const,
      label: "Tidur",
      trayAction: "sleep" as const,
      value: Math.round(energy),
      icon: Moon,
      barColor: "bg-indigo-500",
      iconColor: "text-indigo-500 dark:text-indigo-400",
    },
    {
      key: "happiness" as const,
      label: "Senang",
      trayAction: "toy" as const,
      value: Math.round(happiness),
      icon: Heart,
      barColor: "bg-rose-500",
      iconColor: "text-rose-500",
    },
    {
      key: "cleanliness" as const,
      label: "Bersih",
      trayAction: "bath" as const,
      value: Math.round(cleanliness),
      icon: Droplets,
      barColor: "bg-sky-500",
      iconColor: "text-sky-500",
    },
  ];

  const stateLabel =
    currentState === "sleep"
      ? "Tidur"
      : currentState === "eating"
      ? "Makan"
      : currentState === "play"
      ? "Main"
      : "Aktif";

  return (
    <div className="absolute top-2.5 sm:top-3 left-2.5 sm:left-3 z-20 pointer-events-none">
      <div className="relative pointer-events-auto">
        {/* Compact Handheld Cartridge Status Strip */}
        <button
          type="button"
          onClick={() => {
            soundEffects.playClick();
            onToggleStatDetails();
          }}
          aria-expanded={showStatDetails}
          aria-label="Lihat detail status Juro"
          className="console-btn-bevel h-9 inline-flex items-center gap-1.5 sm:gap-2 px-2 sm:px-2.5 rounded-[5px] bg-[#FDFBF7] dark:bg-[#1E2028] border-2 border-charcoal dark:border-[#3F424E] shadow-[0_3px_0_#18181B] dark:shadow-[0_3px_0_#09090B] hover:border-juro-orange transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-juro-orange"
        >
          {/* Emotive Slime Pixel Avatar */}
          <SlimeEmotionAvatar
            currentState={currentState}
            hunger={hunger}
            energy={energy}
            happiness={happiness}
            cleanliness={cleanliness}
          />

          {compactStats.map((stat) => {
            const Icon = stat.icon;
            const isLow = stat.value < 30;
            const filled = Math.ceil(
              (Math.max(0, Math.min(100, stat.value)) / 100) * MINI_SEGMENTS
            );
            return (
              <div
                key={stat.key}
                title={`${stat.label}: ${stat.value}%`}
                className="flex items-center gap-1"
              >
                <Icon
                  size={12}
                  strokeWidth={2.3}
                  className={`${isLow ? "text-rose-600 animate-pulse" : stat.iconColor} shrink-0`}
                />
                <div className="w-5 sm:w-7 h-2.5 rounded-[2px] bg-[#EFE9DC] dark:bg-[#101114] border border-charcoal/50 dark:border-[#3F424E] p-[1px] grid grid-cols-4 gap-[1px]">
                  {Array.from({ length: MINI_SEGMENTS }, (_, idx) => (
                    <span
                      key={idx}
                      className={`h-full rounded-[1px] ${
                        idx < filled
                          ? isLow
                            ? "bg-rose-500"
                            : stat.barColor
                          : "bg-charcoal/12 dark:bg-white/10"
                      }`}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </button>

        {/* Tap-to-Peek Console LCD Readout Popover */}
        {showStatDetails && (
          <div className="animate-tray-enter absolute top-11 left-0 w-64 rounded-[6px] bg-[#FDFBF7] dark:bg-[#1E2028] border-2 border-charcoal dark:border-[#4A4E5E] shadow-[4px_4px_0_#18181B] dark:shadow-[4px_4px_0_#09090B] p-3 space-y-2.5">
            <div
              className="absolute -top-2 left-4 w-3 h-3 bg-[#FDFBF7] dark:bg-[#1E2028] rotate-45 border-l-2 border-t-2 border-charcoal dark:border-[#4A4E5E] pointer-events-none"
              aria-hidden="true"
            />

            <div className="flex items-center justify-between gap-2 pb-2 border-b-2 border-dashed border-charcoal/20 dark:border-[#3F424E]">
              <div className="flex items-center gap-1.5 min-w-0">
                <SlimeEmotionAvatar
                  currentState={currentState}
                  hunger={hunger}
                  energy={energy}
                  happiness={happiness}
                  cleanliness={cleanliness}
                />
                <span className="font-pixel text-xs font-bold text-charcoal dark:text-white truncate uppercase">
                  {name} · Lv.{level}
                </span>
              </div>
              <span className="font-pixel text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-[2px] bg-[#FFF1DF] text-juro-orange-deep border border-juro-orange shrink-0 leading-none">
                {stateLabel}
              </span>
            </div>

            <div className="space-y-1.5">
              {compactStats.map((stat) => {
                const Icon = stat.icon;
                const isLow = stat.value < 30;
                const filled = Math.round(
                  (Math.max(0, Math.min(100, stat.value)) / 100) * DETAIL_SEGMENTS
                );
                return (
                  <button
                    key={stat.key}
                    type="button"
                    onClick={() => {
                      if (onOpenTray) {
                        onOpenTray(stat.trayAction);
                      }
                    }}
                    className="w-full flex items-center gap-2 p-1 rounded-[4px] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer text-left transition-colors group"
                    title={`Klik untuk aksi ${stat.label}`}
                  >
                    <div className="flex items-center gap-1.5 w-16 shrink-0">
                      <Icon
                        size={13}
                        strokeWidth={2.2}
                        className={isLow ? "text-rose-600 shrink-0" : `${stat.iconColor} shrink-0`}
                      />
                      <span className="text-xs font-semibold text-charcoal dark:text-neutral-200 truncate">
                        {stat.label}
                      </span>
                    </div>
                    <div className="flex-1 h-2.5 rounded-[2px] bg-[#EFE9DC] dark:bg-[#101114] border border-charcoal/60 dark:border-[#3F424E] p-[1px] grid grid-cols-8 gap-[1px]">
                      {Array.from({ length: DETAIL_SEGMENTS }, (_, idx) => (
                        <span
                          key={idx}
                          className={`h-full rounded-[1px] ${
                            idx < filled
                              ? isLow
                                ? "bg-rose-500"
                                : stat.barColor
                              : "bg-charcoal/12 dark:bg-white/10"
                          }`}
                        />
                      ))}
                    </div>
                    <span
                      className={`font-mono-hud text-xs font-bold w-8 text-right shrink-0 ${
                        isLow ? "text-rose-600" : "text-charcoal dark:text-neutral-200"
                      }`}
                    >
                      {stat.value}%
                    </span>
                    <ChevronRight
                      size={12}
                      className="text-neutral-400 group-hover:text-juro-orange transition-colors shrink-0"
                    />
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
