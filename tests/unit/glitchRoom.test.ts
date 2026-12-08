import { describe, expect, it, vi } from 'vitest';
import {
  compileGlitchBlueprint,
  FALLBACK_GLITCH_BLUEPRINTS,
  generateGlitchRoom,
  isValidGlitchBlueprint,
  nextFallbackBlueprint,
  VALID_GLITCH_MUTATORS,
  VALID_GLITCH_SECTORS,
  VALID_GLITCH_THEMES,
  type GlitchBlueprint,
  type GlitchSectorType,
} from '@/ai/glitchRoom';
import { isRuntimeLevel, nextLevel, registerLevel } from '@/levels/worlds';
import { validateLevel } from '@/utils/validateLevel';
import type { AiConnectionStatus } from '@/types';

describe('Glitch Room blueprint validation & compilation', () => {
  it('validates well-formed GlitchBlueprint objects and rejects malformed shapes', () => {
    expect(isValidGlitchBlueprint(FALLBACK_GLITCH_BLUEPRINTS[0])).toBe(true);
    expect(isValidGlitchBlueprint(null)).toBe(false);
    expect(
      isValidGlitchBlueprint({
        ...FALLBACK_GLITCH_BLUEPRINTS[0],
        sectors: ['updraft_climb', 'invalid_chunk', 'sentinel_gap'],
      }),
    ).toBe(false);
    expect(
      isValidGlitchBlueprint({
        ...FALLBACK_GLITCH_BLUEPRINTS[0],
        sentinelSpeed: 999,
      }),
    ).toBe(false);
  });

  it('compiles all 3 fallback Glitch Rooms into valid levels passing validateLevel()', () => {
    FALLBACK_GLITCH_BLUEPRINTS.forEach((bp, idx) => {
      const level = compileGlitchBlueprint(bp, `fallback-${idx}`, 'offline');
      const { errors, warnings } = validateLevel(level, `fallback-${idx}`);
      expect(errors).toEqual([]);
      expect(warnings).toEqual([]);
      expect(level.objects?.some((o) => o.type === 'cipher.node')).toBe(true);
      expect(level.objects?.some((o) => o.type === 'cipher.gate')).toBe(true);
      expect(level.objects?.some((o) => o.type === 'goal')).toBe(true);
    });
  });

  it('auto-injects a reachable LogicNode even if sectors omit node_vault', () => {
    const bp: GlitchBlueprint = {
      name: 'No Vault Test',
      theme: 'overclock',
      sectors: ['updraft_climb', 'air_chain', 'sentinel_gap'],
      sentinelSpeed: 90,
      nodeLayer: 'source',
      channelName: 'auto',
    };
    const level = compileGlitchBlueprint(bp, 'no-vault', 'live');
    expect(validateLevel(level, 'no-vault').errors).toEqual([]);
    expect(level.objects?.some((o) => o.type === 'cipher.node' && o.channel === 'auto')).toBe(true);
  });

  it('validates all 64 possible 3-sector chunk permutations cleanly', () => {
    const sectors: GlitchSectorType[] = [
      'updraft_climb',
      'air_chain',
      'sentinel_gap',
      'node_vault',
    ];
    let count = 0;

    for (const a of sectors) {
      for (const b of sectors) {
        for (const c of sectors) {
          const level = compileGlitchBlueprint(
            {
              name: `Perm ${count}`,
              theme: count % 2 === 0 ? 'cipher' : 'overclock',
              sectors: [a, b, c],
              sentinelSpeed: 88,
              nodeLayer: count % 2 === 0 ? 'source' : 'compiled',
              channelName: 'perm',
            },
            `perm-${count}`,
            'offline',
          );
          const { errors, warnings } = validateLevel(level, `perm-${count}`);
          expect(errors).toEqual([]);
          expect(warnings).toEqual([]);
          count += 1;
        }
      }
    }

    expect(count).toBe(64);
  });

  it('isolates runtime Glitch Rooms from main WORLDS progression', () => {
    const glitch = compileGlitchBlueprint(FALLBACK_GLITCH_BLUEPRINTS[0], 'ai-glitch-iso', 'offline');
    registerLevel(glitch);

    expect(isRuntimeLevel('ai-glitch-iso')).toBe(true);
    expect(isRuntimeLevel('1-5')).toBe(false);
    expect(nextLevel('1-5')).toBeUndefined();
    expect(nextLevel('ai-glitch-iso')).toBeUndefined();
  });

  it('validates all 7 sector chunks, 4 themes, and 5 mutators cleanly', () => {
    expect(VALID_GLITCH_SECTORS).toHaveLength(7);
    expect(VALID_GLITCH_THEMES).toHaveLength(4);
    expect(VALID_GLITCH_MUTATORS).toHaveLength(5);

    VALID_GLITCH_SECTORS.forEach((sector, idx) => {
      const bp: GlitchBlueprint = {
        name: `Chunk ${sector}`,
        theme: VALID_GLITCH_THEMES[idx % VALID_GLITCH_THEMES.length],
        sectors: [sector, VALID_GLITCH_SECTORS[(idx + 1) % 7], VALID_GLITCH_SECTORS[(idx + 2) % 7]],
        sentinelSpeed: 86,
        nodeLayer: idx % 2 === 0 ? 'source' : 'compiled',
        channelName: `ch${idx}`,
        mutator: VALID_GLITCH_MUTATORS[idx % VALID_GLITCH_MUTATORS.length],
      };
      expect(isValidGlitchBlueprint(bp)).toBe(true);
      const level = compileGlitchBlueprint(bp, `chunk-${sector}`, 'offline');
      const { errors, warnings } = validateLevel(level, `chunk-${sector}`);
      expect(errors).toEqual([]);
      expect(warnings).toEqual([]);
      expect(level.mutator).toBe(bp.mutator);
    });
  });

  it('avoids repeating the exact previous room when generating offline blueprints sequentially', () => {
    const first = nextFallbackBlueprint();
    const second = nextFallbackBlueprint();
    const sig1 = `${first.theme}|${first.mutator}|${first.sectors.join(',')}`;
    const sig2 = `${second.theme}|${second.mutator}|${second.sectors.join(',')}`;
    expect(sig1).not.toBe(sig2);
  });
});

