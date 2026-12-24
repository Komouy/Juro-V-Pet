import { useCallback, useEffect, useRef, useState } from "react";
import type React from "react";
import { usePetStore } from "../../../stores/petStore";
import { useCaregiverStore } from "../../../stores/caregiverStore";
import { soundEffects } from "../../../engine/audio/soundEffects";
import { getCognitiveTier, computePetEmotionalState } from "../../../engine/ai/cognitiveCore";
import { isBedtimeHour } from "../../../utils/timeOfDay";
import { isWaterAt } from "../../../engine/world/mapTerrain";
import { isNightWeather, isRainingWeather, type WeatherMode } from "../../../types/ui";
import { useUIStore } from "../../../stores/uiStore";
import {
  generateJuroMonologue,
  computePetExpression,
  computePetActivity,
  computePetLocation,
  computePetEnvironment,
  getContextualFallbackReply,
  type PetChatContext,
} from "../../../services/geminiService";
import type { BathLiveState } from "../../../features/character/JuroModel";
import type { SpeechInteractionDetail } from "./viewportConstants";

const SPONTANEOUS_INITIAL_MIN_MS = 12_000;
const SPONTANEOUS_INITIAL_RANGE_MS = 6_000;
const SPONTANEOUS_INTERVAL_MIN_MS = 28_000;
const SPONTANEOUS_INTERVAL_RANGE_MS = 17_000;

interface UsePetSpeechParams {
  weather: WeatherMode;
  isDraggingPet: boolean;
  isSittingOnBench: boolean;
  isBouncingOnTrampoline: boolean;
  isDizzyRef: React.RefObject<boolean>;
  bathStateRef: React.RefObject<BathLiveState>;
  isChatOpen: boolean;
  isMenuOpen: boolean;
  isFishingOpen?: boolean;
  onCloseChatAndMenu: () => void;
  onDismissBenchMenu: () => void;
}

/**
 * Manages Juro's retro speech bubble, autonomous spontaneous monologues,
 * and short cute situational interaction reactions.
 */
