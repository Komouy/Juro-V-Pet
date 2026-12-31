import type {
  CaregiverProfile,
  PartnerPetState,
  SharedJuroState,
} from "../../types/caregiver";
import { usePetStore } from "../petStore";
import { useGameStore } from "../gameStore";
import { useFarmStore } from "../farmStore";
import { useMilestoneStore } from "../milestoneStore";
import { useValleyOrderStore } from "../valleyOrderStore";
import { useSocialRitualStore } from "../socialRitualStore";
import { sanitizeWarungLevel } from "../../domain/economy/warungUpgrades";
import { sanitizePangsitLevel } from "../../data/pangsitUpgradeCatalog";
import { sanitizeFloraLevel } from "../../domain/farm/floraUpgrades";
import { getPetMemories, syncAndMergeMemories } from "../../services/petMemoryService";

export interface LocalLandmarkActivityFlags {
  isFishing: boolean;
  isSittingOnBench: boolean;
  isBouncingOnTrampoline: boolean;
}

export function buildSharedJuroSnapshot(): Partial<SharedJuroState> {
  const pet = usePetStore.getState();
  const game = useGameStore.getState();
  const ordersState = useValleyOrderStore.getState();
  const milestoneState = useMilestoneStore.getState();

  return {
    hunger: pet.hunger,
    energy: pet.energy,
    cleanliness: pet.cleanliness,
    happiness: pet.happiness,
    affection: pet.affection,
    level: pet.level,
    xp: pet.xp,
    xpToNextLevel: pet.xpToNextLevel,
    currentState: pet.currentState,
    coins: game.coins,
    crystals: game.crystals,
    caughtFish: game.caughtFish,
    foodInventory: game.foodInventory,
    potionInventory: game.potionInventory,
    pantryInventory: game.pantryInventory,
    ownedToys: game.ownedToys,
    activeSkin: game.activeSkin,
    unlockedSkins: game.unlockedSkins,
    activeHat: game.activeHat,
    unlockedHats: game.unlockedHats,
    deepestFloor: game.deepestFloor,
    pickaxeLevel: game.pickaxeLevel,
    warungLevel: game.warungLevel,
    pangsitLevel: game.pangsitLevel,
    floraLevel: useFarmStore.getState().floraLevel,
    valleyOrders: {
      dateKey: ordersState.dateKey,
      orders: ordersState.orders,
      valleyPoints: ordersState.valleyPoints,
      completedOrdersTotal: ordersState.completedOrdersTotal,
    },
    claimedMilestoneTiers: milestoneState.claimedTierIds,
    socialRitual: useSocialRitualStore.getState().getPersistedSnapshot(),
    memories: getPetMemories(),
  };
}

export function buildLocalPartnerPetState(
  myProfile: CaregiverProfile,
  activity: LocalLandmarkActivityFlags
): PartnerPetState {
  const pet = usePetStore.getState();
  const game = useGameStore.getState();

  return {
    ownerCaregiverId: myProfile.id,
    ownerName: myProfile.name,
    ownerRoleTitle: myProfile.roleTitle,
    name: pet.name,
    level: pet.level,
    hunger: pet.hunger,
    energy: pet.energy,
    cleanliness: pet.cleanliness,
    happiness: pet.happiness,
    affection: pet.affection,
    currentState: pet.currentState,
    activeSkin: game.activeSkin,
    activeHat: game.activeHat,
    isFishing: activity.isFishing,
    isSittingOnBench: activity.isSittingOnBench,
    isBouncingOnTrampoline: activity.isBouncingOnTrampoline,
    milestoneCounters: useMilestoneStore.getState().localCounters,
    isOnline: true,
    lastUpdated: Date.now(),
  };
}

