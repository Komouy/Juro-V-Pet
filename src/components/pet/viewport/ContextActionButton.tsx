import React from "react";
import type { NearbyInteractable } from "../../../domain/world/nearbyInteractable";
import {
  RpgBenchIcon,
  RpgCampfireIcon,
  RpgFishIcon,
  RpgFloraNpcIcon,
  RpgLanternFoxIcon,
  RpgMealBowlIcon,
  RpgPickaxeIcon,
  RpgQuestScrollIcon,
  RpgShopIcon,
  RpgSleepIcon,
  RpgSproutIcon,
  RpgToyIcon,
  RpgTravelerIcon,
} from "../../ui/JuroRpgIcons";
import { soundEffects } from "../../../engine/audio/soundEffects";
import { triggerHaptic } from "../../../utils/haptics";

export interface ContextActionButtonProps {
  target: NearbyInteractable | null;
  isDockMode: boolean;
  onActivate: (target: NearbyInteractable) => void;
}

function renderInteractableIcon(target: NearbyInteractable): React.ReactNode {
  switch (target.kind) {
    case "shop":
      return <RpgShopIcon size={18} />;
    case "seed_npc":
      return <RpgFloraNpcIcon size={18} />;
    case "campfire":
      return <RpgCampfireIcon size={18} />;
    case "fishing_pier":
      return <RpgFishIcon size={18} />;
    case "mine":
      return <RpgPickaxeIcon size={18} />;
    case "notice_board":
      return <RpgQuestScrollIcon size={18} />;
    case "pangsit_portal":
      return <RpgMealBowlIcon size={18} />;
    case "farm_plot":
      return <RpgSproutIcon size={18} />;
    case "bed":
      return <RpgSleepIcon size={18} />;
    case "bench":
      return <RpgBenchIcon size={18} />;
    case "trampoline":
      return <RpgToyIcon size={18} />;
    case "visitor":
      return target.visitorId === "lantern-fox" ? (
        <RpgLanternFoxIcon size={18} />
      ) : (
        <RpgTravelerIcon size={18} />
      );
  }
}

/**
 * Fixed right-thumb contextual action keycap that appears cleanly whenever Juro
 * walks close to an interactable 3D landmark. Event-driven settle, zero idle noise.
 */
export const ContextActionButton: React.FC<ContextActionButtonProps> = ({
  target,
  isDockMode,
  onActivate,
}) => {
  if (!target) return null;

  const badgeToneClass =
    target.accent === "sage"
      ? "bg-[#267347] text-white border-[#1E5C38]"
      : target.accent === "orange"
      ? "bg-[#E86A17] text-white border-[#B84D0D]"
      : "bg-[#EFE4CE] text-[#2D1A0E] border-[#3B2314]/45 dark:bg-[#2A2420] dark:text-amber-100";

  const positionClass = isDockMode
    ? "right-[max(1.25rem,calc(env(safe-area-inset-right)+0.75rem))] bottom-[max(4.75rem,calc(env(safe-area-inset-bottom)+4.25rem))] land-short:bottom-[max(3.6rem,calc(env(safe-area-inset-bottom)+3.1rem))]"
    : "right-[max(1.25rem,calc(env(safe-area-inset-right)+0.75rem))] bottom-[max(1.75rem,calc(env(safe-area-inset-bottom)+1.25rem))] land-short:bottom-[max(1.25rem,calc(env(safe-area-inset-bottom)+0.85rem))]";

  return (
    <div
      className={`pointer-events-none absolute z-30 select-none ${positionClass}`}
      data-context-action-host="true"
    >
      <button
        type="button"
        data-testid="context-action-btn"
        data-nearby-id={target.id}
        data-nearby-kind={target.kind}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          soundEffects.playPop();
          triggerHaptic("tap");
          onActivate(target);
        }}
        aria-label={`Buka ${target.label}`}
        className="ui-keycap animate-keycap-settle pointer-events-auto min-h-[46px] land-short:min-h-[42px] pl-1.5 pr-3.5 land-short:pl-1.5 land-short:pr-3 py-1.5 rounded-[10px] inline-flex items-center gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E86A17]"
      >
        <span
          key={target.id}
          className={`animate-icon-swap w-8 h-8 land-short:w-7 land-short:h-7 rounded-[7px] border inline-flex items-center justify-center shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.22)] ${badgeToneClass}`}
        >
          {renderInteractableIcon(target)}
        </span>
        <span
          key={`lbl-${target.id}`}
          className="animate-icon-swap font-sans text-xs land-short:text-[11px] font-extrabold uppercase tracking-wide whitespace-nowrap"
        >
          {target.label}
        </span>
      </button>
    </div>
  );
};
