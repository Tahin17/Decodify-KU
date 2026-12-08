import { bus } from '@/core/EventBus';
import type { RealityLayer } from '@/types';

const MUTE_KEY = 'decodify.muted.v1';

type OscillatorWave = OscillatorType;

/**
 * Lightweight WebAudio procedural synthesizer.
 *
 * Needs zero audio files, respects browser autoplay policies, and fails
 * silently in headless/Node test environments.
 */
class AudioSynth {
  private ctx: AudioContext | null = null;
  private muted = false;

  constructor() {
    try {
      if (typeof localStorage !== 'undefined') {
        this.muted = localStorage.getItem(MUTE_KEY) === '1';
      }
    } catch {
      this.muted = false;
    }
  }

  get isMuted(): boolean {
    return this.muted;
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
    bus.emit('audio:muted', { muted: this.muted });
    return this.muted;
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

  playComplete(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, index) => {
      this.tone(freq, freq * 1.02, 0.12, 'triangle', 0.08, index * 0.065);
    });
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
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
