import type React from "react";
import * as THREE from "three";
import type { BehaviorStateMachine } from "../../../engine/behavior/BehaviorStateMachine";
import type { SpringOscillator3D } from "../../../engine/physics/SpringOscillator";
import type { PetBehaviorState, ToyItem } from "../../../types/pet";
import type { JuroMotionProfile } from "../../../domain/cognition/personalityEngine";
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
import { SWIM_BASE_MOVE_SPEED, computeSwimKinematics } from "./swimMotion";

const _targetVec = new THREE.Vector3();
const _bedTargetVec = new THREE.Vector3();
const _benchTargetVec = new THREE.Vector3();
const _trampolineTargetVec = new THREE.Vector3();
const _pierTargetVec = new THREE.Vector3();
const _wanderTargetVec = new THREE.Vector3();
const _impulseDown = new THREE.Vector3(0, -0.35, 0);
const _impulseJump = new THREE.Vector3(0, 2.8, 0);

function shortestAngleDiff(from: number, to: number): number {
  let diff = (to - from) % (Math.PI * 2);
  diff = ((diff + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return diff;
}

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
  motionProfile: JuroMotionProfile;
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
  myBenchSlot?: { x: number; z: number };
  myPierSlot?: { x: number; z: number };
  myTrampolineSlot?: { x: number; z: number; surfaceY: number };
  isHeadingToBedRef?: React.RefObject<boolean>;
  isHeadingToBenchRef?: React.RefObject<boolean>;
  isSittingOnBench: boolean;
  isHeadingToTrampolineRef?: React.RefObject<boolean>;
  isBouncingOnTrampoline: boolean;
  isHeadingToPierRef?: React.RefObject<boolean>;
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
    motionProfile,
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
    myBenchSlot,
    myPierSlot,
    myTrampolineSlot,
    isHeadingToBedRef,
    isHeadingToBenchRef,
    isSittingOnBench,
    isHeadingToTrampolineRef,
    isBouncingOnTrampoline,
    isHeadingToPierRef,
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
    if (Math.hypot(jumpDx, jumpDz) > 0.12 && groupRef.current) {
      const jumpYaw = Math.atan2(jumpDx, jumpDz);
      groupRef.current.rotation.y = dampAngleExp(groupRef.current.rotation.y, jumpYaw, 9.5, delta);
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
    const trampolineTargetPos = myTrampolineSlot ?? JURO_TRAMPOLINE_POS;
    const wpY =
      isLast && isHeadingToBenchRef?.current
        ? JURO_BENCH_POS.seatY
        : isLast && isHeadingToTrampolineRef?.current
        ? trampolineTargetPos.surfaceY
        : isLast && isHeadingToPierRef?.current
        ? JURO_FISHING_PIER_POS.deckY
        : getTerrainHeightAt(activeWp.x, activeWp.z);
    currentTarget = _wanderTargetVec.set(activeWp.x, wpY, activeWp.z);
  } else {
    const benchTargetPos = myBenchSlot ?? JURO_BENCH_POS;
    const pierTargetPos = myPierSlot ?? JURO_FISHING_PIER_POS;
    const trampolineTargetPos = myTrampolineSlot ?? JURO_TRAMPOLINE_POS;
    currentTarget = isHeadingToBedRef?.current
      ? _bedTargetVec.set(myBedSlot.x, getTerrainHeightAt(myBedSlot.x, myBedSlot.z), myBedSlot.z)
      : isHeadingToBenchRef?.current
      ? _benchTargetVec.set(benchTargetPos.x, JURO_BENCH_POS.seatY, benchTargetPos.z)
      : isHeadingToTrampolineRef?.current
      ? _trampolineTargetVec.set(
          trampolineTargetPos.x,
          trampolineTargetPos.surfaceY,
          trampolineTargetPos.z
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
    }
    return { x: crawlScaleX, y: crawlScaleY, z: crawlScaleZ };
  }

  const dirX = dx / dist;
  const dirZ = dz / dist;

  // Compute smooth lookahead heading so A* grid corners curve naturally instead of snapping 45-90 deg,
  // and freeze heading near the final stop (dist < 0.42) so tiny spring overshoots never whip Juro left/right.
  const isFinalLeg = waypointQueueRef.current.length <= 1;
  let lookX = dx;
  let lookZ = dz;
  if (waypointQueueRef.current.length > 1 && dist < 1.35) {
    const upcomingWp = waypointQueueRef.current[1];
    const blend = THREE.MathUtils.clamp(1 - dist / 1.35, 0, 0.72);
    const nextDx = upcomingWp.x - spring.position.x;
    const nextDz = upcomingWp.z - spring.position.z;
    lookX = THREE.MathUtils.lerp(dx, nextDx, blend);
    lookZ = THREE.MathUtils.lerp(dz, nextDz, blend);
  }

  const currentYaw = groupRef.current ? groupRef.current.rotation.y : Math.atan2(dirX, dirZ);
  const shouldUpdateYaw = !(isFinalLeg && dist < 0.42) && Math.hypot(lookX, lookZ) > 0.18;
  const targetYaw = shouldUpdateYaw ? Math.atan2(lookX, lookZ) : currentYaw;
  const turnDiff = shortestAngleDiff(currentYaw, targetYaw);

  if (groupRef.current && shouldUpdateYaw) {
    const turnSpeed = Math.abs(turnDiff) > Math.PI * 0.45 ? 10.5 : 7.5;
    groupRef.current.rotation.y = dampAngleExp(
      groupRef.current.rotation.y,
      targetYaw,
      turnSpeed,
      delta
    );
  }

  const currInWater = isWaterAt(spring.position.x, spring.position.z);
  const alignFactor = Math.max(0.55, Math.cos(turnDiff));
  const boingScale = 1.0;

  let hopArc = 0;
  let forwardImpulse = 1.0;
  let hopSpeed = 18.8 * motionProfile.hopSpeedFactor;
  const hopsPerSec = motionProfile.hopsPerSec;
  const cycle = t * hopsPerSec * Math.PI * 2;
  let hopPitchBias = 0;

  const swimKinematics = currInWater
    ? computeSwimKinematics(t, motionScale * boingScale, true)
    : null;

  if (swimKinematics) {
    hopSpeed = 16.5 * Math.max(0.8, motionProfile.hopSpeedFactor);
    crawlScaleX = swimKinematics.crawlScale.x;
    crawlScaleY = swimKinematics.crawlScale.y;
    crawlScaleZ = swimKinematics.crawlScale.z;
    hopArc = 0;
  } else {
    // Three-phase organic leap cycle: anticipation crouch -> elastic arc -> soft landing settle
    const hopPhase = (t * hopsPerSec) % 1;
    const crouchEnd = motionProfile.crouchRatio;
    const landStart = 0.86;
    if (hopPhase < crouchEnd) {
      const crouchT = Math.sin((hopPhase / crouchEnd) * Math.PI);
      crawlScaleY = 1.0 - crouchT * 0.085 * motionScale * boingScale;
      crawlScaleX = 1.0 + crouchT * 0.05 * motionScale * boingScale;
      crawlScaleZ = 1.0 + crouchT * 0.05 * motionScale * boingScale;
      forwardImpulse = 0.72;
      hopArc = 0;
      hopPitchBias = 0.045 * crouchT;
    } else if (hopPhase < landStart) {
      const airT = (hopPhase - crouchEnd) / (landStart - crouchEnd);
      const airArc = Math.sin(airT * Math.PI);
      hopArc = airArc * 0.88 * motionProfile.hopArcFactor * currentPetScale;
      const airStretch = airArc * (0.095 + 0.03 * motionProfile.hopArcFactor) * motionScale * boingScale;
      crawlScaleY = 1.0 + airStretch;
      crawlScaleX = 1.0 - airStretch * 0.46;
      crawlScaleZ = 1.0 - airStretch * 0.46;
      forwardImpulse = 0.98 + airArc * 0.28;
      // Subtle nose-up launch transitioning to nose-down descent
      hopPitchBias = (airT - 0.45) * 0.14;
    } else {
      const landT = Math.sin(((hopPhase - landStart) / (1 - landStart)) * Math.PI);
      crawlScaleY = 1.0 - landT * 0.07 * motionScale * boingScale;
      crawlScaleX = 1.0 + landT * 0.042 * motionScale * boingScale;
      crawlScaleZ = 1.0 + landT * 0.042 * motionScale * boingScale;
      forwardImpulse = 0.82;
      hopArc = 0;
      hopPitchBias = 0.03 * landT;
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
    if (Math.hypot(jumpDx, jumpDz) > 0.12 && groupRef.current) {
      const jumpYaw = Math.atan2(jumpDx, jumpDz);
      groupRef.current.rotation.y = dampAngleExp(groupRef.current.rotation.y, jumpYaw, 9.5, delta);
    }
    return { x: crawlScaleX, y: crawlScaleY, z: crawlScaleZ };
  }

  // Gunakan jarak lead referensi 60Hz agar kecepatan gerak berbasis spring tetap konsisten di layar HP 90Hz/120Hz
  const springLeadRefDt = 1 / 60;
  const step = Math.min(dist, hopSpeed * springLeadRefDt * forwardImpulse * motionScale * alignFactor);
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
  const stepSwim = inWaterStep ? computeSwimKinematics(t, motionScale, true) : null;
  const waterFloat = stepSwim ? stepSwim.waterFloat : 0;
  if (inWaterStep) {
    // Keep horizontal swimming butter-smooth without spring lag/rubber-banding
    const dtClamped = Math.min(delta, 0.05);
    const swimMoveSpeed = SWIM_BASE_MOVE_SPEED * Math.max(0.85, motionProfile.hopSpeedFactor) * motionScale;
    const swimStep = Math.min(dist, swimMoveSpeed * dtClamped);
    const smoothSwim = resolveHorizontalCollisions(
      spring.position.x + dirX * swimStep,
      spring.position.z + dirZ * swimStep,
      currGroundY,
      scaledRadius,
      false,
      isSleepingOrHeading,
      isSittingOrHeadingToBench,
      isBouncingOrHeadingToTrampoline
    );
    spring.position.x = smoothSwim.x;
    spring.position.z = smoothSwim.z;
    spring.velocity.x = 0;
    spring.velocity.z = 0;
    const swimSurfaceY = getWalkableSurfaceY(smoothSwim.x, smoothSwim.z);
    _targetVec.set(smoothSwim.x, swimSurfaceY + currentBottomOffset + waterFloat, smoothSwim.z);
  } else {
    _targetVec.set(finalX, nextGroundY + currentBottomOffset + hopArc + waterFloat, finalZ);
  }
  spring.setTarget(_targetVec);

  if (groupRef.current) {
    const targetPitch = stepSwim
      ? stepSwim.targetPitch
      : (hopPitchBias + motionProfile.idlePitchBias * 0.65) * motionScale;
    const nextTurnDiff = shortestAngleDiff(groupRef.current.rotation.y, targetYaw);
    const bankRoll = THREE.MathUtils.clamp(-nextTurnDiff * 0.18, -0.11, 0.11) * motionScale;
    const waddleRoll = stepSwim
      ? stepSwim.targetRoll
      : Math.sin(cycle * 0.5) * 0.055 * motionScale;
    groupRef.current.rotation.x = dampExp(groupRef.current.rotation.x, targetPitch, 10.0, delta);
    groupRef.current.rotation.z = dampExp(groupRef.current.rotation.z, bankRoll + waddleRoll, 10.0, delta);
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
  motionProfile: JuroMotionProfile;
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
  myTrampolineSlot?: { x: number; z: number; surfaceY: number };
  isSittingOnBench: boolean;
  isBouncingOnTrampoline: boolean;
  isFishingOnPier?: boolean;
  isBlowingBubbles: boolean;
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
    motionProfile,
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
    myTrampolineSlot,
    isSittingOnBench,
    isBouncingOnTrampoline,
    isFishingOnPier = false,
    isBlowingBubbles,
  } = params;

  let crawlScaleX = 1;
  let crawlScaleY = 1;
  let crawlScaleZ = 1;

  if (isBouncingOnTrampoline) {
    const targetTrampoline = myTrampolineSlot ?? JURO_TRAMPOLINE_POS;
    spring.position.x = targetTrampoline.x;
    spring.position.z = targetTrampoline.z;
    spring.target.x = targetTrampoline.x;
    spring.target.z = targetTrampoline.z;
    spring.velocity.x = 0;
    spring.velocity.z = 0;

    const bounceSpeed = 6.8;
    const bounceCycle = Math.sin(t * bounceSpeed);
    const jumpHeight = 1.35 * motionScale;

    if (bounceCycle >= 0) {
      // Airborne phase: high arc stretch
      const arc = Math.pow(bounceCycle, 0.85);
      const bounceY = targetTrampoline.surfaceY + currentBottomOffset + arc * jumpHeight;
      _targetVec.set(targetTrampoline.x, bounceY, targetTrampoline.z);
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
        targetTrampoline.surfaceY +
        currentBottomOffset * (1.0 - impact * 0.32) -
        capDepression;
      _targetVec.set(targetTrampoline.x, bounceY, targetTrampoline.z);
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
      // Hadapkan badan Juro lurus ke depan (+Z) saat memantul di trampolin agar seragam saat mode pairing
      groupRef.current.rotation.y = dampAngleExp(
        groupRef.current.rotation.y,
        0,
        10.0,
        delta
      );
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
    const lookSide = fsm.lookTarget.x >= 0 ? 1 : -1;
    const curiousBob = Math.sin(t * 2.1) * 0.026 * motionScale;
    _targetVec.set(spring.position.x, restY + curiousBob, spring.position.z);
    spring.setTarget(_targetVec);

    if (groupRef.current) {
      const targetTiltZ = lookSide * (0.135 + Math.sin(t * 1.4) * 0.025) * motionScale;
      const targetTiltX = (0.055 + motionProfile.idlePitchBias * 0.5 + Math.cos(t * 1.9) * 0.02) * motionScale;
      groupRef.current.rotation.z = dampExp(groupRef.current.rotation.z, targetTiltZ, 6.5, delta);
      groupRef.current.rotation.x = dampExp(groupRef.current.rotation.x, targetTiltX, 6.5, delta);
    }
  } else if (currentState === "happy") {
    const happyFreq = motionProfile.mood === "butterfly_joy" ? 7.8 : 7.0;
    const bounceWave = Math.abs(Math.sin(t * happyFreq));
    const bounceY = restY + bounceWave * 0.24 * motionScale;
    _targetVec.set(spring.position.x, bounceY, spring.position.z);
    spring.setTarget(_targetVec);

    crawlScaleY = 0.96 + bounceWave * 0.09 * motionScale;
    crawlScaleX = 1.02 - bounceWave * 0.045 * motionScale;
    crawlScaleZ = 1.02 - bounceWave * 0.045 * motionScale;

    if (groupRef.current) {
      groupRef.current.rotation.z = dampExp(
        groupRef.current.rotation.z,
        Math.sin(t * happyFreq) * 0.075 * motionScale,
        12.0,
        delta
      );
      groupRef.current.rotation.x = dampExp(
        groupRef.current.rotation.x,
        -0.025 * motionScale,
        9.0,
        delta
      );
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
          const turnDiff = shortestAngleDiff(currentYaw, targetYaw);
          const alignFactor = Math.max(0, Math.cos(turnDiff));

          if (groupRef.current) {
            const turnSpeed = Math.abs(turnDiff) > Math.PI * 0.45 ? 10.5 : 8.0;
            groupRef.current.rotation.y = dampAngleExp(
              groupRef.current.rotation.y,
              targetYaw,
              turnSpeed,
              delta
            );
          }

          const cycle = t * 7.5;
          const wave = Math.sin(cycle);
          const stepSpeed = wave >= 0 ? 2.4 : 3.4;
          const step = Math.min(dist, stepSpeed * (1 / 60) * motionScale * alignFactor);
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
    }
  } else {
    const floatingInWater = isWaterAt(spring.position.x, spring.position.z);
    const idleBobRate = floatingInWater ? 2.4 : motionProfile.breathRate * 0.78;
    const idleBobAmp = floatingInWater ? 0.058 : isSleepy ? 0.008 : 0.018 + motionProfile.breathAmp * 0.25;
    const harmonicBob =
      Math.sin(t * idleBobRate) * idleBobAmp +
      Math.sin(t * idleBobRate * 0.48 + 1.1) * (idleBobAmp * 0.3);
    const idleY = restY + harmonicBob * motionScale;
    _targetVec.set(spring.position.x, idleY, spring.position.z);
    spring.setTarget(_targetVec);

    if (groupRef.current) {
      let targetRoll = floatingInWater
        ? Math.sin(t * 1.9) * 0.055 * motionScale
        : (Math.sin(t * 0.92) * motionProfile.idleSwayAmp +
            Math.cos(t * 0.47) * (motionProfile.idleSwayAmp * 0.45)) *
          motionScale;
      let targetPitch = floatingInWater
        ? Math.cos(t * 2.1) * 0.04 * motionScale
        : (motionProfile.idlePitchBias + Math.sin(t * motionProfile.breathRate * 0.5) * 0.018) *
          motionScale;

      if (!floatingInWater && motionProfile.mood === "sleepy") {
        // Gentle drowsy forward head-nod that softly catches itself
        const nodCycle = (t * 0.42) % 1;
        const drowsyNod = nodCycle < 0.72 ? Math.pow(nodCycle / 0.72, 2) * 0.09 : (1 - (nodCycle - 0.72) / 0.28) * 0.09;
        targetPitch += drowsyNod * motionScale;
      } else if (!floatingInWater && motionProfile.mood === "angry") {
        // Brisk puffed huff sway
        targetRoll += Math.sin(t * 6.4) * 0.024 * motionScale;
      } else if (!floatingInWater && motionProfile.mood === "hungry") {
        // Subtle sniffing micro-nods
        targetPitch += Math.sin(t * 3.1) * 0.022 * motionScale;
      }

      groupRef.current.rotation.z = dampExp(groupRef.current.rotation.z, targetRoll, 5.8, delta);
      groupRef.current.rotation.x = dampExp(groupRef.current.rotation.x, targetPitch, 5.8, delta);
    }
  }

  return { x: crawlScaleX, y: crawlScaleY, z: crawlScaleZ };
}
