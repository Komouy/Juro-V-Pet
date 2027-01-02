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
import { isStatAtOneBar } from "../../../domain/pet/circadianSchedule";
import { evaluatePersonalityState } from "../../../domain/cognition/personalityEngine";

export interface StatBarsProps {
  name: string;
  level: number;
  hunger: number;
  energy: number;
  happiness?: number;
  cleanliness: number;
  affection?: number;
  currentState: string;
  showStatDetails: boolean;
  onToggleStatDetails: () => void;
  onFocusJuro?: () => void;
  onOpenTray?: (tray: "food" | "toy" | "bath" | "sleep") => void;
  belowBarContent?: React.ReactNode;
}

const MINI_SEGMENTS = 4;
const DETAIL_SEGMENTS = 8;

function getFilledSegments(value: number, total: number): number {
  const rounded = Math.max(0, Math.min(100, Math.round(value)));
  if (rounded === 0) return 0;
  return Math.ceil((rounded / 100) * total);
}

interface DumplingAvatarProps {
  currentState: string;
  hunger: number;
  energy: number;
  happiness: number;
  cleanliness: number;
  affection: number;
}

const DumplingEmotionAvatar: React.FC<DumplingAvatarProps> = ({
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
  const cheekOpacity = expr === "angry" ? 0.78 : 0.56;

  // Siluet pangsit Juro lembut (tanpa alis) konsisten dengan identitas karakter 3D
  return (
    <svg
      viewBox="0 0 24 24"
      width={20}
      height={20}
      className="shrink-0"
      aria-hidden="true"
    >
      {/* Lipatan puncak pangsit */}
      <path
        d="M9 6.6 C9.6 4.4 11.2 3.8 12 4.8 C12.8 3.8 14.4 4.4 15 6.6"
        fill="#FFF3D6"
        stroke="#3B2314"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Tubuh pangsit lembut */}
      <path
        d="M4.5 14.6 C4.5 9.6 7.5 6.4 12 6.4 C16.5 6.4 19.5 9.6 19.5 14.6 C19.5 18.2 16.4 19.8 12 19.8 C7.6 19.8 4.5 18.2 4.5 14.6 Z"
        fill="#FFF7E6"
        stroke="#3B2314"
        strokeWidth="1.4"
      />
      {/* Sorotan lembut atas */}
      <ellipse cx="9.6" cy="9.4" rx="2.4" ry="1.1" fill="#FFFFFF" opacity="0.7" />
      {/* Pipi merona */}
      <ellipse cx="7.4" cy="14.2" rx="1.4" ry="0.8" fill={cheekColor} opacity={cheekOpacity} />
      <ellipse cx="16.6" cy="14.2" rx="1.4" ry="0.8" fill={cheekColor} opacity={cheekOpacity} />

      {expr === "dirty" && (
        <>
          <circle cx="7.2" cy="16.8" r="0.9" fill="#92400E" opacity="0.55" />
          <circle cx="16.4" cy="16.2" r="0.8" fill="#92400E" opacity="0.5" />
        </>
      )}

      {/* Mata & mulut sesuai ekspresi (tanpa alis) */}
      {expr === "sleep" || expr === "tired" || expr === "bored" ? (
        <>
          <path d="M8.1 12.6 Q9.2 13.4 10.3 12.6" fill="none" stroke="#2D1A0E" strokeWidth="1.4" strokeLinecap="round" />
          <path d="M13.7 12.6 Q14.8 13.4 15.9 12.6" fill="none" stroke="#2D1A0E" strokeWidth="1.4" strokeLinecap="round" />
          <path d="M11 15.2 Q12 15.6 13 15.2" fill="none" stroke="#2D1A0E" strokeWidth="1.3" strokeLinecap="round" />
        </>
      ) : expr === "angry" ? (
        <>
          <circle cx="9.2" cy="12.4" r="1.2" fill="#2D1A0E" />
          <circle cx="14.8" cy="12.4" r="1.2" fill="#2D1A0E" />
          <path d="M10.4 15.8 Q12 14.6 13.6 15.8" fill="none" stroke="#2D1A0E" strokeWidth="1.4" strokeLinecap="round" />
        </>
      ) : expr === "hungry" ? (
        <>
          <circle cx="9.2" cy="12.1" r="1.3" fill="#2D1A0E" />
          <circle cx="14.8" cy="12.1" r="1.3" fill="#2D1A0E" />
          <circle cx="8.8" cy="11.6" r="0.45" fill="#FFFFFF" />
          <circle cx="14.4" cy="11.6" r="0.45" fill="#FFFFFF" />
          <ellipse cx="12" cy="15.3" rx="1.6" ry="1.2" fill="#2D1A0E" />
          <ellipse cx="12" cy="15.8" rx="1" ry="0.6" fill="#FB7185" />
        </>
      ) : (
        <>
          <circle cx="9.2" cy="12.2" r="1.25" fill="#2D1A0E" />
          <circle cx="14.8" cy="12.2" r="1.25" fill="#2D1A0E" />
          <circle cx="8.8" cy="11.7" r="0.45" fill="#FFFFFF" />
          <circle cx="14.4" cy="11.7" r="0.45" fill="#FFFFFF" />
          <path d="M10.4 14.8 Q12 16.1 13.6 14.8" fill="none" stroke="#2D1A0E" strokeWidth="1.35" strokeLinecap="round" />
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
  happiness = 80,
  cleanliness,
  affection = 80,
  currentState,
  showStatDetails,
  onToggleStatDetails,
  onFocusJuro,
  onOpenTray,
  belowBarContent,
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
    <div className="absolute top-2.5 sm:top-3 land-short:top-1.5 left-[max(0.75rem,env(safe-area-inset-left))] z-30 pointer-events-none flex flex-col items-start gap-1.5 land-short:gap-1">
      <div className="relative pointer-events-auto w-[248px] sm:w-[272px] land-short:w-[228px]">
        {/* Compact Handheld Wood-Stroke Status Strip (exact same width as expanded detail card) */}
        <button
          type="button"
          onClick={() => {
            soundEffects.playClick();
            onToggleStatDetails();
          }}
          onDoubleClick={() => {
            onFocusJuro?.();
          }}
          aria-expanded={showStatDetails}
          aria-label="Lihat detail status Juro"
          className="console-btn-bevel w-full h-9 land-short:h-8.5 inline-flex items-center justify-between gap-2 land-short:gap-1.5 px-2.5 land-short:px-2.5 rounded-[9px] land-short:rounded-[8px] bg-[#FAF3E3] border border-[#3B2314]/75 shadow-[inset_0_1px_0_rgba(255,255,255,0.8),0_1.5px_0_rgba(36,20,9,0.42)] hover:border-[#E86A17] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-juro-orange"
        >
          <span className="inline-flex items-center justify-center shrink-0">
            <DumplingEmotionAvatar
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
                  size={13}
                  strokeWidth={2.3}
                  className={`${isLow ? "text-rose-600" : stat.iconColor} shrink-0`}
                />
                <div className="relative w-6 sm:w-6.5 land-short:w-5.5 h-3 land-short:h-2.5 rounded-[3px] bg-[#E2D4B8] border border-[#3B2314]/70 p-[1px] grid grid-cols-4 gap-[1px] overflow-hidden">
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

        {/* Tap-to-Peek Dense Crafted Wood & Parchment Readout Popover (aligned flush with top strip) */}
        {showStatDetails && (
          <div className="animate-tray-enter absolute top-10.5 land-short:top-10 left-0 z-40 w-full max-h-[calc(100dvh-4.5rem)] land-short:max-h-[calc(100dvh-3.25rem)] overflow-y-auto rounded-[10px] bg-[#FAF3E3] border border-[#3B2314]/75 shadow-[inset_0_1px_0_rgba(255,255,255,0.8),0_2.5px_0_rgba(36,20,9,0.42)] p-3 land-short:p-2 space-y-2.5 land-short:space-y-1.5">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#3B2314]/15">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="inline-flex items-center">
                    <DumplingEmotionAvatar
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
                  className="console-btn-bevel inline-flex items-center gap-1 px-2 py-1 rounded-[6px] bg-[#EFE3CA] hover:bg-[#FFF0D6] border border-[#3B2314]/70 shadow-[0_1.5px_0_rgba(36,20,9,0.4)] font-sans text-[10px] font-bold uppercase text-[#2D1A0E] hover:text-[#B84D0D] shrink-0 cursor-pointer"
                  title="Buka halaman Evolusi"
                >
                  <RpgEvolutionIcon size={13} />
                  <span>Evolusi</span>
                </Link>
              </div>

              <div className="space-y-1.5">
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
                      className="w-full flex items-center gap-1.5 px-1.5 py-1 rounded-[6px] hover:bg-[#E8D8BA] cursor-pointer text-left transition-colors group"
                      title={
                        stat.trayAction
                          ? `Klik untuk aksi ${stat.label}`
                          : "Elus Juro langsung untuk menambah Kasih Sayang"
                      }
                    >
                      <div className="flex items-center gap-1.5 w-[68px] shrink-0">
                        <Icon
                          size={13}
                          strokeWidth={2.3}
                          className={isLow ? "text-rose-600 shrink-0" : `${stat.iconColor} shrink-0`}
                        />
                        <span className="text-[11px] font-bold text-[#2D1A0E] truncate">
                          {stat.label}
                        </span>
                      </div>
                      <div className="relative flex-1 h-2.5 rounded-[4px] bg-[#E2D4B8] border border-[#3B2314]/70 p-[1px] grid grid-cols-8 gap-[1px] overflow-hidden">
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

      {belowBarContent && (
        <div className="pointer-events-auto flex items-center gap-1.5">
          {belowBarContent}
        </div>
      )}
    </div>
  );
};
