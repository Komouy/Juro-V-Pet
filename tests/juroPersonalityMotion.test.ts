// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from "vitest";
import * as THREE from "three";
import {
  computeJuroMotionProfile,
  evaluatePersonalityState,
} from "../src/domain/cognition/personalityEngine";
import { BehaviorStateMachine } from "../src/engine/behavior/BehaviorStateMachine";
import { SpringOscillator3D } from "../src/engine/physics/SpringOscillator";
import { updateJuroExpressionsAndParticles } from "../src/features/character/juroExpressionAnimator";
import type { JuroVisualRefs } from "../src/features/character/juroTypes";
import { usePetStore } from "../src/stores/petStore";
import { usePersonalityStore } from "../src/stores/personalityStore";
import type { PetAttributes, PetBehaviorState } from "../src/types/pet";

function makeMockRefs(): JuroVisualRefs {
  const leftEye = new THREE.Group();
  const rightEye = new THREE.Group();
  const leftArm = new THREE.Mesh();
  const rightArm = new THREE.Mesh();
  leftArm.position.set(-1.08, -0.18, 0.08);
  rightArm.position.set(1.08, -0.18, 0.08);
  leftArm.scale.set(1.05, 0.98, 0.96);
  rightArm.scale.set(1.05, 0.98, 0.96);

  const leftCheekMat = new THREE.MeshBasicMaterial({ color: 0xf7a8b8, opacity: 0.48, transparent: true });
  const rightCheekMat = new THREE.MeshBasicMaterial({ color: 0xf7a8b8, opacity: 0.48, transparent: true });
  const leftCheekGroup = new THREE.Group();
  const rightCheekGroup = new THREE.Group();

  return {
    groupRef: { current: new THREE.Group() },
    leftEyeRef: { current: leftEye },
    rightEyeRef: { current: rightEye },
    leftArmRef: { current: leftArm },
    rightArmRef: { current: rightArm },
    sleepEyesRef: { current: new THREE.Group() },
    petEyesRef: { current: new THREE.Group() },
    leftCatchlightRef: { current: new THREE.Mesh() },
    rightCatchlightRef: { current: new THREE.Mesh() },
    leftSubCatchlightRef: { current: new THREE.Mesh() },
    rightSubCatchlightRef: { current: new THREE.Mesh() },
    mouthGroupRef: { current: new THREE.Group() },
    hungryMouthGroupRef: { current: new THREE.Group() },
    poutMouthGroupRef: { current: new THREE.Group() },
    flatMouthGroupRef: { current: new THREE.Group() },
    sleepyMouthGroupRef: { current: new THREE.Group() },
    sleepMouthGroupRef: { current: new THREE.Group() },
    sleepBubbleRef: { current: new THREE.Mesh() },
    shadowRef: { current: new THREE.Mesh() },
    leafUmbrellaRef: { current: new THREE.Group() },
    crownRef: { current: new THREE.Group() },
    propellerRef: { current: new THREE.Group() },
    zzzGroupRef: { current: new THREE.Group() },
    zSpriteRefs: { current: [] },
    dizzyEyesGroupRef: { current: new THREE.Group() },
    dizzyLeftEyeRef: { current: new THREE.Mesh() },
    dizzyRightEyeRef: { current: new THREE.Mesh() },
    dizzyMouthRef: { current: new THREE.Mesh() },
    dizzyHaloRef: { current: new THREE.Group() },
    dizzyStarRefs: { current: [] },
    foodPropRef: { current: new THREE.Group() },
    crumbsGroupRef: { current: new THREE.Group() },
    heartBubbleRef: { current: new THREE.Group() },
    worldToyRef: { current: new THREE.Group() },
    worldToyMeshRef: { current: new THREE.Group() },
    worldToyShadowRef: { current: new THREE.Mesh() },
    bodyMeshRef: { current: new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial()) },
    salivaDripRef: { current: new THREE.Group() },
    sweatDropRef: { current: new THREE.Group() },
    angerSteamGroupRef: { current: new THREE.Group() },
    sighCloudRef: { current: new THREE.Group() },
    mudGroupRef: { current: new THREE.Group() },
    dustGroupRef: { current: new THREE.Group() },
    dustSpeckRefs: { current: [] },
    leftCheekGroupRef: { current: leftCheekGroup },
    rightCheekGroupRef: { current: rightCheekGroup },
    leftCheekMatRef: { current: leftCheekMat },
    rightCheekMatRef: { current: rightCheekMat },
    soapFoamInstRef: { current: null },
    waterDropsInstRef: { current: null },
    fishingRodRef: { current: null },
    fishingBobberRef: { current: null },
    fishingLineRef: { current: null },
  };
}

