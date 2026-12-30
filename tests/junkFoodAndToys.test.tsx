// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, beforeEach } from "vitest";
import { render } from "@testing-library/react";
import * as THREE from "three";
import {
  DEFAULT_CRYSTALS,
  SHOP_FOODS,
  SHOP_TOYS,
} from "../src/data/economyCatalog";
import { getEffectiveConsumablePrice } from "../src/domain/economy/warungUpgrades";
import { useGameStore } from "../src/stores/gameStore";
import { usePetStore } from "../src/stores/petStore";
import { ItemIllustration } from "../src/components/items/ItemIllustration";
import { BehaviorStateMachine } from "../src/engine/behavior/BehaviorStateMachine";
import { SpringOscillator3D } from "../src/engine/physics/SpringOscillator";
import { updateJuroExpressionsAndParticles } from "../src/features/character/juroExpressionAnimator";
import type { JuroVisualRefs } from "../src/features/character/juroTypes";

function makeMinimalRefs(): JuroVisualRefs {
  const leftArm = new THREE.Mesh();
  const rightArm = new THREE.Mesh();
  leftArm.position.set(-1.08, -0.18, 0.08);
  rightArm.position.set(1.08, -0.18, 0.08);
  leftArm.scale.set(1.05, 0.98, 0.96);
  rightArm.scale.set(1.05, 0.98, 0.96);

  return {
    groupRef: { current: new THREE.Group() },
    leftEyeRef: { current: new THREE.Group() },
    rightEyeRef: { current: new THREE.Group() },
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
    leftCheekGroupRef: { current: new THREE.Group() },
    rightCheekGroupRef: { current: new THREE.Group() },
    leftCheekMatRef: { current: new THREE.MeshBasicMaterial() },
    rightCheekMatRef: { current: new THREE.MeshBasicMaterial() },
    soapFoamInstRef: { current: null },
    waterDropsInstRef: { current: null },
    fishingRodRef: { current: null },
    fishingBobberRef: { current: null },
    fishingLineRef: { current: null },
  };
}