export function usePetSpeech({
  weather,
  isDraggingPet,
  isSittingOnBench,
  isBouncingOnTrampoline,
  isDizzyRef,
  bathStateRef,
  isChatOpen,
  isMenuOpen,
  isFishingOpen = false,
  onDismissBenchMenu,
}: UsePetSpeechParams) {
  const [speechBubble, setSpeechBubble] = useState<{
    text: string;
    isLoading: boolean;
    visible: boolean;
  }>({
    text: "",
    isLoading: false,
    visible: false,
  });

  const speechTimerRef = useRef<number | null>(null);
  const spontaneousTimerRef = useRef<number | null>(null);
  const isSpeechBusyRef = useRef<boolean>(false);
  const speechRequestSeqRef = useRef<number>(0);
  const isChatOpenRef = useRef<boolean>(isChatOpen);
  const isMenuOpenRef = useRef<boolean>(isMenuOpen);
  const isFishingOpenRef = useRef<boolean>(isFishingOpen);
  const isDraggingPetRef = useRef<boolean>(isDraggingPet);
  const isBubbleVisibleRef = useRef<boolean>(false);
  const lastInteractionSpeechAtRef = useRef<Record<string, number>>({});

  useEffect(() => {
    isChatOpenRef.current = isChatOpen;
  }, [isChatOpen]);

  useEffect(() => {
    isMenuOpenRef.current = isMenuOpen;
  }, [isMenuOpen]);

  useEffect(() => {
    isFishingOpenRef.current = isFishingOpen;
  }, [isFishingOpen]);

  useEffect(() => {
    isDraggingPetRef.current = isDraggingPet;
  }, [isDraggingPet]);

  useEffect(() => {
    isBubbleVisibleRef.current = speechBubble.visible;
  }, [speechBubble.visible]);

  useEffect(() => {
    return () => {
      if (speechTimerRef.current) clearTimeout(speechTimerRef.current);
      if (spontaneousTimerRef.current) clearTimeout(spontaneousTimerRef.current);
    };
  }, []);

  const hideSpeechBubble = useCallback(() => {
    if (speechTimerRef.current) {
      clearTimeout(speechTimerRef.current);
      speechTimerRef.current = null;
    }
    setSpeechBubble((prev) => ({ ...prev, visible: false, isLoading: false }));
  }, []);

  const isSpeechBubbleVisible = speechBubble.visible && !isFishingOpen;

  const getLiveChatContext = useCallback(
    (isSpontaneous = false): PetChatContext => {
      const petState = usePetStore.getState();
      const autoRaining = useUIStore.getState().autoRaining;
      const now = new Date();
      const isNight = isNightWeather(weather, now);
      const isRaining = isRainingWeather(weather, autoRaining);
      const isNightSleepy = isBedtimeHour();
      const isDizzy = isDizzyRef.current;
      const isSleeping = petState.currentState === "sleep";
      const isBathing =
        bathStateRef.current.isScrubbing ||
        bathStateRef.current.isRinsing ||
        bathStateRef.current.soapLevel > 0;
      const isEating = petState.currentState === "eating";
      const isPlaying = petState.currentState === "play";
      const isDragging = isDraggingPet || petState.currentState === "dragging";

      const lastX = petState.lastPosition?.x ?? 0;
      const lastZ = petState.lastPosition?.z ?? 0;
      const inWater = isWaterAt(lastX, lastZ);

      const cognitiveTier = getCognitiveTier(petState.level);
      const emotionalState = computePetEmotionalState(
        {
          hunger: petState.hunger,
          energy: petState.energy,
          cleanliness: petState.cleanliness,
          happiness: petState.happiness,
          affection: petState.affection,
        },
        {
          currentState: petState.currentState,
          isDizzy,
          isSleeping,
          isBathing,
          isEating,
          isPlaying,
          isSittingOnBench,
          isInWater: inWater,
          isRaining,
          isNight,
          isNightSleepy,
          level: petState.level,
        }
      );

      const expression = computePetExpression({
        hunger: petState.hunger,
        energy: petState.energy,
        cleanliness: petState.cleanliness,
        happiness: petState.happiness,
        affection: petState.affection,
        isDizzy,
        isSleeping,
        isNightSleepy,
      });

      const currentActivity = computePetActivity({
        currentState: petState.currentState,
        isSleeping,
        isEating,
        isBathing,
        isPlaying,
        isDragging,
        isDizzy,
        isSittingOnBench,
        isBouncingOnTrampoline,
        isInWater: inWater,
        currentFoodName: petState.currentFoodBeingEaten?.name,
        currentToyName: petState.currentToyBeingPlayed?.name,
      });

      const loc = computePetLocation({
        isSittingOnBench,
        isBouncingOnTrampoline,
        isInWater: inWater,
        isSleeping,
        currentState: petState.currentState,
        position: { x: lastX, z: lastZ },
      });

      const ambient = computePetEnvironment({
        isRaining,
        isNight,
        isNightSleepy,
      });

      return {
        name: petState.name,
        hunger: petState.hunger,
        energy: petState.energy,
        cleanliness: petState.cleanliness,
        happiness: petState.happiness,
        affection: petState.affection,
        currentState: petState.currentState,
        level: petState.level,
        expression,
        currentActivity,
        currentFoodName: petState.currentFoodBeingEaten?.name,
        currentToyName: petState.currentToyBeingPlayed?.name,
        isSleeping,
        isBathing,
        isEating,
        isPlaying,
        isDragging,
        isDizzy,
        isNight,
        isNightSleepy,
        isRaining,
        isSittingOnBench,
        isInWater: inWater,
        isSpontaneous,
        cognitiveTier,
        emotionalState,
        caregiverRelationship: useCaregiverStore.getState().getCaregiverRelationship(),
        locationName: loc.locationName,
        locationDescription: loc.locationDescription,
        ambientDescription: ambient,
      };
    },
    [weather, isDraggingPet, isSittingOnBench, isBouncingOnTrampoline, isDizzyRef, bathStateRef]
  );

  const triggerSpontaneousMonologue = useCallback(async () => {
    if (
      typeof document !== "undefined" &&
      document.hidden
    ) {
      return;
    }
    if (
      isFishingOpenRef.current ||
      isChatOpenRef.current ||
      isMenuOpenRef.current ||
      isDraggingPetRef.current ||
      isBubbleVisibleRef.current ||
      isSpeechBusyRef.current
    ) {
      return;
    }

    const reqId = ++speechRequestSeqRef.current;
    isSpeechBusyRef.current = true;

    const context = getLiveChatContext(true);
    const promptInstruction =
      "Gumamkan satu celetukan lucu, polos, dan pendek sesuai suasana dan aktivitasmu sekarang.";

    try {
      const reply = await generateJuroMonologue(context, promptInstruction);
      if (
        speechRequestSeqRef.current !== reqId ||
        isFishingOpenRef.current ||
        isChatOpenRef.current
      ) {
        return;
      }

      setSpeechBubble({ text: reply, isLoading: false, visible: true });
      soundEffects.playPop();

      if (speechTimerRef.current) clearTimeout(speechTimerRef.current);
      speechTimerRef.current = window.setTimeout(() => {
        setSpeechBubble((prev) => ({ ...prev, visible: false }));
      }, 7500);
    } catch {
      if (speechRequestSeqRef.current !== reqId) return;
      const fallback = getContextualFallbackReply(context, promptInstruction);
      setSpeechBubble({ text: fallback, isLoading: false, visible: true });
      if (speechTimerRef.current) clearTimeout(speechTimerRef.current);
      speechTimerRef.current = window.setTimeout(() => {
        setSpeechBubble((prev) => ({ ...prev, visible: false }));
      }, 6000);
    } finally {
      if (speechRequestSeqRef.current === reqId) {
        isSpeechBusyRef.current = false;
      }
    }
  }, [getLiveChatContext]);

  // Autonomous spontaneous monologue scheduler (pauses automatically when tab is hidden)
  useEffect(() => {
    let cancelled = false;

    const scheduleNext = (isFirst: boolean) => {
      if (cancelled) return;
      const delay = isFirst
        ? SPONTANEOUS_INITIAL_MIN_MS + Math.floor(Math.random() * SPONTANEOUS_INITIAL_RANGE_MS)
        : SPONTANEOUS_INTERVAL_MIN_MS + Math.floor(Math.random() * SPONTANEOUS_INTERVAL_RANGE_MS);

      spontaneousTimerRef.current = window.setTimeout(async () => {
        await triggerSpontaneousMonologue();
        scheduleNext(false);
      }, delay);
    };

    scheduleNext(true);
    return () => {
      cancelled = true;
      if (spontaneousTimerRef.current) {
        clearTimeout(spontaneousTimerRef.current);
        spontaneousTimerRef.current = null;
      }
    };
  }, [triggerSpontaneousMonologue]);

  const triggerInteractionSpeech = useCallback(
    async (
      interaction: "feed" | "play" | "bath_scrub" | "bath_rinse" | "pet",
      detail?: SpeechInteractionDetail
    ) => {
      onDismissBenchMenu();
      if (isFishingOpen || isSpeechBusyRef.current || speechBubble.isLoading || isChatOpenRef.current) return;

      const now = Date.now();
      const lastTrigger = lastInteractionSpeechAtRef.current[interaction] ?? 0;
      const cooldownMs =
        interaction === "feed" || interaction === "play" || interaction === "bath_rinse"
          ? 3500
          : 9000;
      if (now - lastTrigger < cooldownMs) return;
      lastInteractionSpeechAtRef.current[interaction] = now;

      const reqId = ++speechRequestSeqRef.current;
      isSpeechBusyRef.current = true;
      const baseContext = getLiveChatContext(true);
      const context: PetChatContext = {
        ...baseContext,
        isEating: interaction === "feed",
        isPlaying: interaction === "play",
        isBathing: interaction === "bath_scrub" || interaction === "bath_rinse",
        isPetting: interaction === "pet",
        currentFoodName: detail?.food?.name ?? baseContext.currentFoodName,
        currentToyName: detail?.toy?.name ?? baseContext.currentToyName,
        interactionType: interaction,
      };

      const promptInstruction =
        interaction === "feed"
          ? `Kamu baru makan ${detail?.food?.name || "makanan"}. Gumamkan reaksi lucu karena enak dan kenyang (1 kalimat pendek, tanpa emoji).`
          : interaction === "play"
          ? `Kamu baru main ${detail?.toy?.name || "mainan"}. Gumamkan reaksi ceria dan lucu (1 kalimat pendek, tanpa emoji).`
          : interaction === "bath_scrub"
          ? "Tubuh jeli kamu sedang disabuni busa wangi. Gumamkan reaksi geli dan lucu (1 kalimat pendek, tanpa emoji)."
          : interaction === "bath_rinse"
          ? "Tubuh jeli kamu baru dibilas air sejuk. Gumamkan reaksi segar dan bersih (1 kalimat pendek, tanpa emoji)."
          : "Pengasuh baru mengelusmu lembut. Gumamkan reaksi manja dan lucu (1 kalimat pendek, tanpa emoji).";

      try {
        const reply = await generateJuroMonologue(context, promptInstruction);
        if (speechRequestSeqRef.current !== reqId) return;

        setSpeechBubble({ text: reply, isLoading: false, visible: true });
        soundEffects.playPop();

        if (speechTimerRef.current) clearTimeout(speechTimerRef.current);
        speechTimerRef.current = window.setTimeout(() => {
          setSpeechBubble((prev) => ({ ...prev, visible: false }));
        }, 7500);
      } catch {
        if (speechRequestSeqRef.current !== reqId) return;
        const fallback = getContextualFallbackReply(context, promptInstruction);
        setSpeechBubble({ text: fallback, isLoading: false, visible: true });
        if (speechTimerRef.current) clearTimeout(speechTimerRef.current);
        speechTimerRef.current = window.setTimeout(() => {
          setSpeechBubble((prev) => ({ ...prev, visible: false }));
        }, 6000);
      } finally {
        if (speechRequestSeqRef.current === reqId) {
          isSpeechBusyRef.current = false;
        }
      }
    },
    [isFishingOpen, speechBubble.isLoading, getLiveChatContext, onDismissBenchMenu]
  );

  // Dismiss speech bubble when tapping outside
  useEffect(() => {
    if (!speechBubble.visible) return;
    const onWindowPointer = (e: Event) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest?.('[data-speech-bubble="true"]')) return;
      hideSpeechBubble();
    };
    const timer = setTimeout(() => {
      window.addEventListener("pointerdown", onWindowPointer);
    }, 120);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pointerdown", onWindowPointer);
    };
  }, [speechBubble.visible, hideSpeechBubble]);

  return {
    speechBubble: {
      ...speechBubble,
      visible: isSpeechBubbleVisible,
    },
    hideSpeechBubble,
    triggerInteractionSpeech,
  };
}
