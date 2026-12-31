import type React from "react";
import * as THREE from "three";
import type { BehaviorStateMachine } from "../../../engine/behavior/BehaviorStateMachine";
import type { SpringOscillator3D } from "../../../engine/physics/SpringOscillator";
import type { PetBehaviorState } from "../../../types/pet";
import { usePetStore } from "../../../stores/petStore";
import {
  JURO_BED_POS,
  JURO_BENCH_POS,
  JURO_FISHING_PIER_POS,
  JURO_TRAMPOLINE_POS,
  JURO_TRAMPOLINE_YELLOW_POS,
  clampToCircularWorld,
  getTerrainHeightAt,
  resolveHorizontalCollisions,
} from "../../../engine/world/mapTerrain";
import { findPath, getGlobalNavGrid } from "../../../engine/world/pathfinding";
import { JURO_COLLISION_RADIUS, type JumpState, type WalkCommand } from "../juroTypes";

export interface PierHeadingState {
  elapsed: number;
  stall: number;
  lastX: number;
  lastZ: number;
}

export interface EnqueueWalkPathParams {
  walkCommand: WalkCommand;
  isPartner?: boolean;
  spring: SpringOscillator3D;
  fsm: BehaviorStateMachine;
  waypointQueueRef: React.RefObject<Array<{ x: number; z: number }>>;
  lastFsmWanderRef: React.RefObject<THREE.Vector3>;
  myBedSlot: { x: number; z: number };
  myBenchSlot?: { x: number; z: number };
  myPierSlot?: { x: number; z: number };
  myTrampolineSlot?: { x: number; z: number; surfaceY: number };
  isHeadingToBedRef?: React.RefObject<boolean>;
  isHeadingToBenchRef?: React.RefObject<boolean>;
  isHeadingToTrampolineRef?: React.RefObject<boolean>;
  isHeadingToPierRef?: React.RefObject<boolean>;
  setBehaviorState: (state: PetBehaviorState) => void;
}

/**
 * Computes an A* navigation path for a walk command and transitions the FSM into wander.
 */