describe("Warung Junk Food, Expanded Toys & 3D Juro Impact", () => {
  beforeEach(() => {
    useGameStore.setState({
      coins: 3000,
      warungLevel: 1,
      crystals: { ...DEFAULT_CRYSTALS },
      foodInventory: {},
      ownedToys: ["bounce-ball"],
    });
    usePetStore.setState({
      hunger: 50,
      energy: 60,
      happiness: 60,
      cleanliness: 80,
      affection: 60,
      currentState: "idle",
      sugarRushUntil: 0,
      junkBloatUntil: 0,
      junkBloatIntensity: 0,
    });
  });

  it("maintains consistent monotonic pricing and Warung Lv.1-4 unlock progression for junk food and toys", () => {
    const junkFoods = SHOP_FOODS.filter((f) => f.category === "junk");
    expect(junkFoods.map((f) => f.id)).toEqual([
      "french-fries",
      "fizz-soda",
      "cheese-burger",
      "boba-milk-tea",
    ]);
    expect(junkFoods.map((f) => f.requiredWarungLevel)).toEqual([1, 2, 3, 4]);

    // Prices strictly increase with Warung level across both food and toy catalogs
    for (let i = 1; i < SHOP_FOODS.length; i++) {
      expect(SHOP_FOODS[i].price).toBeGreaterThanOrEqual(SHOP_FOODS[i - 1].price);
      expect(SHOP_FOODS[i].requiredWarungLevel ?? 1).toBeGreaterThanOrEqual(
        SHOP_FOODS[i - 1].requiredWarungLevel ?? 1
      );
    }
    expect(SHOP_TOYS).toHaveLength(6);
    for (let i = 1; i < SHOP_TOYS.length; i++) {
      expect(SHOP_TOYS[i].price).toBeGreaterThan(SHOP_TOYS[i - 1].price);
      expect(SHOP_TOYS[i].requiredWarungLevel ?? 1).toBeGreaterThanOrEqual(
        SHOP_TOYS[i - 1].requiredWarungLevel ?? 1
      );
    }

    // Gating at Warung Lv.1 -> Lv.4
    expect(useGameStore.getState().buyFood("french-fries", 1)).toBe(true);
    expect(useGameStore.getState().buyFood("fizz-soda", 1)).toBe(false);
    expect(useGameStore.getState().buyToy("spin-top")).toBe(false);
    expect(useGameStore.getState().buyToy("mini-skateboard")).toBe(false);

    useGameStore.setState({ warungLevel: 2 });
    const coinsBefore = useGameStore.getState().coins;
    expect(useGameStore.getState().buyFood("fizz-soda", 1)).toBe(true);
    expect(useGameStore.getState().coins).toBe(
      coinsBefore - getEffectiveConsumablePrice(30, 2)
    );
    expect(useGameStore.getState().buyToy("spin-top")).toBe(true);
    expect(useGameStore.getState().buyToy("plush-duck")).toBe(false);

    useGameStore.setState({ warungLevel: 3 });
    expect(useGameStore.getState().buyFood("cheese-burger", 1)).toBe(true);
    expect(useGameStore.getState().buyToy("plush-duck")).toBe(true);
    expect(useGameStore.getState().buyToy("mini-skateboard")).toBe(false);

    useGameStore.setState({ warungLevel: 4 });
    expect(useGameStore.getState().buyFood("boba-milk-tea", 1)).toBe(true);
    expect(useGameStore.getState().buyToy("mini-skateboard")).toBe(true);
  });

  it("applies junk food cleanliness penalty and temporary 3D physical effects (sugar-rush / chubby-bloat)", () => {
    const burger = SHOP_FOODS.find((f) => f.id === "cheese-burger")!;
    const soda = SHOP_FOODS.find((f) => f.id === "fizz-soda")!;

    expect(usePetStore.getState().feedWithItem(burger)).toBe(true);
    let pet = usePetStore.getState();
    expect(pet.hunger).toBe(94);
    expect(pet.energy).toBe(56);
    expect(pet.cleanliness).toBe(71);
    expect(pet.junkBloatUntil).toBeGreaterThan(Date.now());
    expect(pet.junkBloatIntensity).toBeGreaterThanOrEqual(1.0);

    // Feed soda after dropping hunger slightly so pet is not full
    usePetStore.setState({ hunger: 60 });
    expect(usePetStore.getState().feedWithItem(soda)).toBe(true);
    pet = usePetStore.getState();
    expect(pet.cleanliness).toBe(66);
    expect(pet.sugarRushUntil).toBeGreaterThan(Date.now());
  });

  it("animates distinct 3D arm gestures for plush-duck hug and mini-skateboard balance", () => {
    const refs = makeMinimalRefs();
    const fsm = new BehaviorStateMachine("play");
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
    const attrs = { hunger: 80, energy: 80, happiness: 80, cleanliness: 80, affection: 80 };

    const plushDuck = SHOP_TOYS.find((t) => t.id === "plush-duck")!;
    const skateboard = SHOP_TOYS.find((t) => t.id === "mini-skateboard")!;

    for (let i = 0; i < 40; i++) {
      updateJuroExpressionsAndParticles({
        t: i * 0.016,
        delta: 0.016,
        pointer: { x: 0, y: 0 },
        currentState: "play",
        level: 4,
        activeHat: "hat-none",
        isRaining: false,
        isBlowingBubbles: false,
        isDraggingFood: false,
        isCurrentlyEating: false,
        motionScale: 1,
        liveAttributes: attrs,
        liveBath: undefined,
        currentToyBeingPlayed: plushDuck,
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
    }
    // Hugging plush duck brings both arms forward in front of Juro
    expect(refs.leftArmRef.current!.position.z).toBeGreaterThan(0.35);
    expect(refs.rightArmRef.current!.position.z).toBeGreaterThan(0.35);

    for (let i = 0; i < 40; i++) {
      updateJuroExpressionsAndParticles({
        t: 1 + i * 0.016,
        delta: 0.016,
        pointer: { x: 0, y: 0 },
        currentState: "play",
        level: 4,
        activeHat: "hat-none",
        isRaining: false,
        isBlowingBubbles: false,
        isDraggingFood: false,
        isCurrentlyEating: false,
        motionScale: 1,
        liveAttributes: attrs,
        liveBath: undefined,
        currentToyBeingPlayed: skateboard,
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
    }
    // Riding mini skateboard stretches both arms wide out for balance
    expect(refs.leftArmRef.current!.position.x).toBeLessThan(-1.15);
    expect(refs.rightArmRef.current!.position.x).toBeGreaterThan(1.15);
  });

  it("renders crisp pixel SVG illustrations for all 7 new Warung items", () => {
    const newIds = [
      "french-fries",
      "fizz-soda",
      "cheese-burger",
      "boba-milk-tea",
      "spin-top",
      "plush-duck",
      "mini-skateboard",
    ] as const;

    for (const id of newIds) {
      const { container, unmount } = render(<ItemIllustration id={id} size={32} />);
      const svg = container.querySelector("svg");
      expect(svg).toBeTruthy();
      expect(svg!.querySelectorAll("rect").length).toBeGreaterThan(6);
      unmount();
    }
  });
});
