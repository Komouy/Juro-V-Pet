import type React from "react";
import * as THREE from "three";
import type { BehaviorStateMachine } from "../../engine/behavior/BehaviorStateMachine";
import type { SpringOscillator3D } from "../../engine/physics/SpringOscillator";
import type { PetAttributes, PetBehaviorState, ToyItem } from "../../types/pet";
import { soundEffects } from "../../engine/audio/soundEffects";
import { isBedtimeHour } from "../../utils/timeOfDay";
import { usePersonalityStore } from "../../stores/personalityStore";
import { usePetStore } from "../../stores/petStore";
import {
  computeJuroMotionProfile,
  evaluatePersonalityState,
} from "../../domain/cognition/personalityEngine";
import { isStatAtOneBar } from "../../domain/pet/circadianSchedule";
import type { EmoteId } from "../../data/emoteCatalog";
import { shouldShowRainLeaf } from "./juroHelpers";
import { FISHING_BOBBER_BASE_Y } from "./JuroFishingRod";
import {
  SOAP_BUBBLES_DATA,
  WATER_DROPS_DATA,
  Z_OFFSETS,
  dampExp,
  type BathLiveState,
  type FetchBallState,
  type JuroVisualRefs,
} from "./juroTypes";

const _bathDummy = new THREE.Object3D();
const _targetCheekColor = new THREE.Color();

export interface BlinkRuntimeState {
  timer: number;
  nextBlink: number;
  isBlinking: boolean;
  doubleBlinkPending?: boolean;
  duration?: number;
}

interface ExpressionParams {
  t: number;
  delta: number;
  isPartner?: boolean;
  pointer: { x: number; y: number };
  currentState: PetBehaviorState;
  level: number;
  activeHat: string;
  isRaining: boolean;
  isNightSleepy?: boolean;
  isBlowingBubbles: boolean;
  isDraggingFood: boolean;
  isCurrentlyEating: boolean;
  motionScale: number;
  liveAttributes: PetAttributes;
  liveBath: BathLiveState | undefined;
  currentToyBeingPlayed: ToyItem | null;
  fsm: BehaviorStateMachine;
  spring: SpringOscillator3D;
  refs: JuroVisualRefs;
  blinkState: React.RefObject<BlinkRuntimeState>;
  currentLookRef: React.RefObject<{ x: number; y: number }>;
  eatingTimer: React.RefObject<number>;
  fetchBallRef: React.RefObject<FetchBallState>;
  dizzyRef: React.RefObject<{ buildup: number; timer: number; lastSoundAt: number; dragAge: number }>;
  isDizzyRef?: React.RefObject<boolean>;
  dirtyShakeTimer: React.RefObject<{ nextShake: number; timer: number }>;
  isFishingOnPier?: boolean;
  isBouncingOnTrampoline?: boolean;
  isSittingOnBench?: boolean;
  isSwimming?: boolean;
  isSwimmingMoving?: boolean;
  activeEmoteId?: EmoteId | null;
}

/**
 * Updates Juro's eyes, mouths, cheeks, emotional particles, headwear accessories,
 * soap foam bubbles, and cascading water rinse droplets each frame.
 */
