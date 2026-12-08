import type { StorageLike } from '@/systems/SaveManager';
import type { GlitchMutator, MedalRank } from '@/types';

export interface LeaderboardEntry {
  id: string;
  player: string;
  levelId: string;
  levelName: string;
  score: number;
  timeMs: number;
  medal: MedalRank;
  mutator?: GlitchMutator;
  /** True when the run was played with Assist Mode on (shown as [ASSIST]). */
  assist?: boolean;
  createdAt: string;
}

export interface ClaimNameResult {
  ok: boolean;
  name?: string;
  error?: string;
  source?: 'live' | 'offline';
}

export interface RemoteSyncResult {
  entries: LeaderboardEntry[];
  source: 'live' | 'offline';
}

const LEADERBOARD_KEY = 'decodify.leaderboard.v1';
const TAG_KEY = 'decodify.player_tag.v1';
const HAS_TAG_KEY = 'decodify.has_tag.v1';
/** Per-device secret proving ownership of the claimed name on the global board. */
const OWNER_TOKEN_KEY = 'decodify.name_token.v1';
const NAMES_KEY = 'decodify.names.v1';
const MAX_ENTRIES = 50;
const API_TIMEOUT_MS = 2500;

function detectStorage(): StorageLike | null {
  try {
    if (typeof window === 'undefined' || typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
}

export function sanitizePlayerTag(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 12);
}

function sortEntries(entries: LeaderboardEntry[]): LeaderboardEntry[] {
  return [...entries].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.timeMs - b.timeMs;
  });
}

/** True when `a` is a better run than `b` (higher score, then faster time). */
function isBetter(a: LeaderboardEntry, b: LeaderboardEntry): boolean {
  return a.score > b.score || (a.score === b.score && a.timeMs < b.timeMs);
}

