import React from "react";
import { RpgStarIcon } from "./JuroRpgIcons";
import { getRarityStarConfig, type RarityGrade } from "./rarityConfig";

export interface RarityStarsProps {
  rarity: RarityGrade;
  size?: "sm" | "md" | "lg";
  className?: string;
  showLabel?: boolean;
}

/**
 * Komponen RarityStars - Menampilkan tier kelangkaan item menggunakan bintang berwarna fungsional.
 * Sesuai panduan:
 * - Common (Umum): 1 Bintang Hijau
 * - Rare (Langka): 2 Bintang Biru
 * - Epik / Sangat Langka: 3 Bintang Ungu
 */
export const RarityStars: React.FC<RarityStarsProps> = ({
  rarity,
  size = "md",
  className = "",
  showLabel = false,
}) => {
  const config = getRarityStarConfig(rarity, size);

  const containerPadding = {
    sm: "px-1.5 py-0.5 gap-0.5",
    md: "px-2 py-0.5 gap-1",
    lg: "px-2.5 py-1 gap-1",
  };

  return (
    <div
      className={`
        inline-flex items-center rounded-[4px] border-2 bg-[#FDFBF7] dark:bg-[#09090B]
        shadow-[0_1px_0_#18181B] select-none
        ${config.badgeBorderClass}
        ${containerPadding[size]}
        ${className}
      `}
      title={`Tingkat Kelangkaan: ${config.label} (${config.count} Bintang)`}
      aria-label={`Tier ${config.label}, ${config.count} bintang`}
    >
      <div className="flex items-center gap-0.5">
        {Array.from({ length: config.count }).map((_, i) => (
          <RpgStarIcon
            key={i}
            size={config.starSize}
            strokeWidth={1.8}
            className={`${config.starColorClass} shrink-0`}
            aria-hidden="true"
          />
        ))}
      </div>
      {showLabel && (
        <span className="font-sans text-[10px] font-bold text-charcoal dark:text-neutral-200 ml-1 leading-none">
          {config.label}
        </span>
      )}
    </div>
  );
};
