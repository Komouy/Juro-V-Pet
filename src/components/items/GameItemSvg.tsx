import React from "react";
import type { SeedId } from "../../data/farmCatalog";
import type { RecipeId } from "../../data/recipeCatalog";
import { CropIllustration } from "../farm/CropIllustration";
import { DishIllustration } from "../cooking/DishIllustration";
import { FishIllustration } from "../fishing/FishIllustration";
import { ItemIllustration } from "./ItemIllustration";

export type GameItemSvgKind =
  | "crop"
  | "seed"
  | "dish"
  | "fish"
  | "crystal"
  | "food"
  | "toy"
  | "hat";

export interface GameItemSvgProps {
  kind: GameItemSvgKind;
  itemId: string;
  size?: number;
  className?: string;
}

/**
 * Unified presentational renderer for item SVG illustrations across NPC requests,
 * Valley Orders, and reward summaries.
 */
export const GameItemSvg: React.FC<GameItemSvgProps> = ({
  kind,
  itemId,
  size = 24,
  className = "",
}) => {
  if (kind === "crop") {
    return (
      <CropIllustration
        seedId={itemId as SeedId}
        variant="crop"
        size={size}
        className={className}
      />
    );
  }
  if (kind === "seed") {
    return (
      <CropIllustration
        seedId={itemId as SeedId}
        variant="seed"
        size={size}
        className={className}
      />
    );
  }
  if (kind === "dish") {
    return (
      <span className={`inline-flex items-center justify-center shrink-0 ${className}`}>
        <DishIllustration id={itemId as RecipeId} size={size} />
      </span>
    );
  }
  if (kind === "fish") {
    return (
      <span className={`inline-flex items-center justify-center shrink-0 ${className}`}>
        <FishIllustration fishId={itemId} size={size} />
      </span>
    );
  }
  const resolvedId = kind === "crystal" ? `crystal-${itemId}` : itemId;
  return (
    <span className={`inline-flex items-center justify-center shrink-0 ${className}`}>
      <ItemIllustration id={resolvedId} size={size} />
    </span>
  );
};
