import { MUTATION_CATALOG, type CropMutation, type SeedSpec } from "../../data/farmCatalog";
import { domainEvents } from "../../core/events/domainEvents";
import {
  earnCoins,
  emitFeedback,
  farmAudio,
  recordActivityProgress,
  recordUnifiedCareAction,
  restorePetFromFood,
} from "./careUseCases";
import { triggerJuroDailyRitual } from "./dailyRitualTrigger";

export function onSeedPurchased(spec: SeedSpec, qty: number, cost: number): void {
  recordUnifiedCareAction({
    actionType: "shop",
    fallbackLogType: "interaction",
    description: `Membeli ${qty}x ${spec.name} dari Bibi Flora ${cost} koin`,
    statChanges: { coins: -cost },
  });
  farmAudio.cash();
}

export function onDirectCropPurchased(spec: SeedSpec, qty: number, cost: number): void {
  recordUnifiedCareAction({
    actionType: "shop",
    fallbackLogType: "interaction",
    description: `Membeli ${qty}x ${spec.cropName} segar dari Bibi Flora ${cost} koin`,
    statChanges: { coins: -cost },
  });
  farmAudio.cash();
}

export function onSeedPlanted(spec: SeedSpec, plotId: number): void {
  recordUnifiedCareAction({
    actionType: "interaction",
    fallbackLogType: "interaction",
    description: `Menanam ${spec.name} di petak ${plotId + 1}.`,
  });
  farmAudio.pop();
}

export function onPlotWatered(plotId: number): void {
  recordUnifiedCareAction({
    actionType: "interaction",
    fallbackLogType: "interaction",
    description: `Menyiram tanaman di petak ${plotId + 1}.`,
  });
  farmAudio.splash();
}

export function onPlotHarvested(spec: SeedSpec, mutation: CropMutation): void {
  const mutLabel = mutation === "normal" ? "" : ` ${MUTATION_CATALOG[mutation].label}`;
  recordUnifiedCareAction({
    actionType: "interaction",
    fallbackLogType: "interaction",
    description: `Memanen ${spec.cropName}${mutLabel} dari Kebun Lembah.`,
  });
  recordActivityProgress("care", 1);
  domainEvents.emit("crop:harvested", { seedId: spec.id, mutation });
  emitFeedback({
    text: `${spec.cropName}${mutLabel}`,
    type: "affection",
    colorClass: "bg-[#FAF3E3] text-[#1E5C38] dark:bg-emerald-950/90 dark:text-emerald-300",
    iconType: "food",
  });
  farmAudio.levelUp();
}

export function onCropSold(spec: SeedSpec, qty: number, earned: number): void {
  earnCoins(earned, `sell_crop:${spec.id}`);
  recordUnifiedCareAction({
    actionType: "shop",
    fallbackLogType: "interaction",
    description: `Menjual ${qty}x ${spec.cropName} ${earned} koin.`,
    statChanges: { coins: earned },
  });
  farmAudio.cash();
}

export function onAllCropsSold(total: number): void {
  earnCoins(total, "sell_all_crops");
  recordUnifiedCareAction({
    actionType: "shop",
    fallbackLogType: "interaction",
    description: `Menjual seluruh hasil panen ${total} koin.`,
    statChanges: { coins: total },
  });
  farmAudio.cash();
}

export function onCropFedToJuro(spec: SeedSpec): void {
  restorePetFromFood(spec.hungerRestore, spec.happinessRestore, spec.xpReward);
  recordActivityProgress("feed", 1, undefined, true);
  triggerJuroDailyRitual("feed");
  recordUnifiedCareAction({
    actionType: "feed",
    fallbackLogType: "feed",
    description: `Memberikan ${spec.cropName} segar hasil kebun kepada Juro.`,
    statChanges: {
      hunger: spec.hungerRestore,
      happiness: spec.happinessRestore,
    },
  });
  emitFeedback({
    text: `+${spec.hungerRestore} Kenyang`,
    type: "hunger",
    colorClass: "bg-[#FFF7ED] text-juro-orange dark:bg-[#2A1708] dark:text-orange-300",
    iconType: "food",
  });
  farmAudio.pop();
}

export function onExtraPlotUnlocked(): void {
  farmAudio.unlock();
}