export function enqueueWalkPath({
  walkCommand,
  isPartner = false,
  spring,
  fsm,
  waypointQueueRef,
  lastFsmWanderRef,
  myBedSlot,
  myBenchSlot,
  myPierSlot,
  myTrampolineSlot,
  isHeadingToBedRef,
  isHeadingToBenchRef,
  isHeadingToTrampolineRef,
  isHeadingToPierRef,
  setBehaviorState,
}: EnqueueWalkPathParams): void {
  const { x: rawX, z: rawZ } = clampToCircularWorld(walkCommand.x, walkCommand.z);
  const benchTargetPos = myBenchSlot ?? JURO_BENCH_POS;
  const pierTargetPos = myPierSlot ?? JURO_FISHING_PIER_POS;
  const trampolineTargetPos = myTrampolineSlot ?? JURO_TRAMPOLINE_POS;
  const isBedTarget =
    Boolean(isHeadingToBedRef?.current) ||
    Math.hypot(rawX - myBedSlot.x, rawZ - myBedSlot.z) < 0.75 ||
    Math.hypot(rawX - JURO_BED_POS.x, rawZ - JURO_BED_POS.z) < 0.75;
  const isBenchTarget =
    Boolean(isHeadingToBenchRef?.current) ||
    Math.hypot(rawX - benchTargetPos.x, rawZ - benchTargetPos.z) < 0.45 ||
    Math.hypot(rawX - JURO_BENCH_POS.x, rawZ - JURO_BENCH_POS.z) < 0.65;
  const isTrampolineTarget =
    Boolean(isHeadingToTrampolineRef?.current) ||
    Math.hypot(rawX - trampolineTargetPos.x, rawZ - trampolineTargetPos.z) < 0.45 ||
    Math.hypot(rawX - JURO_TRAMPOLINE_POS.x, rawZ - JURO_TRAMPOLINE_POS.z) < 0.45 ||
    Math.hypot(rawX - JURO_TRAMPOLINE_YELLOW_POS.x, rawZ - JURO_TRAMPOLINE_YELLOW_POS.z) < 0.45;
  const isPierTarget =
    Boolean(isHeadingToPierRef?.current) ||
    Math.hypot(rawX - pierTargetPos.x, rawZ - pierTargetPos.z) < 0.55 ||
    Math.hypot(rawX - JURO_FISHING_PIER_POS.x, rawZ - JURO_FISHING_PIER_POS.z) < 0.55;

  if (!isPartner && usePetStore.getState().currentState === "sleep") {
    return;
  }

  let targetX = rawX;
  let targetZ = rawZ;

  if (isBedTarget) {
    targetX = myBedSlot.x;
    targetZ = myBedSlot.z;
  } else if (isBenchTarget) {
    targetX = benchTargetPos.x;
    targetZ = benchTargetPos.z;
  } else if (isTrampolineTarget) {
    targetX = trampolineTargetPos.x;
    targetZ = trampolineTargetPos.z;
  } else if (isPierTarget) {
    targetX = pierTargetPos.x;
    targetZ = pierTargetPos.z;
  } else {
    const rawSurface = getTerrainHeightAt(rawX, rawZ);
    const safeTarget = resolveHorizontalCollisions(
      rawX,
      rawZ,
      rawSurface,
      JURO_COLLISION_RADIUS,
      true,
      false,
      false,
      false
    );
    targetX = safeTarget.x;
    targetZ = safeTarget.z;
  }

  const ty = isBenchTarget
    ? JURO_BENCH_POS.seatY
    : isTrampolineTarget
    ? trampolineTargetPos.surfaceY
    : isPierTarget
    ? JURO_FISHING_PIER_POS.deckY
    : getTerrainHeightAt(targetX, targetZ);

  const navPath = findPath(
    getGlobalNavGrid(),
    { x: spring.position.x, z: spring.position.z },
    { x: targetX, z: targetZ }
  );
  const queue = navPath.length > 0 ? [...navPath] : [{ x: targetX, z: targetZ }];
  if (isBedTarget || isBenchTarget || isTrampolineTarget || isPierTarget) {
    const tail = queue[queue.length - 1];
    if (!tail || Math.hypot(tail.x - targetX, tail.z - targetZ) > 0.25) {
      queue.push({ x: targetX, z: targetZ });
    }
  }
  waypointQueueRef.current = queue;

  fsm.transitionTo("wander", true);
  fsm.wanderTarget.set(targetX, ty, targetZ);
  lastFsmWanderRef.current.copy(fsm.wanderTarget);
  fsm.stateDuration =
    isBedTarget || isBenchTarget || isTrampolineTarget || isPierTarget ? 24.0 : 18.0;
  fsm.timeInState = 0;
  if (!isPartner) {
    // Keep Juro free to roam anywhere after reaching the clicked spot
    fsm.setPauseWanderUntil(0);
    setBehaviorState("wander");
  }
}

interface LandmarkArrivalParams {
  delta: number;
  currentState: PetBehaviorState;
  isEatingNow: boolean;
  isScrubbing: boolean;
  currentBottomOffset: number;
  spring: SpringOscillator3D;
  jumpRef: React.RefObject<JumpState>;
  bedHeadingTimerRef: React.RefObject<number>;
  wakeCooldownRef: React.RefObject<number>;
  myBedSlot: { x: number; z: number };
  myBenchSlot?: { x: number; z: number };
  myPierSlot?: { x: number; z: number };
  myTrampolineSlot?: { x: number; z: number; surfaceY: number };
  pierHeadingStateRef?: React.RefObject<PierHeadingState>;
  isHeadingToBedRef?: React.RefObject<boolean>;
  onBedArrival?: () => void;
  isHeadingToBenchRef?: React.RefObject<boolean>;
  onBenchArrival?: () => void;
  isSittingOnBench: boolean;
  isHeadingToTrampolineRef?: React.RefObject<boolean>;
  onTrampolineArrival?: () => void;
  isBouncingOnTrampoline: boolean;
  isHeadingToPierRef?: React.RefObject<boolean>;
  onFishingPierArrival?: () => void;
}

/**
 * Checks proximity to interactive landmarks (bed, bench, trampoline) and snaps/fires callbacks on arrival.
 */
