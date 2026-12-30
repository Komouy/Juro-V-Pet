export interface DomainEventMap {
  "coin:earned": { amount: number };
  "fish:caught": { fishId: string; weightKg: number };
  "dish:cooked": { recipeId: string; grade: string };
  "pangsit:served": {
    recipeId: string;
    customerId: string;
    method: "boil" | "fry";
    quality: "perfect" | "normal" | "poor";
    coinsEarned: number;
  };
  "crop:harvested": { seedId: string; mutation: string };
  "crystal:mined": { crystalId: string; amount: number };
  "pet:slept": { energy: number };
  "pet:ritual_speech": { text: string };
  "pet:full_belly": { text: string };
}

export type DomainEventName = keyof DomainEventMap;
export type DomainEventListener<K extends DomainEventName> = (payload: DomainEventMap[K]) => void;

class DomainEventBus {
  private listeners = new Map<DomainEventName, Set<DomainEventListener<never>>>();

  on<K extends DomainEventName>(event: K, listener: DomainEventListener<K>): () => void {
    let bucket = this.listeners.get(event);
    if (!bucket) {
      bucket = new Set();
      this.listeners.set(event, bucket);
    }
    bucket.add(listener as DomainEventListener<never>);
    return () => {
      bucket?.delete(listener as DomainEventListener<never>);
      if (bucket && bucket.size === 0) {
        this.listeners.delete(event);
      }
    };
  }

  emit<K extends DomainEventName>(event: K, payload: DomainEventMap[K]): void {
    const bucket = this.listeners.get(event);
    if (!bucket || bucket.size === 0) return;
    for (const listener of Array.from(bucket)) {
      (listener as DomainEventListener<K>)(payload);
    }
  }

  clear(): void {
    this.listeners.clear();
  }
}

export const domainEvents = new DomainEventBus();
