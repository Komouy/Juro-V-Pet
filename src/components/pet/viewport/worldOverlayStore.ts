import type React from "react";

export interface WorldOverlayClampMargin {
  x: number;
  top: number;
  bottom: number;
}

export const DEFAULT_WORLD_OVERLAY_CLAMP_MARGIN: WorldOverlayClampMargin = {
  x: 96,
  top: 64,
  bottom: 84,
};

export function clampProjectedOverlayCoords(
  rawSx: number,
  rawSy: number,
  width: number,
  height: number,
  margin: WorldOverlayClampMargin = DEFAULT_WORLD_OVERLAY_CLAMP_MARGIN
): { sx: number; sy: number } {
  const safeX = Math.min(margin.x, width * 0.45);
  const safeTop = Math.min(margin.top, height * 0.4);
  const safeBottom = Math.min(margin.bottom, height * 0.45);
  const sx = Math.max(safeX, Math.min(width - safeX, rawSx));
  const sy = Math.max(safeTop, Math.min(height - safeBottom, rawSy));
  return { sx, sy };
}

export interface WorldOverlayEntry {
  id: string;
  zIndex: number;
  content: React.ReactNode;
  fixedClassName?: string;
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
  content: React.ReactNode,
  fixedClassName?: string
): void {
  const existing = entries.get(id);
  if (
    existing &&
    existing.zIndex === zIndex &&
    existing.content === content &&
    existing.fixedClassName === fixedClassName
  ) {
    return;
  }
  if (existing) {
    entries.set(id, {
      ...existing,
      zIndex,
      content,
      fixedClassName,
    });
  } else {
    entries.set(id, {
      id,
      zIndex,
      content,
      fixedClassName,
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
  const wasUnbound = entry.domEl === null;
  entry.domEl = el;
  if (!el) return;
  if (entry.fixedClassName) {
    el.style.transform = "";
    el.style.visibility = "visible";
    entry.lastVisible = true;
    return;
  }
  if (wasUnbound && entry.lastX === -9999) {
    entry.lastVisible = false;
    el.style.visibility = "hidden";
  } else if (entry.lastX !== -9999) {
    el.style.transform = `translate3d(${entry.lastX.toFixed(1)}px, ${entry.lastY.toFixed(1)}px, 0) translate(-50%, -50%)`;
    el.style.visibility = entry.lastVisible ? "visible" : "hidden";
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
