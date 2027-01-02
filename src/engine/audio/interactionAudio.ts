import type { AudioCore } from "./audioManager";

/**
 * Sound effects for Juro pet physics, expressions, feeding, bathing, and sleep.
 */
export function createInteractionAudio(core: AudioCore) {
  return {
    playSquish: () => {
      core.playTone({
        freq: 290,
        endFreq: 145,
        duration: 0.14,
        stopPad: 0.01,
        attack: 0.006,
        type: "sine",
        peakGain: 0.52,
        filterType: "lowpass",
        filterStartFreq: 820,
        filterEndFreq: 260,
      });
    },

    playBoing: () => {
      // Elastic, playful dual-harmonic mushroom trampoline boing
      if (!core.isEnabled()) return;
      const ctx = core.initCtx();
      if (!ctx) return;
      try {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const overtone = ctx.createOscillator();
        const gain = ctx.createGain();
        const overtoneGain = ctx.createGain();

        osc.type = "sine";
        osc.frequency.setValueAtTime(165, now);
        osc.frequency.exponentialRampToValueAtTime(440, now + 0.085);
        osc.frequency.exponentialRampToValueAtTime(235, now + 0.21);
        osc.frequency.exponentialRampToValueAtTime(325, now + 0.32);

        overtone.type = "triangle";
        overtone.frequency.setValueAtTime(330, now);
        overtone.frequency.exponentialRampToValueAtTime(880, now + 0.085);
        overtone.frequency.exponentialRampToValueAtTime(470, now + 0.21);
        overtone.frequency.exponentialRampToValueAtTime(650, now + 0.32);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.58, now + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

        overtoneGain.gain.setValueAtTime(0.001, now);
        overtoneGain.gain.linearRampToValueAtTime(0.14, now + 0.012);
        overtoneGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

        const dest = core.getSfxDestination();
        osc.connect(gain);
        gain.connect(dest);
        overtone.connect(overtoneGain);
        overtoneGain.connect(dest);

        osc.start(now);
        overtone.start(now);
        osc.stop(now + 0.38);
        overtone.stop(now + 0.26);
      } catch {
        // Audio safety
      }
    },

    playHop: () => {
      core.playTone({
        freq: 230,
        endFreq: 390,
        duration: 0.11,
        stopPad: 0.01,
        attack: 0.005,
        type: "sine",
        peakGain: 0.44,
      });
    },

    playPlop: () => {
      core.playTone({
        freq: 300,
        endFreq: 115,
        duration: 0.085,
        stopPad: 0.005,
        attack: 0.004,
        type: "triangle",
        peakGain: 0.42,
        filterType: "lowpass",
        filterStartFreq: 900,
        filterEndFreq: 280,
      });
    },

    playChop: () => {
      // Crisp wooden cutting-board knock paired with a snappy blade transient
      core.playCrispSnap({ freq: 3200, duration: 0.015, peakGain: 0.32, q: 1.7 });
      core.playTone({
        freq: core.jitter(540, 0.04),
        endFreq: 145,
        duration: 0.056,
        stopPad: 0.008,
        attack: 0.0015,
        type: "triangle",
        peakGain: 0.56,
        filterType: "lowpass",
        filterStartFreq: 2300,
        filterEndFreq: 460,
      });
      core.playTone({
        freq: 225,
        endFreq: 95,
        duration: 0.046,
        stopPad: 0.005,
        attack: 0.0015,
        type: "sine",
        peakGain: 0.40,
      });
    },

    playFeed: () => {
      // Satisfying double crispy nom-nom crunch
      [0, 0.088].forEach((delay, idx) => {
        core.playCrispSnap({
          delay,
          freq: 2700 + idx * 450,
          duration: 0.018,
          peakGain: 0.28,
          q: 1.5,
        });
        core.playTone({
          freq: core.jitter(480 + idx * 95, 0.03),
          endFreq: 310 + idx * 65,
          delay,
          duration: 0.068,
          stopPad: 0.01,
          attack: 0.002,
          type: "triangle",
          peakGain: 0.52,
          filterType: "lowpass",
          filterStartFreq: 1950,
        });
      });
    },

    playHappy: () => {
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        core.playHarmonicTone({
          freq,
          delay: i * 0.058,
          duration: 0.14,
          attack: 0.005,
          type: "sine",
          peakGain: 0.46,
          overtoneRatio: 2.0,
          overtoneGainRatio: 0.20,
        });
      });
    },

    playPet: () => {
      if (!core.isEnabled()) return;
      const ctx = core.initCtx();
      if (!ctx) return;
      try {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(620, now);
        osc.frequency.exponentialRampToValueAtTime(940, now + 0.06);
        osc.frequency.exponentialRampToValueAtTime(790, now + 0.11);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.46, now + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        osc.connect(gain);
        gain.connect(core.getSfxDestination());
        osc.start(now);
        osc.stop(now + 0.15);
      } catch {
        // Audio safety
      }
    },

    playSleep: () => {
      [523.25, 659.25, 587.33, 440].forEach((freq, i) => {
        core.playHarmonicTone({
          freq,
          delay: i * 0.14,
          duration: 0.30,
          attack: 0.014,
          type: "sine",
          peakGain: 0.42,
          overtoneRatio: 2.0,
          overtoneGainRatio: 0.14,
        });
      });
    },

    playWakeUp: () => {
      [392.0, 523.25, 659.25, 783.99].forEach((freq, i) => {
        core.playHarmonicTone({
          freq,
          delay: i * 0.075,
          duration: 0.19,
          attack: 0.008,
          type: "sine",
          peakGain: 0.48,
          overtoneRatio: 2.0,
          overtoneGainRatio: 0.18,
        });
      });
    },

    playDizzy: () => {
      if (!core.isEnabled()) return;
      const ctx = core.initCtx();
      if (!ctx) return;
      try {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        const gain = ctx.createGain();

        osc.type = "sine";
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(340, now + 0.42);
        lfo.type = "sine";
        lfo.frequency.setValueAtTime(16, now);
        lfoGain.gain.setValueAtTime(68, now);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.42, now + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

        lfo.connect(lfoGain);
        lfoGain.connect(osc.frequency);
        osc.connect(gain);
        gain.connect(core.getSfxDestination());

        lfo.start(now);
        osc.start(now);
        lfo.stop(now + 0.46);
        osc.stop(now + 0.46);
      } catch {
        // Audio safety
      }
    },

    playBubble: () => {
      const baseFreq = 760 + Math.random() * 280;
      core.playCrispSnap({ freq: 4400, duration: 0.01, peakGain: 0.20, q: 2.8 });
      core.playTone({
        freq: baseFreq,
        endFreq: baseFreq * 1.58,
        duration: 0.052,
        stopPad: 0.005,
        attack: 0.002,
        type: "sine",
        peakGain: 0.42,
      });
    },

    playSplash: () => {
      // Filtered water splash noise + soft bubble plop (replaces harsh sawtooth)
      core.playNoiseBurst({
        duration: 0.19,
        peakGain: 0.44,
        filterType: "bandpass",
        filterStartFreq: 1450,
        filterEndFreq: 420,
        q: 0.9,
      });
      core.playTone({
        freq: 360,
        endFreq: 170,
        duration: 0.12,
        stopPad: 0.015,
        attack: 0.004,
        type: "sine",
        peakGain: 0.34,
      });
    },

    playSparkle: () => {
      [1318.51, 1567.98, 2093.0, 2637.02].forEach((freq, i) => {
        core.playHarmonicTone({
          freq,
          delay: i * 0.05,
          duration: 0.24,
          attack: 0.006,
          type: "sine",
          peakGain: 0.42,
          overtoneRatio: 2.0,
          overtoneGainRatio: 0.18,
        });
      });
    },

    playSnore: () => {
      if (!core.isEnabled()) return;
      const ctx = core.initCtx();
      if (!ctx) return;
      try {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const filter = ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.setValueAtTime(450, now);
        osc.type = "sine";
        osc.frequency.setValueAtTime(190, now);
        osc.frequency.linearRampToValueAtTime(250, now + 0.35);
        osc.frequency.linearRampToValueAtTime(175, now + 0.85);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.38, now + 0.35);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(core.getSfxDestination());
        osc.start(now);
        osc.stop(now + 0.92);
      } catch {
        // Audio safety
      }
    },

    playScrub: () => {
      // Soft foamy brush swish + tiny soap bubbles
      core.playNoiseBurst({
        duration: 0.095,
        peakGain: 0.30,
        filterType: "bandpass",
        filterStartFreq: 1900,
        filterEndFreq: 1150,
        q: 1.3,
      });
      [0, 0.045].forEach((delay, idx) => {
        core.playTone({
          freq: 760 + idx * 180 + Math.random() * 60,
          endFreq: 980 + idx * 140,
          delay,
          duration: 0.042,
          stopPad: 0.005,
          attack: 0.003,
          type: "sine",
          peakGain: 0.28,
        });
      });
    },

    playPurr: () => {
      if (!core.isEnabled()) return;
      const ctx = core.initCtx();
      if (!ctx) return;
      try {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(65, now);
        osc.frequency.linearRampToValueAtTime(85, now + 0.1);
        osc.frequency.linearRampToValueAtTime(60, now + 0.22);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.42, now + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        osc.connect(gain);
        gain.connect(core.getSfxDestination());
        osc.start(now);
        osc.stop(now + 0.25);
      } catch {
        // Audio safety
      }
    },

    playMunch: () => {
      // Extra-crisp snack crunch
      core.playCrispSnap({ freq: 2950, duration: 0.02, peakGain: 0.30, q: 1.4 });
      core.playTone({
        freq: core.jitter(540, 0.04),
        endFreq: 250,
        duration: 0.068,
        stopPad: 0.01,
        attack: 0.002,
        type: "triangle",
        peakGain: 0.52,
        filterType: "lowpass",
        filterStartFreq: 1900,
        filterEndFreq: 560,
      });
      core.playNoiseBurst({
        delay: 0.014,
        duration: 0.042,
        peakGain: 0.28,
        filterType: "bandpass",
        filterStartFreq: 2150,
        filterEndFreq: 900,
        q: 1.6,
      });
    },
  };
}
