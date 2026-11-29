export type RarityGrade = "Umum" | "Langka" | "Sangat Langka" | "Epik" | "Legendaris" | string;

export interface RarityConfig {
  count: number;
  starColorClass: string;
  badgeBorderClass: string;
  label: string;
  starSize: number;
}

/**
 * Pemetaan tingkat kelangkaan (rarity) ke konfigurasi bintang berwarna:
 * - Common / Umum: 1 Bintang Hijau
 * - Rare / Langka: 2 Bintang Biru
 * - Epic / Sangat Langka: 3 Bintang Ungu
 * - Legendary / Legendaris: 5 Bintang Kuning
 */
export function getRarityStarConfig(
  rarity: string,
  size: "sm" | "md" | "lg" = "md"
): RarityConfig {
  const norm = rarity.toLowerCase().trim();
  const starSizes = { sm: 10, md: 12, lg: 15 };
  const currentStarSize = starSizes[size];

  // Legendary: 5 Bintang Kuning
  if (norm === "legendaris" || norm === "legendary" || norm === "legend") {
    return {
      count: 5,
      starColorClass: "fill-amber-400 text-amber-500 dark:fill-amber-300 dark:text-amber-300",
      badgeBorderClass: "border-amber-500/40 dark:border-amber-400/50",
      label: "Legendaris",
      starSize: currentStarSize,
    };
  }

  // Common: 1 Bintang Hijau
  if (norm === "umum" || norm === "common" || norm === "biasa") {
    return {
      count: 1,
      starColorClass: "fill-emerald-500 text-emerald-600 dark:fill-emerald-400 dark:text-emerald-400",
      badgeBorderClass: "border-emerald-600/30 dark:border-emerald-500/40",
      label: "Umum",
      starSize: currentStarSize,
    };
  }

  // Rare: 2 Bintang Biru
  if (norm === "langka" || norm === "rare") {
    return {
      count: 2,
      starColorClass: "fill-sky-500 text-sky-600 dark:fill-sky-400 dark:text-sky-400",
      badgeBorderClass: "border-sky-600/30 dark:border-sky-500/40",
      label: "Langka",
      starSize: currentStarSize,
    };
  }

  // Epic / Very Rare: 3 Bintang Ungu
  return {
    count: 3,
    starColorClass: "fill-purple-500 text-purple-600 dark:fill-purple-400 dark:text-purple-400",
    badgeBorderClass: "border-purple-600/30 dark:border-purple-500/40",
    label: norm.includes("epik") ? "Epik" : "Sangat Langka",
    starSize: currentStarSize,
  };
}
