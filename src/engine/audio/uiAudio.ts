import type { AudioCore } from "./audioManager";

/**
 * Sound effects for UI interactions, navigation, economy, mining, and level milestones.
 */
export function createUiAudio(core: AudioCore) {
  return {
    playClick: () => {
      core.playTone({
        freq: 640,
        endFreq: 380,
        duration: 0.05,
        stopPad: 0.005,
        type: "triangle",
        peakGain: 0.40,
      });
    },

    playHover: () => {
      core.playTone({
        freq: 920,
        duration: 0.025,
        stopPad: 0.005,
        type: "sine",
        peakGain: 0.50,
      });
    },

    playPop: () => {
      core.playTone({
        freq: 380,
        endFreq: 740,
        duration: 0.07,
        stopPad: 0.005,
        type: "sine",
        peakGain: 0.52,
      });
    },

    playDismiss: () => {
      core.playTone({
        freq: 620,
        endFreq: 260,
        duration: 0.06,
        stopPad: 0.005,
        type: "sine",
        peakGain: 0.45,
      });
    },

    playTab: () => {
      core.playTone({
        freq: 780,
        endFreq: 540,
        duration: 0.035,
        stopPad: 0.005,
        type: "triangle",
        peakGain: 0.35,
      });
    },

    playToggle: (on: boolean) => {
      const notes = on ? [440, 660] : [660, 440];
      core.playSequence(notes, 0.04, 0.05, "sine", 0.40);
    },

    playPickup: () => {
      core.playTone({
        freq: 460,
        endFreq: 680,
        duration: 0.065,
        stopPad: 0.005,
        type: "sine",
        peakGain: 0.48,
      });
    },

    playDrop: () => {
      core.playTone({
        freq: 320,
        endFreq: 180,
        duration: 0.075,
        stopPad: 0.005,
        type: "triangle",
        peakGain: 0.45,
      });
    },

    playGuideTap: () => {
      core.playTone({
        freq: 940,
        endFreq: 620,
        duration: 0.045,
        stopPad: 0.005,
        type: "sine",
        peakGain: 0.30,
      });
    },

    playMineHit: () => {
      core.playTone({
        freq: 240,
        endFreq: 95,
        duration: 0.08,
        stopPad: 0.01,
        type: "square",
        peakGain: 0.45,
      });
    },

    playCrystalFound: () => {
      core.playSequence([880, 1174.66, 1567.98], 0.045, 0.16, "sine", 0.65);
    },

    playCash: () => {
      core.playSequence([987.77, 1318.51], 0.065, 0.18, "sine", 0.60);
    },

    playError: () => {
      [0, 0.09].forEach((delay) => {
        core.playTone({
          freq: 150,
          delay,
          duration: 0.07,
          stopPad: 0.01,
          type: "sawtooth",
          peakGain: 0.48,
        });
      });
    },

    playUnlock: () => {
      core.playSequence([523.25, 659.25, 783.99, 1046.5], 0.06, 0.18, "triangle", 0.65);
    },

    playEquip: () => {
      core.playSequence([784, 1174], 0.045, 0.1, "sine", 0.50);
    },

    playTired: () => {
      core.playTone({
        freq: 220,
        endFreq: 95,
        duration: 0.24,
        stopPad: 0.02,
        type: "sine",
        peakGain: 0.48,
      });
    },

    playStairs: () => {
      core.playSequence([659.25, 523.25, 440.0, 329.63], 0.08, 0.16, "triangle", 0.45);
    },

    playLevelUp: () => {
      const fanfare = [523.25, 659.25, 783.99, 1046.5, 1318.51];
      fanfare.forEach((freq, i) => {
        const dur = i === fanfare.length - 1 ? 0.35 : 0.14;
        core.playTone({
          freq,
          delay: i * 0.08,
          duration: dur,
          type: "triangle",
          peakGain: 0.70,
        });
      });
    },

    playSuccess: () => {
      const chord = [698.46, 880.0, 1046.5];
      chord.forEach((freq) => {
        core.playTone({
          freq,
          duration: 0.22,
          type: "sine",
          peakGain: 0.55,
        });
      });
    },

    playWarning: () => {
      core.playSequence([370.0, 311.13], 0.1, 0.15, "sawtooth", 0.45);
    },

    playKeyTap: () => {
      core.playTone({
        freq: 600 + Math.random() * 120,
        endFreq: 200,
        duration: 0.03,
        stopPad: 0.005,
        type: "triangle",
        peakGain: 0.25,
      });
    },

    playFishCast: () => {
      core.playTone({
        freq: 340,
        endFreq: 680,
        duration: 0.14,
        stopPad: 0.02,
        type: "sine",
        peakGain: 0.42,
      });
      core.playTone({
        freq: 220,
        endFreq: 130,
        delay: 0.16,
        duration: 0.12,
        stopPad: 0.02,
        type: "triangle",
        peakGain: 0.48,
      });
    },

    playFishBite: () => {
      core.playSequence([784, 1046.5], 0.075, 0.09, "square", 0.44);
    },

    playFishReelTick: () => {
      core.playTone({
        freq: 520,
        endFreq: 420,
        duration: 0.032,
        stopPad: 0.005,
        type: "triangle",
        peakGain: 0.26,
      });
    },

    playFishCatch: () => {
      core.playSequence([523.25, 659.25, 783.99, 1046.5], 0.085, 0.14, "triangle", 0.56);
    },

    playFishChargeTick: (ratio: number) => {
      const clamped = Math.max(0, Math.min(1, ratio));
      const freq = 320 + clamped * 440;
      core.playTone({
        freq,
        endFreq: freq + 55,
        duration: 0.038,
        stopPad: 0.005,
        type: "sine",
        peakGain: 0.28,
      });
    },

    playFishNibble: () => {
      core.playTone({
        freq: 290,
        endFreq: 195,
        duration: 0.07,
        stopPad: 0.01,
        type: "sine",
        peakGain: 0.36,
      });
    },

    playFishTreasure: () => {
      core.playSequence([659.25, 880, 1174.66, 1567.98], 0.055, 0.14, "triangle", 0.58);
    },

    playCookSizzle: (heatRatio: number) => {
      const clamped = Math.max(0, Math.min(1, heatRatio));
      const base = 780 + clamped * 640 + Math.random() * 140;
      core.playTone({
        freq: base,
        endFreq: base * 0.65,
        duration: 0.045,
        stopPad: 0.005,
        type: "sawtooth",
        peakGain: 0.25 + clamped * 0.1,
        filterType: "bandpass",
        filterStartFreq: 1800 + clamped * 1100,
        filterEndFreq: 950,
      });
    },

    playCookFlip: (quality: "perfect" | "good" | "miss") => {
      if (quality === "perfect") {
        core.playSequence([587.33, 880, 1174.66], 0.045, 0.11, "triangle", 0.54);
      } else if (quality === "good") {
        core.playSequence([440, 659.25], 0.05, 0.09, "triangle", 0.44);
      } else {
        core.playTone({
          freq: 260,
          endFreq: 165,
          duration: 0.11,
          stopPad: 0.01,
          type: "sawtooth",
          peakGain: 0.38,
        });
      }
    },

    playCookComplete: (grade: "istimewa" | "lezat" | "matang") => {
      if (grade === "istimewa") {
        core.playSequence([523.25, 659.25, 783.99, 1046.5, 1318.51], 0.065, 0.18, "triangle", 0.66);
      } else if (grade === "lezat") {
        core.playSequence([440, 554.37, 659.25, 880], 0.065, 0.14, "triangle", 0.54);
      } else {
        core.playSequence([392, 523.25], 0.07, 0.12, "sine", 0.46);
      }
    },
  };
}
