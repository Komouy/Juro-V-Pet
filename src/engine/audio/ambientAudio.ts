import type { AudioCore, BgmTrack } from "./audioManager";

// Note frequency lookup table (Hz)
const N = {
  _: 0,
  C2: 65.41, D2: 73.42, E2: 82.41, F2: 87.31, G2: 98.00, A2: 110.00, B2: 123.47,
  C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.00, A3: 220.00, B3: 246.94,
  C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, Fs4: 369.99, G4: 392.00, A4: 440.00, B4: 493.88,
  C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, Fs5: 739.99, G5: 783.99, A5: 880.00, B5: 987.77,
  C6: 1046.50, D6: 1174.66, E6: 1318.51, G6: 1567.98,
};

export interface BgmTrackDef {
  title: string;
  stepDur: number;
  melody: number[];
  bass: number[];
  /** Soft triad chord swells triggered every 8 steps (empty array = rest). */
  chords: ReadonlyArray<readonly number[]>;
  waveform: OscillatorType;
  bassWaveform: OscillatorType;
  melVol: number;
  bassVol: number;
  padVol: number;
  cutoffHz: number;
  shimmerRatio: number;
}

const BGM_TRACKS: Record<BgmTrack, BgmTrackDef> = {
  // Cozy acoustic kalimba & music-box — 64-step A/B phrase with gentle rests
  meadow: {
    title: "Pagi di Lembah Juro",
    stepDur: 0.30,
    melody: [
      // Bagian A (cerah & hangat)
      N.E5, N._, N.G5, N.A5, N.G5, N._, N.E5, N.D5,
      N.C5, N._, N.D5, N.E5, N.G5, N._, N._, N._,
      N.A5, N._, N.G5, N.E5, N.D5, N._, N.E5, N.G5,
      N.E5, N._, N.D5, N.C5, N.D5, N._, N._, N._,
      // Bagian B (melodi mengalun lembut & kembali pulang)
      N.G5, N._, N.A5, N.C6, N.B5, N._, N.A5, N.G5,
      N.E5, N._, N.G5, N.A5, N.G5, N._, N._, N._,
      N.F5, N._, N.E5, N.D5, N.E5, N._, N.G5, N.E5,
      N.D5, N._, N.C5, N._, N.C5, N._, N._, N._,
    ],
    bass: [
      N.C3, N._, N._, N._, N.G2, N._, N._, N._,
      N.A2, N._, N._, N._, N.E2, N._, N._, N._,
      N.F2, N._, N._, N._, N.C3, N._, N._, N._,
      N.G2, N._, N._, N._, N.G2, N._, N._, N._,
      N.C3, N._, N._, N._, N.E3, N._, N._, N._,
      N.A2, N._, N._, N._, N.G2, N._, N._, N._,
      N.F2, N._, N._, N._, N.G2, N._, N._, N._,
      N.C3, N._, N._, N._, N.C3, N._, N._, N._,
    ],
    chords: [
      [N.C4, N.E4, N.G4],
      [N.A3, N.C4, N.E4],
      [N.F3, N.A3, N.C4],
      [N.G3, N.B3, N.D4],
      [N.C4, N.E4, N.G4],
      [N.A3, N.C4, N.E4],
      [N.F3, N.A3, N.C4],
      [N.C4, N.E4, N.G4],
    ],
    waveform: "sine",
    bassWaveform: "sine",
    melVol: 0.21,
    bassVol: 0.25,
    padVol: 0.06,
    cutoffHz: 1950,
    shimmerRatio: 0.16,
  },

  // Ninabobo kotak musik malam — lambat, lembut, menenangkan
  lullaby: {
    title: "Ninabobo Bintang Lembah",
    stepDur: 0.44,
    melody: [
      // Bagian A
      N.E5, N._, N.G5, N._, N.B5, N._, N.A5, N.G5,
      N.E5, N._, N.D5, N._, N.E5, N._, N._, N._,
      N.C5, N._, N.E5, N._, N.G5, N._, N.F5, N.E5,
      N.D5, N._, N.B4, N._, N.A4, N._, N._, N._,
      // Bagian B
      N.A5, N._, N.G5, N._, N.E5, N._, N.G5, N.A5,
      N.B5, N._, N.A5, N._, N.G5, N._, N._, N._,
      N.E5, N._, N.D5, N.C5, N.D5, N._, N.E5, N._,
      N.C5, N._, N._, N._, N.A4, N._, N._, N._,
    ],
    bass: [
      N.A2, N._, N._, N._, N.E2, N._, N._, N._,
      N.F2, N._, N._, N._, N.C3, N._, N._, N._,
      N.C3, N._, N._, N._, N.G2, N._, N._, N._,
      N.G2, N._, N._, N._, N.A2, N._, N._, N._,
      N.F2, N._, N._, N._, N.C3, N._, N._, N._,
      N.G2, N._, N._, N._, N.E2, N._, N._, N._,
      N.F2, N._, N._, N._, N.G2, N._, N._, N._,
      N.A2, N._, N._, N._, N.A2, N._, N._, N._,
    ],
    chords: [
      [N.A3, N.C4, N.E4],
      [N.F3, N.A3, N.C4],
      [N.C4, N.E4, N.G4],
      [N.G3, N.B3, N.D4],
      [N.F3, N.A3, N.C4],
      [N.E3, N.G3, N.B3],
      [N.F3, N.A3, N.C4],
      [N.A3, N.C4, N.E4],
    ],
    waveform: "sine",
    bassWaveform: "sine",
    melVol: 0.18,
    bassVol: 0.22,
    padVol: 0.055,
    cutoffHz: 1450,
    shimmerRatio: 0.12,
  },

  // Warung Pak Koko & Toko Pangsit — ceria tapi tetap empuk & akustik
  shop: {
    title: "Lagu Hangat Warung",
    stepDur: 0.25,
    melody: [
      // Bagian A
      N.G4, N.B4, N.D5, N._, N.G5, N._, N.E5, N.D5,
      N.C5, N._, N.E5, N.G5, N.E5, N._, N._, N._,
      N.Fs5, N._, N.D5, N.A5, N.G5, N._, N.D5, N.B4,
      N.C5, N._, N.D5, N._, N.G4, N._, N._, N._,
      // Bagian B
      N.B4, N.D5, N.G5, N._, N.A5, N._, N.G5, N.E5,
      N.D5, N._, N.E5, N.G5, N.D5, N._, N._, N._,
      N.C5, N.D5, N.E5, N.G5, N.Fs5, N._, N.E5, N.D5,
      N.G5, N._, N._, N._, N.G4, N._, N._, N._,
    ],
    bass: [
      N.G2, N._, N.D3, N._, N.G2, N._, N.D3, N._,
      N.C3, N._, N.G2, N._, N.C3, N._, N.G2, N._,
      N.D3, N._, N.A2, N._, N.G2, N._, N.D3, N._,
      N.C3, N._, N.D3, N._, N.G2, N._, N._, N._,
      N.G2, N._, N.D3, N._, N.E2, N._, N.B2, N._,
      N.C3, N._, N.G2, N._, N.D3, N._, N.A2, N._,
      N.C3, N._, N.E2, N._, N.D3, N._, N.A2, N._,
      N.G2, N._, N.D3, N._, N.G2, N._, N._, N._,
    ],
    chords: [
      [N.G3, N.B3, N.D4],
      [N.C4, N.E4, N.G4],
      [N.D4, N.Fs4, N.A4],
      [N.G3, N.B3, N.D4],
      [N.G3, N.B3, N.D4],
      [N.C4, N.E4, N.G4],
      [N.D4, N.Fs4, N.A4],
      [N.G3, N.B3, N.D4],
    ],
    waveform: "sine",
    bassWaveform: "sine",
    melVol: 0.22,
    bassVol: 0.26,
    padVol: 0.055,
    cutoffHz: 2100,
    shimmerRatio: 0.20,
  },

  // Tambang Kristal — gema kristal lembut & atmosferik
  mine: {
    title: "Gema Gua Kristal",
    stepDur: 0.36,
    melody: [
      // Bagian A
      N.E5, N._, N.B5, N._, N.G5, N._, N._, N._,
      N.D6, N._, N.B5, N._, N.A5, N._, N._, N._,
      N.G5, N._, N.B5, N._, N.E6, N._, N.D6, N._,
      N.B5, N._, N.A5, N._, N.G5, N._, N._, N._,
      // Bagian B
      N.C6, N._, N.B5, N._, N.G5, N._, N.E5, N._,
      N.A5, N._, N.G5, N._, N.Fs5, N._, N._, N._,
      N.E5, N._, N.G5, N._, N.B5, N._, N.A5, N._,
      N.G5, N._, N._, N._, N.E5, N._, N._, N._,
    ],
    bass: [
      N.E2, N._, N._, N._, N.B2, N._, N._, N._,
      N.D2, N._, N._, N._, N.A2, N._, N._, N._,
      N.C3, N._, N._, N._, N.G2, N._, N._, N._,
      N.A2, N._, N._, N._, N.B2, N._, N._, N._,
      N.C3, N._, N._, N._, N.G2, N._, N._, N._,
      N.A2, N._, N._, N._, N.B2, N._, N._, N._,
      N.E2, N._, N._, N._, N.A2, N._, N._, N._,
      N.E2, N._, N._, N._, N.E2, N._, N._, N._,
    ],
    chords: [
      [N.E3, N.G3, N.B3],
      [N.D3, N.Fs4, N.A3],
      [N.C4, N.E4, N.G4],
      [N.B3, N.D4, N.Fs4],
      [N.C4, N.E4, N.G4],
      [N.A3, N.C4, N.E4],
      [N.E3, N.G3, N.B3],
      [N.E3, N.G3, N.B3],
    ],
    waveform: "sine",
    bassWaveform: "sine",
    melVol: 0.20,
    bassVol: 0.26,
    padVol: 0.065,
    cutoffHz: 1700,
    shimmerRatio: 0.22,
  },

  // Senja / Sore Santai — melodi hangat melankolis lembut
  cozy: {
    title: "Senja di Tepian Sungai",
    stepDur: 0.32,
    melody: [
      // Bagian A
      N.F5, N._, N.A5, N.C6, N.A5, N._, N.G5, N._,
      N.E5, N._, N.G5, N.B5, N.G5, N._, N._, N._,
      N.A5, N._, N.C6, N.D6, N.C6, N._, N.A5, N.G5,
      N.F5, N._, N.G5, N._, N.E5, N._, N._, N._,
      // Bagian B
      N.C6, N._, N.B5, N.A5, N.G5, N._, N.E5, N._,
      N.F5, N._, N.A5, N.G5, N.E5, N._, N._, N._,
      N.D5, N._, N.F5, N.A5, N.G5, N._, N.E5, N.D5,
      N.C5, N._, N._, N._, N.C5, N._, N._, N._,
    ],
    bass: [
      N.F2, N._, N._, N._, N.C3, N._, N._, N._,
      N.E2, N._, N._, N._, N.B2, N._, N._, N._,
      N.A2, N._, N._, N._, N.E2, N._, N._, N._,
      N.F2, N._, N._, N._, N.G2, N._, N._, N._,
      N.F2, N._, N._, N._, N.G2, N._, N._, N._,
      N.E2, N._, N._, N._, N.A2, N._, N._, N._,
      N.D2, N._, N._, N._, N.G2, N._, N._, N._,
      N.C3, N._, N._, N._, N.C3, N._, N._, N._,
    ],
    chords: [
      [N.F3, N.A3, N.C4],
      [N.E3, N.G3, N.B3],
      [N.A3, N.C4, N.E4],
      [N.F3, N.A3, N.C4],
      [N.F3, N.A3, N.C4],
      [N.E3, N.G3, N.B3],
      [N.D3, N.F3, N.A3],
      [N.C4, N.E4, N.G4],
    ],
    waveform: "sine",
    bassWaveform: "sine",
    melVol: 0.21,
    bassVol: 0.25,
    padVol: 0.06,
    cutoffHz: 1850,
    shimmerRatio: 0.15,
  },
};

