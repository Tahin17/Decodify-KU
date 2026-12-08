import { bus } from '@/core/EventBus';
import type { RealityLayer } from '@/types';

const MUTE_KEY = 'decodify.muted.v1';

type OscillatorWave = OscillatorType;

export type MusicMode = 'menu' | 'stage' | 'overclock';

export interface MusicPatternSpec {
  bpm: number;
  stepMs: number;
  leadWave: OscillatorWave;
  bassWave: OscillatorWave;
  leadGain: number;
  bassGain: number;
  /** 16-step melody frequencies in Hz (0 = rest). */
  lead: readonly number[];
  /** 16-step bass frequencies in Hz (0 = rest). */
  bass: readonly number[];
}

const MENU_LEAD_COMPILED = [220, 0, 261.63, 329.63, 0, 392, 329.63, 0, 246.94, 0, 293.66, 392, 0, 440, 392, 0];
const MENU_BASS = [110, 0, 0, 0, 110, 0, 0, 0, 98, 0, 0, 0, 130.81, 0, 0, 0];

const STAGE_LEAD_COMPILED = [261.63, 0, 329.63, 392, 523.25, 0, 392, 329.63, 293.66, 0, 349.23, 440, 587.33, 0, 493.88, 392];
const STAGE_BASS = [130.81, 0, 130.81, 0, 196, 0, 196, 0, 146.83, 0, 146.83, 0, 196, 0, 246.94, 0];

const OVERCLOCK_LEAD_COMPILED = [329.63, 392, 493.88, 329.63, 659.25, 0, 587.33, 493.88, 349.23, 440, 523.25, 349.23, 698.46, 0, 659.25, 587.33];
const OVERCLOCK_BASS = [164.81, 164.81, 0, 164.81, 146.83, 146.83, 0, 146.83, 174.61, 174.61, 0, 174.61, 196, 196, 246.94, 0];

/** Pure pattern specification for procedural dual-layer chiptune BGM (safe in Node tests). */
export function getMusicPatternSpec(mode: MusicMode, layer: RealityLayer): MusicPatternSpec {
  const isSource = layer === 'source';
  if (mode === 'menu') {
    const bpm = 96;
    return {
      bpm,
      stepMs: Math.round(60_000 / bpm / 4),
      leadWave: 'sine',
      bassWave: 'triangle',
      leadGain: isSource ? 0.045 : 0.04,
      bassGain: isSource ? 0.025 : 0.04,
      lead: isSource ? MENU_LEAD_COMPILED.map((f) => (f > 0 ? f * 2 : 0)) : MENU_LEAD_COMPILED,
      bass: MENU_BASS,
    };
  }

  if (mode === 'overclock') {
    const bpm = 142;
    return {
      bpm,
      stepMs: Math.round(60_000 / bpm / 4),
      leadWave: isSource ? 'triangle' : 'square',
      bassWave: isSource ? 'sine' : 'sawtooth',
      leadGain: isSource ? 0.048 : 0.036,
      bassGain: isSource ? 0.03 : 0.045,
      lead: isSource
        ? OVERCLOCK_LEAD_COMPILED.map((f) => (f > 0 ? f * 1.5 : 0))
        : OVERCLOCK_LEAD_COMPILED,
      bass: OVERCLOCK_BASS,
    };
  }

  // 'stage' (1-1 through 1-4)
  const bpm = 128;
  return {
    bpm,
    stepMs: Math.round(60_000 / bpm / 4),
    leadWave: isSource ? 'sine' : 'triangle',
    bassWave: 'triangle',
    leadGain: isSource ? 0.052 : 0.048,
    bassGain: isSource ? 0.028 : 0.045,
    lead: isSource
      ? STAGE_LEAD_COMPILED.map((f) => (f > 0 ? f * 2 : 0))
      : STAGE_LEAD_COMPILED,
    bass: STAGE_BASS,
  };
}

/**
 * Lightweight WebAudio procedural synthesizer & dual-layer reactive step sequencer.
 *
 * Needs zero external audio files, unlocks safely on user gesture, ducks on Pause,
 * and falls back silently in headless/Node test environments.
 */
