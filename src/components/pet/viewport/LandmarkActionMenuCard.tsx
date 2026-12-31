import React from "react";
import { RpgCloseIcon } from "../../ui/JuroRpgIcons";

export interface LandmarkActionMenuCardProps {
  /** Data attribute applied to the root card for outside-click exclusion and testing. */
  menuId: string;
  /** Custom RPG SVG rendered beside the header title. */
  headerIcon: React.ReactNode;
  /** Short uppercase header label (e.g. "Api Unggun", "Bibi Flora"). */
  title: string;
  /** Accessible close button label. */
  closeLabel: string;
  onClose: () => void;
  /** Custom RPG SVG rendered inside the primary action button. */
  actionIcon: React.ReactNode;
  /** Primary action button text (e.g. "Memasak", "Kios Benih"). */
  actionLabel: string;
  /** Tailwind color classes for the primary button (bg + hover + text). */
  actionColorClass: string;
  onAction: () => void;
}

/**
 * Shared 3D anchored contextual navigation card matching the Pemancingan RPG popup style.
 * Uses only custom SVG artwork (zero icon-font/Lucide icons, zero emojis).
 */
export const LandmarkActionMenuCard: React.FC<LandmarkActionMenuCardProps> = ({
  menuId,
  headerIcon,
  title,
  closeLabel,
  onClose,
  actionIcon,
  actionLabel,
  actionColorClass,
  onAction,
}) => {
  return (
    <div
      data-landmark-menu={menuId}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      className="animate-tray-enter relative flex flex-col gap-2 p-2.5 rounded-[10px] bg-[#FAF3E3] dark:bg-[#1C1917] border border-[#3B2314]/70 dark:border-[#4A3628] shadow-[inset_0_1px_0_#FFFFFF,0_2px_0_rgba(36,20,9,0.4)] min-w-[168px] pointer-events-auto select-none"
    >
      <div className="flex items-center justify-between gap-2 border-b border-[#3B2314]/15 dark:border-[#4A3628] pb-1.5">
        <div className="flex items-center gap-1.5">
          {headerIcon}
          <span className="font-sans text-[11px] font-extrabold uppercase text-[#2D1A0E] dark:text-white whitespace-nowrap">
            {title}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rpg-slot p-1 rounded-[6px] bg-[#EFE4CE] hover:bg-[#E5D6B8] dark:bg-[#141210] border border-[#3B2314]/55 hover:border-[#3B2314] text-[#3B2314] dark:text-neutral-300 cursor-pointer transition-colors"
          aria-label={closeLabel}
        >
          <RpgCloseIcon size={13} />
        </button>
      </div>
      <button
        type="button"
        onClick={onAction}
        className={`rpg-slot w-full flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-[8px] border border-[#3B2314]/75 shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_1.5px_0_rgba(36,20,9,0.45)] font-sans text-[11px] font-bold uppercase cursor-pointer whitespace-nowrap ${actionColorClass}`}
      >
        <span className="rpg-slot-icon inline-flex items-center">{actionIcon}</span>
        {actionLabel}
      </button>
    </div>
  );
};
