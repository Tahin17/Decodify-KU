import { describe, expect, it } from 'vitest';
import {
  calculateMedal,
  computeScoreBreakdown,
  evaluateTimeBonus,
  formatTimeMs,
  getLiveParMilestone,
} from '@/systems/RunMetrics';
import { SaveManager, type StorageLike } from '@/systems/SaveManager';

function memoryStorage(): StorageLike {
  const data = new Map<string, string>();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

describe('RunMetrics', () => {
  it('formats milliseconds as MM:SS.t', () => {
    expect(formatTimeMs(0)).toBe('00:00.0');
    expect(formatTimeMs(1250)).toBe('00:01.2');
    expect(formatTimeMs(65_432)).toBe('01:05.4');
  });

  it('calculates S, A, and B medals from par times and deaths', () => {
    expect(calculateMedal('1-3', 30_000, 0)).toBe('S');
    expect(calculateMedal('1-3', 30_000, 1)).toBe('A');
    expect(calculateMedal('1-3', 70_000, 2)).toBe('A');
    expect(calculateMedal('1-3', 95_000, 0)).toBe('B');
    expect(calculateMedal('1-3', 30_000, 3)).toBe('B');
  });

  it('keeps fastest time and highest medal in SaveManager', () => {
    const save = new SaveManager(memoryStorage());
    save.recordBest('1-3', { coins: 5, score: 200, bestTimeMs: 52_000, medal: 'A' });
    save.recordBest('1-3', { coins: 3, score: 450, bestTimeMs: 39_000, medal: 'S' });
    save.recordBest('1-3', { coins: 2, score: 100, bestTimeMs: 80_000, medal: 'B' });

    expect(save.bestFor('1-3')).toEqual({
      coins: 5,
      score: 450,
      bestTimeMs: 39_000,
      medal: 'S',
    });
  });

  it('computes live par milestones and top-of-screen Time Bonus awards cleanly', () => {
    expect(getLiveParMilestone('1-1', 12_000)).toEqual({
      rank: 'S',
      label: 'PAR S < 25s',
      color: '#ffd166',
    });
    expect(getLiveParMilestone('1-1', 31_000)).toEqual({
      rank: 'A',
      label: 'PAR A < 40s',
      color: '#38e8ff',
    });
    expect(getLiveParMilestone('1-1', 50_000)).toEqual({
      rank: 'B',
      label: 'PAR B < 60s',
      color: '#dbe7ff',
    });
    expect(getLiveParMilestone('1-1', 75_000)).toEqual({
      rank: 'B',
      label: 'NO TIME BONUS',
      color: '#7d8ea6',
    });

    const awardS = evaluateTimeBonus('1-1', 21_400);
    expect(awardS?.tier).toBe('S');
    expect(awardS?.points).toBe(500);
    expect(awardS?.bannerText).toBe('⚡ TIME BONUS AWARDED! +500 PTS · S-RANK PAR (00:21.4 / 00:25.0)');

    const awardA = evaluateTimeBonus('1-1', 34_200);
    expect(awardA?.tier).toBe('A');
    expect(awardA?.points).toBe(250);
    expect(awardA?.bannerText).toBe('⚡ TIME BONUS AWARDED! +250 PTS · A-RANK PAR (00:34.2 / 00:40.0)');

    expect(evaluateTimeBonus('1-1', 75_000)).toBeUndefined();
    const slowBreakdown = computeScoreBreakdown({
      levelId: '1-1',
      enemyScore: 100,
      coinsCollected: 4,
      totalLevelCoins: 10,
      elapsedMs: 75_000,
      deaths: 1,
      flagBonus: 0,
    });
    expect(slowBreakdown.speedBonus).toBe(0);
    expect(slowBreakdown.total).toBe(200);
  });
});