/**
 * Cozy storybook acoustic BGM sequencer (kalimba/music-box melody, warm bass, soft chord pads,
 * and shared lowpass warmth bus with subtle echo) plus weather ambience SFX.
 */
export class AmbientAudioController {
  private currentTrack: BgmTrack = "meadow";
  private isBgmPlaying = false;
  private pausedByBackground = false;
  private bgmIntervalId: ReturnType<typeof setInterval> | null = null;
  private bgmStep = 0;
  private bgmNextNoteTime = 0;
  private bgmFilter: BiquadFilterNode | null = null;
  private bgmBusInput: AudioNode | null = null;
  private readonly core: AudioCore;

  constructor(core: AudioCore) {
    this.core = core;
  }

  public startBgm(): void {
    if (!this.core.isEnabled()) return;
    if (typeof document !== "undefined" && document.hidden) {
      this.pausedByBackground = true;
      return;
    }
    const ctx = this.core.initCtx();
    if (!ctx) return;
    this.pausedByBackground = false;
    if (this.isBgmPlaying && this.bgmIntervalId) return;

    this.isBgmPlaying = true;
    this.bgmStep = 0;
    this.bgmNextNoteTime = ctx.currentTime + 0.08;

    if (this.bgmIntervalId) clearInterval(this.bgmIntervalId);
    this.bgmIntervalId = setInterval(() => {
      this.scheduleBgm();
    }, 50);
  }

