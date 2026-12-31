import type { PartnerMovementPayload } from "../../ports/roomSyncPort";
export { ActivityLogDeduplicator } from "../../core/sync/ActivityLogDeduplicator";

export interface SyncCoordinatorOptions {
  checkpointIntervalMs?: number;
  maxBackoffIntervalMs?: number;
  minMoveDistance?: number;
  onDispatchMovement: (payload: PartnerMovementPayload) => void | Promise<boolean | void>;
}

/**
 * Coordinates hybrid intent + throttled position checkpoints with in-flight coalescing
 * and adaptive latency backoff so multiplayer movement stays smooth on weak mobile networks
 * without saturating Firebase RTDB.
 */
export class MovementSyncCoordinator {
  private readonly baseCheckpointIntervalMs: number;
  private readonly maxBackoffIntervalMs: number;
  private readonly minMoveDistance: number;
  private readonly onDispatchMovement: (
    payload: PartnerMovementPayload
  ) => void | Promise<boolean | void>;

  private lastSentAtMs = 0;
  private lastX = Number.NaN;
  private lastZ = Number.NaN;
  private lastState = "";
  private lastTargetKey = "";
  private inFlight = false;
  private queuedPayload: PartnerMovementPayload | null = null;
  private adaptiveIntervalMs: number;
  private consecutiveFailures = 0;

  constructor(options: SyncCoordinatorOptions) {
    this.baseCheckpointIntervalMs = options.checkpointIntervalMs ?? 500;
    this.maxBackoffIntervalMs = options.maxBackoffIntervalMs ?? 1800;
    this.minMoveDistance = options.minMoveDistance ?? 0.14;
    this.onDispatchMovement = options.onDispatchMovement;
    this.adaptiveIntervalMs = this.baseCheckpointIntervalMs;
  }

  public getEffectiveIntervalMs(): number {
    return this.adaptiveIntervalMs;
  }

  /**
   * Immediately broadcasts a new walk destination so the partner begins moving right away.
   */
  public publishWalkIntent(
    position: { x: number; y: number; z: number },
    walkTarget: { x: number; z: number },
    yaw: number,
    nowMs: number
  ): boolean {
    const targetKey = `${walkTarget.x.toFixed(2)},${walkTarget.z.toFixed(2)}`;
    if (targetKey === this.lastTargetKey && nowMs - this.lastSentAtMs < 150) {
      return false;
    }

    this.lastTargetKey = targetKey;
    this.commitSent(position.x, position.z, "wander", nowMs);
    this.dispatchWithBackpressure({
      position: {
        x: Number(position.x.toFixed(3)),
        y: Number(position.y.toFixed(3)),
        z: Number(position.z.toFixed(3)),
      },
      walkTarget: {
        x: Number(walkTarget.x.toFixed(3)),
        z: Number(walkTarget.z.toFixed(3)),
      },
      yaw: Number(yaw.toFixed(3)),
      currentState: "wander",
    });
    return true;
  }

  /**
   * Emits throttled position checkpoints while moving or on significant state change.
   */
  public publishCheckpoint(
    position: { x: number; y: number; z: number },
    yaw: number,
    currentState: string,
    nowMs: number,
    force = false
  ): boolean {
    const movedDist = Number.isNaN(this.lastX)
      ? Infinity
      : Math.hypot(position.x - this.lastX, position.z - this.lastZ);
    const stateChanged = currentState !== this.lastState;
    const intervalElapsed = nowMs - this.lastSentAtMs >= this.adaptiveIntervalMs;

    if (!force && !stateChanged && (!intervalElapsed || movedDist < this.minMoveDistance)) {
      return false;
    }

    if (currentState !== "wander") {
      this.lastTargetKey = "";
    }

    this.commitSent(position.x, position.z, currentState, nowMs);
    this.dispatchWithBackpressure({
      position: {
        x: Number(position.x.toFixed(3)),
        y: Number(position.y.toFixed(3)),
        z: Number(position.z.toFixed(3)),
      },
      walkTarget: currentState === "wander" ? undefined : null,
      yaw: Number(yaw.toFixed(3)),
      currentState,
    });
    return true;
  }

  public reset(): void {
    this.lastSentAtMs = 0;
    this.lastX = Number.NaN;
    this.lastZ = Number.NaN;
    this.lastState = "";
    this.lastTargetKey = "";
    this.inFlight = false;
    this.queuedPayload = null;
    this.adaptiveIntervalMs = this.baseCheckpointIntervalMs;
    this.consecutiveFailures = 0;
  }

  private dispatchWithBackpressure(payload: PartnerMovementPayload): void {
    if (this.inFlight) {
      // Coalesce: keep only the newest position/state while a write is still in-flight
      this.queuedPayload = payload;
      return;
    }

    const startedAt = Date.now();
    const result = this.onDispatchMovement(payload);
    if (result && typeof (result as Promise<unknown>).then === "function") {
      this.inFlight = true;
      void (result as Promise<boolean | void>)
        .then((ok) => {
          const rtt = Math.max(0, Date.now() - startedAt);
          if (ok === false) {
            this.recordFailure();
          } else {
            this.recordSuccess(rtt);
          }
        })
        .catch(() => {
          this.recordFailure();
        })
        .finally(() => {
          this.inFlight = false;
          const next = this.queuedPayload;
          this.queuedPayload = null;
          if (next) {
            this.dispatchWithBackpressure(next);
          }
        });
    }
  }

  private recordSuccess(rttMs: number): void {
    this.consecutiveFailures = 0;
    if (rttMs > 450) {
      // Slow mobile signal: smoothly widen checkpoint interval to prevent packet pileup
      this.adaptiveIntervalMs = Math.min(
        this.maxBackoffIntervalMs,
        Math.round(Math.max(this.baseCheckpointIntervalMs, rttMs * 1.35))
      );
    } else {
      // Recover gradually toward base cadence
      this.adaptiveIntervalMs = Math.max(
        this.baseCheckpointIntervalMs,
        Math.round(this.adaptiveIntervalMs * 0.75 + this.baseCheckpointIntervalMs * 0.25)
      );
    }
  }

  private recordFailure(): void {
    this.consecutiveFailures = Math.min(4, this.consecutiveFailures + 1);
    const factor = 1 + this.consecutiveFailures * 0.65;
    this.adaptiveIntervalMs = Math.min(
      this.maxBackoffIntervalMs,
      Math.round(this.baseCheckpointIntervalMs * factor)
    );
  }

  private commitSent(x: number, z: number, state: string, nowMs: number): void {
    this.lastX = x;
    this.lastZ = z;
    this.lastState = state;
    this.lastSentAtMs = nowMs;
  }
}
