import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import handler, { normalizeEntry } from '../../api/leaderboard';

/** Minimal in-memory Upstash REST fake covering the commands the API uses. */
function fakeKv() {
  const sets = new Map<string, Set<string>>();
  const hashes = new Map<string, Map<string, string>>();
  const lists = new Map<string, string[]>();
  const set = (k: string) => sets.get(k) ?? sets.set(k, new Set()).get(k)!;
  const hash = (k: string) => hashes.get(k) ?? hashes.set(k, new Map()).get(k)!;
  const list = (k: string) => lists.get(k) ?? lists.set(k, []).get(k)!;

  const run = (cmd: Array<string | number>): unknown => {
    const [op, key, ...args] = cmd.map(String);
    switch (op) {
      case 'SADD': {
        const s = set(key);
        const had = s.has(args[0]);
        s.add(args[0]);
        return had ? 0 : 1;
      }
      case 'SREM':
        return set(key).delete(args[0]) ? 1 : 0;
      case 'SMEMBERS':
        return [...set(key)];
      case 'HGET':
        return hash(key).get(args[0]) ?? null;
      case 'HSET':
        hash(key).set(args[0], args[1]);
        return 1;
      case 'HVALS':
        return [...hash(key).values()];
      case 'HDEL':
        return hash(key).delete(args[0]) ? 1 : 0;
      case 'LPUSH':
        list(key).unshift(args[0]);
        return list(key).length;
      case 'LTRIM':
        lists.set(key, list(key).slice(Number(args[0]), Number(args[1]) + 1));
        return 'OK';
      case 'LRANGE':
        return list(key).slice(Number(args[0]), Number(args[1]) + 1);
      default:
        throw new Error(`unsupported ${op}`);
    }
  };

  return {
    fetch: async (_url: string, init: { body: string }) => {
      const result = run(JSON.parse(init.body) as Array<string | number>);
      return { ok: true, json: async () => ({ result }) };
    },
  };
}

async function call(body: Record<string, unknown>) {
  let status = 0;
  let payload: Record<string, unknown> = {};
  const res = {
    status(code: number) {
      status = code;
      return res;
    },
    json(p: unknown) {
      payload = p as Record<string, unknown>;
    },
    setHeader() {},
  };
  await handler({ method: 'POST', body }, res);
  return { status, payload };
}

const validEntry = {
  id: 'run-1',
  player: 'ALICE',
  levelId: '1-3',
  levelName: 'Uncompiled Ruins',
  score: 4200,
  timeMs: 31_000,
  medal: 'A',
  mutator: 'none',
};

describe('leaderboard API hardening', () => {
  beforeEach(() => {
    process.env.KV_REST_API_URL = 'https://kv.test';
    process.env.KV_REST_API_TOKEN = 'test-token';
    vi.stubGlobal('fetch', fakeKv().fetch);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.KV_REST_API_URL;
    delete process.env.KV_REST_API_TOKEN;
  });

  it('rejects implausible or malformed entries and clamps text fields', () => {
    expect(normalizeEntry({ ...validEntry, score: 9_999_999 })).toBeNull();
    expect(normalizeEntry({ ...validEntry, timeMs: 10 })).toBeNull();
    expect(normalizeEntry({ ...validEntry, levelId: '<script>' })).toBeNull();
    expect(normalizeEntry({ ...validEntry, id: 'x'.repeat(200) })).toBeNull();

    const clamped = normalizeEntry({
      ...validEntry,
      levelName: `<b>${'A'.repeat(300)}</b>`,
      mutator: 'god_mode',
      assist: true,
    });
    expect(clamped?.levelName.length).toBeLessThanOrEqual(40);
    expect(clamped?.levelName).not.toContain('<');
    expect(clamped?.mutator).toBe('none');
    expect(clamped?.assist).toBe(true);
  });

  it('gives a name to exactly one claimant and returns an owner token', async () => {
    const first = await call({ action: 'claim_name', name: 'alice' });
    expect(first.status).toBe(200);
    expect(typeof first.payload.token).toBe('string');

    const second = await call({ action: 'claim_name', name: 'ALICE' });
    expect(second.status).toBe(409);
  });

  it('only lets the owner release a previous name or post under it', async () => {
    const alice = await call({ action: 'claim_name', name: 'alice' });
    const aliceToken = alice.payload.token as string;

    // Mallory tries to free Alice's name by passing it as previousName.
    const mallory = await call({ action: 'claim_name', name: 'mallory', previousName: 'alice' });
    expect(mallory.status).toBe(200);
    expect((await call({ action: 'claim_name', name: 'alice' })).status).toBe(409);

    // Mallory cannot post a score as Alice; Alice can.
    const forged = await call({ action: 'submit_score', entry: validEntry, token: mallory.payload.token });
    expect(forged.status).toBe(403);
    const real = await call({ action: 'submit_score', entry: validEntry, token: aliceToken });
    expect(real.status).toBe(200);

    // Alice renames: her old name is released for others.
    const renamed = await call({
      action: 'claim_name',
      name: 'alice2',
      previousName: 'alice',
      token: aliceToken,
    });
    expect(renamed.status).toBe(200);
    expect((await call({ action: 'claim_name', name: 'alice' })).status).toBe(200);
  });

  it('keeps one row per name per stage and only a new record replaces it (Hasu -> Blue -> Hasu)', async () => {
    const hasu = await call({ action: 'claim_name', name: 'hasu' });
    const token = hasu.payload.token as string;
    const run = (id: string, player: string, score: number) => ({
      action: 'submit_score',
      token,
      entry: { ...validEntry, id, player, score },
    });

    await call(run('r1', 'HASU', 3000));
    await call({ action: 'claim_name', name: 'blue', previousName: 'hasu', token });
    await call(run('r2', 'BLUE', 2500));
    await call({ action: 'claim_name', name: 'hasu', previousName: 'blue', token });

    const worse = await call(run('r3', 'HASU', 1000));
    expect(worse.payload.improved).toBe(false);
    const better = await call(run('r4', 'HASU', 5000));
    expect(better.payload.improved).toBe(true);

    const rows = better.payload.entries as Array<{ player: string; score: number }>;
    expect(rows.filter((r) => r.player === 'HASU')).toEqual([
      expect.objectContaining({ player: 'HASU', score: 5000 }),
    ]);
    expect(rows.some((r) => r.player === 'BLUE')).toBe(true);
  });

  it('refuses a forged score', async () => {
    const res = await call({ action: 'submit_score', entry: { ...validEntry, score: 1e9 } });
    expect(res.status).toBe(400);
  });
});
