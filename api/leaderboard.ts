import type { GlitchMutator, MedalRank } from '../src/types';

export interface LeaderboardRecord {
  id: string;
  player: string;
  levelId: string;
  levelName: string;
  score: number;
  timeMs: number;
  medal: MedalRank;
  mutator?: GlitchMutator;
  /** True when the run was played with Assist Mode on. */
  assist?: boolean;
  createdAt: string;
}

interface ApiRequest {
  method?: string;
  query?: Record<string, string | string[] | undefined>;
  body?: unknown;
}

interface ApiResponse {
  status(code: number): ApiResponse;
  json(payload: unknown): void;
  setHeader(name: string, value: string): void;
}

/** Legacy list of every run (read only, kept so earlier scores still show). */
const SCORES_KEY = 'decodify:scores';
/** Hash of `player|levelId` -> best run JSON: one row per player per stage. */
const BEST_KEY = 'decodify:best';
const NAMES_KEY = 'decodify:names';
/** Hash of lowercase name -> owner token, so only the claiming device can release or post as a name. */
const TOKENS_KEY = 'decodify:name_tokens';
const MAX_SCORES = 100;

// Plausibility limits for a submitted run. The game computes scores client-side, so the
// server cannot prove a run happened; it can only refuse values no real run produces.
const MAX_SCORE = 50_000;
const MIN_TIME_MS = 3_000;
const MAX_TIME_MS = 60 * 60 * 1000;
const LEVEL_ID_RE = /^(?:1-[1-5]|ai-glitch-\d{1,6})$/;
const ENTRY_ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const TOKEN_RE = /^[A-Za-z0-9-]{16,64}$/;
const MUTATORS: readonly GlitchMutator[] = [
  'none',
  'low_gravity',
  'coin_rush',
  'turbo_sentinels',
  'speed_bounty',
];

function sanitizeName(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 12);
}

function sanitizeLevelName(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const clean = raw.replace(/[^\p{L}\p{N} :'!?.,_-]/gu, '').trim().slice(0, 40);
  return clean || fallback;
}

function sanitizeToken(raw: unknown): string | undefined {
  return typeof raw === 'string' && TOKEN_RE.test(raw) ? raw : undefined;
}

/** Validates and clamps one untrusted entry; returns null when it cannot be a real run. */
export function normalizeEntry(raw: unknown): LeaderboardRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const e = raw as Partial<LeaderboardRecord>;
  if (typeof e.id !== 'string' || !ENTRY_ID_RE.test(e.id)) return null;
  if (typeof e.levelId !== 'string' || !LEVEL_ID_RE.test(e.levelId)) return null;
  if (typeof e.score !== 'number' || !Number.isFinite(e.score)) return null;
  if (e.score < 0 || e.score > MAX_SCORE) return null;
  const timeMs = Number(e.timeMs);
  if (!Number.isFinite(timeMs) || timeMs < MIN_TIME_MS || timeMs > MAX_TIME_MS) return null;

  return {
    id: e.id,
    player: sanitizeName(e.player) || 'DECODER',
    levelId: e.levelId,
    levelName: sanitizeLevelName(e.levelName, e.levelId),
    score: Math.round(e.score),
    timeMs: Math.round(timeMs),
    medal: e.medal === 'S' || e.medal === 'A' || e.medal === 'B' ? e.medal : 'B',
    mutator: e.mutator && MUTATORS.includes(e.mutator) ? e.mutator : 'none',
    assist: e.assist === true,
    createdAt: new Date(
      typeof e.createdAt === 'string' && !Number.isNaN(Date.parse(e.createdAt))
        ? e.createdAt
        : Date.now(),
    ).toISOString(),
  };
}

function sortRecords(entries: LeaderboardRecord[]): LeaderboardRecord[] {
  return [...entries].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.timeMs - b.timeMs;
  });
}

function isBetter(a: LeaderboardRecord, b: LeaderboardRecord): boolean {
  return a.score > b.score || (a.score === b.score && a.timeMs < b.timeMs);
}

export function bestKey(entry: LeaderboardRecord): string {
  return `${entry.player.toLowerCase()}|${entry.levelId}`;
}

function parseOne(item: unknown): LeaderboardRecord | null {
  try {
    return normalizeEntry(typeof item === 'string' ? JSON.parse(item) : item);
  } catch {
    return null;
  }
}

/** Parses raw rows and keeps each player's best run per stage. */
function parseScores(rawList: unknown): LeaderboardRecord[] {
  if (!Array.isArray(rawList)) return [];
  const best = new Map<string, LeaderboardRecord>();
  for (const item of rawList) {
    const entry = parseOne(item);
    if (!entry) continue;
    const current = best.get(bestKey(entry));
    if (!current || isBetter(entry, current)) best.set(bestKey(entry), entry);
  }
  return sortRecords([...best.values()]);
}

/** HVALS on the best-runs hash plus the legacy list, merged per player and stage. */
async function readBoard(kv: (c: Array<string | number>) => Promise<unknown>): Promise<LeaderboardRecord[]> {
  const [bestRows, legacyRows] = await Promise.all([
    kv(['HVALS', BEST_KEY]),
    kv(['LRANGE', SCORES_KEY, 0, MAX_SCORES - 1]),
  ]);
  const rows = [
    ...(Array.isArray(bestRows) ? bestRows : []),
    ...(Array.isArray(legacyRows) ? legacyRows : []),
  ];
  return parseScores(rows);
}

