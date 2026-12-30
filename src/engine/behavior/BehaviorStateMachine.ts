import * as THREE from "three";
import { BEHAVIOR_CONFIGS } from "./types";
import type { PetBehaviorState } from "./types";
import type { PetAttributes, PetMood } from "../../types/pet";
import {
  MAP_BOUNDS,
  clampToCircularWorld,
  pickScenicWaypoint,
  getTerrainHeightAt,
} from "../world/mapTerrain";
import {
  evaluatePersonalityState,
  shouldPauseAutonomousWander,
} from "../../domain/cognition/personalityEngine";

export class BehaviorStateMachine {
  currentState: PetBehaviorState = "idle";
  timeInState: number = 0;
  stateDuration: number = 3.5;
  pauseWanderUntilMs: number = 0;

  // Waypoint position when wandering or being curious (full 3D X/Z map exploration!)
  wanderTarget: THREE.Vector3 = new THREE.Vector3(0, -0.46, 0);
  lookTarget: THREE.Vector3 = new THREE.Vector3(0, 0, 1);

  // Bounds for wandering across the wide valley map
  readonly minX = MAP_BOUNDS.minX - 0.3;
  readonly maxX = MAP_BOUNDS.maxX + 0.3;
  readonly minZ = MAP_BOUNDS.minZ;
  readonly maxZ = MAP_BOUNDS.maxZ;
  readonly baseY = -0.46;

  constructor(initialState: PetBehaviorState = "idle") {
    this.currentState = initialState;
    this.resetDuration();
  }

  private resetDuration() {
    const config = BEHAVIOR_CONFIGS[this.currentState];
    const range = config.maxDuration - config.minDuration;
    this.stateDuration = config.minDuration + Math.random() * (range > 0 && range < 100 ? range : 2.0);
    this.timeInState = 0;
  }

  // Force transition with priority check
  transitionTo(nextState: PetBehaviorState, force = false, attributes?: PetAttributes): boolean {
    if (this.currentState === nextState) return false;

    const currentConfig = BEHAVIOR_CONFIGS[this.currentState];
    const nextConfig = BEHAVIOR_CONFIGS[nextState];

    if (!force) {
      // Cannot interrupt if current state disallows it and has higher priority
      if (!currentConfig.canInterrupt && currentConfig.priority > nextConfig.priority) {
        return false;
      }
    }

    this.currentState = nextState;
    this.resetDuration();

    // Setup specific state behaviors
    if (nextState === "wander") {
      this.pickNewWanderTarget(undefined, attributes);
      // Give Juro enough time to crawl across the valley and hop onto hills/stumps
      this.stateDuration = 5.5 + Math.random() * 4.5;
    } else if (nextState === "curious") {
      this.pickCuriousTarget();
    }

    return true;
  }

  public pickNewWanderTarget(currentPos?: THREE.Vector3, attributes?: PetAttributes) {
    let bias: "water" | "bed" | "food" | "bench" | undefined;
    if (attributes) {
      if (attributes.cleanliness < 45) {
        bias = "water";
      } else if (attributes.energy < 45) {
        bias = Math.random() < 0.65 ? "bed" : "bench";
      } else if (attributes.hunger < 45) {
        bias = "food";
      }
    }

    // Pick an accessible scenic spot across the entire 3D map (meadow, hills, stumps, bridge, water)
    let pt = pickScenicWaypoint(bias);
    if (currentPos) {
      for (let attempt = 0; attempt < 8; attempt++) {
        const candidate = pickScenicWaypoint(bias);
        if (Math.hypot(candidate.x - currentPos.x, candidate.z - currentPos.z) > 1.2) {
          pt = candidate;
          break;
        }
      }
    }
    const { x: clampedX, z: clampedZ } = clampToCircularWorld(pt.x, pt.z);
    const surfaceY = getTerrainHeightAt(clampedX, clampedZ);
    this.wanderTarget.set(clampedX, surfaceY, clampedZ);
    this.timeInState = 0;
  }

  private pickCuriousTarget() {
    // Alternate left/right look side organically so Juro scans the valley naturally
    const prevSide = this.lookTarget.x >= 0 ? 1 : -1;
    const side = (Math.random() < 0.72 ? -prevSide : prevSide) * (0.65 + Math.random() * 0.3);
    this.lookTarget.set(side, 0.28 + Math.random() * 0.48, 0.5);
  }

  // Update tick called from requestAnimationFrame loop
  update(delta: number, attributes: PetAttributes, mood: PetMood): PetBehaviorState {
    this.timeInState += delta;

    // Dragging overrides everything
    if (this.currentState === "dragging") {
      return this.currentState;
    }

    // Sleep stays active indefinitely until user wakes Juro up or triggers another action
    if (this.currentState === "sleep") {
      return this.currentState;
    }

    // Eating must complete its animation
    if (this.currentState === "eating") {
      if (this.timeInState >= this.stateDuration) {
        this.transitionTo("happy", true);
      }
      return this.currentState;
    }

    // Check if current autonomous state expired
    if (this.timeInState >= this.stateDuration) {
      this.decideNextState(attributes, mood);
    }

    return this.currentState;
  }

