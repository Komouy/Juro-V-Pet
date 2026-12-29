import type { CareActionType, CaregiverActionLog } from "../../types/caregiver";
import type { FloatingFeedbackItem } from "../../stores/floatingFeedbackStore";

export type GameSoundEvent =
  | "pop"
  | "click"
  | "dismiss"
  | "success"
  | "warning"
  | "error"
  | "happy"
  | "unlock"
  | "coin";

export interface GameEventMap {
  COINS_CHANGED: { delta: number; reason: string };
  ACTIVITY_RECORDED: { targetType: string; amount: number; subType?: string };
  CARE_ACTION_LOGGED: {
    actionType: CareActionType;
    description: string;
    statChanges?: CaregiverActionLog["statChanges"];
    itemUsedName?: string;
  };
  FEEDBACK_EMITTED: Omit<FloatingFeedbackItem, "id" | "createdAt">;
  SOUND_REQUESTED: { sound: GameSoundEvent };
}

type EventHandler<K extends keyof GameEventMap> = (payload: GameEventMap[K]) => void;

/**
 * Lightweight typed domain event bus decoupling feature stores from
 * cross-cutting concerns (coins, logs, quests, milestones, audio, feedback).
 */
export class GameEventBus {
  private listeners = new Map<keyof GameEventMap, Set<EventHandler<any>>>();

  public on<K extends keyof GameEventMap>(event: K, handler: EventHandler<K>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(handler);
    return () => {
      set?.delete(handler);
    };
  }

  public emit<K extends keyof GameEventMap>(event: K, payload: GameEventMap[K]): void {
    const set = this.listeners.get(event);
    if (!set || set.size === 0) return;
    for (const handler of set) {
      handler(payload);
    }
  }

  public clear(): void {
    this.listeners.clear();
  }
}

export const gameEventBus = new GameEventBus();
