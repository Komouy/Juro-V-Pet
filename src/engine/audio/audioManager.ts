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
  type: OscillatorType;
  peakGain: number;
  filterType?: BiquadFilterType;
  filterStartFreq?: number;
  filterEndFreq?: number;
  rampLinear?: boolean;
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
    if (resume && this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public isEnabled(): boolean {
    return Boolean(this.getSettings().soundEnabled);
  }

  public unlockAudio(): void {
    if (typeof window === "undefined") return;
    if (typeof document !== "undefined" && document.hidden) return;
    const ctx = this.initCtx(true);
    if (ctx && ctx.state === "suspended") {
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
    if (this.ctx && this.ctx.state === "suspended") {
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

      gain.gain.setValueAtTime(opts.peakGain, startTime);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + opts.duration);

      if (opts.filterType && opts.filterStartFreq !== undefined) {
        const filter = ctx.createBiquadFilter();
        filter.type = opts.filterType;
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