describe("Juro Model Validation: Personality, Stats, Expressions & Organic Motion", () => {
  beforeEach(() => {
    usePersonalityStore.getState().resetPersonality();
    usePetStore.setState({
      hunger: 80,
      energy: 80,
      happiness: 80,
      cleanliness: 80,
      affection: 80,
      currentState: "idle",
      fullBellyAnimUntil: 0,
    });
  });

  it("maps stats consistently across personalityEngine, petStore.getMood, and motion profiles", () => {
    const thriving: PetAttributes = { hunger: 92, energy: 90, cleanliness: 90, happiness: 95, affection: 90 };
    const calm: PetAttributes = { hunger: 62, energy: 62, cleanliness: 62, happiness: 62, affection: 62 };
    const hungry: PetAttributes = { hunger: 18, energy: 75, cleanliness: 75, happiness: 75, affection: 75 };
    const sleepy: PetAttributes = { hunger: 75, energy: 15, cleanliness: 75, happiness: 75, affection: 75 };
    const angry: PetAttributes = { hunger: 80, energy: 80, cleanliness: 80, happiness: 80, affection: 15 };
    const bored: PetAttributes = { hunger: 80, energy: 80, cleanliness: 80, happiness: 18, affection: 80 };

    const happyProfile = computeJuroMotionProfile(thriving);
    const calmProfile = computeJuroMotionProfile(calm);
    const hungryProfile = computeJuroMotionProfile(hungry);
    const sleepyProfile = computeJuroMotionProfile(sleepy);
    const angryProfile = computeJuroMotionProfile(angry);
    const boredProfile = computeJuroMotionProfile(bored);

    // Speed and bounce arc degrade naturally with low energy / hunger / boredom
    expect(happyProfile.hopSpeedFactor).toBeGreaterThan(calmProfile.hopSpeedFactor);
    expect(calmProfile.hopSpeedFactor).toBeGreaterThan(hungryProfile.hopSpeedFactor);
    expect(hungryProfile.hopSpeedFactor).toBeGreaterThan(sleepyProfile.hopSpeedFactor);

    expect(happyProfile.hopArcFactor).toBeGreaterThan(calmProfile.hopArcFactor);
    expect(calmProfile.hopArcFactor).toBeGreaterThan(sleepyProfile.hopArcFactor);

    // Sleepy blinks are noticeably slower and heavier than happy blinks
    expect(sleepyProfile.blinkDuration).toBeGreaterThan(happyProfile.blinkDuration);
    expect(sleepyProfile.breathRate).toBeLessThan(calmProfile.breathRate);
    expect(angryProfile.breathRate).toBeGreaterThan(calmProfile.breathRate);

    // Distinct expressive arm poses per mood
    expect(happyProfile.armPose).toBe("cheerful");
    expect(calmProfile.armPose).toBe("relaxed");
    expect(hungryProfile.armPose).toBe("tucked");
    expect(angryProfile.armPose).toBe("tense");
    expect(boredProfile.armPose).toBe("droopy");
    expect(sleepyProfile.armPose).toBe("droopy");

    // Verify petStore.getMood aligns 1:1 with evaluatePersonalityState for depleted states
    for (const [attrs, expectedMood] of [
      [hungry, "hungry"],
      [sleepy, "sleepy"],
      [angry, "angry"],
      [bored, "bored"],
    ] as const) {
      usePetStore.setState(attrs);
      expect(evaluatePersonalityState(attrs).mood).toBe(expectedMood);
      expect(usePetStore.getState().getMood()).toBe(expectedMood);
    }
  });

  it("keeps user-directed landmark travel responsive even when Juro is sleepy", () => {
    const sleepyAttrs: PetAttributes = {
      hunger: 70,
      energy: 12,
      cleanliness: 70,
      happiness: 70,
      affection: 70,
    };
    const freeWander = computeJuroMotionProfile(sleepyAttrs, { isHeadingToLandmark: false });
    const landmarkWalk = computeJuroMotionProfile(sleepyAttrs, { isHeadingToLandmark: true });

    expect(freeWander.hopSpeedFactor).toBeLessThan(0.75);
    expect(landmarkWalk.hopSpeedFactor).toBeGreaterThanOrEqual(0.8);
  });

  it("smoothly damps 3D eye transitions and animates arms without NaN", () => {
    const refs = makeMockRefs();
    const fsm = new BehaviorStateMachine("idle");
    const spring = new SpringOscillator3D(new THREE.Vector3(0, 0, 0));
    const blinkState = { current: { timer: 0, nextBlink: 10, isBlinking: false } };
    const currentLookRef = { current: { x: 0, y: 0 } };
    const eatingTimer = { current: 0 };
    const fetchBallRef = {
      current: {
        active: false,
        stage: "throwing" as const,
        timer: 0,
        startX: 0,
        startY: 0,
        startZ: 0,
        targetX: 0,
        targetY: 0,
        targetZ: 0,
        ballX: 0,
        ballY: 0,
        ballZ: 0,
        rotX: 0,
        rotZ: 0,
        bouncesPlayed: 0,
        scale: 1,
      },
    };
    const dizzyRef = { current: { buildup: 0, timer: 0, lastSoundAt: -10, dragAge: 0 } };
    const dirtyShakeTimer = { current: { nextShake: 10, timer: 0 } };

    const stepFrame = (
      t: number,
      delta: number,
      attrs: PetAttributes,
      state: PetBehaviorState
    ) => {
      updateJuroExpressionsAndParticles({
        t,
        delta,
        pointer: { x: 0.2, y: 0.1 },
        currentState: state,
        level: 4,
        activeHat: "hat-none",
        isRaining: false,
        isBlowingBubbles: false,
        isDraggingFood: false,
        isCurrentlyEating: state === "eating",
        motionScale: 1,
        liveAttributes: attrs,
        liveBath: undefined,
        currentToyBeingPlayed: null,
        fsm,
        spring,
        refs,
        blinkState,
        currentLookRef,
        eatingTimer,
        fetchBallRef,
        dizzyRef,
        dirtyShakeTimer,
      });
    };

    const calmAttrs: PetAttributes = { hunger: 65, energy: 65, cleanliness: 65, happiness: 65, affection: 65 };
    const angryAttrs: PetAttributes = { hunger: 80, energy: 80, cleanliness: 80, happiness: 80, affection: 12 };
    const hungryAttrs: PetAttributes = { hunger: 14, energy: 80, cleanliness: 80, happiness: 80, affection: 80 };

    // 1. Calm state: eyes near default height ~1.08
    stepFrame(1.0, 0.016, calmAttrs, "idle");
    const calmEyeY = refs.leftEyeRef.current!.scale.y;
    expect(calmEyeY).toBeCloseTo(1.08, 1);

    // 2. Single 16ms frame after switching to angry: eyes glide smoothly (NOT teleporting instantly to 0.65)
    stepFrame(1.016, 0.016, angryAttrs, "idle");
    const midEyeY = refs.leftEyeRef.current!.scale.y;
    expect(midEyeY).toBeLessThan(calmEyeY);
    expect(midEyeY).toBeGreaterThan(0.72);

    // 3. After ~0.6s of frames, eyes & arms settle naturally into angry posture
    for (let i = 0; i < 36; i++) {
      stepFrame(1.032 + i * 0.016, 0.016, angryAttrs, "idle");
    }
    expect(refs.leftEyeRef.current!.scale.y).toBeCloseTo(0.65, 1);
    const angryArmY = refs.leftArmRef.current!.position.y;
    expect(angryArmY).toBeGreaterThan(-0.15);

    // 4. Switch to hungry: arms tuck inward & forward near belly
    for (let i = 0; i < 40; i++) {
      stepFrame(2.0 + i * 0.016, 0.016, hungryAttrs, "idle");
    }
    expect(refs.leftArmRef.current!.position.z).toBeGreaterThan(0.2);
    expect(refs.leftArmRef.current!.position.y).toBeLessThan(angryArmY);

    // 5. Sleep lowers arms smoothly with zero NaN across all transforms
    for (let i = 0; i < 20; i++) {
      stepFrame(3.0 + i * 0.016, 0.016, calmAttrs, "sleep");
    }
    expect(Number.isFinite(refs.leftArmRef.current!.position.x)).toBe(true);
    expect(Number.isFinite(refs.leftArmRef.current!.position.y)).toBe(true);
    expect(Number.isFinite(refs.leftArmRef.current!.position.z)).toBe(true);
    expect(Number.isFinite(refs.leftEyeRef.current!.scale.y)).toBe(true);
  });
});