  public stopBgm(): void {
    this.isBgmPlaying = false;
    if (this.bgmIntervalId) {
      clearInterval(this.bgmIntervalId);
      this.bgmIntervalId = null;
    }
  }

  public setBgmTrack(track: BgmTrack): void {
    if (this.currentTrack === track && this.isBgmPlaying) return;
    this.currentTrack = track;
    this.bgmStep = 0;
    const ctx = this.core.initCtx();
    if (ctx) {
      this.bgmNextNoteTime = ctx.currentTime + 0.08;
      if (this.bgmFilter) {
        const def = BGM_TRACKS[track];
        if (def) {
          this.bgmFilter.frequency.setValueAtTime(def.cutoffHz, ctx.currentTime);
        }
      }
    }
    if (this.core.isEnabled() && !this.isBgmPlaying) {
      this.startBgm();
    }
  }

  public syncSoundEnabled(enabled: boolean): void {
    this.core.setMasterEnabled(enabled);
    if (enabled) {
      this.core.unlockAudio();
      this.startBgm();
    } else {
      this.pausedByBackground = false;
      this.stopBgm();
    }
  }

  public handleAppBackground(): void {
    if (this.isBgmPlaying) {
      this.pausedByBackground = true;
    }
    this.stopBgm();
    this.core.suspendForBackground();
  }

