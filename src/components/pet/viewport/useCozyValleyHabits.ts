import { useCallback, useEffect, useMemo, useRef } from "react";
import type * as THREE from "three";
import type { WalkCommand } from "../../../features/character/JuroModel";
import { useForagingStore } from "../../../stores/foragingStore";
import { useGameStore } from "../../../stores/gameStore";
import { usePetStore } from "../../../stores/petStore";
import { usePersonalityStore } from "../../../stores/personalityStore";
import { useCaregiverStore } from "../../../stores/caregiverStore";
import { useUIStore } from "../../../stores/uiStore";
import { soundEffects } from "../../../engine/audio/soundEffects";
import { triggerHaptic } from "../../../utils/haptics";
import { JURO_CAMPFIRE_POS } from "../../../engine/world/mapTerrain";
import {
  getActiveForageSpots,
  type ActiveForageSpot,
} from "../../../domain/world/foragingEngine";

interface UseCozyValleyHabitsParams {
  isPaused: boolean;
  isIntroActive: boolean;
  isSittingOnBench: boolean;
  isRaining: boolean;
  isNight: boolean;
  level: number;
  juroWorldPosRef: React.RefObject<THREE.Vector3>;
  setWalkCommand: React.Dispatch<React.SetStateAction<WalkCommand | null>>;
  showDirectSpeech: (text: string, durationMs?: number) => void;
}

const FORAGE_COLLECT_RADIUS = 1.85;
const COZY_REST_INTERVAL_MS = 7000;

function getAtmosphereGreeting(
  atmosphere: "rain" | "night" | "day",
  level: number
): string {
  if (atmosphere === "rain") {
    if (level >= 10) return "Suara hujan di lembah hari ini terasa tenang sekali.";
    if (level >= 5) return "Hujan turun! Rintik airnya terdengar adem di telinga.";
    return "Eh, hujan turun! Suaranya gemericik lucu ya.";
  }
  if (atmosphere === "night") {
    if (level >= 10) return "Malam tiba di lembah. Bintang-bintangnya tampak begitu damai.";
    if (level >= 5) return "Lihat, kunang-kunang mulai menari di langit malam lembah!";
    return "Langitnya jadi gelap berbintang! Kunang-kunangnya lucu.";
  }
  if (level >= 10) return "Cahaya cerah menyapa lembah lagi. Mari nikmati hari dengan santai.";
  if (level >= 5) return "Lembah kembali cerah! Ayo jalan-jalan pelan menyapa warga.";
  return "Langitnya cerah lagi! Juro siap main santai.";
}