/** Keeps one row per player per stage: that player's best run on it. */
function dedupeAndSort(entries: LeaderboardEntry[]): LeaderboardEntry[] {
  const best = new Map<string, LeaderboardEntry>();
  for (const e of entries) {
    const key = `${e.player.toLowerCase()}|${e.levelId}`;
    const current = best.get(key);
    if (!current || isBetter(e, current)) best.set(key, e);
  }
  return sortEntries([...best.values()]).slice(0, MAX_ENTRIES);
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = API_TIMEOUT_MS,
): Promise<Response | null> {
  if (typeof fetch !== 'function') return null;
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const response = await Promise.race<Response | null>([
      fetch(url, { ...init, signal: controller?.signal }).catch(() => null),
      new Promise<null>((resolve) => {
        timer = setTimeout(() => {
          controller?.abort();
          resolve(null);
        }, timeoutMs);
      }),
    ]);
    return response;
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

/**
 * Global Vercel KV + local `localStorage` fallback leaderboard manager.
 * Enforces case-insensitive player name uniqueness online and offline with zero
 * gameplay blocking and zero static JSON score seeds.
 */
export class LeaderboardManager {
  private userEntries: LeaderboardEntry[] = [];
  private globalEntries: LeaderboardEntry[] = [];
  private claimedNames = new Set<string>();
  private tag = 'DECODER';
  private tagSet = false;
  private lastSource: 'live' | 'offline' = 'offline';
  private ownerToken: string | undefined;

  constructor(private storage: StorageLike | null = detectStorage()) {
    this.load();
  }

  private load(): void {
    if (!this.storage) return;
    try {
      const savedHasTag = this.storage.getItem(HAS_TAG_KEY);
      const savedTag = this.storage.getItem(TAG_KEY);
      if (savedTag) {
        const clean = sanitizePlayerTag(savedTag);
        if (clean.length >= 2) this.tag = clean;
      }
      this.tagSet = savedHasTag === '1';
      this.ownerToken = this.storage.getItem(OWNER_TOKEN_KEY) ?? undefined;

      const rawNames = this.storage.getItem(NAMES_KEY);
      if (rawNames) {
        const parsedNames = JSON.parse(rawNames) as unknown;
        if (Array.isArray(parsedNames)) {
          for (const item of parsedNames) {
            if (typeof item === 'string' && item.trim().length > 0) {
              this.claimedNames.add(item.trim().toLowerCase());
            }
          }
        }
      }

      const raw = this.storage.getItem(LEADERBOARD_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        this.userEntries = parsed.filter(
          (entry): entry is LeaderboardEntry =>
            typeof entry === 'object' &&
            entry !== null &&
            typeof (entry as LeaderboardEntry).id === 'string' &&
            typeof (entry as LeaderboardEntry).score === 'number',
        );
        for (const e of this.userEntries) {
          this.claimedNames.add(e.player.toLowerCase());
        }
      }
    } catch {
      this.userEntries = [];
    }
  }

  private persistLocal(): void {
    if (!this.storage) return;
    try {
      this.storage.setItem(LEADERBOARD_KEY, JSON.stringify(this.userEntries));
      this.storage.setItem(NAMES_KEY, JSON.stringify([...this.claimedNames]));
    } catch {
      // ignore quota/private mode errors
    }
  }

  private persistTag(): void {
    if (!this.storage) return;
    try {
      this.storage.setItem(TAG_KEY, this.tag);
      this.storage.setItem(HAS_TAG_KEY, this.tagSet ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  }

  private saveOwnerToken(token: string): void {
    this.ownerToken = token;
    if (!this.storage) return;
    try {
      this.storage.setItem(OWNER_TOKEN_KEY, token);
    } catch {
      // ignore storage errors
    }
  }

  get playerTag(): string {
    return this.tag;
  }

  get hasSetTag(): boolean {
    return this.tagSet;
  }

  get syncSource(): 'live' | 'offline' {
    return this.lastSource;
  }

  /** Checks whether a candidate name conflicts case-insensitively with another taken name. */
  isNameTakenLocally(candidate: string): boolean {
    const clean = sanitizePlayerTag(candidate);
    if (clean.length < 2) return false;
    const lower = clean.toLowerCase();
    const currentOwn = this.tagSet ? this.tag.toLowerCase() : '';
    if (currentOwn && lower === currentOwn) return false;
    return this.claimedNames.has(lower);
  }

  /** Assigns a unique default handle non-destructively (e.g. DECODER, DECODER2) for quick Play flow. */
  ensureDefaultTag(): string {
    if (this.tagSet) return this.tag;
    let candidate = 'DECODER';
    let suffix = 2;
    while (this.claimedNames.has(candidate.toLowerCase())) {
      candidate = `DECODER${suffix}`;
      suffix += 1;
    }
    this.tag = candidate;
    this.tagSet = true;
    this.claimedNames.add(candidate.toLowerCase());
    this.persistTag();
    this.persistLocal();
    return candidate;
  }

  /** Resets first-time tag prompt state (e.g., on Title `R`x2 save wipe). */
  resetTagState(): void {
    this.tag = 'DECODER';
    this.tagSet = false;
    if (this.storage) {
      try {
        this.storage.removeItem(TAG_KEY);
        this.storage.removeItem(HAS_TAG_KEY);
      } catch {
        // ignore storage errors
      }
    }
  }

  /**
   * Claims a unique player tag (2-12 alphanumeric/`_`/`-` chars, case-insensitive).
   * Validates online via `/api/leaderboard` when connected to Vercel KV, or via `localStorage` offline.
   */
  async claimUniqueName(rawName: string): Promise<ClaimNameResult> {
    const clean = sanitizePlayerTag(rawName);
    if (clean.length < 2) {
      return {
        ok: false,
        error: 'Use 2-12 letters, numbers, _ or -.',
      };
    }

    if (this.isNameTakenLocally(clean)) {
      return {
        ok: false,
        error: 'Name already taken — choose a unique name!',
        source: 'offline',
      };
    }

    const previousName = this.tagSet ? this.tag : undefined;
    const res = await fetchWithTimeout('/api/leaderboard', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'claim_name',
        name: clean,
        previousName,
        token: this.ownerToken,
      }),
    });

    if (res) {
      if (res.status === 409) {
        this.lastSource = 'live';
        this.claimedNames.add(clean.toLowerCase());
        this.persistLocal();
        return {
          ok: false,
          error: 'Name already taken — choose a unique name!',
          source: 'live',
        };
      }
      if (res.ok) {
        try {
          const payload = (await res.json()) as {
            offline?: boolean;
            ok?: boolean;
            error?: string;
            name?: string;
            token?: string;
          };
          if (payload.ok && payload.name && !payload.offline) {
            this.lastSource = 'live';
            if (typeof payload.token === 'string') this.saveOwnerToken(payload.token);
            if (previousName) this.claimedNames.delete(previousName.toLowerCase());
            this.tag = payload.name;
            this.tagSet = true;
            this.claimedNames.add(this.tag.toLowerCase());
            this.persistTag();
            this.persistLocal();
            return { ok: true, name: this.tag, source: 'live' };
          }
        } catch {
          // fall through to offline local claim
        }
      }
    }

    this.lastSource = 'offline';
    if (previousName) this.claimedNames.delete(previousName.toLowerCase());
    this.tag = clean;
    this.tagSet = true;
    this.claimedNames.add(clean.toLowerCase());
    this.persistTag();
    this.persistLocal();
    return { ok: true, name: clean, source: 'offline' };
  }

  /** Syncs global entries + claimed names asynchronously from `/api/leaderboard` with offline fallback. */
  async syncRemote(levelFilter?: string): Promise<RemoteSyncResult> {
    const query =
      levelFilter && levelFilter !== 'ALL'
        ? `?stage=${encodeURIComponent(levelFilter)}`
        : '';
    const res = await fetchWithTimeout(`/api/leaderboard${query}`, { method: 'GET' });
    if (res && res.ok) {
      try {
        const data = (await res.json()) as {
          offline?: boolean;
          entries?: LeaderboardEntry[];
          names?: string[];
        };
        if (Array.isArray(data.names)) {
          for (const n of data.names) {
            if (typeof n === 'string' && n.trim().length > 0) {
              this.claimedNames.add(n.trim().toLowerCase());
            }
          }
          this.persistLocal();
        }
        if (!data.offline && Array.isArray(data.entries)) {
          this.lastSource = 'live';
          if (!levelFilter || levelFilter === 'ALL') {
            this.globalEntries = dedupeAndSort(data.entries);
          } else {
            this.globalEntries = dedupeAndSort([...this.globalEntries, ...data.entries]);
          }
          return {
            entries: this.getEntries(levelFilter),
            source: 'live',
          };
        }
      } catch {
        // fall through cleanly to local fallback
      }
    }

    this.lastSource = 'offline';
    return {
      entries: this.getEntries(levelFilter),
      source: 'offline',
    };
  }

  /** Returns merged remote + local entries sorted by score desc, time asc. */
  getEntries(levelFilter?: string): LeaderboardEntry[] {
    const merged = dedupeAndSort([...this.globalEntries, ...this.userEntries]);
    if (!levelFilter || levelFilter === 'ALL') return merged;
    if (levelFilter === 'GLITCH') {
      return merged.filter((e) => e.levelId.startsWith('ai-glitch-'));
    }
    return merged.filter((e) => e.levelId === levelFilter);
  }

  /**
   * Records a completed run locally right away (non-blocking) and posts asynchronously
   * to `/api/leaderboard` for Vercel KV global persistence.
   */
  recordScore(input: {
    levelId: string;
    levelName: string;
    score: number;
    timeMs: number;
    medal: MedalRank;
    mutator?: GlitchMutator;
    player?: string;
    assist?: boolean;
  }): { entry: LeaderboardEntry; rank: number } {
    const activePlayer = sanitizePlayerTag(input.player ?? this.tag) || 'DECODER';
    const entry: LeaderboardEntry = {
      id: `run-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      player: activePlayer,
      levelId: input.levelId,
      levelName: input.levelName,
      score: Math.max(0, Math.round(input.score)),
      timeMs: Math.max(0, Math.round(input.timeMs)),
      medal: input.medal,
      mutator: input.mutator ?? 'none',
      assist: input.assist === true,
      createdAt: new Date().toISOString(),
    };

    this.claimedNames.add(activePlayer.toLowerCase());
    this.userEntries = dedupeAndSort([...this.userEntries, entry]);
    this.persistLocal();

    void this.submitScoreRemote(entry);

    const all = this.getEntries('ALL');
    // If this run did not beat the player's record, rank the record it is grouped under.
    const rowIndex = all.findIndex(
      (item) =>
        item.player.toLowerCase() === entry.player.toLowerCase() && item.levelId === entry.levelId,
    );
    const rank = Math.max(1, rowIndex + 1);
    return { entry, rank };
  }

  private async submitScoreRemote(entry: LeaderboardEntry): Promise<void> {
    const res = await fetchWithTimeout('/api/leaderboard', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'submit_score', entry, token: this.ownerToken }),
    });
    if (!res || !res.ok) return;
    try {
      const data = (await res.json()) as { offline?: boolean; entries?: LeaderboardEntry[] };
      if (!data.offline && Array.isArray(data.entries)) {
        this.lastSource = 'live';
        this.globalEntries = dedupeAndSort(data.entries);
      }
    } catch {
      // ignore offline/parse fallback
    }
  }

  clearUserEntries(): void {
    this.userEntries = [];
    this.globalEntries = [];
    this.claimedNames.clear();
    if (this.storage) {
      try {
        this.storage.removeItem(LEADERBOARD_KEY);
        this.storage.removeItem(NAMES_KEY);
      } catch {
        // ignore storage errors
      }
    }
  }
}

export const leaderboard = new LeaderboardManager();
