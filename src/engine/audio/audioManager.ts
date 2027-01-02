export type BgmTrack = "meadow" | "lullaby" | "shop" | "mine" | "cozy";

export interface AudioSettingsSnapshot {
  soundEnabled: boolean;
  masterVolume: number;
  bgmVolume: number;
  sfxVolume: number;
}

const DEFAULT_AUDIO_SETTINGS: AudioSettingsSnapshot = {
  soundEnabled: true,
  masterVolume: 100,
  bgmVolume: 100,
  sfxVolume: 100,
};

export interface ToneStepOptions {
  freq: number;
  endFreq?: number;
  delay?: number;
  duration: number;
  stopPad?: number;
  attack?: number;
  type: OscillatorType;
  peakGain: number;
  filterType?: BiquadFilterType;
  filterStartFreq?: number;
  filterEndFreq?: number;
  filterQ?: number;
  rampLinear?: boolean;
}

export interface NoiseBurstOptions {
  delay?: number;
  duration: number;
  peakGain: number;
  filterType?: BiquadFilterType;
  filterStartFreq: number;
  filterEndFreq?: number;
  q?: number;
}

/**
 * Core Web Audio API engine managing AudioContext lifecycle, master/BGM gain nodes,
 * and shared SFX synthesis primitives routed through getSfxDestination().
 */
export class AudioCore {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private getSettings: () => AudioSettingsSnapshot = () => DEFAULT_AUDIO_SETTINGS;

  public setSettingsProvider(provider: () => AudioSettingsSnapshot): void {
    this.getSettings = provider;
  }

  public getAudioSettings(): AudioSettingsSnapshot {
    return this.getSettings();
  }

