import type React from "react";
import { createContext, useContext } from "react";

export interface PersistentStageCameraConfig {
  position: [number, number, number];
  fov: number;
  near: number;
  far: number;
}

export interface PersistentStageRegistration {
  sceneId: string;
  content: React.ReactNode;
  frameloop: "always" | "demand";
  dpr: number;
  shadowsEnabled: boolean;
  camera: PersistentStageCameraConfig;
  onSoftwareGlDetected?: () => void;
  onContextRestoredDowngrade?: () => void;
}

interface PersistentStageStore {
  active: PersistentStageRegistration | null;
}

const stageStore: PersistentStageStore = {
  active: null,
};
const stageListeners = new Set<() => void>();

function notifyStageListeners(): void {
  for (const listener of stageListeners) {
    listener();
  }
}

export function subscribeStage(listener: () => void): () => void {
  stageListeners.add(listener);
  return () => {
    stageListeners.delete(listener);
  };
}

export function getStageSnapshot(): PersistentStageRegistration | null {
  return stageStore.active;
}

export function registerStageScene(reg: PersistentStageRegistration): void {
  stageStore.active = reg;
  notifyStageListeners();
}

export function unregisterStageScene(sceneId: string): void {
  if (stageStore.active?.sceneId === sceneId) {
    stageStore.active = null;
    notifyStageListeners();
  }
}

export const PersistentStageContext = createContext<boolean>(false);

/**
 * Returns true when rendered inside RootLayout's PersistentWebGLStageProvider.
 * Standalone renders (e.g. unit tests) receive false and fall back to a local <Canvas>.
 */
export function useHasPersistentWebGLStage(): boolean {
  return useContext(PersistentStageContext);
}
