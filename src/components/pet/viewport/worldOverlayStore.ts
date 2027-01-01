import type React from "react";

export interface WorldOverlayEntry {
  id: string;
  zIndex: number;
  content: React.ReactNode;
  domEl: HTMLDivElement | null;
  lastX: number;
  lastY: number;
  lastVisible: boolean;
}

const entries = new Map<string, WorldOverlayEntry>();
const listeners = new Set<() => void>();
let cachedSnapshot: ReadonlyArray<WorldOverlayEntry> = [];

function rebuildSnapshotAndNotify(): void {
  cachedSnapshot = Array.from(entries.values());
  for (const listener of listeners) {
    listener();
  }
}

/**
 * Registers or updates a 3D-anchored React DOM overlay entry.
 */
export function upsertWorldOverlay(
  id: string,
  zIndex: number,
  content: React.ReactNode
): void {
  const existing = entries.get(id);
  if (existing && existing.zIndex === zIndex && existing.content === content) {
    return;
  }
  if (existing) {
    entries.set(id, {
      ...existing,
      zIndex,
      content,
    });
  } else {
    entries.set(id, {
      id,
      zIndex,
      content,
      domEl: null,
      lastX: -9999,
      lastY: -9999,
      lastVisible: false,
    });
  }
  rebuildSnapshotAndNotify();
}

/**
 * Removes a 3D-anchored overlay entry on unmount.
 */
export function removeWorldOverlay(id: string): void {
  if (!entries.has(id)) return;
  entries.delete(id);
  rebuildSnapshotAndNotify();
}

/**
 * Binds the host DOM element for direct transform updates inside useFrame.
 * Intentionally does not notify React subscribers to avoid render loops.
 */
export function bindWorldOverlayDom(id: string, el: HTMLDivElement | null): void {
  const entry = entries.get(id);
  if (!entry || entry.domEl === el) return;
  entry.domEl = el;
  entry.lastX = -9999;
  entry.lastY = -9999;
  entry.lastVisible = false;
  if (el) {
    el.style.visibility = "hidden";
  }
}

export function getWorldOverlayEntry(id: string): WorldOverlayEntry | undefined {
  return entries.get(id);
}

export function subscribeWorldOverlays(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getWorldOverlaysSnapshot(): ReadonlyArray<WorldOverlayEntry> {
  return cachedSnapshot;
}

export function clearWorldOverlaysForTests(): void {
  if (entries.size === 0) return;
  entries.clear();
  rebuildSnapshotAndNotify();
}
