import React from "react";
import { Link } from "react-router-dom";
import {
  RpgChevronRightIcon,
  RpgDropletIcon,
  RpgEvolutionIcon,
  RpgFoodIcon,
  RpgHeartIcon,
  RpgMoonIcon,
} from "../../ui/JuroRpgIcons";
import { soundEffects } from "../../../engine/audio/soundEffects";
import {
  ONE_BAR_STAT_THRESHOLD,
  getLocalDateKey,
  isStatAtOneBar,
} from "../../../domain/pet/circadianSchedule";
import { RITUAL_STEPS } from "../../../data/dailyRitualCatalog";
import { getDailyWishForDate } from "../../../domain/pet/dailyRitualEngine";
import { useSocialRitualStore } from "../../../stores/socialRitualStore";
import { useUIStore } from "../../../stores/uiStore";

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
  const isHungry = isStatAtOneBar(hunger);
  const isDirty = isStatAtOneBar(cleanliness);
  const isSad = isStatAtOneBar(happiness) || (isStatAtOneBar(energy) && !isSleep);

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
  const actionMenuStyle = useUIStore((s) => s.actionMenuStyle);
  const completedSteps = useSocialRitualStore((s) => s.completedSteps);
  const ritualDateKey = useSocialRitualStore((s) => s.dateKey);
  const wishCompleted = useSocialRitualStore((s) => s.wishCompleted);
  const ritualStreak = useSocialRitualStore((s) => s.ritualStreak);
  const todayKey = getLocalDateKey();
  const activeCompletedSteps = ritualDateKey === todayKey ? completedSteps : [];
  const activeWishDone = ritualDateKey === todayKey && wishCompleted;
  const todayWish = getDailyWishForDate(todayKey);
  const compactStats = [
    {
      key: "hunger" as const,
      label: "Lapar",
      trayAction: "food" as const,
      value: Math.round(hunger),
      icon: RpgFoodIcon,
      barColor: "bg-juro-orange",
      iconColor: "text-juro-orange",
    },
    {
      key: "energy" as const,
      label: "Tidur",
      trayAction: "sleep" as const,
      value: Math.round(energy),
      icon: RpgMoonIcon,
      barColor: "bg-indigo-500",
      iconColor: "text-indigo-500 dark:text-indigo-400",
    },
    {
      key: "happiness" as const,
      label: "Senang",
      trayAction: "toy" as const,
      value: Math.round(happiness),
      icon: RpgHeartIcon,
      barColor: "bg-rose-500",
      iconColor: "text-rose-500",
    },
    {
      key: "cleanliness" as const,
      label: "Bersih",
      trayAction: "bath" as const,
      value: Math.round(cleanliness),
      icon: RpgDropletIcon,
      barColor: "bg-sky-500",
      iconColor: "text-sky-500",
    },
  ];

  const bottomPosClass =
    actionMenuStyle === "dock"
      ? "bottom-[76px] md:bottom-3.5 left-2.5 sm:left-3"
      : "bottom-2.5 sm:bottom-3.5 left-2.5 sm:left-3";

  return (
    <div className={`absolute ${bottomPosClass} z-20 pointer-events-none`}>
      <div className="relative pointer-events-auto">
        {/* Compact Handheld Brass & Wood Status Strip */}
        <button
          type="button"
          onClick={() => {
            soundEffects.playClick();
            onToggleStatDetails();
          }}
          aria-expanded={showStatDetails}
          aria-label="Lihat detail status Juro"
          className="console-btn-bevel h-9.5 inline-flex items-center gap-1.5 sm:gap-2 px-2.5 rounded-[8px] bg-[#F5EFE2] dark:bg-[#121216] border-2 border-[#3E2411] dark:border-[#4A3728] shadow-[inset_0_2px_0_rgba(255,255,255,0.75),0_3px_0_#241409] dark:shadow-[0_3px_0_#000000] hover:border-juro-orange hover:-translate-y-[1px] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-juro-orange"
        >
          {/* Emotive Slime Pixel Avatar */}
          <span className="animate-ui-bob inline-flex items-center justify-center">
            <SlimeEmotionAvatar
              currentState={currentState}
              hunger={hunger}
              energy={energy}
              happiness={happiness}
              cleanliness={cleanliness}
            />
          </span>

          {compactStats.map((stat) => {
            const Icon = stat.icon;
            const isLow = stat.value <= ONE_BAR_STAT_THRESHOLD;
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
                  className={`${isLow ? "text-rose-600" : stat.iconColor} shrink-0`}
                />
                <div className="relative w-5 sm:w-7 h-2.5 rounded-[2.5px] bg-[#DFD5C1] dark:bg-[#09090B] border border-[#3E2411]/60 dark:border-[#232328] p-[1px] grid grid-cols-4 gap-[1px] overflow-hidden">
                  {Array.from({ length: MINI_SEGMENTS }, (_, idx) => (
                    <span
                      key={idx}
                      className={`h-full rounded-[1px] transition-colors duration-200 ${
                        idx < filled
                          ? isLow
                            ? "bg-rose-500 shadow-[inset_0_1px_0_rgba(255,255,255,0.45)]"
                            : `${stat.barColor} shadow-[inset_0_1px_0_rgba(255,255,255,0.4)]`
                          : "bg-[#3E2411]/12 dark:bg-white/10"
                      }`}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </button>

        {/* Tap-to-Peek Crafted Wood & Parchment Readout Popover */}
        {showStatDetails && (
          <div className="animate-tray-enter ui-wood-shell absolute bottom-11 left-0 w-64 rounded-[12px] p-1.5">
            <div className="ui-parchment-well rounded-[8px] p-2.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2 pb-2 border-b-2 border-[#8B5A2B]/25 dark:border-[#232328]">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="animate-ui-bob inline-flex items-center">
                    <SlimeEmotionAvatar
                      currentState={currentState}
                      hunger={hunger}
                      energy={energy}
                      happiness={happiness}
                      cleanliness={cleanliness}
                    />
                  </span>
                  <span className="font-sans text-xs font-bold text-[#2D1A0E] dark:text-white truncate uppercase">
                    {name} · Lv.{level}
                  </span>
                </div>
                <Link
                  to="/evolution"
                  onClick={() => {
                    soundEffects.playClick();
                    onToggleStatDetails();
                  }}
                  className="rpg-slot inline-flex items-center gap-1 px-2 py-1 rounded-[5px] bg-[#FDFBF7] hover:bg-[#FFF5E9] dark:bg-[#1E1E24] dark:hover:bg-[#2A2A32] border-2 border-[#3E2411] dark:border-[#3F424E] shadow-[0_2px_0_#241409] font-sans text-[10px] font-bold uppercase text-[#2D1A0E] dark:text-white hover:text-juro-orange shrink-0 cursor-pointer"
                  title="Buka halaman Evolusi"
                >
                  <RpgEvolutionIcon size={13} />
                  <span>Evolusi</span>
                </Link>
              </div>

              <div className="space-y-1.5">
                {compactStats.map((stat) => {
                  const Icon = stat.icon;
                  const isLow = stat.value <= ONE_BAR_STAT_THRESHOLD;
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
                      className="w-full flex items-center gap-2 p-1 rounded-[5px] hover:bg-[#8B5A2B]/10 dark:hover:bg-white/5 cursor-pointer text-left transition-colors group"
                      title={`Klik untuk aksi ${stat.label}`}
                    >
                      <div className="flex items-center gap-1.5 w-16 shrink-0">
                        <Icon
                          size={13}
                          strokeWidth={2.2}
                          className={isLow ? "text-rose-600 shrink-0" : `${stat.iconColor} shrink-0`}
                        />
                        <span className="text-xs font-semibold text-[#2D1A0E] dark:text-neutral-200 truncate">
                          {stat.label}
                        </span>
                      </div>
                      <div className="relative flex-1 h-3 rounded-[3px] bg-[#DFD5C1] dark:bg-[#09090B] border border-[#3E2411]/60 dark:border-[#232328] p-[1px] grid grid-cols-8 gap-[1px] overflow-hidden">
                        {Array.from({ length: DETAIL_SEGMENTS }, (_, idx) => (
                          <span
                            key={idx}
                            className={`h-full rounded-[1px] transition-colors duration-200 ${
                              idx < filled
                                ? isLow
                                  ? "bg-rose-500 shadow-[inset_0_1px_0_rgba(255,255,255,0.4)]"
                                  : `${stat.barColor} shadow-[inset_0_1px_0_rgba(255,255,255,0.4)]`
                                : "bg-[#3E2411]/12 dark:bg-white/10"
                            }`}
                          />
                        ))}
                      </div>
                      <span
                        className={`font-mono-hud text-xs font-bold w-8 text-right shrink-0 ${
                          isLow ? "text-rose-600" : "text-[#2D1A0E] dark:text-neutral-200"
                        }`}
                      >
                        {stat.value}%
                      </span>
                      <RpgChevronRightIcon
                        size={12}
                        className="text-[#8B5A2B]/70 group-hover:text-juro-orange group-hover:translate-x-0.5 transition-all shrink-0"
                      />
                    </button>
                  );
                })}
              </div>

              {/* Ritme & Keinginan Harian Juro (Ringkas, tanpa rasio pecahan) */}
              <div className="pt-2 border-t-2 border-[#8B5A2B]/25 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-sans text-[10px] font-bold uppercase tracking-wide text-[#5C3D23]">
                    Ritme Harian
                  </span>
                  <span className="px-1.5 py-0.5 rounded-[4px] bg-[#EFE9DC] border border-[#8B5A2B]/40 font-mono-hud text-[9px] font-bold uppercase text-[#3E2411] whitespace-nowrap">
                    {ritualStreak > 0 ? `Hari ke-${ritualStreak}` : "Hari Baru"}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-1">
                  {RITUAL_STEPS.map((step) => {
                    const done = activeCompletedSteps.includes(step.id);
                    return (
                      <div
                        key={step.id}
                        className={`px-1.5 py-1 rounded-[5px] border flex items-center justify-center gap-1 ${
                          done
                            ? "bg-[#15803D] text-white border-[#14532D]"
                            : "bg-[#EFE9DC] text-[#5C3D23] border-[#8B5A2B]/35"
                        }`}
                        title={step.description}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                            done ? "bg-[#FEF08A]" : "bg-[#8B5A2B]/40"
                          }`}
                          aria-hidden="true"
                        />
                        <span className="font-sans text-[10px] font-bold leading-none truncate">
                          {step.shortLabel}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="rounded-[6px] bg-[#FDFBF7] border border-[#8B5A2B]/40 px-2 py-1.5 flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="font-sans text-[9px] font-bold uppercase text-[#8B5A2B] leading-none">
                      Keinginan Juro
                    </div>
                    <div className="font-sans text-[10px] font-semibold text-[#2D1A0E] leading-tight truncate mt-0.5">
                      {todayWish.title}
                    </div>
                  </div>
                  {activeWishDone ? (
                    <span className="shrink-0 px-1.5 py-0.5 rounded-[4px] bg-[#EAE0CC] border border-[#3E2411]/45 font-sans text-[9px] font-bold uppercase text-[#3E2411]">
                      Terpenuhi
                    </span>
                  ) : todayWish.trayShortcut && onOpenTray ? (
                    <button
                      type="button"
                      onClick={() => {
                        soundEffects.playClick();
                        onOpenTray(todayWish.trayShortcut!);
                      }}
                      className="rpg-slot shrink-0 px-2 py-0.5 rounded-[4px] bg-juro-orange text-white border border-[#3E2411] font-sans text-[9px] font-bold uppercase cursor-pointer"
                    >
                      Ajak
                    </button>
                  ) : (
                    <span className="shrink-0 font-mono-hud text-[9px] font-bold text-[#8B5A2B]">
                      +{todayWish.rewardCoins}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