  public handleAppForeground(): void {
    if (!this.core.isEnabled()) return;
    if (typeof document !== "undefined" && document.hidden) return;
    this.core.resumeFromBackground();
    if (this.pausedByBackground) {
      this.pausedByBackground = false;
      this.startBgm();
    }
  }

  public playWeatherChange(isRain: boolean): void {
    const notes = isRain ? [880, 784, 587.33] : [587.33, 784, 987.77];
    notes.forEach((freq, i) => {
      this.core.playHarmonicTone({
        freq,
        delay: i * 0.085,
        duration: 0.30,
        attack: 0.015,
        type: "sine",
        peakGain: 0.40,
        overtoneRatio: 2.0,
        overtoneGainRatio: 0.18,
      });
    });
  }

  public playRainDrop(): void {
    const baseFreq = 920 + Math.random() * 360;
    this.core.playTone({
      freq: baseFreq,
      endFreq: 340,
      duration: 0.075,
      stopPad: 0.02,
      type: "sine",
      peakGain: 0.25,
    });
  }

  /**
   * Lazily initializes a lightweight shared warmth bus (lowpass + gentle room echo)
   * routed into core.getBgmGain() (maintained at 0.75 baseline).
   */
  private getBgmDestination(ctx: AudioContext, cutoffHz: number): AudioNode {
    if (this.bgmBusInput) {
      return this.bgmBusInput;
    }
    const bgmGain = this.core.getBgmGain();
    try {
      if (typeof ctx.createBiquadFilter === "function") {
        const filter = ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.setValueAtTime(cutoffHz, ctx.currentTime);
        if (filter.Q) {
          filter.Q.setValueAtTime(0.65, ctx.currentTime);
        }
        filter.connect(bgmGain);
        this.bgmFilter = filter;

        if (typeof ctx.createDelay === "function") {
          const delay = ctx.createDelay(0.6);
          delay.delayTime.setValueAtTime(0.28, ctx.currentTime);

          const feedback = ctx.createGain();
          feedback.gain.setValueAtTime(0.16, ctx.currentTime);

          const wet = ctx.createGain();
          wet.gain.setValueAtTime(0.14, ctx.currentTime);

          filter.connect(delay);
          delay.connect(feedback);
          feedback.connect(delay);
          delay.connect(wet);
          wet.connect(bgmGain);
        }

        this.bgmBusInput = filter;
        return filter;
      }
    } catch {
      // Fallback to direct bgmGain on minimal mock AudioContext
    }
    this.bgmBusInput = bgmGain;
    return bgmGain;
  }

