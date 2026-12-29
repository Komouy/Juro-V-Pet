import type React from "react";
import * as THREE from "three";
import type { BehaviorStateMachine } from "../../../engine/behavior/BehaviorStateMachine";
import type { SpringOscillator3D } from "../../../engine/physics/SpringOscillator";
import type { PetBehaviorState, ToyItem } from "../../../types/pet";
import { soundEffects } from "../../../engine/audio/soundEffects";
import { usePetStore } from "../../../stores/petStore";
import {
  JURO_BENCH_POS,
  JURO_FISHING_PIER_POS,
  JURO_TRAMPOLINE_POS,
  clampToCircularWorld,
  getTerrainHeightAt,
  getWalkableSurfaceY,
  isWaterAt,
  resolveHorizontalCollisions,
} from "../../../engine/world/mapTerrain";
import { findPath, getGlobalNavGrid } from "../../../engine/world/pathfinding";
import {
  JURO_COLLISION_RADIUS,
  dampAngleExp,
  dampExp,
  type FetchBallState,
  type JumpState,
} from "../juroTypes";

const _targetVec = new THREE.Vector3();
const _bedTargetVec = new THREE.Vector3();
const _benchTargetVec = new THREE.Vector3();
const _trampolineTargetVec = new THREE.Vector3();
const _pierTargetVec = new THREE.Vector3();
const _wanderTargetVec = new THREE.Vector3();
const _impulseDown = new THREE.Vector3(0, -0.35, 0);
const _impulseJump = new THREE.Vector3(0, 2.8, 0);

let _lastTrampolineBoingAt = 0;

export interface CrawlScale {
  x: number;
  y: number;
  z: number;
}

export interface WanderStepParams {
  t: number;
  delta: number;
  isPartner?: boolean;
  currGroundY: number;
  restY: number;
  storeState: PetBehaviorState;
  isSleepy: boolean;
  motionScale: number;
  currentPetScale: number;
  currentBottomOffset: number;
  fsm: BehaviorStateMachine;
  spring: SpringOscillator3D;
  groupRef: React.RefObject<THREE.Group | null>;
  jumpRef: React.RefObject<JumpState>;
  waypointQueueRef: React.RefObject<Array<{ x: number; z: number }>>;
  lastFsmWanderRef: React.RefObject<THREE.Vector3>;
  myBedSlot: { x: number; z: number };
  myPierSlot?: { x: number; z: number };
  isHeadingToBedRef?: React.RefObject<boolean>;
  isHeadingToBenchRef?: React.RefObject<boolean>;
  isSittingOnBench: boolean;
  isHeadingToTrampolineRef?: React.RefObject<boolean>;
  isBouncingOnTrampoline: boolean;
  isHeadingToPierRef?: React.RefObject<boolean>;
  faceCameraYaw?: number;
}

/**
 * Advances Juro's active A* path following, high bouncy hops, and ledge jumps for one frame.
 */
