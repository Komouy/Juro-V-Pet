import type React from "react";
import * as THREE from "three";
import type { BehaviorStateMachine } from "../../engine/behavior/BehaviorStateMachine";
import type { SpringOscillator3D } from "../../engine/physics/SpringOscillator";
import type { PetAttributes, PetBehaviorState, ToyItem } from "../../types/pet";
import { soundEffects } from "../../engine/audio/soundEffects";
import {
  FULL_BELLY_ANIM_DURATION_MS,
  JUNK_BLOAT_DURATION_MS,
  SUGAR_RUSH_DURATION_MS,
  usePetStore,
} from "../../stores/petStore";
import { usePersonalityStore } from "../../stores/personalityStore";
import { computeJuroMotionProfile } from "../../domain/cognition/personalityEngine";
import {
  BASE_GROUND_Y,
  WATER_SURFACE_Y,
  getTerrainHeightAt,
  getWalkableSurfaceY,
  isWaterAt,
  resolveHorizontalCollisions,
} from "../../engine/world/mapTerrain";
import { findPath, getGlobalNavGrid } from "../../engine/world/pathfinding";
import {
  BODY_BOTTOM_LOCAL,
  JURO_COLLISION_RADIUS,
  dampAngleExp,
  dampExp,
  type BathLiveState,
  type FetchBallState,
  type JumpState,
  type JuroScreenTarget,
} from "./juroTypes";
import type { InterpolatedPose } from "../multiplayer/PartnerInterpolationBuffer";
import {
  checkLandmarkArrivals,
  resolveLandmarkSurfaceY,
  type PierHeadingState,
} from "./navigation/walkPlanner";
import { stepStationaryAndPlayState, stepWanderLocomotion } from "./navigation/hopMovement";
import {
  SWIM_BASE_MOVE_SPEED,
  SWIM_SPRING_DAMPING,
  SWIM_SPRING_STIFFNESS,
  computeSwimKinematics,
} from "./navigation/swimMotion";
import {
  isJuroAnalogActive,
  isJuroAnalogIdleCooldownActive,
  juroAnalogInput,
} from "./analogInput";

export { enqueueWalkPath } from "./navigation/walkPlanner";

const _projCenter = new THREE.Vector3();
const _projEdge = new THREE.Vector3();
const _analogForward = new THREE.Vector3();
const _analogRight = new THREE.Vector3();
const _analogUp = new THREE.Vector3(0, 1, 0);
const _wasInWaterMap = new WeakMap<SpringOscillator3D, boolean>();
const _fullBellyBaseYawMap = new WeakMap<SpringOscillator3D, number>();
const _wanderStallMap = new WeakMap<
  SpringOscillator3D,
  { lastX: number; lastZ: number; stallTime: number; repathCount: number }
>();

interface MovementStepParams {
  t: number;
  delta: number;
  isPartner?: boolean;
  partnerPose?: InterpolatedPose | null;
  currentState: PetBehaviorState;
  storeState: PetBehaviorState;
  isSleepy: boolean;
  isSleepingNow: boolean;
  isEatingNow: boolean;
  isPlayingToyNow: boolean;
  motionScale: number;
  currentPetScale: number;
  currentBottomOffset: number;
  liveAttributes: PetAttributes;
  liveBath: BathLiveState | undefined;
  fsm: BehaviorStateMachine;
  spring: SpringOscillator3D;
  groupRef: React.RefObject<THREE.Group | null>;
  shadowRef: React.RefObject<THREE.Mesh | null>;
  jumpRef: React.RefObject<JumpState>;
  waypointQueueRef: React.RefObject<Array<{ x: number; z: number }>>;
  lastFsmWanderRef: React.RefObject<THREE.Vector3>;
  blockedTimerRef: React.RefObject<number>;
  bedHeadingTimerRef: React.RefObject<number>;
  pierHeadingStateRef?: React.RefObject<PierHeadingState>;
  wakeCooldownRef: React.RefObject<number>;
  snoreTimerRef: React.RefObject<number>;
  scrubSoundTimerRef: React.RefObject<number>;
  tummyRumbleTimer: React.RefObject<{ nextRumble: number; timer: number }>;
  sleepyYawnTimer: React.RefObject<{ nextYawn: number; timer: number }>;
  dizzyRef: React.RefObject<{ buildup: number; timer: number; lastSoundAt: number; dragAge: number }>;
  fetchBallRef: React.RefObject<FetchBallState>;
  currentToyBeingPlayed: ToyItem | null;
  myBedSlot: { x: number; z: number };
  myBenchSlot?: { x: number; z: number };
  myPierSlot?: { x: number; z: number };
  myTrampolineSlot?: { x: number; z: number; surfaceY: number };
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
  isFishingOnPier?: boolean;
  isBlowingBubbles: boolean;
  isDraggingFood: boolean;
  camera: THREE.Camera;
  size: { width: number; height: number };
  juroScreenPosRef?: React.RefObject<JuroScreenTarget>;
  juroWorldPosRef?: React.RefObject<THREE.Vector3>;
  juroYawRef?: React.RefObject<number>;
}

