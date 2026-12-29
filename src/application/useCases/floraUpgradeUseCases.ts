import { evaluateFloraUpgrade } from "../../domain/farm/floraUpgrades";
import { useFarmStore } from "../../stores/farmStore";
import { useGameStore } from "../../stores/gameStore";
import { usePetStore } from "../../stores/petStore";
import { useValleyOrderStore } from "../../stores/valleyOrderStore";
import { soundEffects } from "../../engine/audio/soundEffects";
import {
  emitFeedback,
  recordUnifiedCareAction,
  trySpendCoins,
} from "./careUseCases";

export type FloraUpgradeResult =
  | { ok: true; newLevel: 1 | 2 | 3 | 4; tierName: string }
  | { ok: false; reason: "max-level" | "insufficient-points" | "insufficient-coins" };

export function upgradeBibiFloraKiosk(): FloraUpgradeResult {
  const farmState = useFarmStore.getState();
  const gameState = useGameStore.getState();
  const valleyPoints = useValleyOrderStore.getState().valleyPoints;
  const evalState = evaluateFloraUpgrade(farmState.floraLevel, gameState.coins, valleyPoints);

  if (!evalState.nextTier) {
    return { ok: false, reason: "max-level" };
  }
  if (!evalState.hasEnoughValleyPoints) {
    soundEffects.playError();
    return { ok: false, reason: "insufficient-points" };
  }
  if (!evalState.hasEnoughCoins) {
    soundEffects.playError();
    return { ok: false, reason: "insufficient-coins" };
  }

  const paid = trySpendCoins(
    evalState.nextTier.coinCost,
    `upgrade_flora:${evalState.nextTier.level}`
  );
  if (!paid) {
    soundEffects.playError();
    return { ok: false, reason: "insufficient-coins" };
  }

  farmState.setFloraLevel(evalState.nextTier.level);
  usePetStore.getState().addXP(25);
  soundEffects.playUnlock();
  emitFeedback({
    text: `${evalState.nextTier.name} Lv.${evalState.nextTier.level}`,
    type: "xp",
    colorClass: "bg-[#FFF7ED] text-emerald-800",
    iconType: "xp",
  });
  recordUnifiedCareAction({
    actionType: "shop",
    fallbackLogType: "interaction",
    description: `Merenovasi Kios Bibi Flora ke Lv.${evalState.nextTier.level} (${evalState.nextTier.name}).`,
    statChanges: { coins: -evalState.nextTier.coinCost },
  });

  return {
    ok: true,
    newLevel: evalState.nextTier.level,
    tierName: evalState.nextTier.name,
  };
}
