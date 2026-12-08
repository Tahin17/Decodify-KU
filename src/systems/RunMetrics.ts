import type { GlitchMutator, MedalRank, ScoreBreakdown, TimeBonusAward } from '@/types';

export interface ParThresholds {
  s: number;
  a: number;
  b: number;
}

const PAR_TIMES_MS: Record<string, ParThresholds> = {
  '1-1': { s: 25_000, a: 40_000, b: 60_000 },
  '1-2': { s: 35_000, a: 55_000, b: 80_000 },
  '1-3': { s: 45_000, a: 70_000, b: 100_000 },
  '1-4': { s: 55_000, a: 85_000, b: 120_000 },
  '1-5': { s: 70_000, a: 105_000, b: 150_000 },
};

const DEFAULT_PAR: ParThresholds = { s: 45_000, a: 70_000, b: 100_000 };

export function getParTargets(levelId: string): ParThresholds {
  return PAR_TIMES_MS[levelId] ?? DEFAULT_PAR;
}

export interface LiveParTarget {
  rank: MedalRank;
  label: string;
  color: string;
}

/** Returns the next active par milestone shown next to the live HUD timer. */
export function getLiveParMilestone(levelId: string, elapsedMs: number): LiveParTarget {
  const par = getParTargets(levelId);
  if (elapsedMs <= par.s) {
    return { rank: 'S', label: `PAR S < ${Math.round(par.s / 1000)}s`, color: '#ffd166' };
  }
  if (elapsedMs <= par.a) {
    return { rank: 'A', label: `PAR A < ${Math.round(par.a / 1000)}s`, color: '#38e8ff' };
  }
  if (elapsedMs <= par.b) {
    return { rank: 'B', label: `PAR B < ${Math.round(par.b / 1000)}s`, color: '#dbe7ff' };
  }
  return { rank: 'B', label: 'NO TIME BONUS', color: '#7d8ea6' };
}

/** Evaluates time-bonus tier & award banner copy when touching the goal flag inside par. */
export function evaluateTimeBonus(
  levelId: string,
  elapsedMs: number,
): TimeBonusAward | undefined {
  const par = getParTargets(levelId);
  if (elapsedMs > par.b) return undefined;

  let tier: MedalRank = 'B';
  let points = 100;
  let targetMs = par.b;

  if (elapsedMs <= par.s) {
    tier = 'S';
    points = 500;
    targetMs = par.s;
  } else if (elapsedMs <= par.a) {
    tier = 'A';
    points = 250;
    targetMs = par.a;
  }

  return {
    tier,
    points,
    elapsedMs,
    targetMs,
    bannerText: `⚡ TIME BONUS AWARDED! +${points} PTS · ${tier}-RANK PAR (${formatTimeMs(elapsedMs)} / ${formatTimeMs(targetMs)})`,
  };
}

export const MUTATOR_LABELS: Record<GlitchMutator, string> = {
  none: 'STANDARD',
  low_gravity: 'LOW GRAVITY',
  coin_rush: 'COIN RUSH 2X',
  turbo_sentinels: 'TURBO SENTINELS',
  speed_bounty: 'SPEED BOUNTY <25s',
};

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

export interface ScoreBreakdownInput {
  levelId: string;
  enemyScore: number;
  coinsCollected: number;
  totalLevelCoins: number;
  perfectCoins?: boolean;
  elapsedMs: number;
  deaths: number;
  flagBonus: number;
  mutator?: GlitchMutator;
}

/** Computes the unified post-stage score breakdown across combat, coins, speed, and survival. */
export function computeScoreBreakdown(input: ScoreBreakdownInput): ScoreBreakdown {
  const coinBonus = Math.max(0, input.coinsCollected) * 25;
  const isPerfect =
    input.perfectCoins ?? (input.totalLevelCoins > 0 && input.coinsCollected >= input.totalLevelCoins);
  const perfectCoinsBonus = isPerfect ? 300 : 0;

  const speedBonus = evaluateTimeBonus(input.levelId, input.elapsedMs)?.points ?? 0;

  const noDeathBonus = input.deaths === 0 ? 200 : 0;
  const mutatorBonus =
    input.mutator === 'speed_bounty' && input.elapsedMs <= 25_000 ? 500 : 0;

  const total =
    input.enemyScore +
    coinBonus +
    perfectCoinsBonus +
    speedBonus +
    noDeathBonus +
    input.flagBonus +
    mutatorBonus;

  return {
    enemyScore: input.enemyScore,
    coinBonus,
    perfectCoinsBonus,
    speedBonus,
    noDeathBonus,
    flagBonus: input.flagBonus,
    mutatorBonus,
    total,
  };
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