export class AudioSynth {
  private ctx: AudioContext | null = null;
  private muted = false;
  private unlocked = false;
  private activeMusicMode: MusicMode | null = null;
  private activeMusicLayer: RealityLayer = 'compiled';
  private musicDucked = false;
  private stepIndex = 0;
  private musicTimer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    try {
      if (typeof localStorage !== 'undefined') {
        this.muted = localStorage.getItem(MUTE_KEY) === '1';
      }
      if (typeof window !== 'undefined') {
        const unlock = () => {
          this.unlocked = true;
        };
        window.addEventListener('pointerdown', unlock, { once: true, passive: true });
        window.addEventListener('keydown', unlock, { once: true, passive: true });
      }
    } catch {
      this.muted = false;
    }
  }

  get isMuted(): boolean {
    return this.muted;
  }

  get musicMode(): MusicMode | null {
    return this.activeMusicMode;
  }

  get musicLayer(): RealityLayer {
    return this.activeMusicLayer;
  }

  get isMusicDucked(): boolean {
    return this.musicDucked;
  }

  get musicGainMultiplier(): number {
    if (this.muted) return 0;
    return this.musicDucked ? 0.35 : 1;
  }

  get isMusicRunning(): boolean {
    return this.musicTimer !== null && this.activeMusicMode !== null && !this.muted;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0');
      }
    } catch {
      // ignore storage errors
    }
    if (this.muted) {
      this.clearMusicTimer();
    } else if (this.activeMusicMode) {
      this.unlocked = true;
      this.scheduleMusicLoop(this.activeMusicMode);
    }
    bus.emit('audio:muted', { muted: this.muted });
    return this.muted;
  }

  startMusic(mode: MusicMode): void {
    const modeChanged = this.activeMusicMode !== mode;
    this.activeMusicMode = mode;
    if (modeChanged) {
      this.stepIndex = 0;
    }
    if (this.muted) {
      this.clearMusicTimer();
      return;
    }
    if (modeChanged || this.musicTimer === null) {
      this.scheduleMusicLoop(mode);
    }
  }

  setMusicLayer(layer: RealityLayer): void {
    this.activeMusicLayer = layer;
  }

  duckMusic(ducked: boolean): void {
    this.musicDucked = ducked;
  }

  stopMusic(): void {
    this.activeMusicMode = null;
    this.musicDucked = false;
    this.stepIndex = 0;
    this.clearMusicTimer();
  }

  private clearMusicTimer(): void {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private scheduleMusicLoop(mode: MusicMode): void {
    this.clearMusicTimer();
    if (typeof window === 'undefined' || this.muted) return;
    const spec = getMusicPatternSpec(mode, this.activeMusicLayer);
    this.musicTimer = setInterval(() => {
      this.stepMusic();
    }, spec.stepMs);
  }

  private stepMusic(): void {
    if (this.muted || !this.activeMusicMode || !this.unlocked) return;
    const spec = getMusicPatternSpec(this.activeMusicMode, this.activeMusicLayer);
    const idx = this.stepIndex % spec.lead.length;
    this.stepIndex += 1;

    const scale = this.musicGainMultiplier;
    if (scale <= 0) return;

    const leadFreq = spec.lead[idx] ?? 0;
    const bassFreq = spec.bass[idx] ?? 0;
    const durSec = Math.max(0.06, (spec.stepMs * 0.85) / 1000);

    if (leadFreq > 0) {
      this.tone(leadFreq, leadFreq * 1.005, durSec, spec.leadWave, spec.leadGain * scale);
    }
    if (bassFreq > 0) {
      this.tone(bassFreq, bassFreq * 0.99, durSec * 1.15, spec.bassWave, spec.bassGain * scale);
    }
  }

  playToggle(layer: RealityLayer, airCombo: number): void {
    const comboBoost = Math.min(airCombo, 6) * 70;
    if (layer === 'source') {
      this.tone(480 + comboBoost, 760 + comboBoost, 0.09, 'triangle', 0.09);
    } else {
      this.tone(440 + comboBoost * 0.4, 290, 0.08, 'sine', 0.08);
    }
  }

  playBlocked(): void {
    this.tone(155, 105, 0.11, 'sawtooth', 0.07);
  }

  playNodePatch(unlocked: boolean): void {
    this.tone(523.25, 659.25, 0.09, 'triangle', 0.09, 0);
    this.tone(659.25, 783.99, 0.1, 'triangle', 0.09, 0.05);
    if (unlocked) {
      this.tone(783.99, 1046.5, 0.18, 'triangle', 0.1, 0.1);
    }
  }

  playCoin(): void {
    this.tone(880, 1175, 0.06, 'sine', 0.06);
  }

  playJump(): void {
    this.tone(240, 420, 0.07, 'sine', 0.05);
  }

  playSpring(): void {
    this.tone(300, 740, 0.12, 'triangle', 0.08);
  }

  playHurt(): void {
    this.tone(220, 95, 0.14, 'sawtooth', 0.08);
  }

  playHint(): void {
    this.tone(587.33, 740, 0.08, 'sine', 0.06);
  }

  playStompCombo(comboIndex: number): void {
    const base = 392 * Math.pow(1.18, Math.min(comboIndex - 1, 5));
    this.tone(base, base * 1.45, 0.1, 'triangle', 0.09);
  }

  playQBlock(): void {
    this.tone(659.25, 987.77, 0.09, 'triangle', 0.09, 0);
    this.tone(987.77, 1318.5, 0.11, 'sine', 0.08, 0.05);
  }

  playBuy(): void {
    this.tone(587.33, 783.99, 0.08, 'triangle', 0.08, 0);
    this.tone(783.99, 1046.5, 0.09, 'triangle', 0.09, 0.06);
    this.tone(1046.5, 1318.5, 0.14, 'sine', 0.09, 0.13);
  }

  playEquip(): void {
    this.tone(620, 930, 0.08, 'sine', 0.07);
  }

  playShellKick(): void {
    this.tone(240, 520, 0.09, 'triangle', 0.08);
  }

  playShellClang(): void {
    this.tone(420, 260, 0.07, 'square', 0.05);
  }

  playTimeBonus(tier: 'S' | 'A' | 'B'): void {
    const freqs =
      tier === 'S'
        ? [659.25, 783.99, 987.77, 1318.51]
        : tier === 'A'
          ? [523.25, 659.25, 783.99, 1046.5]
          : [440, 523.25, 659.25];
    freqs.forEach((f, i) => {
      this.tone(f, f * 1.03, 0.11, 'triangle', 0.085, i * 0.055);
    });
  }

  playComplete(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, index) => {
      this.tone(freq, freq * 1.02, 0.12, 'triangle', 0.08, index * 0.065);
    });
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    this.unlocked = true;
    if (!this.ctx) {
      const AudioCtor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return null;
      this.ctx = new AudioCtor();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  private tone(
    startFreq: number,
    endFreq: number,
    durationSec: number,
    wave: OscillatorWave,
    volume: number,
    delaySec = 0,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime + delaySec;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(startFreq, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + durationSec);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + durationSec + 0.02);
    } catch {
      // Ignore WebAudio context restrictions in automated/headless runs.
    }
  }
}

export const audio = new AudioSynth();
