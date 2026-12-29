import { soundEffects } from "../../engine/audio/soundEffects";
import { clampToCircularWorld } from "../../engine/world/mapTerrain";
import {
  resolveFarmPlotEntryPoint,
  resolveLandmarkEntryPoint,
  type ControlIntent,
} from "../../core/controls/controlIntents";

export interface GroundTargetMarker {
  x: number;
  z: number;
  nonce: number;
}

type GroundTargetListener = (marker: GroundTargetMarker) => void;

const groundTargetListeners = new Set<GroundTargetListener>();
let latestGroundTarget: GroundTargetMarker | null = null;

/**
 * Publishes a 3D ground target ring marker when the player directs Juro.
 */
export function emitGroundTarget(x: number, z: number): GroundTargetMarker {
  const clamped = clampToCircularWorld(x, z);
  const marker: GroundTargetMarker = {
    x: clamped.x,
    z: clamped.z,
    nonce: Date.now() + Math.random(),
  };
  latestGroundTarget = marker;
  for (const listener of groundTargetListeners) {
    listener(marker);
  }
  return marker;
}

export function getLatestGroundTarget(): GroundTargetMarker | null {
  return latestGroundTarget;
}

export function subscribeGroundTarget(listener: GroundTargetListener): () => void {
  groundTargetListeners.add(listener);
  return () => {
    groundTargetListeners.delete(listener);
  };
}

export interface InteractionDispatchPorts {
  currentPos?: { x: number; z: number } | null;
  arriveRadius?: number;
  onWalkTo: (x: number, z: number, nonce: number) => void;
  onCancelWalk?: () => void;
  onImmediateAction?: () => void;
  silentAudio?: boolean;
}

/**
 * Application-layer dispatcher translating high-level ControlIntents into
 * synchronized background movement, 3D ground target rings, and instant UI opening.
 */
export function dispatchControlIntent(
  intent: ControlIntent,
  ports: InteractionDispatchPorts
): { walked: boolean; triggeredAction: boolean } {
  const arriveRadius = ports.arriveRadius ?? 1.85;

  if (intent.type === "cancel_navigation") {
    ports.onCancelWalk?.();
    return { walked: false, triggeredAction: false };
  }

  let target: { x: number; z: number };
  let immediate = false;
  let showRing = false;

  if (intent.type === "walk_to_point") {
    target = clampToCircularWorld(intent.x, intent.z);
    immediate = false;
    showRing = true;
  } else if (intent.type === "interact_landmark") {
    target = clampToCircularWorld(
      resolveLandmarkEntryPoint(intent.landmarkId).x,
      resolveLandmarkEntryPoint(intent.landmarkId).z
    );
    immediate = Boolean(intent.immediateMenu);
  } else if (intent.type === "interact_farm_plot") {
    const pt = resolveFarmPlotEntryPoint(intent.plotId);
    target = clampToCircularWorld(pt.x, pt.z);
    immediate = false;
  } else {
    target = clampToCircularWorld(intent.x, intent.z);
    immediate = false;
  }

  if (showRing) {
    emitGroundTarget(target.x, target.z);
  }

  let triggeredAction = false;
  if (immediate && ports.onImmediateAction) {
    ports.onImmediateAction();
    triggeredAction = true;
  }

  const dist = ports.currentPos
    ? Math.hypot(ports.currentPos.x - target.x, ports.currentPos.z - target.z)
    : Infinity;

  let walked = false;
  if (intent.type === "walk_to_point" || dist > arriveRadius) {
    ports.onWalkTo(target.x, target.z, Date.now());
    walked = true;
    if (!ports.silentAudio) {
      if (intent.type === "walk_to_point") {
        soundEffects.playHop();
      } else {
        soundEffects.playClick();
      }
    }
  } else if (triggeredAction && !ports.silentAudio) {
    soundEffects.playPop();
  }

  return { walked, triggeredAction };
}
