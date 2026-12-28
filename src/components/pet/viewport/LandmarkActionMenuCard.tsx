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
      className="animate-tray-enter relative flex flex-col gap-2 p-2.5 rounded-[6px] bg-[#FDFBF7] dark:bg-[#121216] border-2 border-charcoal dark:border-[#232328] shadow-[0_4px_0_#18181B] min-w-[172px] pointer-events-auto select-none"
    >
      <div className="flex items-center justify-between gap-2 border-b-2 border-dashed border-charcoal/20 dark:border-[#232328] pb-1.5">
        <div className="flex items-center gap-1.5">
          {headerIcon}
          <span className="font-sans text-[11px] font-bold uppercase text-charcoal dark:text-white whitespace-nowrap">
            {title}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-0.5 rounded-[3px] text-neutral-500 hover:text-charcoal dark:hover:text-white cursor-pointer"
          aria-label={closeLabel}
        >
          <RpgCloseIcon size={14} />
        </button>
      </div>
      <button
        type="button"
        onClick={onAction}
        className={`console-btn-bevel w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-[4px] border-2 border-charcoal shadow-[0_2px_0_#18181B] font-sans text-[11px] font-bold uppercase cursor-pointer whitespace-nowrap ${actionColorClass}`}
      >
        {actionIcon}
        {actionLabel}
      </button>
    </div>
  );
};
