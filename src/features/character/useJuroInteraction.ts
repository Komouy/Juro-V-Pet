import { useCallback, useEffect, useRef } from "react";
import { useThree, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import type { BehaviorStateMachine } from "../../engine/behavior/BehaviorStateMachine";
import type { SpringOscillator3D } from "../../engine/physics/SpringOscillator";
import type { PetBehaviorState } from "../../types/pet";
import { soundEffects } from "../../engine/audio/soundEffects";
import type { JumpState } from "./juroTypes";

const _projCenter = new THREE.Vector3();
const _petImpulse = new THREE.Vector3(0, -0.06, 0);

interface UseJuroInteractionParams {
  isPartner: boolean;
  fsm: BehaviorStateMachine;
  spring: SpringOscillator3D;
  currentPetScaleRef: React.RefObject<number>;
  wakeCooldownRef: React.RefObject<number>;
  waypointQueueRef: React.RefObject<Array<{ x: number; z: number }>>;
  jumpRef: React.RefObject<JumpState>;
  dizzyRef: React.RefObject<{ buildup: number; timer: number; lastSoundAt: number; dragAge: number }>;
  setBehaviorState: (state: PetBehaviorState) => void;
  onPetClick?: (screenPos: { x: number; y: number }, tapCount?: number) => void;
  onPetLongPress?: (screenPos: { x: number; y: number }) => void;
  onPetPointerDown?: () => void;
}

const LONG_PRESS_HOLD_MS = 420;
const LONG_PRESS_MOVE_SLOP_PX = 12;

/**
 * Handles pointer tap, rapid-tap dizzy trigger, and moving-tap fallback for Juro.
 */
export function useJuroInteraction({
  isPartner,
  fsm,
  spring,
  currentPetScaleRef,
  wakeCooldownRef,
  waypointQueueRef,
  jumpRef,
  dizzyRef,
  setBehaviorState,
  onPetClick,
  onPetLongPress,
  onPetPointerDown,
}: UseJuroInteractionParams) {
  const { camera, size } = useThree();
  const tapHistoryRef = useRef<number[]>([]);
  const longPressTimerRef = useRef<number | null>(null);
  const onPetLongPressRef = useRef(onPetLongPress);
  useEffect(() => {
    onPetLongPressRef.current = onPetLongPress;
  }, [onPetLongPress]);

  const clearLongPressTimer = useCallback(() => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  }, []);
  const petPointerDownPosRef = useRef<{
    x: number;
    y: number;
    time: number;
    pointerId: number;
    isTouch: boolean;
    clicked: boolean;
  } | null>(null);

  const triggerPetTap = useCallback(() => {
    if (petPointerDownPosRef.current) {
      if (petPointerDownPosRef.current.clicked) return;
      petPointerDownPosRef.current.clicked = true;
    }

    const now = performance.now();
    const lastTap = tapHistoryRef.current[tapHistoryRef.current.length - 1] ?? 0;
    // Rangkaian klik bersambung jika jeda antar-klik <= 1000ms
    if (now - lastTap > 1000) {
      tapHistoryRef.current = [now];
    } else {
      tapHistoryRef.current.push(now);
    }
    const tapCount = tapHistoryRef.current.length;

    if (!isPartner) {
      wakeCooldownRef.current = Date.now() + 60_000;
      waypointQueueRef.current = [];
      if (fsm.currentState === "wander") {
        jumpRef.current.active = false;
        fsm.transitionTo("idle", true);
        setBehaviorState("idle");
      }
    }

    // Jika diklik lebih dari 10x berturut-turut: picu ekspresi pusing
    if (tapCount > 10 && fsm.currentState !== "sleep") {
      dizzyRef.current.timer = 4.0;
      soundEffects.playDizzy();
    } else if (tapCount >= 2) {
      // Suara elus dan pantulan empuk hanya untuk klik ke-2 atau lebih
      soundEffects.playPet();
      spring.applyImpulse(_petImpulse);
    }

    _projCenter
      .set(
        spring.position.x,
        spring.position.y + 1.15 * currentPetScaleRef.current,
        spring.position.z
      )
      .project(camera);
    const screenX = (_projCenter.x * 0.5 + 0.5) * size.width;
    const screenY = (-_projCenter.y * 0.5 + 0.5) * size.height;

    onPetClick?.({ x: screenX, y: screenY }, tapCount);
  }, [
    isPartner,
    wakeCooldownRef,
    waypointQueueRef,
    fsm,
    jumpRef,
    setBehaviorState,
    dizzyRef,
    spring,
    currentPetScaleRef,
    camera,
    size.width,
    size.height,
    onPetClick,
  ]);

  const triggerPetTapRef = useRef(triggerPetTap);
  useEffect(() => {
    triggerPetTapRef.current = triggerPetTap;
  }, [triggerPetTap]);

  // Fallback for fast-moving/hopping Juro: if pointerdown hit Juro and pointerup stayed within tap slop,
  // trigger click even if Juro hopped away mid-tap.
  useEffect(() => {
    if (typeof window === "undefined") return;
    let fallbackTimer: number | null = null;

    const onWindowPointerMove = (e: PointerEvent) => {
      const down = petPointerDownPosRef.current;
      if (!down || down.pointerId !== e.pointerId) return;
      if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > LONG_PRESS_MOVE_SLOP_PX) {
        clearLongPressTimer();
      }
    };

    const onWindowPointerUp = (e: PointerEvent) => {
      const down = petPointerDownPosRef.current;
      if (!down || down.pointerId !== e.pointerId) return;
      clearLongPressTimer();
      if (down.clicked) {
        petPointerDownPosRef.current = null;
        return;
      }

      const dist = Math.hypot(e.clientX - down.x, e.clientY - down.y);
      const elapsed = Date.now() - down.time;
      const maxSlop = down.isTouch ? 24 : 14;

      if (dist <= maxSlop && elapsed <= 900) {
        if (fallbackTimer !== null) window.clearTimeout(fallbackTimer);
        fallbackTimer = window.setTimeout(() => {
          if (petPointerDownPosRef.current && !petPointerDownPosRef.current.clicked) {
            triggerPetTapRef.current();
          }
          petPointerDownPosRef.current = null;
        }, 0);
      } else {
        petPointerDownPosRef.current = null;
      }
    };

    const onWindowPointerCancel = (e: PointerEvent) => {
      if (petPointerDownPosRef.current?.pointerId === e.pointerId) {
        clearLongPressTimer();
        petPointerDownPosRef.current = null;
      }
    };

    window.addEventListener("pointermove", onWindowPointerMove, { passive: true });
    window.addEventListener("pointerup", onWindowPointerUp, { passive: true });
    window.addEventListener("pointercancel", onWindowPointerCancel, { passive: true });
    return () => {
      clearLongPressTimer();
      if (fallbackTimer !== null) window.clearTimeout(fallbackTimer);
      window.removeEventListener("pointermove", onWindowPointerMove);
      window.removeEventListener("pointerup", onWindowPointerUp);
      window.removeEventListener("pointercancel", onWindowPointerCancel);
    };
  }, [clearLongPressTimer]);

  const handlePointerOver = useCallback((e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (typeof document !== "undefined") {
      document.body.style.cursor = "pointer";
    }
  }, []);

  const handlePointerOut = useCallback(() => {
    if (typeof document !== "undefined") {
      document.body.style.cursor = "auto";
    }
  }, []);

  const handlePointerDown = useCallback(
    (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      onPetPointerDown?.();
      clearLongPressTimer();
      const pointerDownData = {
        x: e.nativeEvent.clientX,
        y: e.nativeEvent.clientY,
        time: Date.now(),
        pointerId: e.nativeEvent.pointerId,
        isTouch: e.nativeEvent.pointerType === "touch",
        clicked: false,
      };
      petPointerDownPosRef.current = pointerDownData;

      if (
        !isPartner &&
        onPetLongPressRef.current &&
        (e.nativeEvent.pointerType === "touch" || e.nativeEvent.button === 0)
      ) {
        longPressTimerRef.current = window.setTimeout(() => {
          longPressTimerRef.current = null;
          const activeDown = petPointerDownPosRef.current;
          if (!activeDown || activeDown.pointerId !== pointerDownData.pointerId || activeDown.clicked) {
            return;
          }
          activeDown.clicked = true;
          soundEffects.playPop();
          onPetLongPressRef.current?.({ x: activeDown.x, y: activeDown.y });
        }, LONG_PRESS_HOLD_MS);
      }
    },
    [onPetPointerDown, clearLongPressTimer, isPartner]
  );

  const handleClick = useCallback((e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();

    if (petPointerDownPosRef.current) {
      const dx = e.nativeEvent.clientX - petPointerDownPosRef.current.x;
      const dy = e.nativeEvent.clientY - petPointerDownPosRef.current.y;
      const dist = Math.hypot(dx, dy);
      const elapsed = Date.now() - petPointerDownPosRef.current.time;
      const maxSlop = petPointerDownPosRef.current.isTouch ? 24 : 14;
      if (dist > maxSlop || elapsed > 1200) {
        petPointerDownPosRef.current = null;
        return;
      }
    }

    triggerPetTapRef.current();
    petPointerDownPosRef.current = null;
  }, []);

  return {
    handlePointerOver,
    handlePointerOut,
    handlePointerDown,
    handleClick,
  };
}