  public initCtx(resume = false): AudioContext | null {
    if (!this.ctx && typeof window !== "undefined") {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (resume && this.ctx && this.ctx.state !== "running") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public isEnabled(): boolean {
    return Boolean(this.getSettings().soundEnabled);
  }

  public isContextRunning(): boolean {
    return Boolean(this.ctx && this.ctx.state === "running");
  }

  public unlockAudio(): void {
    if (typeof window === "undefined") return;
    if (typeof document !== "undefined" && document.hidden) return;
    const ctx = this.initCtx(false);
    if (ctx && ctx.state !== "running") {
      ctx.resume().catch(() => {});
    }
  }

  public suspendForBackground(): void {
    if (this.ctx && this.ctx.state === "running") {
      this.ctx.suspend().catch(() => {});
    }
  }

  public resumeFromBackground(): void {
    if (!this.isEnabled()) return;
    if (typeof document !== "undefined" && document.hidden) return;
    if (this.ctx && this.ctx.state !== "running") {
      this.ctx.resume().catch(() => {});
    }
  }

  public getMasterGain(): GainNode {
    const ctx = this.initCtx()!;
    if (!this.masterGain) {
      this.masterGain = ctx.createGain();
      const s = this.getSettings();
      const vol = s.soundEnabled ? Math.max(0, Math.min(1, s.masterVolume / 100)) : 0;
      this.masterGain.gain.setValueAtTime(vol, ctx.currentTime);
      this.masterGain.connect(ctx.destination);
    }
    return this.masterGain;
  }

  public getBgmGain(): GainNode {
    const ctx = this.initCtx()!;
    if (!this.bgmGain) {
      this.bgmGain = ctx.createGain();
      const s = this.getSettings();
      // Maintained at 0.75 baseline per GEMINI.md audio balance standards
      const vol = s.soundEnabled ? 0.75 * Math.max(0, Math.min(1, s.bgmVolume / 100)) : 0;
      this.bgmGain.gain.setValueAtTime(vol, ctx.currentTime);
      this.bgmGain.connect(this.getMasterGain());
    }
    return this.bgmGain;
  }

  public getSfxGain(): GainNode {
    const ctx = this.initCtx()!;
    if (!this.sfxGain) {
      this.sfxGain = ctx.createGain();
      const s = this.getSettings();
      const vol = s.soundEnabled ? Math.max(0, Math.min(1, s.sfxVolume / 100)) : 0;
      this.sfxGain.gain.setValueAtTime(vol, ctx.currentTime);
      this.sfxGain.connect(this.getMasterGain());
    }
    return this.sfxGain;
  }

  public getSfxDestination(): AudioNode {
    return this.getSfxGain();
  }

  public setMasterEnabled(enabled: boolean): void {
    this.syncVolumes(enabled);
  }

  public syncVolumes(forceEnabled?: boolean): void {
    if (!this.ctx) return;
    const s = this.getSettings();
    const enabled = forceEnabled ?? Boolean(s.soundEnabled);
    const now = this.ctx.currentTime;
    if (this.masterGain) {
      const m = enabled ? Math.max(0, Math.min(1, s.masterVolume / 100)) : 0;
      this.masterGain.gain.setValueAtTime(m, now);
    }
    if (this.bgmGain) {
      const b = enabled ? 0.75 * Math.max(0, Math.min(1, s.bgmVolume / 100)) : 0;
      this.bgmGain.gain.setValueAtTime(b, now);
    }
    if (this.sfxGain) {
      const f = enabled ? Math.max(0, Math.min(1, s.sfxVolume / 100)) : 0;
      this.sfxGain.gain.setValueAtTime(f, now);
    }
  }

  public playTone(opts: ToneStepOptions): void {
    if (!this.isEnabled()) return;
    if (typeof document !== "undefined" && document.hidden) return;
    const ctx = this.initCtx();
    if (!ctx || ctx.state === "suspended") return;

    try {
      const startTime = ctx.currentTime + (opts.delay ?? 0);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = opts.type;
      osc.frequency.setValueAtTime(opts.freq, startTime);
      if (opts.endFreq !== undefined) {
        if (opts.rampLinear) {
          osc.frequency.linearRampToValueAtTime(opts.endFreq, startTime + opts.duration);
        } else {
          osc.frequency.exponentialRampToValueAtTime(opts.endFreq, startTime + opts.duration);
        }
      }

      const attack = Math.min(opts.attack ?? 0.004, opts.duration * 0.35);
      if (attack > 0.001) {
        gain.gain.setValueAtTime(0.001, startTime);
        gain.gain.linearRampToValueAtTime(opts.peakGain, startTime + attack);
      } else {
        gain.gain.setValueAtTime(opts.peakGain, startTime);
      }
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + opts.duration);

      if (opts.filterType && opts.filterStartFreq !== undefined) {
        const filter = ctx.createBiquadFilter();
        filter.type = opts.filterType;
        if (opts.filterQ !== undefined && filter.Q) {
          filter.Q.setValueAtTime(opts.filterQ, startTime);
        }
        filter.frequency.setValueAtTime(opts.filterStartFreq, startTime);
        if (opts.filterEndFreq !== undefined) {
          filter.frequency.exponentialRampToValueAtTime(
            opts.filterEndFreq,
            startTime + opts.duration
          );
        }
        osc.connect(filter);
        filter.connect(gain);
      } else {
        osc.connect(gain);
      }

      gain.connect(this.getSfxDestination());
      osc.start(startTime);
      osc.stop(startTime + opts.duration + (opts.stopPad ?? 0.02));
    } catch {
      // Audio safety
    }
  }

  /**
   * Plays a fundamental tone layered with a soft harmonic overtone for warm chime/woody timbre.
   */
  public playHarmonicTone(
    opts: ToneStepOptions & { overtoneRatio?: number; overtoneGainRatio?: number }
  ): void {
    this.playTone(opts);
    const overtoneRatio = opts.overtoneRatio ?? 2.0;
    const overtoneGainRatio = opts.overtoneGainRatio ?? 0.24;
    this.playTone({
      ...opts,
      freq: opts.freq * overtoneRatio,
      endFreq: opts.endFreq !== undefined ? opts.endFreq * overtoneRatio : undefined,
      duration: opts.duration * 0.72,
      type: "sine",
      peakGain: Math.max(0.04, opts.peakGain * overtoneGainRatio),
    });
  }

  /**
   * Ultra-short tactile transient snap (9-16ms filtered click + crisp overtone)
   * that gives buttons, pickups, coins, and interactions a satisfying woody/ceramic feel.
   */
  public playCrispSnap(opts?: {
    delay?: number;
    freq?: number;
    duration?: number;
    peakGain?: number;
    q?: number;
  }): void {
    const freq = opts?.freq ?? 3400;
    const duration = opts?.duration ?? 0.014;
    const peakGain = opts?.peakGain ?? 0.24;
    this.playNoiseBurst({
      delay: opts?.delay ?? 0,
      duration,
      peakGain,
      filterType: "bandpass",
      filterStartFreq: freq,
      filterEndFreq: Math.max(900, freq * 0.55),
      q: opts?.q ?? 2.1,
    });
  }

  /**
   * Subtle organic pitch variation (+/- ratio) so repeated taps feel alive, never robotic.
   */
  public jitter(baseFreq: number, ratio = 0.03): number {
    return baseFreq * (1 + (Math.random() * 2 - 1) * ratio);
  }

  /**
   * Plays a short filtered white-noise burst using a cached AudioBuffer (zero per-call allocation).
   */
  public playNoiseBurst(opts: NoiseBurstOptions): void {
    if (!this.isEnabled()) return;
    if (typeof document !== "undefined" && document.hidden) return;
    const ctx = this.initCtx();
    if (
      !ctx ||
      ctx.state === "suspended" ||
      typeof ctx.createBuffer !== "function" ||
      typeof ctx.createBufferSource !== "function"
    ) {
      return;
    }

    try {
      if (!this.noiseBuffer) {
        const sampleRate = ctx.sampleRate || 44100;
        const length = Math.max(1, Math.floor(sampleRate * 0.28));
        const buffer = ctx.createBuffer(1, length, sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < length; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        this.noiseBuffer = buffer;
      }

      const startTime = ctx.currentTime + (opts.delay ?? 0);
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = opts.filterType ?? "bandpass";
      filter.frequency.setValueAtTime(opts.filterStartFreq, startTime);
      if (opts.filterEndFreq !== undefined) {
        filter.frequency.exponentialRampToValueAtTime(
          Math.max(40, opts.filterEndFreq),
          startTime + opts.duration
        );
      }
      if (opts.q !== undefined && filter.Q) {
        filter.Q.setValueAtTime(opts.q, startTime);
      }

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, startTime);
      gain.gain.linearRampToValueAtTime(opts.peakGain, startTime + Math.min(0.008, opts.duration * 0.25));
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + opts.duration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.getSfxDestination());

      src.start(startTime);
      src.stop(startTime + opts.duration + 0.02);
    } catch {
      // Audio safety
    }
  }

  public playSequence(
    notes: number[],
    stepSec: number,
    noteDuration: number,
    type: OscillatorType,
    peakGain: number
  ): void {
    notes.forEach((freq, i) => {
      this.playTone({
        freq,
        delay: i * stepSec,
        duration: noteDuration,
        type,
        peakGain,
      });
    });
  }
}
