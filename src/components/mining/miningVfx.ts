import type { RockKind } from "../../engine/mining/mineGenerator";

export interface DebrisParticle {
  dx: number;
  dy: number;
  size: number;
  color: string;
}

export interface TileEffectBurst {
  uid: number;
  tileId: number;
  text: string;
  textColor: string;
  ringColor?: string;
  crystalIllustrationId?: string;
  showPickaxe: boolean;
  particles: DebrisParticle[];
}

const ROCK_DEBRIS_COLORS: Record<RockKind, string[]> = {
  dirt: ["#92400E", "#B45309", "#D97706", "#78350F"],
  stone: ["#64748B", "#94A3B8", "#475569", "#CBD5E1"],
  deep: ["#334155", "#475569", "#1E293B", "#94A3B8"],
};

export function createDebrisParticles(
  rock: RockKind,
  accentColor?: string,
  count = 6
): DebrisParticle[] {
  const palette = ROCK_DEBRIS_COLORS[rock];
  return Array.from({ length: count }, (_, idx) => {
    const angle = (idx / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.55;
    const dist = 24 + Math.random() * 24;
    const useAccent = Boolean(accentColor) && idx % 2 === 0;
    return {
      dx: Math.round(Math.cos(angle) * dist),
      dy: Math.round(Math.sin(angle) * dist - 10),
      size: useAccent ? 7 : 5 + (idx % 3),
      color: useAccent && accentColor ? accentColor : palette[idx % palette.length],
    };
  });
}