  private scheduleBgm(): void {
    if (typeof document !== "undefined" && document.hidden) return;
    const ctx = this.core.initCtx();
    if (!ctx || ctx.state !== "running" || !this.core.isEnabled() || !this.isBgmPlaying) return;
    const track = BGM_TRACKS[this.currentTrack];
    if (!track) return;

    const dest = this.getBgmDestination(ctx, track.cutoffHz);

    if (this.bgmNextNoteTime < ctx.currentTime) {
      this.bgmNextNoteTime = ctx.currentTime + 0.05;
    }
    const lookahead = 0.30;
    while (this.bgmNextNoteTime < ctx.currentTime + lookahead) {
      const stepIdx = this.bgmStep % track.melody.length;
      const melFreq = track.melody[stepIdx];
      const bassIdx = this.bgmStep % track.bass.length;
      const bassFreq = track.bass[bassIdx];

      const noteTime = this.bgmNextNoteTime;
      const stepDur = track.stepDur;

      // Subtle phrasing accent on bar downbeats so the melody breathes naturally
      const phraseAccent = stepIdx % 8 === 0 ? 1.04 : stepIdx % 4 === 0 ? 0.96 : 0.90;

      if (melFreq > 0) {
        this.playKalimbaNote(
          ctx,
          dest,
          melFreq,
          noteTime,
          stepDur * 1.45,
          track.waveform,
          track.melVol * phraseAccent,
          track.shimmerRatio
        );
      }
      if (bassFreq > 0) {
        this.playWarmBassNote(
          ctx,
          dest,
          bassFreq,
          noteTime,
          stepDur * 2.6,
          track.bassWaveform,
          track.bassVol
        );
      }

      // Trigger a soft sustained chord swell every 8 steps
      if (stepIdx % 8 === 0 && track.chords.length > 0) {
        const chordIdx = Math.floor(stepIdx / 8) % track.chords.length;
        const chord = track.chords[chordIdx];
        if (chord && chord.length > 0) {
          this.playChordPad(ctx, dest, chord, noteTime, stepDur * 7.2, track.padVol);
        }
      }

      this.bgmStep++;
      this.bgmNextNoteTime += stepDur;
    }
  }

  private playKalimbaNote(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    time: number,
    duration: number,
    type: OscillatorType,
    vol: number,
    shimmerRatio: number
  ): void {
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, time);

      // Soft acoustic pluck envelope (no harsh click)
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(vol, time + 0.032);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, vol * 0.32), time + duration * 0.45);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

      osc.connect(gain);
      gain.connect(dest);
      osc.start(time);
      osc.stop(time + duration + 0.03);

      // Gentle upper octave music-box shimmer
      if (shimmerRatio > 0) {
        const overtone = ctx.createOscillator();
        const overtoneGain = ctx.createGain();
        overtone.type = "triangle";
        overtone.frequency.setValueAtTime(freq * 2, time);

        const overtonePeak = Math.max(0.001, vol * shimmerRatio);
        overtoneGain.gain.setValueAtTime(0.0001, time);
        overtoneGain.gain.linearRampToValueAtTime(overtonePeak, time + 0.02);
        overtoneGain.gain.exponentialRampToValueAtTime(0.0001, time + duration * 0.52);

        overtone.connect(overtoneGain);
        overtoneGain.connect(dest);
        overtone.start(time);
        overtone.stop(time + duration * 0.56 + 0.02);
      }
    } catch {
      // Audio safety
    }
  }

  private playWarmBassNote(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    time: number,
    duration: number,
    type: OscillatorType,
    vol: number
  ): void {
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, time);

      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(vol, time + 0.045);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, vol * 0.45), time + duration * 0.65);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

      osc.connect(gain);
      gain.connect(dest);
      osc.start(time);
      osc.stop(time + duration + 0.03);
    } catch {
      // Audio safety
    }
  }

  private playChordPad(
    ctx: AudioContext,
    dest: AudioNode,
    notes: readonly number[],
    time: number,
    duration: number,
    padVol: number
  ): void {
    const perVoiceVol = Math.max(0.008, padVol / Math.max(1, notes.length));
    for (let i = 0; i < notes.length; i++) {
      const freq = notes[i];
      if (!freq || freq <= 0) continue;
      try {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, time);

        const attack = Math.min(0.24, duration * 0.22);
        gain.gain.setValueAtTime(0.0001, time);
        gain.gain.linearRampToValueAtTime(perVoiceVol, time + attack);
        gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

        osc.connect(gain);
        gain.connect(dest);
        osc.start(time);
        osc.stop(time + duration + 0.04);
      } catch {
        // Audio safety
      }
    }
  }
}
