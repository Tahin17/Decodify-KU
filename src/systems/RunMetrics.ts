import type { MedalRank } from '@/types';

interface ParThresholds {
  s: number;
  a: number;
}

const PAR_TIMES_MS: Record<string, ParThresholds> = {
  '1-1': { s: 25_000, a: 45_000 },
  '1-2': { s: 35_000, a: 60_000 },
  '1-3': { s: 45_000, a: 75_000 },
  '1-4': { s: 55_000, a: 90_000 },
  '1-5': { s: 70_000, a: 115_000 },
};

const DEFAULT_PAR: ParThresholds = { s: 45_000, a: 80_000 };

/** Computes the speedrun medal rank (`S`, `A`, or `B`) for a completed stage. */
export function calculateMedal(levelId: string, elapsedMs: number, deaths: number): MedalRank {
  const par = PAR_TIMES_MS[levelId] ?? DEFAULT_PAR;
  if (elapsedMs <= par.s && deaths === 0) return 'S';
  if (elapsedMs <= par.a && deaths <= 2) return 'A';
  return 'B';
}

export function medalRankValue(medal: MedalRank): number {
  if (medal === 'S') return 3;
  if (medal === 'A') return 2;
  return 1;
}

/** Formats milliseconds as `MM:SS.t` (tenths of a second). */
export function formatTimeMs(ms: number): string {
  const clamped = Math.max(0, Math.floor(ms));
  const totalTenths = Math.floor(clamped / 100);
  const tenths = totalTenths % 10;
  const totalSeconds = Math.floor(totalTenths / 10);
  const seconds = totalSeconds % 60;
  const minutes = Math.floor(totalSeconds / 60);
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${tenths}`;
}