describe('Glitch Room generator live & offline resilience', () => {
  it('uses live AI blueprint when askJson returns valid blueprint', async () => {
    const statuses: AiConnectionStatus[] = [];
    const liveBp: GlitchBlueprint = {
      name: 'Quantum Heap',
      theme: 'overclock',
      sectors: ['air_chain', 'node_vault', 'updraft_climb'],
      sentinelSpeed: 95,
      nodeLayer: 'compiled',
      channelName: 'heap',
    };

    const result = await generateGlitchRoom({
      knownStatus: 'checking',
      register: false,
      askJsonFn: async () => liveBp,
      onStatus: (s) => statuses.push(s),
    });

    expect(result.source).toBe('live');
    expect(result.level.name).toBe('Glitch: Quantum Heap');
    expect(validateLevel(result.level).errors).toEqual([]);
    expect(statuses).toEqual(['live']);
  });

  it('falls back immediately to a valid offline Glitch Room when known offline', async () => {
    const statuses: AiConnectionStatus[] = [];
    const askMock = vi.fn(async () => null);

    const result = await generateGlitchRoom({
      knownStatus: 'offline',
      register: false,
      askJsonFn: askMock,
      onStatus: (s) => statuses.push(s),
    });

    expect(askMock).not.toHaveBeenCalled();
    expect(result.source).toBe('offline');
    expect(validateLevel(result.level).errors).toEqual([]);
    expect(statuses).toEqual(['offline']);
  });

  it('falls back cleanly when AI request times out or rejects', async () => {
    const neverResolves = () => new Promise<GlitchBlueprint | null>(() => undefined);
    const timedOut = await generateGlitchRoom({
      knownStatus: 'checking',
      timeoutMs: 15,
      register: false,
      askJsonFn: neverResolves,
    });
    expect(timedOut.source).toBe('offline');
    expect(validateLevel(timedOut.level).errors).toEqual([]);

    const threw = await generateGlitchRoom({
      knownStatus: 'live',
      register: false,
      askJsonFn: async () => {
        throw new Error('gateway down');
      },
    });
    expect(threw.source).toBe('offline');
    expect(validateLevel(threw.level).errors).toEqual([]);
  });
});