export function stepWanderLocomotion(params: WanderStepParams): CrawlScale {
  const {
    t,
    delta,
    isPartner = false,
    currGroundY,
    restY,
    storeState,
    motionScale,
    currentPetScale,
    currentBottomOffset,
    fsm,
    spring,
    groupRef,
    jumpRef,
    waypointQueueRef,
    lastFsmWanderRef,
    myBedSlot,
    myPierSlot,
    isHeadingToBedRef,
    isHeadingToBenchRef,
    isSittingOnBench,
    isHeadingToTrampolineRef,
    isBouncingOnTrampoline,
    isHeadingToPierRef,
    faceCameraYaw = 0,
  } = params;

  let crawlScaleX = 1;
  let crawlScaleY = 1;
  let crawlScaleZ = 1;
  const j = jumpRef.current;

  if (j.active) {
    j.elapsed += delta;
    const p = Math.min(1, j.elapsed / j.duration);
    const jx = THREE.MathUtils.lerp(j.startX, j.endX, p);
    const jz = THREE.MathUtils.lerp(j.startZ, j.endZ, p);
    const baseArcY = THREE.MathUtils.lerp(j.startY, j.endY, p);
    const arcLift = Math.sin(p * Math.PI) * Math.max(0.25, j.peakY - Math.max(j.startY, j.endY));
    _targetVec.set(jx, baseArcY + arcLift, jz);
    spring.setTarget(_targetVec);

    const jumpDx = j.endX - j.startX;
    const jumpDz = j.endZ - j.startZ;
    if (Math.hypot(jumpDx, jumpDz) > 0.05 && groupRef.current) {
      const jumpYaw = Math.atan2(jumpDx, jumpDz);
      groupRef.current.rotation.y = dampAngleExp(groupRef.current.rotation.y, jumpYaw, 22.0, delta);
    }

    const prep = p < 0.14 ? Math.sin((p / 0.14) * Math.PI) * -0.07 : 0;
    const flight = p >= 0.10 && p <= 0.86 ? Math.sin(((p - 0.10) / 0.76) * Math.PI) * 0.12 : 0;
    const land = p > 0.82 ? Math.sin(((p - 0.82) / 0.18) * Math.PI) * -0.08 : 0;

    const jumpDeltaY = (prep + flight + land) * motionScale;
    crawlScaleY = 1.0 + jumpDeltaY;
    crawlScaleX = 1.0 - jumpDeltaY * 0.45;
    crawlScaleZ = 1.0 - jumpDeltaY * 0.45;

    if (p >= 1) {
      j.active = false;
      soundEffects.playPlop();
      spring.applyImpulse(_impulseDown);
    }
    return { x: crawlScaleX, y: crawlScaleY, z: crawlScaleZ };
  }

  if (
    waypointQueueRef.current.length === 0 &&
    fsm.wanderTarget.distanceToSquared(lastFsmWanderRef.current) > 0.45
  ) {
    lastFsmWanderRef.current.copy(fsm.wanderTarget);
    const autoPath = findPath(
      getGlobalNavGrid(),
      { x: spring.position.x, z: spring.position.z },
      { x: fsm.wanderTarget.x, z: fsm.wanderTarget.z }
    );
    if (autoPath.length > 0) {
      waypointQueueRef.current = autoPath;
    }
  }

  let currentTarget: THREE.Vector3;
  if (waypointQueueRef.current.length > 0) {
    const nextWp = waypointQueueRef.current[0];
    const distToWp = Math.hypot(nextWp.x - spring.position.x, nextWp.z - spring.position.z);
    if (distToWp < 0.52 && waypointQueueRef.current.length > 1) {
      waypointQueueRef.current.shift();
    }
    const activeWp = waypointQueueRef.current[0];
    const isLast = waypointQueueRef.current.length === 1;
    const wpY =
      isLast && isHeadingToBenchRef?.current
        ? JURO_BENCH_POS.seatY
        : isLast && isHeadingToTrampolineRef?.current
        ? JURO_TRAMPOLINE_POS.surfaceY
        : isLast && isHeadingToPierRef?.current
        ? JURO_FISHING_PIER_POS.deckY
        : getTerrainHeightAt(activeWp.x, activeWp.z);
    currentTarget = _wanderTargetVec.set(activeWp.x, wpY, activeWp.z);
  } else {
    const pierTargetPos = myPierSlot ?? JURO_FISHING_PIER_POS;
    currentTarget = isHeadingToBedRef?.current
      ? _bedTargetVec.set(myBedSlot.x, getTerrainHeightAt(myBedSlot.x, myBedSlot.z), myBedSlot.z)
      : isHeadingToBenchRef?.current
      ? _benchTargetVec.set(JURO_BENCH_POS.x, JURO_BENCH_POS.seatY, JURO_BENCH_POS.z)
      : isHeadingToTrampolineRef?.current
      ? _trampolineTargetVec.set(
          JURO_TRAMPOLINE_POS.x,
          JURO_TRAMPOLINE_POS.surfaceY,
          JURO_TRAMPOLINE_POS.z
        )
      : isHeadingToPierRef?.current
      ? _pierTargetVec.set(
          pierTargetPos.x,
          JURO_FISHING_PIER_POS.deckY,
          pierTargetPos.z
        )
      : fsm.wanderTarget;
  }

  const dx = currentTarget.x - spring.position.x;
  const dz = currentTarget.z - spring.position.z;
  const dist = Math.hypot(dx, dz);

  if (dist <= 0.16) {
    waypointQueueRef.current = [];
    _targetVec.set(spring.position.x, restY, spring.position.z);
    spring.setTarget(_targetVec);
    if (!isPartner) {
      usePetStore.getState().setLastPosition({
        x: spring.position.x,
        y: restY,
        z: spring.position.z,
      });
    }
    if (groupRef.current) {
      groupRef.current.rotation.x = dampExp(groupRef.current.rotation.x, 0, 7.0, delta);
      groupRef.current.rotation.z = dampExp(groupRef.current.rotation.z, 0, 7.0, delta);
      groupRef.current.rotation.y = dampAngleExp(
        groupRef.current.rotation.y,
        faceCameraYaw,
        12.0,
        delta
      );
    }
    return { x: crawlScaleX, y: crawlScaleY, z: crawlScaleZ };
  }

  const dirX = dx / dist;
  const dirZ = dz / dist;
  const targetYaw = Math.atan2(dirX, dirZ);

  const currentYaw = groupRef.current ? groupRef.current.rotation.y : targetYaw;
  let turnDiff = (targetYaw - currentYaw) % (Math.PI * 2);
  turnDiff = ((turnDiff + Math.PI * 3) % (Math.PI * 2)) - Math.PI;

  if (groupRef.current) {
    const turnSpeed = Math.abs(turnDiff) > Math.PI * 0.35 ? 24.0 : 15.0;
    groupRef.current.rotation.y = dampAngleExp(groupRef.current.rotation.y, targetYaw, turnSpeed, delta);
  }

  const currInWater = isWaterAt(spring.position.x, spring.position.z);
  const alignFactor = Math.max(0.35, Math.cos(turnDiff));
  const boingScale = 1.0;

  let hopArc = 0;
  let hopWave = 0;
  let forwardImpulse = 1.0;
  let hopSpeed = 13.0;
  const hopsPerSec = 3.0;
  const cycle = t * hopsPerSec * Math.PI * 2;

  if (currInWater) {
    // Buoyant floating + paddling on water surface
    const swimCycle = t * 7.8;
    hopWave = Math.sin(swimCycle);
    hopSpeed = 9.6;
    crawlScaleY = 0.96 + hopWave * 0.05 * motionScale * boingScale;
    crawlScaleX = 1.02 - hopWave * 0.03 * motionScale * boingScale;
    crawlScaleZ = 1.02 - hopWave * 0.03 * motionScale * boingScale;
    hopArc = Math.max(0, hopWave) * (0.24 * currentPetScale) + Math.sin(t * 3.4) * 0.045;
  } else {
    // True parabolic leap cycle on land (~3 hops/sec): quick subtle crouch then high airtime
    const hopPhase = (t * hopsPerSec) % 1;
    if (hopPhase < 0.12) {
      const crouchT = Math.sin((hopPhase / 0.12) * Math.PI);
      crawlScaleY = 1.0 - crouchT * 0.07 * motionScale * boingScale;
      crawlScaleX = 1.0 + crouchT * 0.04 * motionScale * boingScale;
      crawlScaleZ = 1.0 + crouchT * 0.04 * motionScale * boingScale;
      forwardImpulse = 0.65;
      hopArc = 0;
      hopWave = -0.35 * crouchT;
    } else {
      const airT = (hopPhase - 0.12) / 0.88;
      const airArc = Math.sin(airT * Math.PI);
      hopArc = airArc * 1.18 * currentPetScale;
      // Subtle lift elongation without shrinking Juro
      const airStretch = airArc * 0.11 * motionScale * boingScale;
      crawlScaleY = 1.0 + airStretch;
      crawlScaleX = 1.0 - airStretch * 0.45;
      crawlScaleZ = 1.0 - airStretch * 0.45;
      forwardImpulse = 0.92 + airArc * 0.22;
      hopWave = airArc;
    }
  }
  const probeDist = Math.min(dist, 0.95);
  const { x: probeX, z: probeZ } = clampToCircularWorld(
    spring.position.x + dirX * probeDist,
    spring.position.z + dirZ * probeDist
  );
  const aheadGroundY = getWalkableSurfaceY(probeX, probeZ);
  const aheadInWater = isWaterAt(probeX, probeZ);

  const isSleepingOrHeading = storeState === "sleep" || (isHeadingToBedRef?.current ?? false);
  const isSittingOrHeadingToBench = isSittingOnBench || (isHeadingToBenchRef?.current ?? false);
  const isBouncingOrHeadingToTrampoline =
    isBouncingOnTrampoline || (isHeadingToTrampolineRef?.current ?? false);

  if (
    !currInWater &&
    !aheadInWater &&
    (aheadGroundY > currGroundY + 0.22 || aheadGroundY < currGroundY - 0.30)
  ) {
    const safeLanding = resolveHorizontalCollisions(
      probeX,
      probeZ,
      aheadGroundY,
      JURO_COLLISION_RADIUS * currentPetScale,
      true,
      isSleepingOrHeading,
      isSittingOrHeadingToBench,
      isBouncingOrHeadingToTrampoline
    );
    const landSurfaceY = getWalkableSurfaceY(safeLanding.x, safeLanding.z);
    j.active = true;
    j.elapsed = 0;
    soundEffects.playHop();
    j.duration = 0.22;
    j.startX = spring.position.x;
    j.startY = spring.position.y;
    j.startZ = spring.position.z;
    j.endX = safeLanding.x;
    j.endZ = safeLanding.z;
    j.endY = landSurfaceY + currentBottomOffset;
    j.peakY =
      Math.max(currGroundY, landSurfaceY) + currentBottomOffset + 1.18;

    const jumpDx = safeLanding.x - spring.position.x;
    const jumpDz = safeLanding.z - spring.position.z;
    if (Math.hypot(jumpDx, jumpDz) > 0.05 && groupRef.current) {
      groupRef.current.rotation.y = Math.atan2(jumpDx, jumpDz);
    }
    return { x: crawlScaleX, y: crawlScaleY, z: crawlScaleZ };
  }

  const step = Math.min(dist, hopSpeed * delta * forwardImpulse * motionScale * alignFactor);
  const scaledRadius = JURO_COLLISION_RADIUS * currentPetScale;
  const resolvedStep = resolveHorizontalCollisions(
    spring.position.x + dirX * step,
    spring.position.z + dirZ * step,
    currGroundY,
    scaledRadius,
    false,
    isSleepingOrHeading,
    isSittingOrHeadingToBench,
    isBouncingOrHeadingToTrampoline
  );

  let finalX = resolvedStep.x;
  let finalZ = resolvedStep.z;
  if (resolvedStep.hitObstacle) {
    const slideDist = step * 0.85;
    const rightSlide = resolveHorizontalCollisions(
      finalX - dirZ * slideDist,
      finalZ + dirX * slideDist,
      currGroundY,
      scaledRadius,
      false,
      isSleepingOrHeading,
      isSittingOrHeadingToBench,
      isBouncingOrHeadingToTrampoline
    );
    const leftSlide = resolveHorizontalCollisions(
      finalX + dirZ * slideDist,
      finalZ - dirX * slideDist,
      currGroundY,
      scaledRadius,
      false,
      isSleepingOrHeading,
      isSittingOrHeadingToBench,
      isBouncingOrHeadingToTrampoline
    );

    if (!rightSlide.hitObstacle && leftSlide.hitObstacle) {
      finalX = rightSlide.x;
      finalZ = rightSlide.z;
    } else if (!leftSlide.hitObstacle && rightSlide.hitObstacle) {
      finalX = leftSlide.x;
      finalZ = leftSlide.z;
    } else {
      const rightDist = Math.hypot(rightSlide.x - currentTarget.x, rightSlide.z - currentTarget.z);
      const leftDist = Math.hypot(leftSlide.x - currentTarget.x, leftSlide.z - currentTarget.z);
      const chosen = rightDist <= leftDist ? rightSlide : leftSlide;
      finalX = chosen.x;
      finalZ = chosen.z;
    }
  }

  const nextGroundY = getWalkableSurfaceY(finalX, finalZ);
  const inWaterStep = isWaterAt(finalX, finalZ);
  const waterFloat = inWaterStep ? Math.sin(t * 3.2) * 0.055 * motionScale : 0;
  _targetVec.set(finalX, nextGroundY + currentBottomOffset + hopArc + waterFloat, finalZ);
  spring.setTarget(_targetVec);

  if (groupRef.current) {
    const targetPitch = inWaterStep
      ? (Math.cos(t * 3.2) * 0.045 - 0.03) * motionScale
      : (hopWave * 0.06 - 0.02) * motionScale;
    const nextTurnDiff =
      ((targetYaw - groupRef.current.rotation.y + Math.PI) % (Math.PI * 2)) - Math.PI;
    const bankRoll = THREE.MathUtils.clamp(-nextTurnDiff * 0.22, -0.15, 0.15) * motionScale;
    const waddleRoll = Math.sin(cycle * 0.5) * (inWaterStep ? 0.08 : 0.05) * motionScale;
    groupRef.current.rotation.x = dampExp(groupRef.current.rotation.x, targetPitch, 9.0, delta);
    groupRef.current.rotation.z = dampExp(groupRef.current.rotation.z, bankRoll + waddleRoll, 9.0, delta);
  }

  return { x: crawlScaleX, y: crawlScaleY, z: crawlScaleZ };
}

