import { describe, expect, it, vi } from 'vitest';
import {
  buildKernelNpcPrompt,
  fetchAdaptiveHint,
  fetchKernelDialogue,
  getFallbackKernelLines,
  getFallbackSectorHint,
  type RunTelemetry,
} from '@/ai/kernelAi';
import type { AiConnectionStatus } from '@/types';

function sampleTelemetry(overrides: Partial<RunTelemetry> = {}): RunTelemetry {
  return {
    levelId: '1-4',
    levelName: 'Race Condition',
    deaths: 0,
    swaps: 4,
    coins: 6,
    elapsedMs: 18_500,
    playerTileX: 16,
    playerTileY: 11,
    layer: 'source',
    ...overrides,
  };
}

describe('Kernel AI prompts & offline fallbacks', () => {
  it('embeds real run telemetry into the Kernel NPC prompt', () => {
    const prompt = buildKernelNpcPrompt(sampleTelemetry({ deaths: 2, swaps: 9, coins: 11 }));
    expect(prompt).toContain('Race Condition');
    expect(prompt).toContain('2 deaths');
    expect(prompt).toContain('9 Decoder Pulse swaps');
    expect(prompt).toContain('11 coins');
    expect(prompt).toContain('layer=source');
  });

  it('produces telemetry-specific fallback dialogue for deaths, zero swaps, and clean pace', () => {
    const highDeaths = getFallbackKernelLines(sampleTelemetry({ deaths: 4 }));
    expect(highDeaths[0]).toContain('4 resets');

    const zeroSwaps = getFallbackKernelLines(sampleTelemetry({ swaps: 0, deaths: 0 }));
    expect(zeroSwaps[0]).toContain('0 Decoder Pulses');

    const cleanRun = getFallbackKernelLines(sampleTelemetry({ deaths: 0, elapsedMs: 12_000 }));
    expect(cleanRun[0]).toContain('0 crashes');
  });

  it('returns sector-aware hints tailored to horizontal progress and deaths', () => {
    const earlyHint = getFallbackSectorHint('1-5', 15, 0);
    const lateHint = getFallbackSectorHint('1-5', 75, 3);
    expect(earlyHint).toContain('Sector 1/3');
    expect(lateHint).toContain('Sector 3/3');
    expect(lateHint).toContain('3 resets');
  });

  it('tailors Kernel lines and hints to the specific lastDeathCause', () => {
    const spikeLines = getFallbackKernelLines(
      sampleTelemetry({ deaths: 1, lastDeathCause: 'spikes' }),
    );
    expect(spikeLines[0]).toContain('(spikes)');
    expect(spikeLines[1]).toContain('Phase Bridges');

    const sentinelHint = getFallbackSectorHint('1-4', 58, 2, 'sentinel');
    expect(sentinelHint).toContain('SOURCE');

    const pitPrompt = buildKernelNpcPrompt(
      sampleTelemetry({ deaths: 2, lastDeathCause: 'pit' }),
    );
    expect(pitPrompt).toContain('Last hazard: pit');
  });
});

describe('Kernel AI async resilience', () => {
  it('uses live lines and reports live status when gateway succeeds', async () => {
    const statuses: AiConnectionStatus[] = [];
    const result = await fetchKernelDialogue(
      sampleTelemetry(),
      async () => ['Line one', 'Line two', 'Line three', 'Line four'],
      (s) => statuses.push(s),
    );

    expect(result.source).toBe('live');
    expect(result.lines).toEqual(['Line one', 'Line two', 'Line three']);
    expect(statuses).toEqual(['checking', 'live']);
  });

  it('falls back cleanly to deterministic lines when gateway returns null', async () => {
    const statuses: AiConnectionStatus[] = [];
    const result = await fetchKernelDialogue(
      sampleTelemetry({ deaths: 3 }),
      async () => null,
      (s) => statuses.push(s),
    );

    expect(result.source).toBe('offline');
    expect(result.lines[0]).toContain('3 resets');
    expect(statuses).toEqual(['checking', 'offline']);
  });

  it('returns instant offline hint without calling network when already offline', async () => {
    const askMock = vi.fn(async () => 'Should not be called');
    const result = await fetchAdaptiveHint(sampleTelemetry({ levelId: '1-3', playerTileX: 48 }), {
      knownStatus: 'offline',
      askFn: askMock,
    });

    expect(askMock).not.toHaveBeenCalled();
    expect(result.source).toBe('offline');
    expect(result.text).toContain('Sentinel');
  });

  it('falls back cleanly when adaptive hint request times out or throws', async () => {
    const statuses: AiConnectionStatus[] = [];
    const neverResolves = () => new Promise<string | null>(() => undefined);

    const timedOut = await fetchAdaptiveHint(sampleTelemetry({ levelId: '1-4', playerTileX: 20 }), {
      knownStatus: 'checking',
      timeoutMs: 15,
      askFn: neverResolves,
      onStatus: (s) => statuses.push(s),
    });

    expect(timedOut.source).toBe('offline');
    expect(timedOut.text).toContain('Phase Bridges');
    expect(statuses).toEqual(['offline']);

    const threw = await fetchAdaptiveHint(sampleTelemetry({ levelId: '1-4', playerTileX: 60 }), {
      knownStatus: 'live',
      askFn: async () => {
        throw new Error('network error');
      },
    });
    expect(threw.source).toBe('offline');
    expect(threw.text).toContain('Sentinel');
  });

  it('switches Kernel dialogue cleanly to offline if fetchKernelDialogue times out', async () => {
    const statuses: AiConnectionStatus[] = [];
    const neverResolves = () => new Promise<string[] | null>(() => undefined);

    const result = await fetchKernelDialogue(
      sampleTelemetry({ swaps: 0, deaths: 0 }),
      neverResolves,
      (s) => statuses.push(s),
      15,
    );

    expect(result.source).toBe('offline');
    expect(result.lines[0]).toContain('0 Decoder Pulses');
    expect(statuses).toEqual(['checking', 'offline']);
  });
});
