import { describe, expect, it } from 'vitest';
import { AudioSynth, getMusicPatternSpec, type MusicMode } from '@/systems/AudioSynth';

describe('Reactive procedural music (Node-safe)', () => {
  const modes: MusicMode[] = ['menu', 'stage', 'overclock'];

  it('defines 16-step patterns with subtle gain for every mode and layer', () => {
    for (const mode of modes) {
      for (const layer of ['compiled', 'source'] as const) {
        const spec = getMusicPatternSpec(mode, layer);
        expect(spec.lead).toHaveLength(16);
        expect(spec.bass).toHaveLength(16);
        expect(spec.stepMs).toBe(Math.round(60_000 / spec.bpm / 4));
        expect(spec.leadGain + spec.bassGain).toBeLessThanOrEqual(0.1);
      }
    }
  });

  it('changes the lead line when the reality layer flips to source', () => {
    const compiled = getMusicPatternSpec('stage', 'compiled');
    const source = getMusicPatternSpec('stage', 'source');
    expect(source.lead).not.toEqual(compiled.lead);
    expect(getMusicPatternSpec('overclock', 'compiled').bpm).toBeGreaterThan(compiled.bpm);
  });

  it('tracks mode/layer/ducking state without a window or AudioContext', () => {
    const synth = new AudioSynth();
    synth.startMusic('stage');
    expect(synth.musicMode).toBe('stage');
    expect(synth.isMusicRunning).toBe(false); // no window in Node: no timer scheduled

    synth.setMusicLayer('source');
    expect(synth.musicLayer).toBe('source');

    synth.duckMusic(true);
    expect(synth.musicGainMultiplier).toBeCloseTo(0.35);
    synth.duckMusic(false);
    expect(synth.musicGainMultiplier).toBe(1);

    synth.stopMusic();
    expect(synth.musicMode).toBeNull();
    expect(synth.isMusicDucked).toBe(false);
  });
});
