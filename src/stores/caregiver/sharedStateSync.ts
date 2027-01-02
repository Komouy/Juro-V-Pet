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
import { useForagingStore } from "../foragingStore";
import { mergeMonotonicWorldProgress } from "../../domain/sync/hybridSyncPolicy";
import {
  isPartnerPresenceFresh,
  sanitizeActivePetEmote,
} from "../../domain/pet/emoteEngine";
import { getPetMemories, syncAndMergeMemories } from "../../services/petMemoryService";

export interface LocalLandmarkActivityFlags {
  isFishing: boolean;
  isSittingOnBench: boolean;
  isBouncingOnTrampoline: boolean;
}

/**
 * Builds Zone 2 (Shared World Progress) snapshot for `rooms/{code}/juro`.
 * Intentionally excludes Zone 1 personal pet vitals, coins, crystals, fish,
 * food, potions, pantry, and active equipped cosmetics so dual-pet players
 * never overwrite each other's personal state.
 */
export function buildSharedJuroSnapshot(): Partial<SharedJuroState> {
  const game = useGameStore.getState();
  const ordersState = useValleyOrderStore.getState();
  const milestoneState = useMilestoneStore.getState();

  return {
    unlockedSkins: game.unlockedSkins,
    unlockedHats: game.unlockedHats,
    ownedToys: game.ownedToys,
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
    foraging: {
      windowId: useForagingStore.getState().windowId,
      collectedSpotIds: useForagingStore.getState().collectedSpotIds,
    },
    memories: getPetMemories(),
  };
}

/**
 * Builds the initial room seed when creating a brand-new Pairing room.
 * Includes pet identity metadata for backwards compatibility while keeping
 * live updates strictly Zone-2 scoped.
 */
export function buildInitialRoomSharedState(): SharedJuroState {
  const pet = usePetStore.getState();
  const game = useGameStore.getState();
  const worldProgress = buildSharedJuroSnapshot();

  return {
    name: pet.name,
    level: pet.level,
    xp: pet.xp,
    xpToNextLevel: pet.xpToNextLevel,
    hunger: pet.hunger,
    energy: pet.energy,
    happiness: pet.happiness,
    cleanliness: pet.cleanliness,
    affection: pet.affection,
    currentState: pet.currentState,
    activeSkin: game.activeSkin,
    activeHat: game.activeHat,
    coins: game.coins,
    ...worldProgress,
    lastUpdated: Date.now(),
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

function sameStringArray(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

/**
 * Applies Zone 2 (Shared World Progress) monotonically from Firebase into
 * local stores. Identical rules are used for both initial `joinRoom` and
 * ongoing realtime updates; Zone 1 personal pet & economy are never touched.
 */
export function applyRemoteSharedJuroState(
  incoming: SharedJuroState,
  myProfileId: string,
  options?: { allowSameCaregiver?: boolean }
): void {
  if (incoming.memories && Array.isArray(incoming.memories)) {
    syncAndMergeMemories(incoming.memories);
  }

  const isSelfEcho =
    !options?.allowSameCaregiver &&
    Boolean(incoming.updatedByCaregiverId) &&
    incoming.updatedByCaregiverId === myProfileId;
  if (isSelfEcho) return;

  const game = useGameStore.getState();
  const farm = useFarmStore.getState();
  const merged = mergeMonotonicWorldProgress(
    {
      unlockedSkins: game.unlockedSkins,
      unlockedHats: game.unlockedHats,
      ownedToys: game.ownedToys,
      deepestFloor: game.deepestFloor,
      pickaxeLevel: game.pickaxeLevel,
      warungLevel: game.warungLevel,
      pangsitLevel: game.pangsitLevel,
      floraLevel: farm.floraLevel,
    },
    {
      unlockedSkins: incoming.unlockedSkins,
      unlockedHats: incoming.unlockedHats,
      ownedToys: incoming.ownedToys,
      deepestFloor: incoming.deepestFloor,
      pickaxeLevel: incoming.pickaxeLevel,
      warungLevel: incoming.warungLevel,
      pangsitLevel: incoming.pangsitLevel,
      floraLevel: incoming.floraLevel,
    }
  );

  const gameChanged =
    !sameStringArray(game.unlockedSkins ?? [], merged.unlockedSkins) ||
    !sameStringArray(game.unlockedHats ?? [], merged.unlockedHats) ||
    !sameStringArray(game.ownedToys ?? [], merged.ownedToys) ||
    (game.deepestFloor ?? 1) !== merged.deepestFloor ||
    (game.pickaxeLevel ?? 1) !== merged.pickaxeLevel ||
    (game.warungLevel ?? 1) !== merged.warungLevel ||
    (game.pangsitLevel ?? 1) !== merged.pangsitLevel;

  if (gameChanged) {
    useGameStore.setState({
      unlockedSkins: merged.unlockedSkins,
      unlockedHats: merged.unlockedHats,
      ownedToys: merged.ownedToys,
      deepestFloor: merged.deepestFloor,
      pickaxeLevel: merged.pickaxeLevel,
      warungLevel: merged.warungLevel,
      pangsitLevel: merged.pangsitLevel,
    });
  }

  if (merged.floraLevel !== farm.floraLevel) {
    farm.setFloraLevel(merged.floraLevel);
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
  if (incoming.foraging) {
    useForagingStore.getState().mergeRemoteForaging(incoming.foraging);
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

  const safeLastUpdated =
    typeof incoming.lastUpdated === "number" && Number.isFinite(incoming.lastUpdated)
      ? incoming.lastUpdated
      : prev?.lastUpdated ?? Date.now();

  const effectiveOnline = isPartnerPresenceFresh(
    Boolean(incoming.isOnline),
    safeLastUpdated,
    Date.now()
  );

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
    activeEmote: sanitizeActivePetEmote(incoming.activeEmote),
    isOnline: effectiveOnline,
    lastUpdated: safeLastUpdated,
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
    Boolean(prev?.isBouncingOnTrampoline) !== Boolean(next?.isBouncingOnTrampoline) ||
    prev?.activeEmote?.id !== next?.activeEmote?.id ||
    prev?.activeEmote?.nonce !== next?.activeEmote?.nonce
  );
}
