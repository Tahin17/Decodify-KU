import { describe, expect, it } from 'vitest';
import {
  CipherChannelTracker,
  DecoderSystem,
  isSentinelSafeInLayer,
  oppositeLayer,
  rectsOverlap,
  resolveLayerSwitchSafety,
  type RectBounds,
} from '@/systems/DecoderSystem';

function box(left: number, top: number, width: number, height: number): RectBounds {
  return { left, top, right: left + width, bottom: top + height };
}

describe('DecoderSystem & anti-crush safety', () => {
  it('flips reality layers and tracks swaps with cooldown protection', () => {
    const decoder = new DecoderSystem(140);
    const player = box(100, 100, 16, 24);

    expect(decoder.layer).toBe('compiled');
    expect(decoder.swaps).toBe(0);
    expect(oppositeLayer('compiled')).toBe('source');
    expect(oppositeLayer('source')).toBe('compiled');

    const first = decoder.tryToggle(1000, player, []);
    expect(first).toEqual({ toggled: true, layer: 'source', nudgeY: 0 });
    expect(decoder.swaps).toBe(1);

    const tooSoon = decoder.tryToggle(1050, player, []);
    expect(tooSoon).toEqual({
      toggled: false,
      layer: 'source',
      nudgeY: 0,
      reason: 'cooldown',
    });

    const second = decoder.tryToggle(1200, player, []);
    expect(second).toEqual({ toggled: true, layer: 'compiled', nudgeY: 0 });
    expect(decoder.swaps).toBe(2);

    decoder.reset();
    expect(decoder.layer).toBe('compiled');
    expect(decoder.swaps).toBe(0);
    expect(decoder.canToggle(0)).toBe(true);
  });

  it('nudges the player upward when shallowly overlapping a newly solid surface', () => {
    const player = box(100, 186, 16, 24); // bottom = 210
    const bridge = box(80, 200, 96, 20); // top = 200 -> 10px shallow overlap

    const safety = resolveLayerSwitchSafety(player, [bridge], []);
    expect(safety).toEqual({ safe: true, nudgeY: -10 });
  });

  it('rejects a toggle when deeply embedded inside target solid geometry', () => {
    const decoder = new DecoderSystem(140);
    const player = box(100, 198, 16, 24); // bottom = 222
    const bridge = box(80, 200, 96, 20); // 20px overlap (> 14px max nudge)

    const outcome = decoder.tryToggle(500, player, [bridge], []);
    expect(outcome).toEqual({
      toggled: false,
      layer: 'compiled',
      nudgeY: 0,
      reason: 'blocked',
    });
    expect(decoder.layer).toBe('compiled');
    expect(decoder.swaps).toBe(0);
  });

  it('rejects an upward anti-crush nudge if a ceiling blocks the shift', () => {
    const player = box(100, 186, 16, 24); // bottom = 210, top = 186
    const bridge = box(80, 200, 96, 20); // needs -10px nudge -> top becomes 176
    const ceiling = box(80, 150, 96, 30); // bottom = 180 -> overlaps nudged top 176!

    const safety = resolveLayerSwitchSafety(player, [bridge], [ceiling]);
    expect(safety).toEqual({ safe: false, nudgeY: 0 });
  });

  it('treats edge-touching AABBs as non-overlapping', () => {
    const a = box(0, 0, 16, 24);
    const b = box(16, 0, 16, 24);
    const c = box(0, 24, 16, 24);
    expect(rectsOverlap(a, b)).toBe(false);
    expect(rectsOverlap(a, c)).toBe(false);
  });
});

describe('PolaritySentinel & CipherChannelTracker', () => {
  it('inverts sentinel safety strictly by matching layer', () => {
    expect(isSentinelSafeInLayer('source', 'compiled')).toBe(false);
    expect(isSentinelSafeInLayer('source', 'source')).toBe(true);
    expect(isSentinelSafeInLayer('compiled', 'compiled')).toBe(true);
    expect(isSentinelSafeInLayer('compiled', 'source')).toBe(false);
  });

  it('unlocks a channel only after every registered node is patched', () => {
    const tracker = new CipherChannelTracker();
    tracker.registerNode('kernel', 'n1');
    tracker.registerNode('kernel', 'n2');
    tracker.registerNode('kernel', 'n3');

    expect(tracker.isUnlocked('kernel')).toBe(false);
    expect(tracker.activateNode('kernel', 'n1')).toEqual({ unlocked: false, done: 1, total: 3 });
    expect(tracker.activateNode('kernel', 'n1')).toEqual({ unlocked: false, done: 1, total: 3 });
    expect(tracker.activateNode('kernel', 'n2')).toEqual({ unlocked: false, done: 2, total: 3 });
    expect(tracker.activateNode('kernel', 'n3')).toEqual({ unlocked: true, done: 3, total: 3 });
    expect(tracker.isUnlocked('kernel')).toBe(true);

    tracker.reset();
    expect(tracker.progress('kernel')).toEqual({ done: 0, total: 0 });
  });
});