async function kvCommand(
  kvUrl: string,
  kvToken: string,
  command: Array<string | number>,
): Promise<unknown> {
  const endpoint = kvUrl.replace(/\/+$/, '');
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${kvToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(command),
  });
  if (!res.ok) {
    throw new Error(`KV error ${res.status}`);
  }
  const data = (await res.json()) as { result?: unknown };
  return data.result;
}

/** Vercel can add the store's variables with a custom prefix (e.g. `MYSTORE_KV_REST_API_URL`). */
function envBySuffix(suffix: string): string | undefined {
  const key = Object.keys(process.env).find((k) => k.endsWith(suffix));
  return key ? process.env[key] : undefined;
}

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  res.setHeader('Cache-Control', 'no-store');

  const kvUrl =
    process.env.KV_REST_API_URL ??
    process.env.UPSTASH_REDIS_REST_URL ??
    envBySuffix('_KV_REST_API_URL');
  const kvToken =
    process.env.KV_REST_API_TOKEN ??
    process.env.UPSTASH_REDIS_REST_TOKEN ??
    envBySuffix('_KV_REST_API_TOKEN');

  if (!kvUrl || !kvToken) {
    res.status(200).json({ offline: true, entries: [], names: [] });
    return;
  }

  const kv = (command: Array<string | number>) => kvCommand(kvUrl, kvToken, command);
  const ownerOf = async (lower: string): Promise<string | null> => {
    const owner = await kv(['HGET', TOKENS_KEY, lower]);
    return typeof owner === 'string' ? owner : null;
  };

  try {
    if (req.method === 'GET') {
      const stageParam = req.query?.stage;
      const filter = Array.isArray(stageParam) ? stageParam[0] : stageParam;
      const [board, rawNames] = await Promise.all([readBoard(kv), kv(['SMEMBERS', NAMES_KEY])]);

      let entries = board;
      if (filter && filter !== 'ALL') {
        entries =
          filter === 'GLITCH'
            ? entries.filter((e) => e.levelId.startsWith('ai-glitch-'))
            : entries.filter((e) => e.levelId === filter);
      }

      const names = Array.isArray(rawNames) ? rawNames.map(String) : [];
      res.status(200).json({ offline: false, entries: entries.slice(0, 50), names });
      return;
    }

    if (req.method === 'POST') {
      const body = (
        typeof req.body === 'string' ? JSON.parse(req.body) : (req.body ?? {})
      ) as Record<string, unknown>;
      const action = body.action;
      const token = sanitizeToken(body.token);

      if (action === 'claim_name') {
        const clean = sanitizeName(body.name);
        if (clean.length < 2) {
          res.status(400).json({ ok: false, error: 'Name must be 2-12 alphanumeric characters.' });
          return;
        }
        const lower = clean.toLowerCase();

        // SADD is atomic: 1 means this request took the name, 0 means it already existed.
        // Two players racing for the same name can never both get 1.
        const added = Number(await kv(['SADD', NAMES_KEY, lower]));
        if (added !== 1) {
          const owner = await ownerOf(lower);
          if (!token || owner !== token) {
            res.status(409).json({ ok: false, error: 'Name already taken' });
            return;
          }
        }

        const ownerToken = token ?? crypto.randomUUID();
        await kv(['HSET', TOKENS_KEY, lower, ownerToken]);

        // Only the device that owns the previous name may release it.
        const prevLower = sanitizeName(body.previousName).toLowerCase();
        if (prevLower && prevLower !== lower && token && (await ownerOf(prevLower)) === token) {
          await kv(['SREM', NAMES_KEY, prevLower]);
          await kv(['HDEL', TOKENS_KEY, prevLower]);
        }

        res.status(200).json({ ok: true, name: clean, token: ownerToken });
        return;
      }

      if (action === 'submit_score') {
        const entry = normalizeEntry(body.entry);
        if (!entry) {
          res.status(400).json({ ok: false, error: 'Invalid leaderboard entry' });
          return;
        }

        // A claimed name can only be posted under by its owner.
        const lower = entry.player.toLowerCase();
        const owner = await ownerOf(lower);
        if (owner && owner !== token) {
          res.status(403).json({ ok: false, error: 'Name belongs to another player' });
          return;
        }

        await kv(['SADD', NAMES_KEY, lower]);

        // One row per player per stage: only a new record replaces the stored run.
        const key = bestKey(entry);
        const previous = parseOne(await kv(['HGET', BEST_KEY, key]));
        const improved = !previous || isBetter(entry, previous);
        if (improved) await kv(['HSET', BEST_KEY, key, JSON.stringify(entry)]);

        const entries = (await readBoard(kv)).slice(0, 50);
        res.status(200).json({ ok: true, improved, entry, entries });
        return;
      }

      res.status(400).json({ ok: false, error: 'Unsupported action' });
      return;
    }

    res.status(405).json({ ok: false, error: 'Method not allowed' });
  } catch {
    res.status(200).json({ offline: true, entries: [], names: [] });
  }
}
