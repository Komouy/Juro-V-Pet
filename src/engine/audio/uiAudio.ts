import type { AudioCore } from "./audioManager";

/**
 * Warm, tactile, and satisfying sound effects for UI interactions, navigation,
 * economy, mining, fishing, cooking, and level milestones.
 */
export function createUiAudio(core: AudioCore) {
  return {
    playClick: () => {
      // Crisp, warm woody marimba tap
      core.playTone({
        freq: 620,
        endFreq: 420,
        duration: 0.048,
        stopPad: 0.005,
        attack: 0.003,
        type: "triangle",
        peakGain: 0.38,
        filterType: "lowpass",
        filterStartFreq: 2100,
        filterEndFreq: 900,
      });
      core.playTone({
        freq: 1240,
        endFreq: 920,
        duration: 0.022,
        stopPad: 0.004,
        attack: 0.002,
        type: "sine",
        peakGain: 0.14,
      });
    },

    playHover: () => {
      core.playTone({
        freq: 860,
        endFreq: 940,
        duration: 0.026,
        stopPad: 0.005,
        attack: 0.003,
        type: "sine",
        peakGain: 0.28,
      });
    },

    playPop: () => {
      // Juicy bubbly pop with gentle harmonic shimmer
      core.playHarmonicTone({
        freq: 390,
        endFreq: 760,
        duration: 0.072,
        stopPad: 0.008,
        attack: 0.004,
        type: "sine",
        peakGain: 0.48,
        overtoneRatio: 2.0,
        overtoneGainRatio: 0.22,
      });
    },

    playDismiss: () => {
      core.playTone({
        freq: 560,
        endFreq: 270,
        duration: 0.068,
        stopPad: 0.006,
        attack: 0.004,
        type: "sine",
        peakGain: 0.38,
        filterType: "lowpass",
        filterStartFreq: 1600,
        filterEndFreq: 520,
      });
    },

    playTab: () => {
      core.playTone({
        freq: 720,
        endFreq: 540,
        duration: 0.04,
        stopPad: 0.005,
        attack: 0.003,
        type: "triangle",
        peakGain: 0.34,
        filterType: "lowpass",
        filterStartFreq: 1850,
      });
    },

    playToggle: (on: boolean) => {
      const notes = on ? [493.88, 739.99] : [659.25, 440];
      notes.forEach((freq, i) => {
        core.playHarmonicTone({
          freq,
          delay: i * 0.045,
          duration: 0.065,
          attack: 0.004,
          type: "sine",
          peakGain: 0.36,
          overtoneRatio: 2.0,
          overtoneGainRatio: 0.18,
        });
      });
    },

    playPickup: () => {
      core.playHarmonicTone({
        freq: 440,
        endFreq: 698.46,
        duration: 0.072,
        stopPad: 0.006,
        attack: 0.004,
        type: "sine",
        peakGain: 0.44,
        overtoneRatio: 1.5,
        overtoneGainRatio: 0.22,
      });
    },

    playDrop: () => {
      core.playTone({
        freq: 330,
        endFreq: 175,
        duration: 0.082,
        stopPad: 0.006,
        attack: 0.004,
        type: "triangle",
        peakGain: 0.42,
        filterType: "lowpass",
        filterStartFreq: 1100,
        filterEndFreq: 380,
      });
    },

    playGuideTap: () => {
      core.playHarmonicTone({
        freq: 820,
        endFreq: 620,
        duration: 0.055,
        stopPad: 0.005,
        attack: 0.004,
        type: "sine",
        peakGain: 0.30,
        overtoneRatio: 2.0,
        overtoneGainRatio: 0.18,
      });
    },

    playMineHit: () => {
      // Crunchy filtered stone impact + soft metallic pick clink (no harsh raw square)
      core.playNoiseBurst({
        duration: 0.065,
        peakGain: 0.42,
        filterType: "bandpass",
        filterStartFreq: 1450,
        filterEndFreq: 520,
        q: 1.2,
      });
      core.playTone({
        freq: 260,
        endFreq: 105,
        duration: 0.075,
        stopPad: 0.01,
        attack: 0.002,
        type: "triangle",
        peakGain: 0.46,
        filterType: "lowpass",
        filterStartFreq: 950,
        filterEndFreq: 320,
      });
      core.playTone({
        freq: 1480,
        endFreq: 1120,
        delay: 0.01,
        duration: 0.055,
        stopPad: 0.008,
        attack: 0.002,
        type: "sine",
        peakGain: 0.22,
      });
    },

    playCrystalFound: () => {
      // Sparkling crystalline bell cascade with harmonic shimmer
      [880, 1174.66, 1567.98, 2093.0].forEach((freq, i) => {
        core.playHarmonicTone({
          freq,
          delay: i * 0.05,
          duration: 0.24,
          attack: 0.005,
          type: "sine",
          peakGain: 0.56,
          overtoneRatio: 2.0,
          overtoneGainRatio: 0.24,
        });
      });
    },

    playCash: () => {
      // Satisfying warm double coin chime
      [987.77, 1318.51].forEach((freq, i) => {
        core.playHarmonicTone({
          freq,
          delay: i * 0.065,
          duration: i === 1 ? 0.24 : 0.14,
          attack: 0.003,
          type: "sine",
          peakGain: 0.54,
          overtoneRatio: 2.0,
          overtoneGainRatio: 0.26,
        });
      });
    },

    playError: () => {
      // Polite, soft double wooden thud (replaces harsh raw sawtooth)
      [0, 0.095].forEach((delay, idx) => {
        core.playTone({
          freq: idx === 0 ? 220 : 175,
          endFreq: idx === 0 ? 170 : 130,
          delay,
          duration: 0.085,
          stopPad: 0.01,
          attack: 0.004,
          type: "triangle",
          peakGain: 0.42,
          filterType: "lowpass",
          filterStartFreq: 540,
          filterEndFreq: 260,
        });
      });
    },

    playUnlock: () => {
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        core.playHarmonicTone({
          freq,
          delay: i * 0.06,
          duration: i === 3 ? 0.28 : 0.16,
          attack: 0.005,
          type: "sine",
          peakGain: 0.56,
          overtoneRatio: 2.0,
          overtoneGainRatio: 0.22,
        });
      });
    },

    playEquip: () => {
      [784, 1174.66].forEach((freq, i) => {
        core.playHarmonicTone({
          freq,
          delay: i * 0.048,
          duration: 0.12,
          attack: 0.004,
          type: "sine",
          peakGain: 0.46,
          overtoneRatio: 2.0,
          overtoneGainRatio: 0.20,
        });
      });
    },

    playTired: () => {
      core.playTone({
        freq: 230,
        endFreq: 105,
        duration: 0.26,
        stopPad: 0.02,
        attack: 0.012,
        type: "sine",
        peakGain: 0.44,
        filterType: "lowpass",
        filterStartFreq: 680,
        filterEndFreq: 260,
      });
    },

    playStairs: () => {
      [659.25, 523.25, 440.0, 329.63].forEach((freq, i) => {
        core.playTone({
          freq,
          delay: i * 0.075,
          duration: 0.14,
          attack: 0.005,
          type: "triangle",
          peakGain: 0.40,
          filterType: "lowpass",
          filterStartFreq: 1500,
        });
      });
    },

    playLevelUp: () => {
      const fanfare = [523.25, 659.25, 783.99, 1046.5, 1318.51];
      fanfare.forEach((freq, i) => {
        const dur = i === fanfare.length - 1 ? 0.38 : 0.15;
        core.playHarmonicTone({
          freq,
          delay: i * 0.078,
          duration: dur,
          attack: 0.006,
          type: "sine",
          peakGain: 0.64,
          overtoneRatio: 2.0,
          overtoneGainRatio: 0.25,
        });
      });
    },

    playSuccess: () => {
      const chord = [698.46, 880.0, 1046.5];
      chord.forEach((freq, i) => {
        core.playHarmonicTone({
          freq,
          delay: i * 0.028,
          duration: 0.26,
          attack: 0.006,
          type: "sine",
          peakGain: 0.46,
          overtoneRatio: 2.0,
          overtoneGainRatio: 0.18,
        });
      });
    },

    playWarning: () => {
      // Gentle two-note warm alert (replaces raw sawtooth)
      [392.0, 329.63].forEach((freq, i) => {
        core.playTone({
          freq,
          delay: i * 0.105,
          duration: 0.14,
          attack: 0.006,
          type: "triangle",
          peakGain: 0.40,
          filterType: "lowpass",
          filterStartFreq: 900,
          filterEndFreq: 420,
        });
      });
    },

    playKeyTap: () => {
      core.playTone({
        freq: 580 + Math.random() * 110,
        endFreq: 240,
        duration: 0.028,
        stopPad: 0.005,
        attack: 0.002,
        type: "triangle",
        peakGain: 0.25,
        filterType: "lowpass",
        filterStartFreq: 1600,
      });
    },

    playFishCast: () => {
      // Whoosh line cast + soft water plop
      core.playNoiseBurst({
        duration: 0.12,
        peakGain: 0.26,
        filterType: "bandpass",
        filterStartFreq: 900,
        filterEndFreq: 2100,
        q: 1.4,
      });
      core.playTone({
        freq: 340,
        endFreq: 660,
        duration: 0.13,
        stopPad: 0.02,
        attack: 0.006,
        type: "sine",
        peakGain: 0.36,
      });
      core.playTone({
        freq: 260,
        endFreq: 135,
        delay: 0.15,
        duration: 0.11,
        stopPad: 0.02,
        attack: 0.003,
        type: "sine",
        peakGain: 0.46,
      });
      core.playNoiseBurst({
        delay: 0.15,
        duration: 0.09,
        peakGain: 0.28,
        filterType: "bandpass",
        filterStartFreq: 1200,
        filterEndFreq: 480,
        q: 1.1,
      });
    },

    playFishBite: () => {
      // Crisp double bobber alert chime (replaces harsh square)
      [784, 1046.5].forEach((freq, i) => {
        core.playHarmonicTone({
          freq,
          delay: i * 0.072,
          duration: 0.11,
          attack: 0.003,
          type: "triangle",
          peakGain: 0.46,
          filterType: "lowpass",
          filterStartFreq: 2400,
          overtoneRatio: 2.0,
          overtoneGainRatio: 0.24,
        });
      });
    },

    playFishReelTick: () => {
      core.playTone({
        freq: 520,
        endFreq: 420,
        duration: 0.032,
        stopPad: 0.005,
        attack: 0.002,
        type: "triangle",
        peakGain: 0.26,
        filterType: "lowpass",
        filterStartFreq: 1700,
      });
    },

    playFishCatch: () => {
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        core.playHarmonicTone({
          freq,
          delay: i * 0.08,
          duration: i === 3 ? 0.26 : 0.14,
          attack: 0.005,
          type: "sine",
          peakGain: 0.54,
          overtoneRatio: 2.0,
          overtoneGainRatio: 0.22,
        });
      });
    },

    playFishChargeTick: (ratio: number) => {
      const clamped = Math.max(0, Math.min(1, ratio));
      const freq = 320 + clamped * 440;
      core.playTone({
        freq,
        endFreq: freq + 55,
        duration: 0.038,
        stopPad: 0.005,
        attack: 0.003,
        type: "sine",
        peakGain: 0.28,
      });
    },

    playFishNibble: () => {
      core.playTone({
        freq: 310,
        endFreq: 205,
        duration: 0.072,
        stopPad: 0.01,
        attack: 0.004,
        type: "sine",
        peakGain: 0.36,
      });
    },

    playFishTreasure: () => {
      [659.25, 880, 1174.66, 1567.98].forEach((freq, i) => {
        core.playHarmonicTone({
          freq,
          delay: i * 0.055,
          duration: 0.22,
          attack: 0.004,
          type: "sine",
          peakGain: 0.56,
          overtoneRatio: 2.0,
          overtoneGainRatio: 0.26,
        });
      });
    },

    playCookSizzle: (heatRatio: number) => {
      const clamped = Math.max(0, Math.min(1, heatRatio));
      core.playNoiseBurst({
        duration: 0.055,
        peakGain: 0.25 + clamped * 0.14,
        filterType: "bandpass",
        filterStartFreq: 2200 + clamped * 1200,
        filterEndFreq: 1300,
        q: 1.5,
      });
    },

    playCookFlip: (quality: "perfect" | "good" | "miss") => {
      if (quality === "perfect") {
        [587.33, 880, 1174.66].forEach((freq, i) => {
          core.playHarmonicTone({
            freq,
            delay: i * 0.045,
            duration: 0.14,
            attack: 0.004,
            type: "sine",
            peakGain: 0.52,
            overtoneRatio: 2.0,
            overtoneGainRatio: 0.22,
          });
        });
      } else if (quality === "good") {
        [440, 659.25].forEach((freq, i) => {
          core.playHarmonicTone({
            freq,
            delay: i * 0.05,
            duration: 0.11,
            attack: 0.004,
            type: "sine",
            peakGain: 0.44,
            overtoneRatio: 2.0,
            overtoneGainRatio: 0.18,
          });
        });
      } else {
        core.playTone({
          freq: 240,
          endFreq: 150,
          duration: 0.11,
          stopPad: 0.01,
          attack: 0.004,
          type: "triangle",
          peakGain: 0.36,
          filterType: "lowpass",
          filterStartFreq: 620,
          filterEndFreq: 280,
        });
      }
    },

    playCookComplete: (grade: "istimewa" | "lezat" | "matang") => {
      if (grade === "istimewa") {
        [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((freq, i) => {
          core.playHarmonicTone({
            freq,
            delay: i * 0.062,
            duration: i === 4 ? 0.32 : 0.16,
            attack: 0.005,
            type: "sine",
            peakGain: 0.62,
            overtoneRatio: 2.0,
            overtoneGainRatio: 0.24,
          });
        });
      } else if (grade === "lezat") {
        [440, 554.37, 659.25, 880].forEach((freq, i) => {
          core.playHarmonicTone({
            freq,
            delay: i * 0.065,
            duration: 0.16,
            attack: 0.005,
            type: "sine",
            peakGain: 0.52,
            overtoneRatio: 2.0,
            overtoneGainRatio: 0.20,
          });
        });
      } else {
        core.playSequence([392, 523.25], 0.07, 0.14, "sine", 0.44);
      }
    },
  };
}
