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

const SCORES_KEY = 'decodify:scores';
const NAMES_KEY = 'decodify:names';
const MAX_SCORES = 100;

function sanitizeName(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 12);
}

function sortRecords(entries: LeaderboardRecord[]): LeaderboardRecord[] {
  return [...entries].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.timeMs - b.timeMs;
  });
}

function parseScores(rawList: unknown): LeaderboardRecord[] {
  if (!Array.isArray(rawList)) return [];
  const out: LeaderboardRecord[] = [];
  for (const item of rawList) {
    try {
      const parsed = (typeof item === 'string' ? JSON.parse(item) : item) as Partial<LeaderboardRecord>;
      if (
        parsed &&
        typeof parsed.id === 'string' &&
        typeof parsed.player === 'string' &&
        typeof parsed.levelId === 'string' &&
        typeof parsed.score === 'number' &&
        Number.isFinite(parsed.score)
      ) {
        out.push({
          id: parsed.id,
          player: sanitizeName(parsed.player) || 'DECODER',
          levelId: parsed.levelId,
          levelName: typeof parsed.levelName === 'string' ? parsed.levelName : parsed.levelId,
          score: Math.max(0, Math.round(parsed.score)),
          timeMs: Math.max(0, Math.round(Number(parsed.timeMs ?? 0))),
          medal:
            parsed.medal === 'S' || parsed.medal === 'A' || parsed.medal === 'B'
              ? parsed.medal
              : 'B',
          mutator: parsed.mutator ?? 'none',
          createdAt: typeof parsed.createdAt === 'string' ? parsed.createdAt : new Date().toISOString(),
        });
      }
    } catch {
      // Skip malformed entry
    }
  }
  return sortRecords(out);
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

  try {
    if (req.method === 'GET') {
      const stageParam = req.query?.stage;
      const filter = Array.isArray(stageParam) ? stageParam[0] : stageParam;
      const [rawScores, rawNames] = await Promise.all([
        kvCommand(kvUrl, kvToken, ['LRANGE', SCORES_KEY, 0, MAX_SCORES - 1]),
        kvCommand(kvUrl, kvToken, ['SMEMBERS', NAMES_KEY]),
      ]);

      let entries = parseScores(rawScores);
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

      if (action === 'claim_name') {
        const clean = sanitizeName(body.name);
        if (clean.length < 2) {
          res.status(400).json({ ok: false, error: 'Name must be 2-12 alphanumeric characters.' });
          return;
        }
        const lower = clean.toLowerCase();
        const prevClean = sanitizeName(body.previousName);
        const prevLower = prevClean.toLowerCase();

        const exists = await kvCommand(kvUrl, kvToken, ['SISMEMBER', NAMES_KEY, lower]);
        if (Number(exists) === 1 && lower !== prevLower) {
          res.status(409).json({ ok: false, error: 'Name already taken' });
          return;
        }

        if (prevLower && prevLower !== lower) {
          await kvCommand(kvUrl, kvToken, ['SREM', NAMES_KEY, prevLower]);
        }
        await kvCommand(kvUrl, kvToken, ['SADD', NAMES_KEY, lower]);
        res.status(200).json({ ok: true, name: clean });
        return;
      }

      if (action === 'submit_score') {
        const candidate = body.entry as Partial<LeaderboardRecord> | undefined;
        const cleanPlayer = sanitizeName(candidate?.player) || 'DECODER';
        if (
          !candidate ||
          typeof candidate.id !== 'string' ||
          typeof candidate.levelId !== 'string' ||
          typeof candidate.score !== 'number' ||
          !Number.isFinite(candidate.score)
        ) {
          res.status(400).json({ ok: false, error: 'Invalid leaderboard entry' });
          return;
        }

        const entry: LeaderboardRecord = {
          id: candidate.id,
          player: cleanPlayer,
          levelId: candidate.levelId,
          levelName:
            typeof candidate.levelName === 'string' ? candidate.levelName : candidate.levelId,
          score: Math.max(0, Math.round(candidate.score)),
          timeMs: Math.max(0, Math.round(Number(candidate.timeMs ?? 0))),
          medal:
            candidate.medal === 'S' || candidate.medal === 'A' || candidate.medal === 'B'
              ? candidate.medal
              : 'B',
          mutator: candidate.mutator ?? 'none',
          createdAt:
            typeof candidate.createdAt === 'string'
              ? candidate.createdAt
              : new Date().toISOString(),
        };

        // Sequential so LTRIM always runs after LPUSH lands.
        await kvCommand(kvUrl, kvToken, ['SADD', NAMES_KEY, cleanPlayer.toLowerCase()]);
        await kvCommand(kvUrl, kvToken, ['LPUSH', SCORES_KEY, JSON.stringify(entry)]);
        await kvCommand(kvUrl, kvToken, ['LTRIM', SCORES_KEY, 0, MAX_SCORES - 1]);

        const rawScores = await kvCommand(kvUrl, kvToken, ['LRANGE', SCORES_KEY, 0, MAX_SCORES - 1]);
        const entries = parseScores(rawScores).slice(0, 50);
        res.status(200).json({ ok: true, entry, entries });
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