export function applyRemoteSharedJuroState(
  incoming: SharedJuroState,
  myProfileId: string
): void {
  if (incoming.memories && Array.isArray(incoming.memories)) {
    syncAndMergeMemories(incoming.memories);
  }
  if (incoming.updatedByCaregiverId && incoming.updatedByCaregiverId !== myProfileId) {
    useGameStore.setState((prev) => ({
      unlockedSkins: Array.from(
        new Set([...(prev.unlockedSkins || []), ...(incoming.unlockedSkins || [])])
      ),
      unlockedHats: Array.from(
        new Set([...(prev.unlockedHats || []), ...(incoming.unlockedHats || [])])
      ),
      ownedToys: Array.from(
        new Set([...(prev.ownedToys || []), ...(incoming.ownedToys || [])])
      ),
      deepestFloor: Math.max(prev.deepestFloor ?? 1, incoming.deepestFloor ?? 1),
      pickaxeLevel: Math.max(prev.pickaxeLevel ?? 1, incoming.pickaxeLevel ?? 1),
      warungLevel: sanitizeWarungLevel(
        Math.max(prev.warungLevel ?? 1, incoming.warungLevel ?? 1)
      ),
      pangsitLevel: sanitizePangsitLevel(
        Math.max(prev.pangsitLevel ?? 1, incoming.pangsitLevel ?? 1)
      ),
    }));

    if (incoming.floraLevel !== undefined) {
      const farm = useFarmStore.getState();
      const mergedFlora = sanitizeFloraLevel(Math.max(farm.floraLevel ?? 1, incoming.floraLevel));
      if (mergedFlora !== farm.floraLevel) {
        farm.setFloraLevel(mergedFlora);
      }
    }
    if (incoming.valleyOrders) {
      useValleyOrderStore.getState().mergeRemoteOrders(incoming.valleyOrders);
    }
    if (incoming.claimedMilestoneTiers) {
      useMilestoneStore.getState().mergeClaimedTiers(incoming.claimedMilestoneTiers);
    }
    if (incoming.socialRitual) {
      useSocialRitualStore.getState().mergeRemoteSocialRitual(incoming.socialRitual);
    }
  }
}

export function sanitizeIncomingPartnerPet(
  incoming: PartnerPetState | null,
  prev: PartnerPetState | null
): PartnerPetState | null {
  if (!incoming) return null;
  const rawPos = incoming.position;
  const validPos =
    rawPos && Number.isFinite(rawPos.x) && Number.isFinite(rawPos.z)
      ? {
          x: rawPos.x,
          y: Number.isFinite(rawPos.y) ? rawPos.y : 0,
          z: rawPos.z,
        }
      : prev?.position;

  const safeLevel =
    typeof incoming.level === "number" && Number.isFinite(incoming.level)
      ? Math.max(1, Math.floor(incoming.level))
      : prev?.level ?? 1;

  const safeName =
    typeof incoming.name === "string" && incoming.name.trim()
      ? incoming.name.trim()
      : prev?.name || "Juro";

  const safeOwnerName =
    typeof incoming.ownerName === "string" && incoming.ownerName.trim()
      ? incoming.ownerName.trim()
      : prev?.ownerName || "Perawat";

  return {
    ...(prev ?? {}),
    ...incoming,
    ownerCaregiverId: incoming.ownerCaregiverId || prev?.ownerCaregiverId || "",
    ownerName: safeOwnerName,
    ownerRoleTitle: incoming.ownerRoleTitle || prev?.ownerRoleTitle || "Perawat",
    name: safeName,
    level: safeLevel,
    currentState: incoming.currentState || prev?.currentState || "idle",
    activeSkin: incoming.activeSkin || prev?.activeSkin || "classic-orange",
    activeHat: incoming.activeHat ?? prev?.activeHat ?? "hat-none",
    isOnline: Boolean(incoming.isOnline),
    lastUpdated:
      typeof incoming.lastUpdated === "number" && Number.isFinite(incoming.lastUpdated)
        ? incoming.lastUpdated
        : prev?.lastUpdated ?? Date.now(),
    position: validPos,
  };
}

export function hasPartnerPetMetaChanged(
  prev: PartnerPetState | null,
  next: PartnerPetState | null
): boolean {
  return (
    (prev === null) !== (next === null) ||
    prev?.isOnline !== next?.isOnline ||
    prev?.ownerName !== next?.ownerName ||
    prev?.name !== next?.name ||
    prev?.activeSkin !== next?.activeSkin ||
    prev?.activeHat !== next?.activeHat ||
    prev?.level !== next?.level ||
    Boolean(prev?.isFishing) !== Boolean(next?.isFishing) ||
    Boolean(prev?.isSittingOnBench) !== Boolean(next?.isSittingOnBench) ||
    Boolean(prev?.isBouncingOnTrampoline) !== Boolean(next?.isBouncingOnTrampoline)
  );
}
