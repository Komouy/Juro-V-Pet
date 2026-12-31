/**
 * Deduplicates incoming activity log entries by ID across reconnects and partial snapshots.
 */
export class ActivityLogDeduplicator {
  private seenIds = new Set<string>();
  private orderedIds: string[] = [];
  private readonly maxTracked: number;

  constructor(maxTracked = 250) {
    this.maxTracked = maxTracked;
  }

  public seed(ids: string[]): void {
    for (const id of ids) {
      this.markSeen(id);
    }
  }

  public isNewAndTrack(id: string): boolean {
    if (!id || this.seenIds.has(id)) return false;
    this.markSeen(id);
    return true;
  }

  public reset(): void {
    this.seenIds.clear();
    this.orderedIds = [];
  }

  private markSeen(id: string): void {
    if (!id || this.seenIds.has(id)) return;
    this.seenIds.add(id);
    this.orderedIds.push(id);
    if (this.orderedIds.length > this.maxTracked) {
      const evicted = this.orderedIds.shift();
      if (evicted) this.seenIds.delete(evicted);
    }
  }
}
