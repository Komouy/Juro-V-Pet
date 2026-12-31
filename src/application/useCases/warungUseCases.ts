import type { WarungUpgradeTier } from "../../data/warungUpgradeCatalog";
import { evaluateWarungUpgrade } from "../../domain/economy/warungUpgrades";
import { soundEffects } from "../../engine/audio/soundEffects";
import { useCaregiverStore } from "../../stores/caregiverStore";
import { useGameStore } from "../../stores/gameStore";
import { usePetStore } from "../../stores/petStore";
import { useValleyOrderStore } from "../../stores/valleyOrderStore";

export type WarungUpgradeResult =
  | { ok: true; tier: WarungUpgradeTier; costPaid: number }
  | {
      ok: false;
      reason: "max-level" | "insufficient-points" | "insufficient-coins";
    };

export function upgradeWarungPakKoko(): WarungUpgradeResult {
  const game = useGameStore.getState();
  const valleyPoints = useValleyOrderStore.getState().valleyPoints;
  const evaluation = evaluateWarungUpgrade(game.warungLevel, game.coins, valleyPoints);

  if (!evaluation.nextTier) {
    return { ok: false, reason: "max-level" };
  }
  if (!evaluation.hasEnoughValleyPoints) {
    soundEffects.playError();
    return { ok: false, reason: "insufficient-points" };
  }
  if (!evaluation.hasEnoughCoins) {
    soundEffects.playError();
    return { ok: false, reason: "insufficient-coins" };
  }

  const nextTier = evaluation.nextTier;
  let applied = false;
  useGameStore.setState((s) => {
    if (s.warungLevel !== evaluation.currentTier.level || s.coins < nextTier.coinCost) {
      return s;
    }
    applied = true;
    return {
      coins: Math.max(0, s.coins - nextTier.coinCost),
      warungLevel: nextTier.level,
    };
  });
  if (!applied) {
    soundEffects.playError();
    return { ok: false, reason: "insufficient-coins" };
  }

  usePetStore.getState().addXP(30);
  soundEffects.playLevelUp();

  const logText = `Merombak Warung Pak Koko menjadi ${nextTier.name} seharga ${nextTier.coinCost} koin.`;
  const cg = useCaregiverStore.getState();
  if (cg.myProfile) {
    void cg.recordAction("shop", logText, { coins: -nextTier.coinCost });
  } else {
    useGameStore.getState().addLog("interaction", logText);
  }

  return { ok: true, tier: nextTier, costPaid: nextTier.coinCost };
}