export function updateJuroExpressionsAndParticles(params: ExpressionParams): void {
  const {
    t,
    delta,
    isPartner = false,
    pointer,
    currentState,
    level: _level,
    activeHat,
    isRaining,
    isNightSleepy: isNightSleepyParam,
    isBlowingBubbles,
    isDraggingFood,
    isCurrentlyEating,
    motionScale,
    liveAttributes,
    liveBath,
    currentToyBeingPlayed,
    fsm,
    spring,
    refs,
    blinkState,
    currentLookRef,
    eatingTimer,
    fetchBallRef,
    dizzyRef,
    isDizzyRef,
    dirtyShakeTimer,
    isFishingOnPier = false,
    isBouncingOnTrampoline = false,
    isSittingOnBench = false,
    isSwimming = false,
    isSwimmingMoving = false,
    activeEmoteId = null,
  } = params;

  const sleepBreath = Math.sin(t * 1.5);
  const isEating = currentState === "eating";
  const isPlayingToy = currentState === "play" && Boolean(currentToyBeingPlayed);
  const isDirty = isStatAtOneBar(liveAttributes.cleanliness);
  const _ignoreNightSleepy = isNightSleepyParam ?? isBedtimeHour();
  void _ignoreNightSleepy;

  type NeedExpression = "tired" | "angry" | "hungry" | "dirty" | "bored" | "normal";
  const butterflyActiveUntil = usePersonalityStore.getState().butterflyActiveUntil;
  const isButterflyActive = butterflyActiveUntil > 0 && Date.now() < butterflyActiveUntil;
  const personalityEval = evaluatePersonalityState(liveAttributes, {
    butterflyActive: isButterflyActive,
    isSleeping: currentState === "sleep",
    isDizzy: currentState !== "sleep" && dizzyRef.current.timer > 0,
  });
  const motionProfile = computeJuroMotionProfile(liveAttributes, {
    butterflyActive: isButterflyActive,
    isSleeping: currentState === "sleep",
    isDizzy: currentState !== "sleep" && dizzyRef.current.timer > 0,
    isCuriousState: currentState === "curious",
  });

  let expression: NeedExpression = "normal";
  if (personalityEval.mood === "angry") {
    expression = "angry";
  } else if (personalityEval.mood === "hungry") {
    expression = "hungry";
  } else if (personalityEval.mood === "dirty") {
    expression = "dirty";
  } else if (personalityEval.mood === "sleepy") {
    expression = "tired";
  } else if (personalityEval.mood === "bored") {
    expression = "bored";
  }

  // Natural mood-adapted blinking with occasional cute double-blink
  const blinkDur = blinkState.current.duration ?? motionProfile.blinkDuration;
  blinkState.current.timer += delta;
  if (blinkState.current.timer > blinkState.current.nextBlink) {
    if (!blinkState.current.isBlinking) {
      blinkState.current.isBlinking = true;
      blinkState.current.duration = motionProfile.blinkDuration;
    }
    const activeDur = blinkState.current.duration ?? blinkDur;
    if (blinkState.current.timer > blinkState.current.nextBlink + activeDur) {
      blinkState.current.isBlinking = false;
      blinkState.current.timer = 0;
      if (blinkState.current.doubleBlinkPending) {
        blinkState.current.doubleBlinkPending = false;
        blinkState.current.nextBlink = 0.14;
      } else {
        const allowDouble =
          expression === "normal" || personalityEval.mood === "happy" || personalityEval.mood === "butterfly_joy";
        blinkState.current.doubleBlinkPending = allowDouble && Math.random() < 0.22;
        blinkState.current.nextBlink =
          motionProfile.blinkIntervalMin + Math.random() * motionProfile.blinkIntervalRange;
      }
    }
  }

  let naturalBlink = 1;
  if (blinkState.current.isBlinking) {
    const activeDur = blinkState.current.duration ?? motionProfile.blinkDuration;
    const bProgress = (blinkState.current.timer - blinkState.current.nextBlink) / Math.max(0.06, activeDur);
    const bClamped = THREE.MathUtils.clamp(bProgress, 0, 1);
    // Asymmetric eyelid curve: brisk close, soft elastic reopen
    const eased = bClamped < 0.4 ? bClamped / 0.4 : 1 - (bClamped - 0.4) / 0.6;
    naturalBlink = 1 - Math.sin(eased * Math.PI * 0.5) * 0.9;
  }

  const soapLevelNow = liveBath?.soapLevel ?? 0;
  const isScrubbingNow = liveBath?.isScrubbing ?? false;
  const isRinsingNow = liveBath?.isRinsing ?? false;

  const isSleeping = currentState === "sleep";
  const isDizzy = !isSleeping && dizzyRef.current.timer > 0;
  const nowAnimMs = Date.now();
  const petStoreSnap = usePetStore.getState();
  const isSugarRushActive = !isSleeping && !isDizzy && petStoreSnap.sugarRushUntil > nowAnimMs;
  const isJunkBloatActive = !isSleeping && !isDizzy && petStoreSnap.junkBloatUntil > nowAnimMs;
  if (isDizzyRef) {
    isDizzyRef.current = isDizzy;
  }
  const dizzyFade = isDizzy ? Math.min(1, dizzyRef.current.timer / 0.65) : 0;
  const isChewing = isEating && eatingTimer.current > 0.7 && eatingTimer.current < 2.6;
  const isBathSquint = isScrubbingNow || isRinsingNow;
  const isChasingBall =
    isPlayingToy &&
    currentToyBeingPlayed?.id === "bounce-ball" &&
    (fetchBallRef.current.stage === "throwing" ||
      fetchBallRef.current.stage === "bouncing" ||
      fetchBallRef.current.stage === "ground");
  const isPlayingBubbles = isPlayingToy && currentToyBeingPlayed?.id === "bubble-blower";
  const isPlayingPlushDuck = isPlayingToy && currentToyBeingPlayed?.id === "plush-duck";
  const isPlayingSkateboard = isPlayingToy && currentToyBeingPlayed?.id === "mini-skateboard";
  const isPlayingSpinTop = isPlayingToy && currentToyBeingPlayed?.id === "spin-top";
  const emoteId = !isSleeping && !isDizzy && !isEating ? activeEmoteId : null;
  const isEmoteHappyEyes =
    emoteId === "cheer" || emoteId === "pair-highfive" || emoteId === "pair-hug";
  const isEmoteShy = emoteId === "shy";
  const isEmoteSurprised = emoteId === "surprised";
  const isEmoteGrumpy = emoteId === "grumpy";

  const isInteractingHappy = isPlayingToy && !isChasingBall && !isPlayingBubbles && !isPlayingSkateboard;
  const isHappyFace =
    !isSleeping &&
    !isDizzy &&
    (isEmoteHappyEyes ||
      (!emoteId &&
        (isButterflyActive ||
          isInteractingHappy ||
          (currentState === "happy" && expression === "normal"))));

  const blinkScaleY = isRinsingNow
    ? 0.16
    : isScrubbingNow
    ? 0.26
    : isChewing
    ? 0.22
    : naturalBlink;

  // Awake eyes + gaze tracking
  if (refs.leftEyeRef.current && refs.rightEyeRef.current) {
    const showNormalEyes = !isSleeping && !isDizzy && !isHappyFace;
    refs.leftEyeRef.current.visible = showNormalEyes;
    refs.rightEyeRef.current.visible = showNormalEyes;

    if (showNormalEyes) {
      let targetLookX = pointer.x * 0.08;
      let targetLookY = pointer.y * 0.06;

      if (isChasingBall) {
        const fb = fetchBallRef.current;
        const dx = fb.ballX - spring.position.x;
        const dz = fb.ballZ - spring.position.z;
        const distXZ = Math.hypot(dx, dz) || 1;
        targetLookX = (dx / distXZ) * 0.06;
        targetLookY = (fb.ballY - spring.position.y) * 0.05;
      } else if (isPlayingBubbles) {
        targetLookX = Math.sin(t * 3) * 0.04;
        targetLookY = 0.068;
      } else if (isBlowingBubbles) {
        targetLookX = pointer.x * 0.08;
        targetLookY = pointer.y * 0.06 + 0.04;
      } else if (isDraggingFood) {
        targetLookX = pointer.x * 0.08;
        targetLookY = pointer.y * 0.06 + 0.045;
      } else if (isFishingOnPier) {
        targetLookX = 0.015;
        targetLookY = -0.032;
      } else if (isEating) {
        targetLookX = 0;
        targetLookY = -0.05;
      } else if (expression === "tired") {
        targetLookX = 0;
        targetLookY = -0.025;
      } else if (currentState === "curious") {
        targetLookX = fsm.lookTarget.x * 0.08;
        targetLookY = fsm.lookTarget.y * 0.06;
      }

      targetLookX = THREE.MathUtils.clamp(targetLookX, -0.075, 0.075);
      targetLookY = THREE.MathUtils.clamp(targetLookY, -0.045, 0.075);

      currentLookRef.current.x = dampExp(currentLookRef.current.x, targetLookX, 16.0, delta);
      currentLookRef.current.y = dampExp(currentLookRef.current.y, targetLookY, 16.0, delta);

      const lookX = currentLookRef.current.x;
      const lookY = currentLookRef.current.y;

      refs.leftEyeRef.current.position.x = -0.39 + lookX;
      refs.leftEyeRef.current.position.y = 0.01 + lookY;
      refs.rightEyeRef.current.position.x = 0.39 + lookX;
      refs.rightEyeRef.current.position.y = 0.01 + lookY;

      let targetEyeX = 1.02;
      let targetEyeY = 1.08;
      let targetEyeZ = 0.56;
      let targetEyeRotZ = -0.02;
      let targetCatchScale = 1.0;

      if (isEmoteSurprised) {
        targetEyeX = 1.2;
        targetEyeY = 1.34 + Math.sin(t * 14) * 0.03;
        targetEyeZ = 0.6;
        targetEyeRotZ = 0;
        targetCatchScale = 1.45;
      } else if (isEmoteGrumpy) {
        targetEyeX = 1.16;
        targetEyeY = 0.56 + Math.sin(t * 7) * 0.02;
        targetEyeZ = 0.52;
        targetEyeRotZ = 0.36;
        targetCatchScale = 0.62;
      } else if (isEmoteShy) {
        targetEyeX = 1.08;
        targetEyeY = 0.82 + Math.sin(t * 3.8) * 0.025;
        targetEyeZ = 0.56;
        targetEyeRotZ = -0.18;
        targetCatchScale = 1.28 + Math.sin(t * 5) * 0.06;
      } else if (expression === "tired") {
        // Gentle drowsy droop pulsing slowly with breathing
        const drowsyDip = Math.sin(t * 1.4) * 0.04;
        targetEyeX = 1.06;
        targetEyeY = 0.38 + drowsyDip;
        targetEyeZ = 0.50;
        targetEyeRotZ = -0.05;
        targetCatchScale = 0.72;
      } else if (expression === "angry") {
        targetEyeX = 1.12;
        targetEyeY = 0.65;
        targetEyeZ = 0.52;
        targetEyeRotZ = 0.30;
        targetCatchScale = 0.68;
      } else if (expression === "hungry") {
        // Gentle pleading puppy eyes with soft living gleam
        targetEyeX = 1.08;
        targetEyeY = 0.98 + Math.sin(t * 2.6) * 0.025;
        targetEyeZ = 0.56;
        targetEyeRotZ = -0.14;
        targetCatchScale = 1.2 + Math.sin(t * 3.2) * 0.06;
      } else if (expression === "dirty") {
        targetEyeX = 1.04;
        targetEyeY = 0.68;
        targetEyeZ = 0.52;
        targetEyeRotZ = -0.22;
        targetCatchScale = 0.82;
      } else if (expression === "bored") {
        targetEyeX = 1.12;
        targetEyeY = 0.44;
        targetEyeZ = 0.52;
        targetEyeRotZ = 0;
        targetCatchScale = 0.78;
      } else if (isDraggingFood || isSugarRushActive || isPlayingSkateboard) {
        // Excited wide sparkling eyes during sugar rush, skateboarding, or dragged food
        targetEyeX = 1.1;
        targetEyeY = 1.16;
        targetEyeZ = 0.58;
        targetEyeRotZ = -0.03;
        targetCatchScale = isSugarRushActive ? 1.32 + Math.sin(t * 14) * 0.08 : 1.24;
      } else if (currentState === "curious") {
        targetEyeX = 1.05;
        targetEyeY = 1.12;
        targetEyeZ = 0.56;
        targetEyeRotZ = -0.03;
        targetCatchScale = 1.1;
      }

      // Smoothly damp expression eye shape on userData (zero allocation) so mood
      // transitions flow organically while crisp blinking remains responsive
      const eyeUd = refs.leftEyeRef.current.userData;
      const smoothX = dampExp(typeof eyeUd.exprX === "number" ? eyeUd.exprX : targetEyeX, targetEyeX, 11.0, delta);
      const smoothY = dampExp(typeof eyeUd.exprY === "number" ? eyeUd.exprY : targetEyeY, targetEyeY, 11.0, delta);
      const smoothZ = dampExp(typeof eyeUd.exprZ === "number" ? eyeUd.exprZ : targetEyeZ, targetEyeZ, 11.0, delta);
      const smoothRotZ = dampExp(
        typeof eyeUd.exprRotZ === "number" ? eyeUd.exprRotZ : targetEyeRotZ,
        targetEyeRotZ,
        12.0,
        delta
      );
      const smoothCatch = dampExp(
        typeof eyeUd.catchScale === "number" ? eyeUd.catchScale : targetCatchScale,
        targetCatchScale,
        10.0,
        delta
      );
      eyeUd.exprX = smoothX;
      eyeUd.exprY = smoothY;
      eyeUd.exprZ = smoothZ;
      eyeUd.exprRotZ = smoothRotZ;
      eyeUd.catchScale = smoothCatch;

      refs.leftEyeRef.current.scale.set(smoothX, smoothY * blinkScaleY, smoothZ);
      refs.rightEyeRef.current.scale.set(smoothX, smoothY * blinkScaleY, smoothZ);
      refs.leftEyeRef.current.rotation.z = smoothRotZ;
      refs.rightEyeRef.current.rotation.z = -smoothRotZ;

      if (refs.leftCatchlightRef.current && refs.rightCatchlightRef.current) {
        refs.leftCatchlightRef.current.scale.setScalar(smoothCatch);
        refs.rightCatchlightRef.current.scale.setScalar(smoothCatch);
        // Subtle gaze parallax on eye catchlights for livelier focus
        refs.leftCatchlightRef.current.position.set(0.032 + lookX * 0.22, 0.04 + lookY * 0.22, 0.062);
        refs.rightCatchlightRef.current.position.set(0.032 + lookX * 0.22, 0.04 + lookY * 0.22, 0.062);
      }
    }
  }

  if (refs.dizzyEyesGroupRef.current) {
    refs.dizzyEyesGroupRef.current.visible = isDizzy;
    if (isDizzy) {
      if (refs.dizzyLeftEyeRef.current) refs.dizzyLeftEyeRef.current.rotation.z = t * 9.5;
      if (refs.dizzyRightEyeRef.current) refs.dizzyRightEyeRef.current.rotation.z = -t * 9.5;
    }
  }

  const showCatchlights =
    !isSleeping &&
    !isDizzy &&
    !isChewing &&
    !isBathSquint &&
    !isHappyFace &&
    expression !== "bored" &&
    expression !== "tired";

  if (refs.leftCatchlightRef.current && refs.rightCatchlightRef.current) {
    refs.leftCatchlightRef.current.visible = showCatchlights;
    refs.rightCatchlightRef.current.visible = showCatchlights;
  }
  if (refs.leftSubCatchlightRef.current && refs.rightSubCatchlightRef.current) {
    refs.leftSubCatchlightRef.current.visible = showCatchlights;
    refs.rightSubCatchlightRef.current.visible = showCatchlights;
  }

  if (refs.sleepEyesRef.current) {
    refs.sleepEyesRef.current.visible = isSleeping;
    if (isSleeping) {
      refs.sleepEyesRef.current.position.y = 0.01 - sleepBreath * 0.012;
    }
  }

  if (refs.petEyesRef.current) {
    const showPetEyes = !isSleeping && !isDizzy && isHappyFace;
    refs.petEyesRef.current.visible = showPetEyes;
    if (showPetEyes) {
      refs.petEyesRef.current.scale.set(1.12, 1.0, 1);
      refs.petEyesRef.current.position.y = 0.02 + Math.sin(t * 16) * 0.008;
    }
  }

  // Mouths (aligned consistently at y = -0.06, z = 1.078)
  const isTiredMouth =
    !isSleeping && !isDizzy && !isEating && !isHappyFace && !emoteId && expression === "tired";
  const isHungryMouth =
    !isSleeping &&
    !isDizzy &&
    !isEating &&
    !isHappyFace &&
    (isEmoteSurprised || (!emoteId && expression === "hungry"));
  const isPoutMouth =
    !isSleeping &&
    !isDizzy &&
    !isEating &&
    !isHappyFace &&
    (isEmoteGrumpy || (!emoteId && (expression === "angry" || expression === "dirty")));
  const isBoredMouth =
    !isSleeping && !isDizzy && !isEating && !isHappyFace && !emoteId && expression === "bored";
  const isDefaultMouth =
    !isSleeping && !isDizzy && !isHungryMouth && !isPoutMouth && !isBoredMouth && !isTiredMouth;

  if (refs.mouthGroupRef.current) {
    refs.mouthGroupRef.current.visible = isDefaultMouth;
    if (isDefaultMouth) {
      if (isEating) {
        const eatT = eatingTimer.current;
        if (eatT < 0.7) {
          refs.mouthGroupRef.current.scale.set(1.25, 1.4, 1);
        } else if (eatT < 2.5) {
          const chew = 0.35 + Math.abs(Math.sin(t * 16)) * 0.75;
          refs.mouthGroupRef.current.scale.set(1.1, chew, 1);
        } else {
          refs.mouthGroupRef.current.scale.set(1.2, 1.15, 1);
        }
        refs.mouthGroupRef.current.position.set(0, -0.06, 1.078);
      } else if (isDraggingFood) {
        refs.mouthGroupRef.current.scale.set(1.22, 1.35, 1);
        refs.mouthGroupRef.current.position.set(0, -0.065, 1.078);
      } else if (isEmoteShy) {
        refs.mouthGroupRef.current.scale.set(0.72, 0.78, 1);
        refs.mouthGroupRef.current.position.set(0, -0.055, 1.078);
      } else if (isHappyFace || isBlowingBubbles || isPlayingBubbles) {
        const happyWide = emoteId === "pair-highfive" ? 1.26 : 1.18;
        refs.mouthGroupRef.current.scale.set(happyWide + Math.sin(t * 8) * 0.08, 1.18, 1);
        refs.mouthGroupRef.current.position.set(0, -0.06, 1.078);
      } else {
        refs.mouthGroupRef.current.scale.set(1, 1, 1);
        refs.mouthGroupRef.current.position.set(0, -0.06, 1.078);
      }
    }
  }

  if (refs.sleepyMouthGroupRef.current) {
    refs.sleepyMouthGroupRef.current.visible = isTiredMouth;
    if (isTiredMouth) {
      const yawnCycle = (t * 0.75) % 8;
      if (yawnCycle < 1.4) {
        const yawnPhase = Math.sin((yawnCycle / 1.4) * Math.PI);
        refs.sleepyMouthGroupRef.current.scale.set(1.0 + yawnPhase * 0.35, 1.0 + yawnPhase * 1.4, 1);
        refs.sleepyMouthGroupRef.current.position.set(0, -0.06 - yawnPhase * 0.008, 1.078);
      } else {
        refs.sleepyMouthGroupRef.current.scale.set(1, 1, 1);
        refs.sleepyMouthGroupRef.current.position.set(0, -0.06, 1.078);
      }
    }
  }

  if (refs.hungryMouthGroupRef.current) {
    refs.hungryMouthGroupRef.current.visible = isHungryMouth;
    if (isHungryMouth) {
      if (isEmoteSurprised) {
        const gasp = Math.sin(t * 9) * 0.06;
        refs.hungryMouthGroupRef.current.scale.set(1.18 + gasp, 1.28 + gasp, 1);
        refs.hungryMouthGroupRef.current.position.set(0, -0.068, 1.078);
      } else {
        // Gentle slow pleading breath instead of jittering scale
        const breath = Math.sin(t * 2.6);
        refs.hungryMouthGroupRef.current.scale.set(1 - breath * 0.02, 1 + breath * 0.05, 1);
        refs.hungryMouthGroupRef.current.position.set(0, -0.06, 1.078);
      }
    }
  }

  if (refs.poutMouthGroupRef.current) {
    refs.poutMouthGroupRef.current.visible = isPoutMouth;
    if (isPoutMouth) {
      const huff =
        isEmoteGrumpy || expression === "angry"
          ? 1.08 + Math.sin(t * 7.5) * 0.07
          : 1;
      refs.poutMouthGroupRef.current.scale.set(huff, isEmoteGrumpy ? 1.12 : 1, 1);
      refs.poutMouthGroupRef.current.position.set(0, -0.06, 1.078);
    }
  }

  if (refs.flatMouthGroupRef.current) {
    refs.flatMouthGroupRef.current.visible = isBoredMouth;
    if (isBoredMouth) {
      refs.flatMouthGroupRef.current.scale.set(1, 1, 1);
      refs.flatMouthGroupRef.current.position.set(0, -0.06, 1.078);
    }
  }

  // Cheeks & Overlays (smoothly interpolated rosy dumpling blush)
  const isAngry = !isSleeping && (isEmoteGrumpy || (!emoteId && expression === "angry"));
  const isDeepBlush = !isSleeping && (isEmoteShy || emoteId === "pair-hug");
  const cheekHex = isAngry
    ? 0xef4444
    : isDeepBlush
    ? 0xf472b6
    : isHappyFace || isBlowingBubbles || isPlayingBubbles
    ? 0xf48fa6
    : 0xf7a8b8;
  const cheekOpacity = isEmoteSurprised
    ? 0.22
    : isAngry
    ? 0.74
    : isDeepBlush
    ? 0.84
    : isHappyFace
    ? 0.62
    : 0.44;
  _targetCheekColor.setHex(cheekHex);
  const colorAlpha = 1 - Math.exp(-8.0 * Math.max(0, delta));
  if (refs.leftCheekMatRef.current) {
    refs.leftCheekMatRef.current.color.lerp(_targetCheekColor, colorAlpha);
    refs.leftCheekMatRef.current.opacity = dampExp(
      refs.leftCheekMatRef.current.opacity,
      cheekOpacity,
      8.0,
      delta
    );
  }
  if (refs.rightCheekMatRef.current) {
    refs.rightCheekMatRef.current.color.lerp(_targetCheekColor, colorAlpha);
    refs.rightCheekMatRef.current.opacity = dampExp(
      refs.rightCheekMatRef.current.opacity,
      cheekOpacity,
      8.0,
      delta
    );
  }
  if (refs.leftCheekGroupRef.current && refs.rightCheekGroupRef.current) {
    const targetCheekScale = isDeepBlush
      ? 1.32 + Math.sin(t * 4.5) * 0.04
      : isAngry
      ? 1.28
      : isHappyFace
      ? 1.12
      : 1.0;
    const nextCheekScale = dampExp(refs.leftCheekGroupRef.current.scale.x, targetCheekScale, 10.0, delta);
    refs.leftCheekGroupRef.current.scale.setScalar(nextCheekScale);
    refs.rightCheekGroupRef.current.scale.setScalar(nextCheekScale);
  }

  // Procedural 3D Dumpling Arms Animation (gives every state & mood natural expressive gestures)
  if (refs.leftArmRef?.current && refs.rightArmRef?.current) {
    let lx = -1.08;
    let ly = -0.18;
    let lz = 0.08;
    let rx = 1.08;
    let ry = -0.18;
    let rz = 0.08;
    let armScaleY = 0.98;

    if (isSleeping) {
      ly = -0.26 + sleepBreath * 0.018 * motionScale;
      ry = -0.26 + sleepBreath * 0.018 * motionScale;
      lz = 0.14;
      rz = 0.14;
    } else if (isDizzy) {
      const flail = Math.sin(t * 14) * 0.12 * motionScale;
      lx = -1.14;
      rx = 1.14;
      ly = -0.06 + flail;
      ry = -0.06 - flail;
      lz = 0.16;
      rz = 0.16;
    } else if (isEating) {
      const nibble = Math.sin(t * 16) * 0.055 * motionScale;
      lx = -0.86;
      rx = 0.86;
      ly = -0.14 + nibble;
      ry = -0.14 - nibble * 0.5;
      lz = 0.44;
      rz = 0.44;
    } else if (isScrubbingNow || isRinsingNow) {
      const wiggle = Math.sin(t * 22) * 0.08 * motionScale;
      lx = -1.11;
      rx = 1.11;
      ly = -0.10 + wiggle;
      ry = -0.10 - wiggle;
      lz = 0.16;
      rz = 0.16;
    } else if (isSwimming) {
      // Adorable alternating paddle stroke when swimming, or gentle treading water when resting in river
      const strokeSpeed = isSwimmingMoving ? 8.6 : 4.2;
      const lStroke = Math.sin(t * strokeSpeed) * motionScale;
      const rStroke = Math.sin(t * strokeSpeed + Math.PI) * motionScale;
      const sweepZ = isSwimmingMoving ? 0.24 : 0.11;
      const sweepY = isSwimmingMoving ? 0.10 : 0.05;
      lx = -1.16 - Math.abs(lStroke) * 0.06;
      rx = 1.16 + Math.abs(rStroke) * 0.06;
      ly = -0.10 + lStroke * sweepY;
      ry = -0.10 + rStroke * sweepY;
      lz = 0.20 + lStroke * sweepZ;
      rz = 0.20 + rStroke * sweepZ;
      armScaleY = 1.04;
    } else if (isFishingOnPier) {
      lx = -1.06;
      ly = -0.20 + Math.sin(t * 2.2) * 0.012 * motionScale;
      lz = 0.10;
      rx = 0.96;
      ry = -0.11 + Math.sin(t * 2.2) * 0.02 * motionScale;
      rz = 0.34;
    } else if (isPlayingPlushDuck) {
      // Cozy forward hugging arms wrapped around the plush duck
      const hugPulse = Math.sin(t * 5.2) * 0.035 * motionScale;
      lx = -0.82;
      rx = 0.82;
      ly = -0.14 + hugPulse;
      ry = -0.14 + hugPulse;
      lz = 0.46;
      rz = 0.46;
    } else if (isPlayingSkateboard) {
      // Arms stretched wide to the sides for skater balance
      const bal = Math.sin(t * 3.4) * 0.12 * motionScale;
      lx = -1.24;
      rx = 1.24;
      ly = -0.06 + bal;
      ry = -0.06 - bal;
      lz = 0.12;
      rz = 0.12;
      armScaleY = 1.04;
    } else if (isBouncingOnTrampoline || isHappyFace || isBlowingBubbles || isPlayingBubbles || isPlayingSpinTop || isSugarRushActive) {
      const flapSpeed = isSugarRushActive ? 18.0 : 13.5;
      const flap = Math.sin(t * flapSpeed) * 0.13 * motionScale;
      const spread = Math.abs(Math.sin(t * flapSpeed)) * 0.045 * motionScale;
      lx = -1.10 - spread;
      rx = 1.10 + spread;
      ly = -0.05 + flap;
      ry = -0.05 + flap;
      lz = 0.14;
      rz = 0.14;
      armScaleY = 1.04;
    } else if (isJunkBloatActive && currentState === "idle") {
      // Cozy tucked belly arms while slightly bloated from heavy junk food
      lx = -1.04;
      rx = 1.04;
      ly = -0.22 + Math.sin(t * 2.0) * 0.015 * motionScale;
      ry = -0.22 + Math.sin(t * 2.0) * 0.015 * motionScale;
      lz = 0.24;
      rz = 0.24;
    } else if (currentState === "wander") {
      const hopPhase = t * motionProfile.hopsPerSec * Math.PI * 2;
      const swing = Math.sin(hopPhase) * 0.12 * motionScale;
      const lift = Math.max(0, Math.sin(hopPhase)) * 0.09 * motionScale;
      lx = -1.09;
      rx = 1.09;
      ly = -0.16 + lift;
      ry = -0.16 + lift;
      lz = 0.08 + swing;
      rz = 0.08 - swing;
    } else if (isSittingOnBench) {
      const calmBob = Math.sin(t * 2.0) * 0.014 * motionScale;
      lx = -1.04;
      rx = 1.04;
      ly = -0.22 + calmBob;
      ry = -0.22 + calmBob;
      lz = 0.16;
      rz = 0.16;
    } else {
      const breathArm = Math.sin(t * motionProfile.breathRate + 0.45) * 0.024 * motionScale;
      switch (motionProfile.armPose) {
        case "tense":
          lx = -1.13;
          rx = 1.13;
          ly = -0.10 + Math.sin(t * 9) * 0.022 * motionScale;
          ry = -0.10 - Math.sin(t * 9) * 0.022 * motionScale;
          lz = 0.16;
          rz = 0.16;
          break;
        case "tucked":
          lx = -0.96;
          rx = 0.96;
          ly = -0.23 + breathArm * 0.7;
          ry = -0.23 + breathArm * 0.7;
          lz = 0.25;
          rz = 0.25;
          break;
        case "droopy":
          lx = -1.05;
          rx = 1.05;
          ly = -0.26 + breathArm * 0.55;
          ry = -0.26 + breathArm * 0.55;
          lz = 0.06;
          rz = 0.06;
          armScaleY = 0.94;
          break;
        case "curious": {
          const lookRight = fsm.lookTarget.x >= 0;
          lx = lookRight ? -1.06 : -1.10;
          rx = lookRight ? 1.10 : 1.06;
          ly = (lookRight ? -0.20 : -0.10) + breathArm;
          ry = (lookRight ? -0.10 : -0.20) + breathArm;
          lz = lookRight ? 0.10 : 0.22;
          rz = lookRight ? 0.22 : 0.10;
          break;
        }
        case "cheerful":
          lx = -1.10;
          rx = 1.10;
          ly = -0.13 + breathArm * 1.4;
          ry = -0.13 - breathArm * 0.8;
          lz = 0.12;
          rz = 0.12;
          break;
        default:
          ly = -0.18 + breathArm;
          ry = -0.18 - breathArm * 0.55;
          lz = 0.08 + Math.cos(t * motionProfile.breathRate * 0.5) * 0.015 * motionScale;
          rz = 0.08 - Math.cos(t * motionProfile.breathRate * 0.5) * 0.015 * motionScale;
          break;
      }
    }

    const armLambda = 13.0;
    refs.leftArmRef.current.position.x = dampExp(refs.leftArmRef.current.position.x, lx, armLambda, delta);
    refs.leftArmRef.current.position.y = dampExp(refs.leftArmRef.current.position.y, ly, armLambda, delta);
    refs.leftArmRef.current.position.z = dampExp(refs.leftArmRef.current.position.z, lz, armLambda, delta);
    refs.rightArmRef.current.position.x = dampExp(refs.rightArmRef.current.position.x, rx, armLambda, delta);
    refs.rightArmRef.current.position.y = dampExp(refs.rightArmRef.current.position.y, ry, armLambda, delta);
    refs.rightArmRef.current.position.z = dampExp(refs.rightArmRef.current.position.z, rz, armLambda, delta);
    const nextArmSy = dampExp(refs.leftArmRef.current.scale.y, armScaleY, armLambda, delta);
    refs.leftArmRef.current.scale.set(1.05, nextArmSy, 0.96);
    refs.rightArmRef.current.scale.set(1.05, nextArmSy, 0.96);
  }

  if (refs.salivaDripRef.current) {
    refs.salivaDripRef.current.visible = false;
  }

  if (refs.sweatDropRef.current) {
    refs.sweatDropRef.current.visible = isEmoteSurprised;
    if (isEmoteSurprised) {
      const slide = (t * 0.9) % 1;
      refs.sweatDropRef.current.position.y = 0.46 - slide * 0.16;
      refs.sweatDropRef.current.scale.setScalar(1.05 + Math.sin(slide * Math.PI) * 0.2);
    }
  }

  if (refs.angerSteamGroupRef.current) {
    const showSteam =
      !isSleeping && !isPlayingToy && (isEmoteGrumpy || (!emoteId && expression === "angry"));
    refs.angerSteamGroupRef.current.visible = showSteam;
    if (showSteam) {
      refs.angerSteamGroupRef.current.scale.setScalar(0.88 + Math.sin(t * 9.5) * 0.3);
    }
  }

  if (refs.heartBubbleRef.current && !isEating) {
    const showEmoteHeart = emoteId === "cheer" || emoteId === "pair-hug";
    if (showEmoteHeart) {
      refs.heartBubbleRef.current.visible = true;
      const bob = Math.sin(t * 4.5) * 0.08;
      refs.heartBubbleRef.current.position.set(0, 1.38 + bob, 0.16);
      refs.heartBubbleRef.current.scale.setScalar(1.02 + Math.sin(t * 6.5) * 0.12);
    } else {
      refs.heartBubbleRef.current.visible = false;
    }
  }

  if (refs.sighCloudRef.current) {
    const showSigh = !isSleeping && !isPlayingToy && expression === "bored";
    refs.sighCloudRef.current.visible = showSigh;
    if (showSigh) {
      const sighCycle = (t * 0.35) % 1;
      refs.sighCloudRef.current.position.set(0.12 + sighCycle * 0.15, -0.02 + sighCycle * 0.42, 1.06);
      refs.sighCloudRef.current.scale.setScalar(Math.sin(sighCycle * Math.PI) * 0.85);
    }
  }

  if (refs.mudGroupRef.current) {
    refs.mudGroupRef.current.visible = isDirty;
  }
  if (refs.dustGroupRef.current) {
    refs.dustGroupRef.current.visible = isDirty;
    if (isDirty) {
      for (let i = 0; i < 3; i++) {
        const speck = refs.dustSpeckRefs.current[i];
        if (speck) {
          const angle = t * 3.5 + (i * Math.PI * 2) / 3;
          const jitter = Math.sin(t * 19 + i * 5) * 0.08;
          speck.position.set(
            Math.cos(angle) * 0.72 + jitter,
            0.35 + Math.sin(t * 4 + i) * 0.3 + jitter,
            Math.sin(angle) * 0.65 + jitter
          );
        }
      }
    }
  }

  if (refs.bodyMeshRef.current) {
    const mat = refs.bodyMeshRef.current.material as
      | THREE.MeshStandardMaterial
      | THREE.MeshPhysicalMaterial;
    if (mat) {
      const cleanRatio = Math.max(0, Math.min(1, liveAttributes.cleanliness / 100));
      // Keep soft matte-satin dumpling dough finish (do not overwrite back to glossy slime jelly)
      mat.roughness = THREE.MathUtils.lerp(0.86, 0.64, cleanRatio);
      if ("clearcoat" in mat && typeof mat.clearcoat === "number") {
        mat.clearcoat = THREE.MathUtils.lerp(0.0, 0.08, cleanRatio);
      }
    }
  }

  if (isDirty && !isSleeping && !isEating && !isPlayingToy) {
    dirtyShakeTimer.current.timer += delta;
    if (dirtyShakeTimer.current.timer > dirtyShakeTimer.current.nextShake) {
      if (refs.groupRef.current) {
        refs.groupRef.current.rotation.z = Math.sin(dirtyShakeTimer.current.timer * 36) * 0.12;
      }
      if (dirtyShakeTimer.current.timer > dirtyShakeTimer.current.nextShake + 0.35) {
        dirtyShakeTimer.current.timer = 0;
        dirtyShakeTimer.current.nextShake = 5 + Math.random() * 5;
        if (!isPartner) {
          soundEffects.playPlop();
        }
      }
    }
  }

  if (refs.dizzyMouthRef.current) {
    refs.dizzyMouthRef.current.visible = isDizzy;
    if (isDizzy) {
      refs.dizzyMouthRef.current.rotation.z = Math.sin(t * 14) * 0.14;
      refs.dizzyMouthRef.current.scale.set(1 + Math.sin(t * 9) * 0.12, 1, 1);
    }
  }

  if (refs.dizzyHaloRef.current) {
    refs.dizzyHaloRef.current.visible = isDizzy;
    if (isDizzy) {
      refs.dizzyHaloRef.current.rotation.z = Math.sin(t * 4.2) * 0.12 * motionScale;
      for (let i = 0; i < 3; i++) {
        const star = refs.dizzyStarRefs.current[i];
        if (star) {
          const angle = t * 4.6 + (i * Math.PI * 2) / 3;
          star.position.x = Math.cos(angle) * 0.68;
          star.position.z = Math.sin(angle) * 0.56;
          star.position.y = Math.sin(t * 7 + i * 2) * 0.065;
          const s = (0.24 + Math.sin(t * 8 + i) * 0.03) * (0.65 + dizzyFade * 0.35);
          star.scale.set(s, s, 1);
          (star.material as THREE.SpriteMaterial).opacity = dizzyFade;
        }
      }
    }
  }

  if (refs.sleepMouthGroupRef.current) {
    refs.sleepMouthGroupRef.current.visible = isSleeping;
    if (isSleeping) {
      const mouthPulse = 0.85 + (sleepBreath * 0.5 + 0.5) * 0.3;
      refs.sleepMouthGroupRef.current.scale.set(mouthPulse, mouthPulse, 1);
    }
  }

  if (refs.sleepBubbleRef.current) {
    refs.sleepBubbleRef.current.visible = isSleeping;
    if (isSleeping) {
      const bubbleScale = 0.55 + (sleepBreath * 0.5 + 0.5) * 0.65;
      refs.sleepBubbleRef.current.scale.setScalar(bubbleScale);
      refs.sleepBubbleRef.current.position.y = -0.05 + bubbleScale * 0.03;
    }
  }

  if (refs.zzzGroupRef.current) {
    refs.zzzGroupRef.current.visible = isSleeping;
    if (isSleeping) {
      for (let idx = 0; idx < Z_OFFSETS.length; idx++) {
        const sprite = refs.zSpriteRefs.current[idx];
        if (sprite) {
          const progress = (t * 0.35 + Z_OFFSETS[idx]) % 1;
          sprite.position.x = 0.55 + progress * 0.5 + Math.sin(progress * Math.PI * 2) * 0.12;
          sprite.position.y = 0.62 + progress * 1.15;
          sprite.position.z = 0.45;
          const spriteSize = 0.2 + progress * 0.26;
          sprite.scale.set(spriteSize, spriteSize, 1);
          const alpha =
            progress < 0.18
              ? progress / 0.18
              : progress > 0.72
              ? (1 - progress) / 0.28
              : 1.0;
          (sprite.material as THREE.SpriteMaterial).opacity = Math.max(0, Math.min(1, alpha));
        }
      }
    }
  }

  if (refs.leafUmbrellaRef.current) {
    const showLeaf = shouldShowRainLeaf(Boolean(isRaining), activeHat);
    refs.leafUmbrellaRef.current.visible = showLeaf;
    if (showLeaf) {
      const rainSway = Math.sin(t * 3.4) * 0.05 + Math.cos(t * 2.1) * 0.03;
      refs.leafUmbrellaRef.current.rotation.z = -0.06 + rainSway;
      refs.leafUmbrellaRef.current.rotation.x = 0.08 + Math.sin(t * 4.2) * 0.035;
      refs.leafUmbrellaRef.current.position.y = 0.52 + Math.sin(t * 3.6) * 0.015;
    }
  }

  if (refs.crownRef.current) {
    const showCrown = activeHat === "hat-crown";
    refs.crownRef.current.visible = showCrown;
    if (showCrown) {
      refs.crownRef.current.position.y = 0.86 + Math.sin(t * 3.2) * 0.012;
      refs.crownRef.current.rotation.z = Math.sin(t * 2.4) * 0.03;
    }
  }

  if (refs.propellerRef.current) {
    refs.propellerRef.current.rotation.y = t * 14;
  }

  // 3D Fishing Rod & Bobber Animation while fishing on the river pier
  if (refs.fishingRodRef.current) {
    refs.fishingRodRef.current.visible = Boolean(isFishingOnPier);
    if (isFishingOnPier) {
      // Natural rod sway & breathing line tension
      const rodSwayX = Math.sin(t * 2.2) * 0.03 * motionScale;
      const rodSwayZ = Math.cos(t * 1.8) * 0.02 * motionScale;

      // Periodic fish nibble / tug cycle every ~3.2 seconds
      const nibbleCycle = Math.sin(t * 1.95);
      const isNibble = nibbleCycle > 0.82;
      const nibbleTug = isNibble ? Math.sin(t * 16) * 0.065 * motionScale : 0;

      refs.fishingRodRef.current.rotation.x = rodSwayX + nibbleTug;
      refs.fishingRodRef.current.rotation.y = Math.sin(t * 1.5) * 0.015;
      refs.fishingRodRef.current.rotation.z = rodSwayZ;

      // Bobber floating on water and reacting to nibble tugs
      if (refs.fishingBobberRef.current) {
        const bobberWave = Math.sin(t * 3.6) * 0.028;
        const bobberDip = isNibble ? Math.abs(Math.sin(t * 16)) * 0.075 : 0;
        refs.fishingBobberRef.current.position.y = FISHING_BOBBER_BASE_Y + bobberWave - bobberDip;
        refs.fishingBobberRef.current.rotation.z = Math.sin(t * 4.2) * 0.08;
      }
    }
  }

  // Soap foam & water droplets instanced meshes
  if (refs.soapFoamInstRef.current) {
    refs.soapFoamInstRef.current.visible = soapLevelNow > 0.01;
    if (soapLevelNow > 0.01) {
      for (let i = 0; i < SOAP_BUBBLES_DATA.length; i++) {
        const b = SOAP_BUBBLES_DATA[i];
        const progress = THREE.MathUtils.clamp((soapLevelNow - b.threshold * 0.82) / 0.18, 0, 1);
        const wobble = isScrubbingNow
          ? 1 + Math.sin(t * 14 + b.phase) * 0.14
          : 1 + Math.sin(t * 3.2 + b.phase) * 0.05;
        const radius = b.size * progress * wobble;

        _bathDummy.position.set(
          b.pos[0],
          b.pos[1] + Math.sin(t * 2.5 + b.phase) * 0.012,
          b.pos[2]
        );
        _bathDummy.rotation.set(0, 0, 0);
        _bathDummy.scale.set(radius, radius, radius);
        _bathDummy.updateMatrix();
        refs.soapFoamInstRef.current.setMatrixAt(i, _bathDummy.matrix);
      }
      refs.soapFoamInstRef.current.instanceMatrix.needsUpdate = true;
    }
  }

  if (refs.waterDropsInstRef.current) {
    refs.waterDropsInstRef.current.visible = isRinsingNow;
    if (isRinsingNow) {
      for (let i = 0; i < WATER_DROPS_DATA.length; i++) {
        const wd = WATER_DROPS_DATA[i];
        const p = (t * wd.speed + wd.offset) % 1;
        const x = THREE.MathUtils.lerp(wd.startX, wd.endX, p);
        const z = THREE.MathUtils.lerp(wd.startZ, wd.endZ, p);
        const y = 1.68 - p * p * 2.5;
        const stretchY = 0.08 + p * 0.07;
        const width = 0.048 * (1 - p * 0.25);

        _bathDummy.position.set(x, y, z);
        _bathDummy.rotation.set(0, 0, 0);
        _bathDummy.scale.set(width, stretchY, width);
        _bathDummy.updateMatrix();
        refs.waterDropsInstRef.current.setMatrixAt(i, _bathDummy.matrix);
      }
      refs.waterDropsInstRef.current.instanceMatrix.needsUpdate = true;
    }
  }

  void isCurrentlyEating;
}