export function useCozyValleyHabits({
  isPaused,
  isIntroActive,
  isSittingOnBench,
  isRaining,
  isNight,
  level,
  juroWorldPosRef,
  setWalkCommand,
  showDirectSpeech,
}: UseCozyValleyHabitsParams) {
  const windowId = useForagingStore((s) => s.windowId);
  const collectedSpotIds = useForagingStore((s) => s.collectedSpotIds);
  const pendingSpotRef = useRef<ActiveForageSpot | null>(null);
  const forageWatcherRef = useRef<number | null>(null);
  const walkNonceRef = useRef(0);
  const prevAtmosphereRef = useRef<"rain" | "night" | "day" | null>(null);

  const stopForageWatcher = useCallback(() => {
    if (forageWatcherRef.current !== null) {
      window.clearInterval(forageWatcherRef.current);
      forageWatcherRef.current = null;
    }
  }, []);

  const visibleForageSpots = useMemo(
    () => getActiveForageSpots(windowId, collectedSpotIds),
    [windowId, collectedSpotIds]
  );

  // Periodically refresh foraging window (every 60s)
  useEffect(() => {
    if (isPaused) return;
    useForagingStore.getState().syncWindow();
    const id = window.setInterval(() => {
      useForagingStore.getState().syncWindow();
    }, 60_000);
    return () => window.clearInterval(id);
  }, [isPaused]);

  const completeForagePickup = useCallback(
    (spot: ActiveForageSpot) => {
      const spec = useForagingStore.getState().collectSpot(spot.id);
      if (!spec) return;

      soundEffects.playForageCollect();
      triggerHaptic("success");

      const game = useGameStore.getState();
      if (spec.rewardCoins > 0) game.addCoins(spec.rewardCoins);
      game.addLog(
        "interaction",
        spec.rewardCoins > 0
          ? `Menemukan ${spec.name} di lembah dan memperoleh ${spec.rewardCoins} koin.`
          : `Menemukan ${spec.name} di lembah.`
      );

      const pet = usePetStore.getState();
      if (spec.rewardXp > 0) pet.addXP(spec.rewardXp);
      if (spec.rewardAffection > 0 || spec.rewardHunger > 0) {
        usePetStore.setState((s) => ({
          affection: Math.min(100, s.affection + spec.rewardAffection),
          hunger: Math.min(100, s.hunger + spec.rewardHunger),
        }));
      }

      usePersonalityStore.getState().recordMoment(spec.memoryText, "care");
      const caregiver = useCaregiverStore.getState();
      const statChanges: { coins?: number; affection?: number; hunger?: number } = {};
      if (spec.rewardCoins > 0) statChanges.coins = spec.rewardCoins;
      if (spec.rewardAffection > 0) statChanges.affection = spec.rewardAffection;
      if (spec.rewardHunger > 0) statChanges.hunger = spec.rewardHunger;
      caregiver.recordAction(
        "interaction",
        `Memungut ${spec.name} di lembah.`,
        Object.keys(statChanges).length > 0 ? statChanges : undefined,
        spec.name
      );
      if (caregiver.activeRoomCode) {
        void caregiver.syncCurrentState();
      }
      useUIStore.getState().showToast(`${spec.name} · +${spec.rewardCoins} Koin`, "success");
      showDirectSpeech(spec.juroLine);
    },
    [showDirectSpeech]
  );

  const startForageWatcher = useCallback(() => {
    if (isPaused || isIntroActive || forageWatcherRef.current !== null) return;
    forageWatcherRef.current = window.setInterval(() => {
      const target = pendingSpotRef.current;
      const pos = juroWorldPosRef.current;
      if (!target) {
        stopForageWatcher();
        return;
      }
      if (!pos) return;
      const dist = Math.hypot(pos.x - target.x, pos.z - target.z);
      if (dist <= FORAGE_COLLECT_RADIUS) {
        pendingSpotRef.current = null;
        stopForageWatcher();
        completeForagePickup(target);
      }
    }, 140);
  }, [completeForagePickup, isIntroActive, isPaused, juroWorldPosRef, stopForageWatcher]);

  const handleSelectForageSpot = useCallback(
    (spot: ActiveForageSpot) => {
      soundEffects.playClick();
      const pos = juroWorldPosRef.current;
      if (pos) {
        const dist = Math.hypot(pos.x - spot.x, pos.z - spot.z);
        if (dist <= FORAGE_COLLECT_RADIUS) {
          pendingSpotRef.current = null;
          stopForageWatcher();
          completeForagePickup(spot);
          return;
        }
      }
      pendingSpotRef.current = spot;
      walkNonceRef.current = Math.max(walkNonceRef.current + 1, Date.now());
      setWalkCommand({
        x: spot.x,
        z: spot.z,
        nonce: walkNonceRef.current,
      });
      startForageWatcher();
    },
    [completeForagePickup, juroWorldPosRef, setWalkCommand, startForageWatcher, stopForageWatcher]
  );

  // Manage proximity watcher lifecycle so no idle 140ms interval runs without a pending target
  useEffect(() => {
    if (isPaused || isIntroActive) {
      stopForageWatcher();
      return;
    }
    if (pendingSpotRef.current) {
      startForageWatcher();
    }
    return () => {
      stopForageWatcher();
    };
  }, [isIntroActive, isPaused, startForageWatcher, stopForageWatcher]);

  // Passive Cozy Rest Buff: sitting on hill bench or relaxing beside campfire restores calm energy
  useEffect(() => {
    if (isPaused || isIntroActive) return;
    const id = window.setInterval(() => {
      const pet = usePetStore.getState();
      if (pet.currentState === "sleep") return;

      const pos = juroWorldPosRef.current;
      const nearCampfire = Boolean(
        pos &&
          Math.hypot(pos.x - JURO_CAMPFIRE_POS.x, pos.z - JURO_CAMPFIRE_POS.z) <= 3.4
      );
      if (!isSittingOnBench && !nearCampfire) return;

      if (pet.energy < 100 || pet.affection < 100 || pet.happiness < 100) {
        usePetStore.setState((s) => ({
          energy: Math.min(100, s.energy + 2),
          affection: Math.min(100, s.affection + 1),
          happiness: Math.min(100, s.happiness + 2),
        }));
      }
    }, COZY_REST_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [isIntroActive, isPaused, isSittingOnBench, juroWorldPosRef]);

  // Gentle one-shot Juro greeting when atmosphere transitions (rain / night / clear)
  useEffect(() => {
    const current: "rain" | "night" | "day" = isRaining
      ? "rain"
      : isNight
      ? "night"
      : "day";
    if (prevAtmosphereRef.current === null) {
      prevAtmosphereRef.current = current;
      return;
    }
    if (prevAtmosphereRef.current !== current) {
      prevAtmosphereRef.current = current;
      if (!isPaused && !isIntroActive) {
        showDirectSpeech(getAtmosphereGreeting(current, level));
      }
    }
  }, [isIntroActive, isNight, isPaused, isRaining, level, showDirectSpeech]);

  return {
    visibleForageSpots,
    handleSelectForageSpot,
  };
}