  public setPauseWanderUntil(untilMs: number): void {
    this.pauseWanderUntilMs = Math.max(0, untilMs);
  }

  public isWanderPaused(nowMs: number = Date.now()): boolean {
    return shouldPauseAutonomousWander(nowMs, this.pauseWanderUntilMs);
  }

  private transitionOrStayIdle(
    nextState: PetBehaviorState,
    force = false,
    attributes?: PetAttributes
  ): boolean {
    if (nextState === "wander" && this.isWanderPaused()) {
      return this.transitionTo("idle", force, attributes);
    }
    return this.transitionTo(nextState, force, attributes);
  }

  // Autonomous decision engine based on pet attributes and personality
  private decideNextState(attributes: PetAttributes, mood: PetMood) {
    // 1. Jika sedang tidur, Juro tetap tidur sampai dibangunkan pengguna atau pulih
    if (this.currentState === "sleep") {
      return;
    }

    const wanderPaused = this.isWanderPaused();

    // 2. High priority need-based behavioral transitions aligned with personalityEngine
    const roll = Math.random();
    const personality = evaluatePersonalityState(attributes, { isSleeping: false });

    // Mengantuk / energi rendah: tetap terjaga lesu (idle) atau berjalan lambat
    // Catatan: Juro TIDAK otomatis tidur sendiri; tidur hanya atas instruksi pengguna
    if (personality.mood === "sleepy" || mood === "sleepy") {
      if (roll < 0.68 || wanderPaused) {
        this.transitionTo("idle");
      } else {
        this.transitionTo("wander", false, attributes); // bias ke dekat kasur/bangku untuk istirahat santai
      }
      return;
    }

    // Lapar: mengendus penasaran atau berjalan santai mencari makanan
    if (personality.mood === "hungry" || mood === "hungry") {
      if (this.currentState === "idle") {
        this.transitionOrStayIdle(roll < 0.55 ? "curious" : "wander", false, attributes);
      } else if (this.currentState === "wander") {
        this.transitionTo(roll < 0.6 ? "curious" : "idle");
      } else {
        this.transitionOrStayIdle(roll < 0.5 ? "idle" : "wander", false, attributes);
      }
      return;
    }

    // Kotor: lebih sering mendekati sungai atau diam tidak nyaman
    if (personality.mood === "dirty" || mood === "dirty") {
      if (this.currentState === "wander") {
        this.transitionTo(roll < 0.5 ? "idle" : "curious");
      } else {
        this.transitionOrStayIdle(roll < 0.6 ? "wander" : "idle", false, attributes);
      }
      return;
    }

    // Marah / kurang kasih sayang: diam cemberut menunggu diperhatikan
    if (personality.mood === "angry" || mood === "angry") {
      this.transitionTo(roll < 0.72 ? "idle" : "curious");
      return;
    }

    // Bosan: sesekali menoleh mencari mainan atau berdiam diri
    if (personality.mood === "bored" || mood === "bored") {
      this.transitionOrStayIdle(roll < 0.45 ? "curious" : roll < 0.8 ? "idle" : "wander", false, attributes);
      return;
    }

    // Ceria / terpenuhi baik: lompatan gembira spontan dan eksplorasi aktif
    if (personality.mood === "happy" || personality.mood === "butterfly_joy") {
      if (this.currentState === "idle") {
        if (roll < 0.38) this.transitionTo("happy");
        else if (roll < 0.76 && !wanderPaused) this.transitionTo("wander", false, attributes);
        else this.transitionTo("curious");
        return;
      }
    }

    // 3. General baseline state transition matrix
    switch (this.currentState) {
      case "idle":
        if (mood === "happy" || mood === "excited") {
          // High energy pets wander or play
          if (roll < 0.5 && !wanderPaused) this.transitionTo("wander");
          else if (roll < 0.8) this.transitionTo("curious");
          else this.transitionTo("happy");
        } else {
          // Normal idle flow
          if (roll < 0.5 && !wanderPaused) this.transitionTo("wander");
          else if (roll < 0.8) this.transitionTo("curious");
          else this.transitionTo("idle");
        }
        break;

      case "wander":
        // After reaching a destination, inspect curiously or pause
        if (roll < 0.45) this.transitionTo("curious");
        else if (roll < 0.8 || wanderPaused) this.transitionTo("idle");
        else this.transitionTo("wander"); // wander again
        break;

      case "curious":
        if (roll < 0.4) this.transitionTo("idle");
        else if (roll < 0.7 && !wanderPaused) this.transitionTo("wander");
        else this.transitionTo("happy");
        break;

      case "happy":
      case "play":
        // Settle down after joy
        if (roll < 0.6) this.transitionTo("idle");
        else this.transitionTo("curious");
        break;

      default:
        this.transitionTo("idle", true);
    }
  }
}