/**
 * Advances Juro's locomotion, landmark arrivals, spring physics, collision resolution,
 * scale/squash-and-stretch, screen projection, and contact shadow in one frame.
 */
export function stepJuroMovementAndPhysics(params: MovementStepParams): number {
  const {
    t,
    delta,
    isPartner = false,
    partnerPose = null,
    currentState,
    storeState,
    isSleepy,
    isSleepingNow,
    isEatingNow,
    isPlayingToyNow,
    motionScale,
    currentPetScale,
    currentBottomOffset,
    liveAttributes,
    liveBath,
    fsm,
    spring,
    groupRef,
    shadowRef,
    jumpRef,
    waypointQueueRef,
    lastFsmWanderRef,
    blockedTimerRef,
    bedHeadingTimerRef,
    pierHeadingStateRef,
    wakeCooldownRef,
    snoreTimerRef,
    scrubSoundTimerRef,
    tummyRumbleTimer,
    sleepyYawnTimer,
    dizzyRef,
    fetchBallRef,
    currentToyBeingPlayed,
    myBedSlot,
    myBenchSlot,
    myPierSlot,
    myTrampolineSlot,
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
    isFishingOnPier = false,
    isBlowingBubbles,
    isDraggingFood,
    camera,
    size,
    juroScreenPosRef,
    juroWorldPosRef,
    juroYawRef,
  } = params;

  if (!isPartner) {
    checkLandmarkArrivals({
      delta,
      currentState,
      isEatingNow,
      isScrubbing: Boolean(liveBath?.isScrubbing),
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
    });
  }

  const currGroundY = getWalkableSurfaceY(spring.position.x, spring.position.z);
  const restY = currGroundY + currentBottomOffset;

  const butterflyActiveUntil = usePersonalityStore.getState().butterflyActiveUntil;
  const isButterflyActive = butterflyActiveUntil > 0 && Date.now() < butterflyActiveUntil;
  const isHeadingToLandmark = Boolean(
    isHeadingToBedRef?.current ||
      isHeadingToBenchRef?.current ||
      isHeadingToTrampolineRef?.current ||
      isHeadingToPierRef?.current
  );
  const liveStore = isPartner ? null : usePetStore.getState();
  const nowEffectMs = Date.now();
  const sugarRushRemain = liveStore ? Math.max(0, liveStore.sugarRushUntil - nowEffectMs) : 0;
  const sugarRushWeight =
    !isSleepingNow && sugarRushRemain > 0
      ? Math.min(1, sugarRushRemain / Math.min(2500, SUGAR_RUSH_DURATION_MS))
      : 0;
  const junkBloatRemain = liveStore ? Math.max(0, liveStore.junkBloatUntil - nowEffectMs) : 0;
  const junkBloatWeight =
    !isSleepingNow && junkBloatRemain > 0
      ? Math.min(1, junkBloatRemain / Math.min(3000, JUNK_BLOAT_DURATION_MS)) *
        (liveStore?.junkBloatIntensity ?? 0.6)
      : 0;

  const baseMotionProfile = computeJuroMotionProfile(liveAttributes, {
    butterflyActive: isButterflyActive,
    isSleeping: isSleepingNow,
    isDizzy: !isSleepingNow && dizzyRef.current.timer > 0,
    isHeadingToLandmark,
    isCuriousState: currentState === "curious",
  });

  // Modulate Juro's live locomotion & spring feel when sugar-rushed or chubby-bloated
  const motionProfile =
    sugarRushWeight > 0 || junkBloatWeight > 0
      ? {
          ...baseMotionProfile,
          hopSpeedFactor:
            baseMotionProfile.hopSpeedFactor *
            (1 + sugarRushWeight * 0.22 - Math.min(0.16, junkBloatWeight * 0.12)),
          hopsPerSec:
            baseMotionProfile.hopsPerSec *
            (1 + sugarRushWeight * 0.2 - Math.min(0.14, junkBloatWeight * 0.1)),
          hopArcFactor:
            baseMotionProfile.hopArcFactor *
            (1 + sugarRushWeight * 0.18 - Math.min(0.18, junkBloatWeight * 0.14)),
          breathRate: baseMotionProfile.breathRate * (1 + sugarRushWeight * 0.32),
          springStiffness: baseMotionProfile.springStiffness * (1 + sugarRushWeight * 0.25),
        }
      : baseMotionProfile;

  let crawlScale = { x: 1, y: 1, z: 1 };
  if (isPartner && partnerPose && currentState !== "sleep") {
    jumpRef.current.active = false;
    const rawGroundY = getTerrainHeightAt(partnerPose.x, partnerPose.z);
    const targetGroundY = resolveLandmarkSurfaceY(
      partnerPose.x,
      partnerPose.z,
      rawGroundY,
      currentState,
      isSittingOnBench,
      isBouncingOnTrampoline
    );
    const targetBaseY = targetGroundY + currentBottomOffset;
    const isMoving =
      !isFishingOnPier &&
      !isSittingOnBench &&
      (currentState === "wander" ||
        Math.hypot(partnerPose.x - spring.position.x, partnerPose.z - spring.position.z) > 0.06);

    const partnerInWater = isWaterAt(partnerPose.x, partnerPose.z);
    const partnerSwim = partnerInWater
      ? computeSwimKinematics(t, motionScale, isMoving)
      : null;

    if (partnerSwim) {
      crawlScale = partnerSwim.crawlScale;
      spring.target.set(
        partnerPose.x,
        targetBaseY + partnerSwim.waterFloat,
        partnerPose.z
      );
    } else if (isMoving) {
      const hopWave = Math.sin(t * 14.5);
      const hopArc = Math.max(0, hopWave) * (0.78 * currentPetScale);
      const boing = Math.max(-0.18, hopWave * 0.24) * motionScale;
      crawlScale = {
        x: 1.0 - boing * 0.5,
        y: 1.0 + boing,
        z: 1.0 - boing * 0.5,
      };
      spring.target.set(partnerPose.x, targetBaseY + hopArc, partnerPose.z);
    } else if (isBouncingOnTrampoline) {
      const bounceWave = Math.max(0, Math.sin(t * 6.8));
      const bounceY = targetBaseY + Math.pow(bounceWave, 0.85) * 1.25 * motionScale;
      spring.target.set(partnerPose.x, bounceY, partnerPose.z);
    } else if (currentState === "happy") {
      const bounceY = targetBaseY + Math.abs(Math.sin(t * 7)) * 0.24 * motionScale;
      spring.target.set(partnerPose.x, bounceY, partnerPose.z);
    } else {
      const idleBob = Math.sin(t * 1.8) * 0.02 * motionScale;
      spring.target.set(partnerPose.x, targetBaseY + idleBob, partnerPose.z);
    }

    if (groupRef.current) {
      const targetYaw = isBouncingOnTrampoline ? 0 : partnerPose.yaw;
      groupRef.current.rotation.y = dampAngleExp(
        groupRef.current.rotation.y,
        targetYaw,
        18.0,
        delta
      );
      if (partnerSwim) {
        groupRef.current.rotation.x = dampExp(
          groupRef.current.rotation.x,
          partnerSwim.targetPitch,
          9.0,
          delta
        );
        groupRef.current.rotation.z = dampExp(
          groupRef.current.rotation.z,
          partnerSwim.targetRoll,
          9.0,
          delta
        );
      } else {
        groupRef.current.rotation.x = dampExp(groupRef.current.rotation.x, 0, 8.0, delta);
        groupRef.current.rotation.z = dampExp(groupRef.current.rotation.z, 0, 8.0, delta);
      }
    }
  } else if (isBouncingOnTrampoline || isSittingOnBench || isFishingOnPier) {
    jumpRef.current.active = false;
    crawlScale = stepStationaryAndPlayState({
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
      isFishingOnPier,
      isBlowingBubbles,
    });
  } else if (
    !isPartner &&
    !isSleepingNow &&
    !isEatingNow &&
    !isPlayingToyNow &&
    isJuroAnalogActive()
  ) {
    // Gerak manual analog 360 derajat / miring relatif terhadap arah kamera
    jumpRef.current.active = false;
    waypointQueueRef.current = [];
    if (isHeadingToBedRef) isHeadingToBedRef.current = false;
    if (isHeadingToBenchRef) isHeadingToBenchRef.current = false;
    if (isHeadingToTrampolineRef) isHeadingToTrampolineRef.current = false;
    if (isHeadingToPierRef) isHeadingToPierRef.current = false;

    camera.getWorldDirection(_analogForward);
    _analogForward.y = 0;
    if (_analogForward.lengthSq() < 1e-4) {
      _analogForward.set(0, 0, -1);
    } else {
      _analogForward.normalize();
    }
    _analogRight.crossVectors(_analogForward, _analogUp).normalize();

    const dt = Math.min(delta, 0.05);
    const len = Math.hypot(juroAnalogInput.x, juroAnalogInput.y);
    const scaleNorm = len > 1 ? 1 / len : 1;
    const ax = juroAnalogInput.x * scaleNorm;
    const ay = juroAnalogInput.y * scaleNorm;
    const vx = _analogForward.x * ay + _analogRight.x * ax;
    const vz = _analogForward.z * ay + _analogRight.z * ax;
    const inWaterAnalog = isWaterAt(spring.position.x, spring.position.z);
    const speedFactor = Math.max(0.88, Math.min(1.22, motionProfile.hopSpeedFactor));
    const moveSpeed = (inWaterAnalog ? SWIM_BASE_MOVE_SPEED : 6.8) * speedFactor * Math.max(0.6, motionScale);
    const stepX = spring.position.x + vx * moveSpeed * dt;
    const stepZ = spring.position.z + vz * moveSpeed * dt;
    const scaledRadius = JURO_COLLISION_RADIUS * currentPetScale;
    const resolved = resolveHorizontalCollisions(
      stepX,
      stepZ,
      spring.position.y - currentBottomOffset,
      scaledRadius,
      true
    );
    let finalX = resolved.x;
    let finalZ = resolved.z;
    if (resolved.hitObstacle) {
      const slideLen = Math.hypot(vx, vz);
      if (slideLen > 0.01) {
        const dirX = vx / slideLen;
        const dirZ = vz / slideLen;
        const slideDist = moveSpeed * dt * 0.72;
        const rightSlide = resolveHorizontalCollisions(
          finalX - dirZ * slideDist,
          finalZ + dirX * slideDist,
          spring.position.y - currentBottomOffset,
          scaledRadius,
          true
        );
        const leftSlide = resolveHorizontalCollisions(
          finalX + dirZ * slideDist,
          finalZ - dirX * slideDist,
          spring.position.y - currentBottomOffset,
          scaledRadius,
          true
        );
        const rightProg = (rightSlide.x - spring.position.x) * dirX + (rightSlide.z - spring.position.z) * dirZ;
        const leftProg = (leftSlide.x - spring.position.x) * dirX + (leftSlide.z - spring.position.z) * dirZ;
        if (!rightSlide.hitObstacle && rightProg > 0.001 && (leftSlide.hitObstacle || rightProg >= leftProg)) {
          finalX = rightSlide.x;
          finalZ = rightSlide.z;
        } else if (!leftSlide.hitObstacle && leftProg > 0.001) {
          finalX = leftSlide.x;
          finalZ = leftSlide.z;
        }
      }
    }
    const targetGroundY = getWalkableSurfaceY(finalX, finalZ);
    const analogSwim = inWaterAnalog ? computeSwimKinematics(t, motionScale, true) : null;
    const hopWave = Math.sin(t * 17.5);
    const hopArc = analogSwim
      ? analogSwim.waterFloat * Math.min(1, len)
      : Math.max(0, hopWave) * (0.72 * currentPetScale) * Math.min(1, len);
    const boing = Math.max(-0.18, hopWave * 0.22) * motionScale;
    crawlScale = analogSwim
      ? analogSwim.crawlScale
      : {
          x: 1.0 - boing * 0.45,
          y: 1.0 + boing,
          z: 1.0 - boing * 0.45,
        };
    // Gerak horizontal langsung & independen terhadap refresh rate (60Hz/90Hz/120Hz) agar tidak melambat di HP,
    // sementara sumbu Y tetap memakai SpringOscillator3D untuk efek lompatan membal alami.
    spring.position.x = finalX;
    spring.position.z = finalZ;
    spring.velocity.x = 0;
    spring.velocity.z = 0;
    spring.target.set(finalX, targetGroundY + currentBottomOffset + hopArc, finalZ);
    fsm.wanderTarget.set(finalX, targetGroundY, finalZ);

    if (groupRef.current && Math.hypot(vx, vz) > 0.01) {
      const targetYaw = Math.atan2(vx, vz);
      groupRef.current.rotation.y = dampAngleExp(
        groupRef.current.rotation.y,
        targetYaw,
        16.0,
        delta
      );
      const targetSwimPitch = analogSwim ? analogSwim.targetPitch : 0.04;
      const targetSwimRoll = analogSwim ? analogSwim.targetRoll : Math.sin(t * 14.5) * 0.05;
      groupRef.current.rotation.x = dampExp(groupRef.current.rotation.x, targetSwimPitch, 8.0, delta);
      groupRef.current.rotation.z = dampExp(groupRef.current.rotation.z, targetSwimRoll, 8.0, delta);
    }
    fsm.timeInState = 0;
  } else if (
    !isPartner &&
    !isSleepingNow &&
    !isEatingNow &&
    !isPlayingToyNow &&
    isJuroAnalogIdleCooldownActive() &&
    waypointQueueRef.current.length === 0 &&
    !(
      isHeadingToBedRef?.current ||
      isHeadingToBenchRef?.current ||
      isHeadingToTrampolineRef?.current ||
      isHeadingToPierRef?.current
    )
  ) {
    // Tunggu 3 detik tanpa input analog sebelum Juro kembali bergerak bebas secara otonom
    jumpRef.current.active = false;
    fsm.timeInState = 0;
    const idleBob = Math.sin(t * 2.0) * 0.02 * motionScale;
    spring.target.set(spring.position.x, restY + idleBob, spring.position.z);
  } else if (currentState === "wander") {
    crawlScale = stepWanderLocomotion({
      t,
      delta,
      isPartner,
      currGroundY,
      restY,
      storeState,
      isSleepy,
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
    });
  } else {
    jumpRef.current.active = false;
    crawlScale = stepStationaryAndPlayState({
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
      isFishingOnPier,
      isBlowingBubbles,
    });
  }

  // Physics simulation step + solid obstacle collision enforcement
  const inWaterPhysics = isWaterAt(spring.position.x, spring.position.z);
  const isActiveMove = currentState === "wander";
  spring.config.damping = inWaterPhysics
    ? SWIM_SPRING_DAMPING
    : isActiveMove
    ? Math.max(14.5, motionProfile.springDamping + 3.5)
    : motionProfile.springDamping;
  spring.config.stiffness = inWaterPhysics
    ? SWIM_SPRING_STIFFNESS
    : isActiveMove
    ? Math.max(240, motionProfile.springStiffness * 1.75)
    : motionProfile.springStiffness;
  spring.update(delta);

  const isSleepingOrHeading =
    currentState === "sleep" || storeState === "sleep" || (isHeadingToBedRef?.current ?? false);
  const isSittingOrHeadingToBench = isSittingOnBench || (isHeadingToBenchRef?.current ?? false);
  const isBouncingOrHeadingToTrampoline =
    isBouncingOnTrampoline || (isHeadingToTrampolineRef?.current ?? false);

  if (!isPartner || !partnerPose) {
    const postStepCollision = resolveHorizontalCollisions(
      spring.position.x,
      spring.position.z,
      spring.position.y - currentBottomOffset,
      JURO_COLLISION_RADIUS * currentPetScale,
      jumpRef.current.active,
      isSleepingOrHeading,
      isSittingOrHeadingToBench,
      isBouncingOrHeadingToTrampoline
    );
    if (postStepCollision.hitObstacle) {
      spring.resolveHorizontal(postStepCollision.x, postStepCollision.z, 0.1);
      spring.target.x = postStepCollision.x;
      spring.target.z = postStepCollision.z;

      if (currentState === "wander") {
        blockedTimerRef.current += delta;
      }
    } else {
      blockedTimerRef.current = 0;
    }

    if (
      !isPartner &&
      currentState === "wander" &&
      !isJuroAnalogActive() &&
      !isSittingOnBench &&
      !isBouncingOnTrampoline &&
      !isFishingOnPier
    ) {
      let tracker = _wanderStallMap.get(spring);
      if (!tracker) {
        tracker = {
          lastX: spring.position.x,
          lastZ: spring.position.z,
          stallTime: 0,
          repathCount: 0,
        };
        _wanderStallMap.set(spring, tracker);
      }

      const movedDist = Math.hypot(
        spring.position.x - tracker.lastX,
        spring.position.z - tracker.lastZ
      );
      if (movedDist >= 0.12) {
        tracker.lastX = spring.position.x;
        tracker.lastZ = spring.position.z;
        tracker.stallTime = 0;
        tracker.repathCount = 0;
      } else {
        tracker.stallTime += delta;
        const distToGoal = Math.hypot(
          fsm.wanderTarget.x - spring.position.x,
          fsm.wanderTarget.z - spring.position.z
        );
        if (distToGoal > 0.35 && (tracker.stallTime > 0.65 || blockedTimerRef.current > 0.45)) {
          tracker.stallTime = 0;
          blockedTimerRef.current = 0;
          const isHeadingToLandmark = Boolean(
            isHeadingToBedRef?.current ||
              isHeadingToBenchRef?.current ||
              isHeadingToTrampolineRef?.current ||
              isHeadingToPierRef?.current
          );
          if (tracker.repathCount < 2) {
            tracker.repathCount += 1;
            const repath = findPath(
              getGlobalNavGrid(),
              { x: spring.position.x, z: spring.position.z },
              { x: fsm.wanderTarget.x, z: fsm.wanderTarget.z }
            );
            if (repath.length > 0) {
              waypointQueueRef.current = repath;
            }
          } else if (!isHeadingToLandmark) {
            tracker.repathCount = 0;
            waypointQueueRef.current = [];
            fsm.pickNewWanderTarget(spring.position, liveAttributes);
          }
        }
      }
    } else if (!isPartner) {
      const tracker = _wanderStallMap.get(spring);
      if (tracker) {
        tracker.lastX = spring.position.x;
        tracker.lastZ = spring.position.z;
        tracker.stallTime = 0;
        tracker.repathCount = 0;
      }
    }
  } else {
    blockedTimerRef.current = 0;
  }

  const sleepBreath = Math.sin(t * 1.5);
  const liveSurfaceY = getWalkableSurfaceY(spring.position.x, spring.position.z);
  const inWaterNow = isWaterAt(spring.position.x, spring.position.z);

  if (groupRef.current) {
    const scale = spring.computeSquashAndStretch();
    if (isSleepy && currentState !== "sleep" && currentState !== "wander") {
      scale.x = THREE.MathUtils.lerp(1.0, scale.x, 0.35);
      scale.y = THREE.MathUtils.lerp(1.0, scale.y, 0.35);
      scale.z = THREE.MathUtils.lerp(1.0, scale.z, 0.35);
    }

    if (currentState === "sleep") {
      scale.x = 0.94 + sleepBreath * 0.02 * motionScale;
      scale.z = 0.94 + sleepBreath * 0.02 * motionScale;
      scale.y = 0.88 - sleepBreath * 0.025 * motionScale;
    } else if (currentState === "eating") {
      const chewSquash = Math.sin(t * 16) * 0.04;
      scale.y += chewSquash;
      scale.x -= chewSquash * 0.45;
      scale.z -= chewSquash * 0.45;
    } else if (
      isBouncingOnTrampoline ||
      isSittingOnBench ||
      isFishingOnPier ||
      (!isPartner && !isSleepingNow && !isEatingNow && !isPlayingToyNow && isJuroAnalogActive())
    ) {
      scale.x *= crawlScale.x;
      scale.y *= crawlScale.y;
      scale.z *= crawlScale.z;
    } else if (currentState === "wander") {
      // Keep spring squash-and-stretch moderate during fast hops so Juro never looks compressed/shrunk
      scale.y = THREE.MathUtils.clamp(scale.y, 0.88, 1.18);
      scale.x = THREE.MathUtils.clamp(scale.x, 0.90, 1.12);
      scale.z = THREE.MathUtils.clamp(scale.z, 0.90, 1.12);
      if (inWaterNow) {
        crawlScale.y *= 0.95;
        crawlScale.x *= 1.03;
        crawlScale.z *= 1.03;
      }
      scale.x *= crawlScale.x;
      scale.y *= crawlScale.y;
      scale.z *= crawlScale.z;
    } else {
      const breathRate = inWaterNow ? 2.6 : motionProfile.breathRate;
      const breathAmp = inWaterNow ? 0.024 : motionProfile.breathAmp;
      const primaryBreath = Math.sin(t * breathRate) * breathAmp;
      const secondaryRipple = Math.sin(t * breathRate * 2.05 + 0.4) * (breathAmp * 0.18);
      const totalBreath = (primaryBreath + secondaryRipple) * motionScale;
      scale.x += totalBreath;
      scale.z += totalBreath;
      scale.y -= totalBreath * 1.12;
    }

    const wasInWater = _wasInWaterMap.get(spring) ?? inWaterNow;
    if (inWaterNow && !wasInWater && !isPartner) {
      soundEffects.playSplash();
    }
    _wasInWaterMap.set(spring, inWaterNow);

    if (!isSleepingNow && !isEatingNow && !isPlayingToyNow && motionProfile.mood === "hungry") {
      tummyRumbleTimer.current.timer += delta;
      if (tummyRumbleTimer.current.timer > tummyRumbleTimer.current.nextRumble) {
        const rumbleElapsed = tummyRumbleTimer.current.timer - tummyRumbleTimer.current.nextRumble;
        if (rumbleElapsed < 0.55) {
          const rumbleWave = Math.sin(rumbleElapsed * 36) * (1 - rumbleElapsed / 0.55);
          scale.x *= 1 + rumbleWave * 0.11;
          scale.y *= 1 - rumbleWave * 0.075;
          scale.z *= 1 + rumbleWave * 0.11;
          if (rumbleElapsed < delta * 1.5 && !isPartner) soundEffects.playSquish();
        } else {
          tummyRumbleTimer.current.timer = 0;
          tummyRumbleTimer.current.nextRumble = 10 + Math.random() * 5;
        }
      }
    }

    if (motionProfile.mood === "sleepy" && !isSleepingNow && !isEatingNow && !isPlayingToyNow && currentState === "idle") {
      sleepyYawnTimer.current.timer += delta;
      if (sleepyYawnTimer.current.timer > sleepyYawnTimer.current.nextYawn) {
        const yawnElapsed = sleepyYawnTimer.current.timer - sleepyYawnTimer.current.nextYawn;
        if (yawnElapsed < 1.6) {
          const yawnPhase = Math.sin((yawnElapsed / 1.6) * Math.PI);
          scale.y *= 1 + yawnPhase * 0.2;
          scale.x *= 1 - yawnPhase * 0.09;
          scale.z *= 1 - yawnPhase * 0.09;
          if (yawnElapsed < delta * 1.5 && !isPartner) soundEffects.playTired();
        } else {
          sleepyYawnTimer.current.timer = 0;
          sleepyYawnTimer.current.nextYawn = 13 + Math.random() * 7;
        }
      }
    }

    if (isDraggingFood && !isSleepingNow) {
      groupRef.current.rotation.x = dampExp(groupRef.current.rotation.x, -0.09, 10.0, delta);
      scale.y *= 1.05;
      scale.x *= 0.96;
    }

    scale.multiplyScalar(currentPetScale);

    const surfaceBaseY = resolveLandmarkSurfaceY(
      spring.position.x,
      spring.position.z,
      liveSurfaceY,
      currentState,
      isSittingOnBench,
      isBouncingOnTrampoline
    );
    const minCenterY = surfaceBaseY + BODY_BOTTOM_LOCAL * scale.y;
    spring.clampFloor(minCenterY, 0.22);

    groupRef.current.position.copy(spring.position);
    groupRef.current.scale.copy(scale);

    const isScrubbingNow = liveBath?.isScrubbing ?? false;
    const isRinsingNow = liveBath?.isRinsing ?? false;

    const fullBellyUntil = isPartner ? 0 : usePetStore.getState().fullBellyAnimUntil;
    const fullBellyRemainingMs = fullBellyUntil - Date.now();
    const isFullBellyRefusing = !isSleepingNow && !isEatingNow && fullBellyRemainingMs > 0;

    if (isFullBellyRefusing) {
      let baseYaw = _fullBellyBaseYawMap.get(spring);
      if (baseYaw === undefined) {
        baseYaw = groupRef.current.rotation.y;
        _fullBellyBaseYawMap.set(spring, baseYaw);
      }
      const progress = Math.max(0, Math.min(1, 1 - fullBellyRemainingMs / FULL_BELLY_ANIM_DURATION_MS));
      const env = Math.sin(progress * Math.PI);
      const shake = Math.sin(progress * Math.PI * 4);
      // Simple, natural gentle left-right body shake to say "I'm full"
      groupRef.current.rotation.y = baseYaw + shake * 0.24 * env * motionScale;
      groupRef.current.rotation.z = shake * 0.055 * env * motionScale;
    } else {
      const savedBaseYaw = _fullBellyBaseYawMap.get(spring);
      if (savedBaseYaw !== undefined) {
        groupRef.current.rotation.y = savedBaseYaw;
        _fullBellyBaseYawMap.delete(spring);
      }
      if (junkBloatWeight > 0.01 && !isEatingNow) {
        // Visible temporary chubby dumpling belly puff after heavy junk food (fries/burger)
        const chubby = Math.min(1.25, junkBloatWeight);
        groupRef.current.scale.x *= 1 + chubby * 0.15 * motionScale;
        groupRef.current.scale.z *= 1 + chubby * 0.15 * motionScale;
        groupRef.current.scale.y *= 1 - chubby * 0.075 * motionScale;
      }
    }

    if (sugarRushWeight > 0.01 && !isSleepingNow && !isEatingNow) {
      // Excited bubbly sugar-rush bounce from fizzy soda / caramel boba
      const buzz = Math.sin(t * 22) * 0.032 * sugarRushWeight * motionScale;
      groupRef.current.scale.y *= 1 + buzz;
      groupRef.current.scale.x *= 1 - buzz * 0.45;
      groupRef.current.scale.z *= 1 - buzz * 0.45;
    }

    if (currentState === "sleep" && !isPartner) {
      snoreTimerRef.current += delta;
      if (snoreTimerRef.current >= 4.2) {
        snoreTimerRef.current = 0;
        soundEffects.playSnore();
      }
    } else {
      snoreTimerRef.current = 0;
    }

    if (isScrubbingNow) {
      scrubSoundTimerRef.current += delta;
      if (scrubSoundTimerRef.current >= 0.22) {
        scrubSoundTimerRef.current = 0;
        soundEffects.playScrub();
      }
    } else {
      scrubSoundTimerRef.current = 0;
    }

    const isDizzyActive = currentState !== "sleep" && dizzyRef.current.timer > 0;
    const dizzyFade = isDizzyActive ? Math.min(1, dizzyRef.current.timer / 0.65) : 0;

    if (isDizzyActive) {
      groupRef.current.rotation.z = Math.sin(t * 5.4) * 0.24 * dizzyFade * motionScale;
      groupRef.current.rotation.x = Math.cos(t * 5.4) * 0.12 * dizzyFade * motionScale;
      groupRef.current.rotation.y = Math.sin(t * 2.7) * 0.26 * dizzyFade * motionScale;
      const wobble = Math.sin(t * 11) * 0.035 * dizzyFade * motionScale;
      groupRef.current.scale.x *= 1 + wobble;
      groupRef.current.scale.y *= 1 - wobble;
    } else if (isScrubbingNow) {
      groupRef.current.rotation.z = Math.sin(t * 16) * 0.08 * motionScale;
      groupRef.current.scale.x *= 1 + Math.sin(t * 18) * 0.03;
      groupRef.current.scale.y *= 1 - Math.sin(t * 18) * 0.03;
    } else if (isRinsingNow) {
      groupRef.current.rotation.z = Math.sin(t * 24) * 0.05 * motionScale;
      groupRef.current.scale.y *= 0.94 + Math.sin(t * 20) * 0.025;
      groupRef.current.scale.x *= 1.04;
    }

    if (juroScreenPosRef?.current) {
      _projCenter.copy(spring.position).project(camera);
      _projEdge
        .set(spring.position.x + 1.18 * currentPetScale, spring.position.y, spring.position.z)
        .project(camera);
      const cx = (_projCenter.x * 0.5 + 0.5) * size.width;
      const cy = (-_projCenter.y * 0.5 + 0.5) * size.height;
      const ex = (_projEdge.x * 0.5 + 0.5) * size.width;

      _projCenter
        .set(spring.position.x, spring.position.y + 1.15 * currentPetScale, spring.position.z)
        .project(camera);
      const hy = (-_projCenter.y * 0.5 + 0.5) * size.height;

      juroScreenPosRef.current.x = cx;
      juroScreenPosRef.current.y = cy;
      juroScreenPosRef.current.headY = hy;
      juroScreenPosRef.current.radiusPx = Math.max(52, Math.abs(ex - cx) * 1.55);
    }

    if (juroWorldPosRef?.current) {
      juroWorldPosRef.current.copy(spring.position);
    }
    if (juroYawRef && groupRef.current) {
      (juroYawRef as { current: number }).current = groupRef.current.rotation.y;
    }
  }

  if (shadowRef.current && groupRef.current) {
    const rawContactY = resolveLandmarkSurfaceY(
      spring.position.x,
      spring.position.z,
      liveSurfaceY,
      currentState,
      isSittingOnBench,
      isBouncingOnTrampoline,
      0,
      0.003
    );
    const shadowOnWater = inWaterNow;
    const contactSurfaceY = shadowOnWater
      ? Math.max(rawContactY, WATER_SURFACE_Y)
      : rawContactY;
    shadowRef.current.position.set(spring.position.x, contactSurfaceY + 0.008, spring.position.z);

    const juroBottomY = spring.position.y - BODY_BOTTOM_LOCAL * groupRef.current.scale.y;
    const lift = Math.max(0, juroBottomY - contactSurfaceY);
    const heightShrink = 1 / (1 + lift * 0.55);

    shadowRef.current.scale.set(
      2.55 * groupRef.current.scale.x * heightShrink,
      2.25 * groupRef.current.scale.z * heightShrink,
      1
    );
    shadowRef.current.rotation.z = -groupRef.current.rotation.y;

    const mat = shadowRef.current.material as THREE.MeshBasicMaterial;
    const baseOpacity = THREE.MathUtils.clamp(0.82 / (1 + lift * 0.9), 0.16, 0.82);
    mat.opacity = shadowOnWater ? baseOpacity * 0.55 : baseOpacity;
  }

  return liveSurfaceY;
}

export { BASE_GROUND_Y };
