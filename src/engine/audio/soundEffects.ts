import { AudioCore, type AudioSettingsSnapshot, type BgmTrack } from "./audioManager";
import { AmbientAudioController } from "./ambientAudio";
import { createInteractionAudio } from "./interactionAudio";
import { createUiAudio } from "./uiAudio";

export type { AudioSettingsSnapshot, BgmTrack } from "./audioManager";

const core = new AudioCore();
const ambient = new AmbientAudioController(core);
const interactionSfx = createInteractionAudio(core);
const uiSfx = createUiAudio(core);

let unsubscribeAudioSettings: (() => void) | null = null;

/**
 * Menghubungkan pengaturan audio dari store aplikasi ke mesin audio
 * tanpa membuat layer `engine/` bergantung langsung pada `stores/`.
 */
export function bindAudioSettings(
  getSettings: () => AudioSettingsSnapshot,
  subscribe?: (
    listener: (state: AudioSettingsSnapshot, prev: AudioSettingsSnapshot) => void
  ) => () => void
): void {
  core.setSettingsProvider(getSettings);
  if (unsubscribeAudioSettings) {
    unsubscribeAudioSettings();
    unsubscribeAudioSettings = null;
  }
  if (subscribe) {
    unsubscribeAudioSettings = subscribe((state, prev) => {
      if (state.soundEnabled !== prev.soundEnabled) {
        ambient.syncSoundEnabled(state.soundEnabled);
      }
      if (
        state.masterVolume !== prev.masterVolume ||
        state.bgmVolume !== prev.bgmVolume ||
        state.sfxVolume !== prev.sfxVolume
      ) {
        core.syncVolumes();
      }
    });
  }
  core.syncVolumes();
}

export const soundEffects = {
  unlockAudio: () => core.unlockAudio(),
  startBgm: () => ambient.startBgm(),
  stopBgm: () => ambient.stopBgm(),
  setBgmTrack: (track: BgmTrack) => ambient.setBgmTrack(track),
  syncSoundEnabled: (enabled: boolean) => ambient.syncSoundEnabled(enabled),
  syncVolumes: () => core.syncVolumes(),
  playWeatherChange: (isRain: boolean) => ambient.playWeatherChange(isRain),
  playRainDrop: () => ambient.playRainDrop(),
  handleAppBackground: () => ambient.handleAppBackground(),
  handleAppForeground: () => ambient.handleAppForeground(),
  ...interactionSfx,
  ...uiSfx,
};

// Global user-gesture interaction unlocker for all browsers (Chrome, Edge, Safari, Mobile)
if (typeof window !== "undefined") {
  const unlockEvents = ["pointerdown", "keydown", "touchstart", "click"];
  const handleFirstInteraction = () => {
    soundEffects.unlockAudio();
    if (core.isEnabled()) {
      soundEffects.startBgm();
    }
    unlockEvents.forEach((ev) => window.removeEventListener(ev, handleFirstInteraction, true));
  };
  unlockEvents.forEach((ev) =>
    window.addEventListener(ev, handleFirstInteraction, { capture: true, once: true })
  );

  // Pause & suspend AudioContext immediately when app goes to background on Android/mobile/browser
  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        ambient.handleAppBackground();
      } else {
        ambient.handleAppForeground();
      }
    });
    document.addEventListener("pause", () => ambient.handleAppBackground());
    document.addEventListener("resume", () => ambient.handleAppForeground());
    document.addEventListener("freeze", () => ambient.handleAppBackground());
  }
  window.addEventListener("pagehide", () => ambient.handleAppBackground());
  window.addEventListener("pageshow", () => ambient.handleAppForeground());
}
