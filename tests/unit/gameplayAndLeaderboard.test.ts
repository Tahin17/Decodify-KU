import { describe, expect, it, vi } from 'vitest';
import { getStompComboPoints, resolveQBlockReward } from '@/systems/CoinEconomy';
import { LeaderboardManager } from '@/systems/LeaderboardManager';
import { computeScoreBreakdown } from '@/systems/RunMetrics';
import type { StorageLike } from '@/systems/SaveManager';
import { resolveWalkerPairCollision } from '@/systems/WalkerPhysics';

function memoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

describe('Walker separation physics', () => {
  it('pushes two overlapping Walkers cleanly apart with opposing directions', () => {
    const res = resolveWalkerPairCollision({ x: 100, halfW: 13 }, { x: 110, halfW: 13 });
    expect(res.aX).toBeLessThan(100);
    expect(res.bX).toBeGreaterThan(110);
    expect(res.bX - res.aX).toBeGreaterThanOrEqual(26);
    expect(res.aDir).toBe(-1);
    expect(res.bDir).toBe(1);
  });

  it('handles mirrored left/right order symmetrically', () => {
    const res = resolveWalkerPairCollision({ x: 120, halfW: 13 }, { x: 112, halfW: 13 });
    expect(res.aX).toBeGreaterThan(res.bX);
    expect(res.aDir).toBe(1);
    expect(res.bDir).toBe(-1);
  });
});

describe('Q-Blocks & stomp combo progression', () => {
  it('resolves fair Q-Block rewards without mid-run heal/shield bias', () => {
    expect(resolveQBlockReward()).toBe('coins3');
    expect(resolveQBlockReward('coins3')).toBe('coins3');
    expect(resolveQBlockReward('bonus100')).toBe('bonus100');
  });

  it('escalates stomp combo scores 100 -> 200 -> 400 -> 800 capped at 800', () => {
    expect(getStompComboPoints(1)).toBe(100);
    expect(getStompComboPoints(2)).toBe(200);
    expect(getStompComboPoints(3)).toBe(400);
    expect(getStompComboPoints(4)).toBe(800);
    expect(getStompComboPoints(8)).toBe(800);
  });
});

describe('Score breakdown & dynamic LeaderboardManager', () => {
  it('computes unified breakdown with perfect coins, speed, survival, flag, and bounty', () => {
    const breakdown = computeScoreBreakdown({
      levelId: '1-1',
      enemyScore: 300,
      coinsCollected: 12,
      totalLevelCoins: 12,
      perfectCoins: true,
      elapsedMs: 18_000,
      deaths: 0,
      flagBonus: 250,
      mutator: 'speed_bounty',
    });

    expect(breakdown).toEqual({
      enemyScore: 300,
      coinBonus: 300,
      perfectCoinsBonus: 300,
      speedBonus: 500,
      noDeathBonus: 200,
      flagBonus: 250,
      mutatorBonus: 500,
      total: 2350,
    });
  });

  it('starts empty (no JSON seeds), claims unique names offline, persists runs & filters by stage', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new Error('offline')));
    const store = memoryStorage();
    const lb = new LeaderboardManager(store);

    expect(lb.getEntries('ALL')).toHaveLength(0);
    expect(lb.hasSetTag).toBe(false);

    const claim = await lb.claimUniqueName('ku_dev!');
    expect(claim).toMatchObject({ ok: true, name: 'KU_DEV', source: 'offline' });

    const posted = lb.recordScore({
      levelId: '1-1',
      levelName: 'First Steps',
      score: 9999,
      timeMs: 14_200,
      medal: 'S',
      mutator: 'none',
    });

    expect(posted.rank).toBe(1);
    expect(posted.entry.player).toBe('KU_DEV');

    const lbReloaded = new LeaderboardManager(store);
    expect(lbReloaded.playerTag).toBe('KU_DEV');
    expect(lbReloaded.hasSetTag).toBe(true);
    expect(lbReloaded.getEntries('1-1')[0].score).toBe(9999);

    lbReloaded.recordScore({
      levelId: 'ai-glitch-1',
      levelName: 'Glitch: Flux',
      score: 2100,
      timeMs: 32_000,
      medal: 'A',
      mutator: 'low_gravity',
    });
    expect(lbReloaded.getEntries('GLITCH').some((r) => r.levelId === 'ai-glitch-1')).toBe(true);

    const sync = await lbReloaded.syncRemote('ALL');
    expect(sync.source).toBe('offline');
    expect(sync.entries[0].score).toBe(9999);
    vi.unstubAllGlobals();
  });

  it('enforces case-insensitive unique names and assigns a unique default handle', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new Error('offline')));
    const store = memoryStorage();
    const first = new LeaderboardManager(store);
    first.recordScore({ levelId: '1-1', levelName: 'First Steps', score: 10, timeMs: 1000, medal: 'B', player: 'decoder' });

    const second = new LeaderboardManager(store);
    expect(second.isNameTakenLocally('Decoder')).toBe(true);
    const dup = await second.claimUniqueName('DeCoDeR');
    expect(dup.ok).toBe(false);
    expect(second.ensureDefaultTag()).toBe('DECODER2');
    expect(second.hasSetTag).toBe(true);
    vi.unstubAllGlobals();
  });
});
