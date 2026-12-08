/**
 * Shared, framework-free types.
 *
 * Everything here is data only. Nothing in this file imports Phaser, which is
 * why the level validator and the unit tests can use it in plain Node.
 */

/** The two reality layers toggled by Decoder Pulse. */
export type RealityLayer = 'compiled' | 'source';

/** Speedrun completion rank. */
export type MedalRank = 'S' | 'A' | 'B';

/** Gameplay mutators applied to Glitch Rooms. */
export type GlitchMutator =
  | 'none'
  | 'low_gravity'
  | 'coin_rush'
  | 'turbo_sentinels'
  | 'speed_bounty';

/** Tracked hazard/enemy cause for tactical AI hints. */
export type DeathCause = 'none' | 'pit' | 'spikes' | 'walker' | 'sentinel' | 'spiny';

/** Unified post-stage score breakdown shown on ResultScene. */
export interface ScoreBreakdown {
  enemyScore: number;
  coinBonus: number;
  perfectCoinsBonus: number;
  speedBonus: number;
  noDeathBonus: number;
  flagBonus: number;
  mutatorBonus: number;
  total: number;
}

/** Live/offline state for the optional AI track. */
export type AiConnectionStatus = 'checking' | 'live' | 'offline';

/** The kinds of tile the level loader understands. */
export type TileKind = 'solid' | 'oneway' | 'spike' | 'spring';

/** A point in **tile** units (fractional values are allowed). */
export interface TilePoint {
  x: number;
  y: number;
}

/**
 * One thing to place in a level. `type` is looked up in the entity registry,
 * so participants add new object types without touching the loader.
 */
export interface SpawnSpec {
  type: string;
  x: number;
  y: number;
  [key: string]: unknown;
}

/**
 * A level is plain JSON: a rectangular ASCII map plus a list of objects.
 * See docs/LEVEL_FORMAT.md for a guided tour.
 */
export interface LevelDef {
  id: string;
  world: number;
  name: string;
  /** Visual theme. Defaults to `meadow`. */
  theme?: ThemeName;
  /** Optional override; defaults to GAME.TILE_SIZE (32). */
  tileSize?: number;
  /** Where the player appears, in tile units. */
  playerStart: TilePoint;
  /** Maps single characters in `map` to a tile kind. Unlisted chars are empty. */
  legend: Record<string, TileKind>;
  /** Equal-length rows of characters. */
  map: string[];
  /** Enemies, coins, NPCs, the goal, platforms… */
  objects?: SpawnSpec[];
  /** Short line shown when the level starts. */
  hint?: string;
  /** Optional Glitch Room mutator. */
  mutator?: GlitchMutator;
}

export type ThemeName = 'meadow' | 'cave' | 'dusk' | 'cipher' | 'overclock' | 'sunset';

/** Theme colours + which tile textures to draw. */
export interface Theme {
  sky: number;
  hillFar: number;
  hillNear: number;
  cloud: number;
  accent: number;
}

/** Time-bonus award tier triggered at the goal flag and mirrored on ResultScene. */
export interface TimeBonusAward {
  tier: MedalRank;
  points: number;
  elapsedMs: number;
  targetMs: number;
  bannerText: string;
}

/** Payloads for the global event bus. Add your own events here. */
export interface GameEvents {
  'coins:changed': { coins: number };
  'lives:changed': { lives: number };
  'score:changed': { score: number };
  'level:started': {
    levelId: string;
    name: string;
    hint?: string;
    lives: number;
    coins: number;
    score: number;
  };
  'level:complete': { levelId: string; coins: number; score: number; lives: number };
  'game:over': { levelId: string; coins: number; score: number };
  'decoder:changed': { layer: RealityLayer; swaps: number; blocked?: boolean };
  'channel:unlocked': { channel: string };
  'ai:status': { status: AiConnectionStatus };
  'audio:muted': { muted: boolean };
  'assist:changed': { enabled: boolean };
  'mutator:changed': { mutator: GlitchMutator; label: string };
  'timebonus:awarded': TimeBonusAward;
  'timer:tick': { elapsedMs: number };
  toast: { text: string };
  'tuning:changed': { key: string; value: number };
}

/** Result handed to the ResultScene. */
export interface RunResult {
  outcome: 'complete' | 'gameover';
  levelId: string;
  coins: number;
  bankedCoins?: number;
  score: number;
  lives: number;
  elapsedMs?: number;
  deaths?: number;
  medal?: MedalRank;
  timeBonus?: TimeBonusAward;
  breakdown?: ScoreBreakdown;
  mutator?: GlitchMutator;
  perfectCoins?: boolean;
}