export function checkLandmarkArrivals({
  delta,
  currentState,
  isEatingNow,
  isScrubbing,
  currentBottomOffset,
  spring,
  jumpRef,
  bedHeadingTimerRef,
  wakeCooldownRef,
  myBedSlot,
  myBenchSlot,
  myPierSlot,
  myTrampolineSlot,
  pierHeadingStateRef,
  isHeadingToBedRef,
  onBedArrival,
  isHeadingToBenchRef,
  onBenchArrival,
  isSittingOnBench,
  isHeadingToTrampolineRef,
  onTrampolineArrival,
  isBouncingOnTrampoline,
  isHeadingToPierRef,
  onFishingPierArrival,
}: LandmarkArrivalParams): void {
  if (isHeadingToBedRef?.current && currentState !== "sleep") {
    bedHeadingTimerRef.current += delta;
    const distToSlot = Math.hypot(spring.position.x - myBedSlot.x, spring.position.z - myBedSlot.z);
    const distToCenter = Math.hypot(
      spring.position.x - JURO_BED_POS.x,
      spring.position.z - JURO_BED_POS.z
    );
    if (
      distToSlot < 0.55 ||
      distToCenter < 0.65 ||
      (bedHeadingTimerRef.current > 2.5 && (distToSlot < 1.35 || distToCenter < 1.35))
    ) {
      bedHeadingTimerRef.current = 0;
      jumpRef.current.active = false;
      spring.position.x = myBedSlot.x;
      spring.position.z = myBedSlot.z;
      spring.target.x = myBedSlot.x;
      spring.target.z = myBedSlot.z;
      spring.velocity.set(0, 0, 0);
      onBedArrival?.();
    }
  } else {
    bedHeadingTimerRef.current = 0;
    if (
      currentState !== "sleep" &&
      currentState !== "dragging" &&
      !isEatingNow &&
      !isScrubbing &&
      Date.now() > wakeCooldownRef.current
    ) {
      const distToCenter = Math.hypot(
        spring.position.x - JURO_BED_POS.x,
        spring.position.z - JURO_BED_POS.z
      );
      if (distToCenter < 0.65) {
        jumpRef.current.active = false;
        spring.position.x = myBedSlot.x;
        spring.position.z = myBedSlot.z;
        spring.target.x = myBedSlot.x;
        spring.target.z = myBedSlot.z;
        spring.velocity.set(0, 0, 0);
        onBedArrival?.();
      }
    }
  }

  if (isHeadingToBenchRef?.current && !isSittingOnBench) {
    const targetBench = myBenchSlot ?? JURO_BENCH_POS;
    const distToBench = Math.hypot(
      spring.position.x - targetBench.x,
      spring.position.z - targetBench.z
    );
    if (distToBench < 0.65) {
      jumpRef.current.active = false;
      spring.position.x = targetBench.x;
      spring.position.z = targetBench.z;
      spring.position.y = JURO_BENCH_POS.seatY + currentBottomOffset;
      spring.target.set(
        targetBench.x,
        JURO_BENCH_POS.seatY + currentBottomOffset,
        targetBench.z
      );
      spring.velocity.set(0, 0, 0);
      onBenchArrival?.();
    }
  }

  if (isHeadingToTrampolineRef?.current && !isBouncingOnTrampoline) {
    const targetTrampoline = myTrampolineSlot ?? JURO_TRAMPOLINE_POS;
    const distToTrampoline = Math.hypot(
      spring.position.x - targetTrampoline.x,
      spring.position.z - targetTrampoline.z
    );
    if (distToTrampoline < 0.26) {
      jumpRef.current.active = false;
      spring.position.x = targetTrampoline.x;
      spring.position.z = targetTrampoline.z;
      spring.position.y = targetTrampoline.surfaceY + currentBottomOffset;
      spring.target.set(
        targetTrampoline.x,
        targetTrampoline.surfaceY + currentBottomOffset,
        targetTrampoline.z
      );
      spring.velocity.set(0, 0, 0);
      onTrampolineArrival?.();
    }
  }

  if (isHeadingToPierRef?.current) {
    const targetPier = myPierSlot ?? JURO_FISHING_PIER_POS;
    const distToPier = Math.hypot(
      spring.position.x - targetPier.x,
      spring.position.z - targetPier.z
    );
    const tracker = pierHeadingStateRef?.current;
    let elapsed = 0;
    let stall = 0;
    if (tracker) {
      tracker.elapsed += delta;
      const moved = Number.isFinite(tracker.lastX)
        ? Math.hypot(spring.position.x - tracker.lastX, spring.position.z - tracker.lastZ)
        : 1;
      if (moved < 0.04) {
        tracker.stall += delta;
      } else {
        tracker.stall = 0;
        tracker.lastX = spring.position.x;
        tracker.lastZ = spring.position.z;
      }
      elapsed = tracker.elapsed;
      stall = tracker.stall;
    }

    if (
      distToPier < 0.65 ||
      (elapsed > 2.5 && distToPier < 1.65) ||
      stall > 1.8 ||
      elapsed > 14.0
    ) {
      if (tracker) {
        tracker.elapsed = 0;
        tracker.stall = 0;
        tracker.lastX = Number.NaN;
        tracker.lastZ = Number.NaN;
      }
      isHeadingToPierRef.current = false;
      jumpRef.current.active = false;
      spring.position.x = targetPier.x;
      spring.position.z = targetPier.z;
      spring.position.y = JURO_FISHING_PIER_POS.deckY + currentBottomOffset;
      spring.target.set(
        targetPier.x,
        JURO_FISHING_PIER_POS.deckY + currentBottomOffset,
        targetPier.z
      );
      spring.velocity.set(0, 0, 0);
      onFishingPierArrival?.();
    }
  } else if (pierHeadingStateRef?.current) {
    pierHeadingStateRef.current.elapsed = 0;
    pierHeadingStateRef.current.stall = 0;
    pierHeadingStateRef.current.lastX = Number.NaN;
    pierHeadingStateRef.current.lastZ = Number.NaN;
  }
}

