import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  STORY_TUTORIAL_STEPS,
  resolveStoryStepTarget,
  type StoryTutorialStepId,
} from "../../../data/storyTutorialCatalog";
import {
  RpgFloraNpcIcon,
  RpgFootprintsIcon,
  RpgLanternFoxIcon,
  RpgQuestScrollIcon,
  RpgShopIcon,
  RpgSproutIcon,
  RpgTravelerIcon,
} from "../../ui/JuroRpgIcons";
import { soundEffects } from "../../../engine/audio/soundEffects";
import { triggerHaptic } from "../../../utils/haptics";

export interface StoryQuestTrackerHUDProps {
  stepIndex: number;
  onNavigateToStep: () => void;
  onSkip: () => void;
}

function renderStepIcon(stepId: StoryTutorialStepId, visitorId?: string): React.ReactNode {
  switch (stepId) {
    case "first_steps":
      return <RpgFootprintsIcon size={15} />;
    case "meet_flora":
      return <RpgFloraNpcIcon size={16} />;
    case "plant_seed":
      return <RpgSproutIcon size={15} />;
    case "meet_koko":
      return <RpgShopIcon size={15} />;
    case "meet_visitor":
      return visitorId === "season-traveler" ? (
        <RpgTravelerIcon size={16} />
      ) : (
        <RpgLanternFoxIcon size={16} />
      );
    case "visit_board":
      return <RpgQuestScrollIcon size={15} />;
  }
}

/**
 * Non-blocking compact Story & Tutorial Quest tracker pinned cleanly at top-center.
 * Keeps full 3D gameplay and HUD controls active while guiding new players through
 * meeting valley NPCs and learning core buttons.
 */
export const StoryQuestTrackerHUD: React.FC<StoryQuestTrackerHUDProps> = ({
  stepIndex,
  onNavigateToStep,
  onSkip,
}) => {
  const total = STORY_TUTORIAL_STEPS.length;
  const safeIdx = Math.max(0, Math.min(total - 1, stepIndex));
  const step = STORY_TUTORIAL_STEPS[safeIdx];
  const resolvedTarget = useMemo(() => resolveStoryStepTarget(step), [step]);

  const [isClosing, setIsClosing] = useState(false);
  const closeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  const handleSkip = useCallback(() => {
    if (isClosing) return;
    soundEffects.playDismiss();
    setIsClosing(true);
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      onSkip();
    }, 150);
  }, [isClosing, onSkip]);

  const displayTitle =
    step.id === "meet_visitor" && resolvedTarget
      ? `Sapa ${resolvedTarget.label}`
      : step.title;

  return (
    <div
      data-testid="story-quest-tracker"
      data-story-step={step.id}
      role="region"
      aria-label={`Misi Perkenalan: ${displayTitle}`}
      onPointerDown={(e) => e.stopPropagation()}
      style={{ top: "max(0.5rem, env(safe-area-inset-top))" }}
      className={`${
        isClosing
          ? "pointer-events-none opacity-0 -translate-y-1.5"
          : "pointer-events-auto animate-keycap-settle opacity-100 translate-y-0"
      } transition-all duration-150 ease-out fixed left-1/2 -translate-x-1/2 z-30 w-[min(286px,calc(100vw-16.5rem))] sm:w-[306px] land-short:w-[min(256px,calc(100vw-15rem))] min-w-[208px] ui-panel-parchment rounded-[11px] px-2.5 py-2 land-short:px-2 land-short:py-1.5 select-none`}
    >
      <div className="flex items-start gap-2">
        <div className="w-7 h-7 land-short:w-6 land-short:h-6 rounded-[7px] bg-[#EFE4CE] border border-[#3B2314]/60 text-[#2D1A0E] flex items-center justify-center shrink-0 mt-0.5">
          {renderStepIcon(step.id, resolvedTarget?.visitorId)}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-1.5">
            <h2 className="font-sans text-[11px] land-short:text-[10px] font-extrabold text-[#2D1A0E] leading-tight truncate">
              {displayTitle}
            </h2>
            <div className="flex items-center gap-0.5 shrink-0" aria-hidden="true">
              {STORY_TUTORIAL_STEPS.map((s, idx) => (
                <span
                  key={s.id}
                  className={`h-1.5 rounded-full transition-all duration-200 ${
                    idx === safeIdx
                      ? "w-3 bg-[#E86A17]"
                      : idx < safeIdx
                      ? "w-1.5 bg-[#267347]"
                      : "w-1.5 bg-[#3B2314]/20"
                  }`}
                />
              ))}
            </div>
          </div>

          <p className="mt-0.5 font-sans text-[10px] land-short:text-[9.5px] font-medium text-[#5C3D23] leading-snug">
            {step.controlHint}
          </p>

          <div className="mt-1.5 flex items-center justify-between gap-1.5">
            {resolvedTarget ? (
              <button
                type="button"
                data-testid="story-quest-navigate-btn"
                onClick={() => {
                  soundEffects.playPop();
                  triggerHaptic("tap");
                  onNavigateToStep();
                }}
                className="ui-keycap-primary h-6 land-short:h-5.5 px-2.5 rounded-[6px] font-sans text-[10px] font-extrabold uppercase tracking-wide inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <RpgFootprintsIcon size={11} />
                <span>Arahkan</span>
              </button>
            ) : (
              <span className="font-sans text-[9.5px] font-bold text-[#8C6239] truncate">
                {step.storyLine.split(".")[0]}
              </span>
            )}

            <button
              type="button"
              data-testid="story-quest-skip-btn"
              onClick={handleSkip}
              className="px-1.5 py-0.5 rounded-[5px] font-sans text-[10px] font-bold uppercase text-[#6B4B32] hover:text-[#2D1A0E] cursor-pointer shrink-0"
            >
              Lewati
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