export interface NonWanderStepParams {
  t: number;
  delta: number;
  currGroundY: number;
  restY: number;
  currentState: PetBehaviorState;
  isSleepy: boolean;
  motionScale: number;
  currentBottomOffset: number;
  fsm: BehaviorStateMachine;
  spring: SpringOscillator3D;
  groupRef: React.RefObject<THREE.Group | null>;
  fetchBallRef: React.RefObject<FetchBallState>;
  currentToyBeingPlayed: ToyItem | null;
  myBedSlot: { x: number; z: number };
  myBenchSlot?: { x: number; z: number };
  myPierSlot?: { x: number; z: number };
  isSittingOnBench: boolean;
  isBouncingOnTrampoline: boolean;
  isFishingOnPier?: boolean;
  isBlowingBubbles: boolean;
  faceCameraYaw?: number;
}

/**
 * Handles non-wander behaviors: curious, happy, play/fetch ball, bench sitting, trampoline, sleep, eating, idle.
 */
export function stepStationaryAndPlayState(params: NonWanderStepParams): CrawlScale {
  const {
    t,
    delta,
    currGroundY,
    restY,
    currentState,
    isSleepy,
    motionScale,
    currentBottomOffset,
    fsm,
    spring,
    groupRef,
    fetchBallRef,
    currentToyBeingPlayed,
    myBedSlot,
    myBenchSlot,
    myPierSlot,
    isSittingOnBench,
    isBouncingOnTrampoline,
    isFishingOnPier = false,
    isBlowingBubbles,
    faceCameraYaw = 0,
  } = params;

  let crawlScaleX = 1;
  let crawlScaleY = 1;
  let crawlScaleZ = 1;

  if (isBouncingOnTrampoline) {
    spring.position.x = JURO_TRAMPOLINE_POS.x;
    spring.position.z = JURO_TRAMPOLINE_POS.z;
    spring.target.x = JURO_TRAMPOLINE_POS.x;
    spring.target.z = JURO_TRAMPOLINE_POS.z;
    spring.velocity.x = 0;
    spring.velocity.z = 0;

    const bounceSpeed = 6.8;
    const bounceCycle = Math.sin(t * bounceSpeed);
    const jumpHeight = 1.35 * motionScale;

    if (bounceCycle >= 0) {
      // Airborne phase: high arc stretch
      const arc = Math.pow(bounceCycle, 0.85);
      const bounceY = JURO_TRAMPOLINE_POS.surfaceY + currentBottomOffset + arc * jumpHeight;
      _targetVec.set(JURO_TRAMPOLINE_POS.x, bounceY, JURO_TRAMPOLINE_POS.z);
      spring.setTarget(_targetVec);
      spring.position.y = bounceY;
      spring.velocity.y = 0;

      crawlScaleY = 1.0 + arc * 0.32;
      crawlScaleX = 1.0 - arc * 0.15;
      crawlScaleZ = 1.0 - arc * 0.15;
    } else {
      // Impact & compression on bouncy mushroom pad
      const impact = -bounceCycle;
      const capDepression = impact * 0.12;
      const bounceY =
        JURO_TRAMPOLINE_POS.surfaceY +
        currentBottomOffset * (1.0 - impact * 0.32) -
        capDepression;
      _targetVec.set(JURO_TRAMPOLINE_POS.x, bounceY, JURO_TRAMPOLINE_POS.z);
      spring.setTarget(_targetVec);
      spring.position.y = bounceY;
      spring.velocity.y = 0;

      crawlScaleY = 1.0 - impact * 0.38;
      crawlScaleX = 1.0 + impact * 0.28;
      crawlScaleZ = 1.0 + impact * 0.28;

      if (impact > 0.82 && t - _lastTrampolineBoingAt > 0.65) {
        _lastTrampolineBoingAt = t;
        soundEffects.playBoing();
      }
    }

    if (groupRef.current) {
      groupRef.current.rotation.y = dampAngleExp(groupRef.current.rotation.y, 0, 8.0, delta);
      groupRef.current.rotation.x = dampExp(
        groupRef.current.rotation.x,
        Math.sin(t * bounceSpeed) * 0.08 * motionScale,
        8.0,
        delta
      );
      groupRef.current.rotation.z = dampExp(
        groupRef.current.rotation.z,
        Math.cos(t * bounceSpeed) * 0.06 * motionScale,
        8.0,
        delta
      );
    }
  } else if (isSittingOnBench) {
    const targetBench = myBenchSlot ?? JURO_BENCH_POS;
    const distToBench = Math.hypot(
      spring.position.x - targetBench.x,
      spring.position.z - targetBench.z
    );
    if (distToBench > 0.04) {
      spring.position.x = dampExp(spring.position.x, targetBench.x, 10.0, delta);
      spring.position.z = dampExp(spring.position.z, targetBench.z, 10.0, delta);
    } else {
      spring.position.x = targetBench.x;
      spring.position.z = targetBench.z;
    }
    spring.target.x = targetBench.x;
    spring.target.z = targetBench.z;
    spring.velocity.x *= 0.1;
    spring.velocity.z *= 0.1;

    const sitY = JURO_BENCH_POS.seatY + currentBottomOffset * 0.92 + Math.sin(t * 2.2) * 0.008 * motionScale;
    _targetVec.set(targetBench.x, sitY, targetBench.z);
    spring.setTarget(_targetVec);

    crawlScaleY = 0.94 + Math.sin(t * 2.2) * 0.02 * motionScale;
    crawlScaleX = 1.04;
    crawlScaleZ = 1.04;

    if (groupRef.current) {
      groupRef.current.rotation.y = dampAngleExp(groupRef.current.rotation.y, JURO_BENCH_POS.rotY, 6.0, delta);
      groupRef.current.rotation.x = dampExp(groupRef.current.rotation.x, 0.03, 6.0, delta);
      groupRef.current.rotation.z = dampExp(
        groupRef.current.rotation.z,
        Math.sin(t * 1.6) * 0.015 * motionScale,
        6.0,
        delta
      );
    }
  } else if (isFishingOnPier) {
    const targetPier = myPierSlot ?? JURO_FISHING_PIER_POS;
    const distToPier = Math.hypot(
      spring.position.x - targetPier.x,
      spring.position.z - targetPier.z
    );
    if (distToPier > 0.04) {
      spring.position.x = dampExp(spring.position.x, targetPier.x, 12.0, delta);
      spring.position.z = dampExp(spring.position.z, targetPier.z, 12.0, delta);
    } else {
      spring.position.x = targetPier.x;
      spring.position.z = targetPier.z;
    }
    spring.target.x = targetPier.x;
    spring.target.z = targetPier.z;
    spring.velocity.x *= 0.1;
    spring.velocity.z *= 0.1;

    const standY =
      JURO_FISHING_PIER_POS.deckY +
      currentBottomOffset +
      Math.sin(t * 2.4) * 0.014 * motionScale;
    _targetVec.set(targetPier.x, standY, targetPier.z);
    spring.setTarget(_targetVec);

    crawlScaleY = 0.99 + Math.sin(t * 2.4) * 0.015 * motionScale;
    crawlScaleX = 1.01 - Math.sin(t * 2.4) * 0.01 * motionScale;
    crawlScaleZ = 1.01 - Math.sin(t * 2.4) * 0.01 * motionScale;

    if (groupRef.current) {
      groupRef.current.rotation.y = dampAngleExp(
        groupRef.current.rotation.y,
        JURO_FISHING_PIER_POS.rotY,
        12.0,
        delta
      );
      groupRef.current.rotation.x = dampExp(
        groupRef.current.rotation.x,
        0.06 + Math.sin(t * 1.8) * 0.012 * motionScale,
        8.0,
        delta
      );
      groupRef.current.rotation.z = dampExp(groupRef.current.rotation.z, 0, 8.0, delta);
    }
  } else if (currentState === "curious") {
    _targetVec.set(
      spring.position.x,
      restY + Math.sin(t * 1.5) * 0.025 * motionScale,
      spring.position.z
    );
    spring.setTarget(_targetVec);

    if (groupRef.current) {
      groupRef.current.rotation.z = dampExp(groupRef.current.rotation.z, 0.12 * motionScale, 6.0, delta);
      groupRef.current.rotation.y = dampAngleExp(
        groupRef.current.rotation.y,
        fsm.lookTarget.x * 0.45,
        6.0,
        delta
      );
    }
  } else if (currentState === "happy") {
    const bounceY = restY + Math.abs(Math.sin(t * 7)) * 0.24 * motionScale;
    _targetVec.set(spring.position.x, bounceY, spring.position.z);
    spring.setTarget(_targetVec);

    if (groupRef.current) {
      groupRef.current.rotation.z = dampExp(
        groupRef.current.rotation.z,
        Math.sin(t * 7) * 0.07 * motionScale,
        12.0,
        delta
      );
      groupRef.current.rotation.y = dampAngleExp(groupRef.current.rotation.y, 0, 6.0, delta);
    }
  } else if (currentState === "play") {
    if (currentToyBeingPlayed?.id === "bounce-ball") {
      const fb = fetchBallRef.current;
      if (fb.stage === "throwing") {
        const lookAngle = Math.atan2(fb.ballX - spring.position.x, fb.ballZ - spring.position.z);
        if (groupRef.current) {
          groupRef.current.rotation.y = dampAngleExp(groupRef.current.rotation.y, lookAngle, 12.0, delta);
        }
        const anticipHop = restY + Math.abs(Math.sin(t * 8)) * 0.08 * motionScale;
        _targetVec.set(spring.position.x, anticipHop, spring.position.z);
        spring.setTarget(_targetVec);
      } else if (fb.stage === "bouncing" || fb.stage === "ground") {
        const dx = fb.targetX - spring.position.x;
        const dz = fb.targetZ - spring.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.42) {
          const dirX = dx / dist;
          const dirZ = dz / dist;
          const targetYaw = Math.atan2(dirX, dirZ);
          const currentYaw = groupRef.current ? groupRef.current.rotation.y : targetYaw;
          let turnDiff = (targetYaw - currentYaw) % (Math.PI * 2);
          turnDiff = ((turnDiff + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
          const alignFactor = Math.max(0, Math.cos(turnDiff));

          if (groupRef.current) {
            const turnSpeed = Math.abs(turnDiff) > Math.PI * 0.35 ? 20.0 : 14.0;
            groupRef.current.rotation.y = dampAngleExp(groupRef.current.rotation.y, targetYaw, turnSpeed, delta);
          }

          const cycle = t * 7.5;
          const wave = Math.sin(cycle);
          const stepSpeed = wave >= 0 ? 2.4 : 3.4;
          const step = Math.min(dist, stepSpeed * delta * motionScale * alignFactor);
          const resolved = resolveHorizontalCollisions(
            spring.position.x + dirX * step,
            spring.position.z + dirZ * step,
            currGroundY,
            JURO_COLLISION_RADIUS,
            true,
            false
          );

          crawlScaleZ = 1 + wave * 0.22 * motionScale;
          crawlScaleX = 1 - wave * 0.12 * motionScale;
          crawlScaleY = 1 - wave * 0.10 * motionScale;

          const nextGroundY = getWalkableSurfaceY(resolved.x, resolved.z);
          _targetVec.set(resolved.x, nextGroundY + currentBottomOffset, resolved.z);
          spring.setTarget(_targetVec);
        } else {
          fb.stage = "caught";
          fb.timer = 0;
          soundEffects.playHappy();
          soundEffects.playHop();
          spring.applyImpulse(_impulseJump);
          _targetVec.set(spring.position.x, restY, spring.position.z);
          spring.setTarget(_targetVec);
        }
      } else if (fb.stage === "caught") {
        const happyHop = restY + Math.abs(Math.sin(t * 8)) * 0.18 * motionScale;
        _targetVec.set(spring.position.x, happyHop, spring.position.z);
        spring.setTarget(_targetVec);
        if (groupRef.current) {
          groupRef.current.rotation.z = dampExp(
            groupRef.current.rotation.z,
            Math.sin(t * 10) * 0.08 * motionScale,
            14.0,
            delta
          );
        }
      } else {
        _targetVec.set(spring.position.x, restY, spring.position.z);
        spring.setTarget(_targetVec);
      }
    } else {
      const bounceY = restY + Math.abs(Math.sin(t * 7)) * 0.24 * motionScale;
      _targetVec.set(spring.position.x, bounceY, spring.position.z);
      spring.setTarget(_targetVec);
      if (groupRef.current) {
        groupRef.current.rotation.z = dampExp(
          groupRef.current.rotation.z,
          Math.sin(t * 7) * 0.07 * motionScale,
          12.0,
          delta
        );
        groupRef.current.rotation.y = dampAngleExp(groupRef.current.rotation.y, 0, 6.0, delta);
      }
    }
  } else if (currentState === "sleep") {
    const sleepTarget = myBedSlot;
    const distToBed = Math.hypot(spring.position.x - sleepTarget.x, spring.position.z - sleepTarget.z);
    if (distToBed > 0.04) {
      spring.position.x = dampExp(spring.position.x, sleepTarget.x, 10.0, delta);
      spring.position.z = dampExp(spring.position.z, sleepTarget.z, 10.0, delta);
    } else {
      spring.position.x = sleepTarget.x;
      spring.position.z = sleepTarget.z;
    }
    spring.target.x = sleepTarget.x;
    spring.target.z = sleepTarget.z;
    spring.velocity.x *= 0.1;
    spring.velocity.z *= 0.1;

    const targetGroundY = getTerrainHeightAt(sleepTarget.x, sleepTarget.z);
    const sleepCenterY = targetGroundY + 0.36 + currentBottomOffset * 0.88;
    _targetVec.set(sleepTarget.x, sleepCenterY, sleepTarget.z);
    spring.setTarget(_targetVec);
    if (groupRef.current) {
      const gentleSway = -0.04 + Math.sin(t * 1.1) * 0.015 * motionScale;
      groupRef.current.rotation.z = dampExp(groupRef.current.rotation.z, gentleSway, 5.0, delta);
      groupRef.current.rotation.x = dampExp(groupRef.current.rotation.x, 0.02, 5.0, delta);
      groupRef.current.rotation.y = dampAngleExp(groupRef.current.rotation.y, Math.PI * 0.5, 6.0, delta);
    }
  } else if (currentState === "eating") {
    const chewY = restY + Math.sin(t * 14) * 0.015 * motionScale;
    _targetVec.set(spring.position.x, chewY, spring.position.z);
    spring.setTarget(_targetVec);
    if (groupRef.current) {
      groupRef.current.rotation.x = dampExp(groupRef.current.rotation.x, 0.08, 10.0, delta);
      groupRef.current.rotation.y = dampAngleExp(groupRef.current.rotation.y, 0, 9.0, delta);
    }
  } else if (isBlowingBubbles) {
    const bubbleExcitedHop = restY + Math.abs(Math.sin(t * 7.5)) * 0.1 * motionScale;
    _targetVec.set(spring.position.x, bubbleExcitedHop, spring.position.z);
    spring.setTarget(_targetVec);
    if (groupRef.current) {
      groupRef.current.rotation.z = dampExp(
        groupRef.current.rotation.z,
        Math.sin(t * 8) * 0.05 * motionScale,
        10.0,
        delta
      );
      groupRef.current.rotation.y = dampAngleExp(groupRef.current.rotation.y, 0, 6.0, delta);
    }
  } else {
    const floatingInWater = isWaterAt(spring.position.x, spring.position.z);
    const idleBobRate = floatingInWater ? 2.4 : isSleepy ? 1.0 : 1.8;
    const idleBobAmp = floatingInWater ? 0.058 : isSleepy ? 0.007 : 0.02;
    const idleY = restY + Math.sin(t * idleBobRate) * idleBobAmp * motionScale;
    _targetVec.set(spring.position.x, idleY, spring.position.z);
    spring.setTarget(_targetVec);
    if (groupRef.current) {
      const targetRoll = floatingInWater ? Math.sin(t * 1.9) * 0.055 * motionScale : 0;
      const targetPitch = floatingInWater ? Math.cos(t * 2.1) * 0.04 * motionScale : 0;
      groupRef.current.rotation.z = dampExp(groupRef.current.rotation.z, targetRoll, 5.5, delta);
      groupRef.current.rotation.x = dampExp(groupRef.current.rotation.x, targetPitch, 5.5, delta);
      groupRef.current.rotation.y = dampAngleExp(
        groupRef.current.rotation.y,
        faceCameraYaw,
        10.0,
        delta
      );
    }
  }

  return { x: crawlScaleX, y: crawlScaleY, z: crawlScaleZ };
}
