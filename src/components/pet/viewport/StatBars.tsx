import React from "react";
import { Link } from "react-router-dom";
import {
  RpgChevronRightIcon,
  RpgDropletIcon,
  RpgEvolutionIcon,
  RpgFoodIcon,
  RpgHeartIcon,
  RpgMoonIcon,
  RpgSmileIcon,
} from "../../ui/JuroRpgIcons";
import { soundEffects } from "../../../engine/audio/soundEffects";
import { isStatAtOneBar } from "../../../domain/pet/circadianSchedule";
import { evaluatePersonalityState } from "../../../domain/cognition/personalityEngine";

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

function getFilledSegments(value: number, total: number): number {
  const rounded = Math.max(0, Math.min(100, Math.round(value)));
  if (rounded === 0) return 0;
  return Math.ceil((rounded / 100) * total);
}

interface SlimeAvatarProps {
  currentState: string;
  hunger: number;
  energy: number;
  happiness: number;
  cleanliness: number;
  affection: number;
}

const SlimeEmotionAvatar: React.FC<SlimeAvatarProps> = ({
  currentState,
  hunger,
  energy,
  happiness,
  cleanliness,
  affection,
}) => {
  const isSleep = currentState === "sleep";
  const moodEval = evaluatePersonalityState(
    { hunger, energy, happiness, cleanliness, affection },
    { isSleeping: isSleep }
  );
  const expr = isSleep ? "sleep" : moodEval.expressionKey;
  const cheekColor = expr === "angry" ? "#EF4444" : "#F43F5E";
  const cheekOpacity = expr === "angry" ? 0.8 : 0.58;

  // Keep Juro's core brand hue consistent across all moods (no muddy brown / slate override)
  return (
    <svg
      viewBox="0 0 24 24"
      width={18}
      height={18}
      shapeRendering="crispEdges"
      className="shrink-0"
      aria-hidden="true"
    >
      {/* Base Slime Body */}
      <rect x="5" y="8" width="14" height="11" fill="#F97316" />
      <rect x="7" y="6" width="10" height="14" fill="#F97316" />
      <rect x="6" y="7" width="12" height="13" fill="#F97316" />
      {/* Outline */}
      <rect x="4" y="9" width="1" height="9" fill="#18181B" />
      <rect x="19" y="9" width="1" height="9" fill="#18181B" />
      <rect x="5" y="7" width="2" height="2" fill="#18181B" />
      <rect x="17" y="7" width="2" height="2" fill="#18181B" />
      <rect x="7" y="5" width="10" height="1" fill="#18181B" />
      <rect x="5" y="19" width="14" height="1" fill="#18181B" />
      {/* Cheeks */}
      <rect x="6" y="13" width="2" height="1" fill={cheekColor} opacity={cheekOpacity} />
      <rect x="16" y="13" width="2" height="1" fill={cheekColor} opacity={cheekOpacity} />

      {/* Subtle dust specks only when dirty */}
      {expr === "dirty" && (
        <>
          <rect x="6" y="16" width="2" height="1" fill="#78350F" opacity="0.7" />
          <rect x="16" y="15" width="2" height="1" fill="#78350F" opacity="0.6" />
        </>
      )}

      {/* Eyes & Mouth per unified expression */}
      {expr === "sleep" ? (
        <>
          <rect x="7" y="11" width="3" height="1" fill="#18181B" />
          <rect x="14" y="11" width="3" height="1" fill="#18181B" />
          <rect x="11" y="13" width="2" height="1" fill="#18181B" />
        </>
      ) : expr === "angry" ? (
        <>
          <rect x="7" y="9" width="2" height="1" fill="#18181B" />
          <rect x="9" y="10" width="1" height="1" fill="#18181B" />
          <rect x="15" y="9" width="2" height="1" fill="#18181B" />
          <rect x="14" y="10" width="1" height="1" fill="#18181B" />
          <rect x="8" y="11" width="2" height="2" fill="#18181B" />
          <rect x="14" y="11" width="2" height="2" fill="#18181B" />
          <rect x="10" y="15" width="4" height="1" fill="#18181B" />
          <rect x="11" y="14" width="2" height="1" fill="#18181B" />
        </>
      ) : expr === "hungry" ? (
        <>
          {/* Wide pleading eyes + small rounded mouth with pink inner tongue */}
          <rect x="8" y="10" width="2" height="2" fill="#18181B" />
          <rect x="14" y="10" width="2" height="2" fill="#18181B" />
          <rect x="8" y="10" width="1" height="1" fill="#FFFFFF" />
          <rect x="14" y="10" width="1" height="1" fill="#FFFFFF" />
          <rect x="10" y="13" width="4" height="2" fill="#18181B" />
          <rect x="11" y="14" width="2" height="1" fill="#FB7185" />
        </>
      ) : expr === "dirty" ? (
        <>
          <rect x="8" y="11" width="2" height="2" fill="#18181B" />
          <rect x="14" y="11" width="2" height="2" fill="#18181B" />
          <rect x="10" y="14" width="4" height="1" fill="#18181B" />
        </>
      ) : expr === "tired" ? (
        <>
          <rect x="7" y="11" width="3" height="1" fill="#18181B" />
          <rect x="14" y="11" width="3" height="1" fill="#18181B" />
          <rect x="11" y="14" width="2" height="1" fill="#18181B" />
        </>
      ) : expr === "bored" ? (
        <>
          <rect x="7" y="11" width="3" height="1" fill="#18181B" />
          <rect x="14" y="11" width="3" height="1" fill="#18181B" />
          <rect x="10" y="14" width="4" height="1" fill="#18181B" />
        </>
      ) : (
        <>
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
  affection = 80,
  currentState,
  showStatDetails,
  onToggleStatDetails,
  onOpenTray,
}) => {
  const moodEval = evaluatePersonalityState(
    { hunger, energy, happiness, cleanliness, affection },
    { isSleeping: currentState === "sleep" }
  );
  const moodBadgeLabel = currentState === "sleep" ? "Tidur" : moodEval.label;

  const stats = [
    {
      key: "hunger" as const,
      label: "Kenyang",
      trayAction: "food" as const,
      value: Math.round(hunger),
      icon: RpgFoodIcon,
      barColor: "bg-juro-orange",
      iconColor: "text-juro-orange",
    },
    {
      key: "energy" as const,
      label: "Energi",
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
      icon: RpgSmileIcon,
      barColor: "bg-amber-500",
      iconColor: "text-amber-600 dark:text-amber-400",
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
    {
      key: "affection" as const,
      label: "Sayang",
      trayAction: null,
      value: Math.round(affection),
      icon: RpgHeartIcon,
      barColor: "bg-rose-500",
      iconColor: "text-rose-500",
    },
  ];

  return (
    <div className="absolute top-2.5 sm:top-3 left-2.5 sm:left-3 z-30 pointer-events-none">
      <div className="relative pointer-events-auto">
        {/* Compact Handheld Wood-Stroke Status Strip */}
        <button
          type="button"
          onClick={() => {
            soundEffects.playClick();
            onToggleStatDetails();
          }}
          aria-expanded={showStatDetails}
          aria-label="Lihat detail status Juro"
          className="console-btn-bevel h-9 inline-flex items-center gap-1.5 sm:gap-2 px-2 rounded-[8px] bg-[#FAF3E3] border-2 border-[#3B2314] shadow-[inset_0_2px_0_rgba(255,255,255,0.8),0_3px_0_#241409] hover:border-[#E86A17] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-juro-orange"
        >
          <span className="inline-flex items-center justify-center">
            <SlimeEmotionAvatar
              currentState={currentState}
              hunger={hunger}
              energy={energy}
              happiness={happiness}
              cleanliness={cleanliness}
              affection={affection}
            />
          </span>

          {stats.map((stat) => {
            const Icon = stat.icon;
            const isLow = isStatAtOneBar(stat.value);
            const filled = getFilledSegments(stat.value, MINI_SEGMENTS);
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
                <div className="relative w-3.5 sm:w-5 h-2.5 rounded-[3px] bg-[#E2D4B8] border-[1.5px] border-[#3B2314] p-[1px] grid grid-cols-4 gap-[1px] overflow-hidden">
                  {Array.from({ length: MINI_SEGMENTS }, (_, idx) => (
                    <span
                      key={idx}
                      className={`h-full rounded-[1px] transition-colors duration-200 ${
                        idx < filled
                          ? isLow
                            ? "bg-rose-600 shadow-[inset_0_1px_0_rgba(255,255,255,0.4)]"
                            : `${stat.barColor} shadow-[inset_0_1px_0_rgba(255,255,255,0.38)]`
                          : "bg-[#3B2314]/15"
                      }`}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </button>

        {/* Tap-to-Peek Dense Crafted Wood & Parchment Readout Popover (opens downward from top-left) */}
        {showStatDetails && (
          <div className="animate-tray-enter absolute top-11 left-0 w-62 rounded-[9px] bg-[#FAF3E3] border-2 border-[#3B2314] shadow-[inset_0_2px_0_rgba(255,255,255,0.8),0_4px_0_#241409] p-2.5 space-y-2">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 pb-2 border-b-2 border-[#3B2314]/20">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="inline-flex items-center">
                    <SlimeEmotionAvatar
                      currentState={currentState}
                      hunger={hunger}
                      energy={energy}
                      happiness={happiness}
                      cleanliness={cleanliness}
                      affection={affection}
                    />
                  </span>
                  <div className="min-w-0">
                    <div className="font-sans text-xs font-extrabold text-[#2D1A0E] truncate leading-tight">
                      {name} · Lv.{level}
                    </div>
                    <div className="font-mono-hud text-[10px] font-bold uppercase text-[#6B4F37] leading-tight truncate">
                      {moodBadgeLabel}
                    </div>
                  </div>
                </div>
                <Link
                  to="/evolution"
                  onClick={() => {
                    soundEffects.playClick();
                    onToggleStatDetails();
                  }}
                  className="console-btn-bevel inline-flex items-center gap-1 px-2 py-1 rounded-[6px] bg-[#EFE3CA] hover:bg-[#FFF0D6] border-2 border-[#3B2314] shadow-[0_2px_0_#241409] font-sans text-[10px] font-bold uppercase text-[#2D1A0E] hover:text-[#B84D0D] shrink-0 cursor-pointer"
                  title="Buka halaman Evolusi"
                >
                  <RpgEvolutionIcon size={13} />
                  <span>Evolusi</span>
                </Link>
              </div>

              <div className="space-y-1">
                {stats.map((stat) => {
                  const Icon = stat.icon;
                  const isLow = isStatAtOneBar(stat.value);
                  const filled = getFilledSegments(stat.value, DETAIL_SEGMENTS);
                  return (
                    <button
                      key={stat.key}
                      type="button"
                      onClick={() => {
                        soundEffects.playClick();
                        if (stat.trayAction && onOpenTray) {
                          onOpenTray(stat.trayAction);
                        } else {
                          onToggleStatDetails();
                        }
                      }}
                      className="w-full flex items-center gap-1.5 px-1 py-1 rounded-[5px] hover:bg-[#E8D8BA] cursor-pointer text-left transition-colors group"
                      title={
                        stat.trayAction
                          ? `Klik untuk aksi ${stat.label}`
                          : "Elus Juro langsung untuk menambah Kasih Sayang"
                      }
                    >
                      <div className="flex items-center gap-1.5 w-[70px] shrink-0">
                        <Icon
                          size={13}
                          strokeWidth={2.3}
                          className={isLow ? "text-rose-600 shrink-0" : `${stat.iconColor} shrink-0`}
                        />
                        <span className="text-[11px] font-bold text-[#2D1A0E] truncate">
                          {stat.label}
                        </span>
                      </div>
                      <div className="relative flex-1 h-3 rounded-[4px] bg-[#E2D4B8] border-[1.5px] border-[#3B2314] p-[1px] grid grid-cols-8 gap-[1px] overflow-hidden">
                        {Array.from({ length: DETAIL_SEGMENTS }, (_, idx) => (
                          <span
                            key={idx}
                            className={`h-full rounded-[1px] transition-colors duration-200 ${
                              idx < filled
                                ? isLow
                                  ? "bg-rose-600 shadow-[inset_0_1px_0_rgba(255,255,255,0.4)]"
                                  : `${stat.barColor} shadow-[inset_0_1px_0_rgba(255,255,255,0.38)]`
                                : "bg-[#3B2314]/15"
                            }`}
                          />
                        ))}
                      </div>
                      <span
                        className={`font-mono-hud text-[11px] font-bold w-8 text-right shrink-0 ${
                          isLow ? "text-rose-600" : "text-[#2D1A0E]"
                        }`}
                      >
                        {stat.value}%
                      </span>
                      <RpgChevronRightIcon
                        size={12}
                        className="text-[#6B4F37] group-hover:text-juro-orange group-hover:translate-x-0.5 transition-all shrink-0"
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