/**
 * Resolves the active floor elevation taking elevated landmarks (bed, bench, trampoline, pier) into account.
 */
export function resolveLandmarkSurfaceY(
  x: number,
  z: number,
  liveSurfaceY: number,
  currentState: PetBehaviorState,
  isSittingOnBench: boolean,
  isBouncingOnTrampoline: boolean,
  trampolineOffset = -0.06,
  shadowPad = 0
): number {
  const isSleepingOnBed =
    currentState === "sleep" &&
    Math.abs(x - JURO_BED_POS.x) < 2.0 &&
    Math.abs(z - JURO_BED_POS.z) < 2.8;
  const isSittingOnBenchNear =
    isSittingOnBench &&
    Math.abs(z - JURO_BENCH_POS.z) < 1.0 &&
    Math.abs(x - JURO_BENCH_POS.x) < 2.4;
  const isBouncingOnRedTrampoline =
    isBouncingOnTrampoline &&
    Math.hypot(x - JURO_TRAMPOLINE_POS.x, z - JURO_TRAMPOLINE_POS.z) < 0.65;
  const isBouncingOnYellowTrampoline =
    isBouncingOnTrampoline &&
    Math.hypot(x - JURO_TRAMPOLINE_YELLOW_POS.x, z - JURO_TRAMPOLINE_YELLOW_POS.z) < 0.65;
  const dxPier = x - JURO_FISHING_PIER_POS.x;
  const dzPier = z - JURO_FISHING_PIER_POS.z;
  const cosPier = Math.cos(JURO_FISHING_PIER_POS.rotY);
  const sinPier = Math.sin(JURO_FISHING_PIER_POS.rotY);
  const localPierX = dxPier * cosPier - dzPier * sinPier;
  const localPierZ = dxPier * sinPier + dzPier * cosPier;
  const isOnFishingPierDeck =
    Math.abs(localPierX) <= 3.05 && Math.abs(localPierZ) <= 1.38;

  if (isSittingOnBenchNear) return JURO_BENCH_POS.seatY + shadowPad;
  if (isBouncingOnRedTrampoline) return JURO_TRAMPOLINE_POS.surfaceY + trampolineOffset + shadowPad;
  if (isBouncingOnYellowTrampoline)
    return JURO_TRAMPOLINE_YELLOW_POS.surfaceY + trampolineOffset + shadowPad;
  if (isOnFishingPierDeck) return Math.max(liveSurfaceY, JURO_FISHING_PIER_POS.deckY + shadowPad);
  return liveSurfaceY + (isSleepingOnBed ? 0.44 : 0);
}
