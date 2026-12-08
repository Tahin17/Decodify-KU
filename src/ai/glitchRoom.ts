import { askJson, type AskOptions } from '@/ai/client';
import { registerLevel } from '@/levels/worlds';
import { validateLevel } from '@/utils/validateLevel';
import type {
  AiConnectionStatus,
  GlitchMutator,
  LevelDef,
  RealityLayer,
  SpawnSpec,
  ThemeName,
} from '@/types';

export type GlitchSectorType =
  | 'updraft_climb'
  | 'air_chain'
  | 'sentinel_gap'
  | 'node_vault'
  | 'qblock_run'
  | 'spring_tower'
  | 'cipher_gauntlet';

export interface GlitchBlueprint {
  name: string;
  theme: ThemeName;
  sectors: GlitchSectorType[];
  sentinelSpeed: number;
  nodeLayer: RealityLayer;
  channelName: string;
  mutator?: GlitchMutator;
}

export interface GlitchRoomResult {
  level: LevelDef;
  source: 'live' | 'offline';
}

type AskJsonFn = (
  prompt: string,
  guard: (value: unknown) => value is GlitchBlueprint,
  options?: AskOptions,
) => Promise<GlitchBlueprint | null>;

export const VALID_GLITCH_SECTORS: readonly GlitchSectorType[] = [
  'updraft_climb',
  'air_chain',
  'sentinel_gap',
  'node_vault',
  'qblock_run',
  'spring_tower',
  'cipher_gauntlet',
];

export const VALID_GLITCH_THEMES: readonly ThemeName[] = [
  'meadow',
  'sunset',
  'cipher',
  'overclock',
];

export const VALID_GLITCH_MUTATORS: readonly GlitchMutator[] = [
  'none',
  'low_gravity',
  'coin_rush',
  'turbo_sentinels',
  'speed_bounty',
];

const ROWS = 18;
const START_WIDTH = 12;
const SECTOR_WIDTH = 18;
const EXIT_WIDTH = 14;

const RANDOM_ROOM_NAMES = [
  'Null Pointer Shaft',
  'Bitflip Relay',
  'Stack Underflow',
  'Cache Miss Canyon',
  'Heap Fragment',
  'Race Condition',
  'Deadlock Spire',
  'Checksum Drift',
  'DMA Overflow',
  'Opcode Mirage',
];

const RANDOM_CHANNELS = ['flux', 'kern', 'sync', 'null', 'flip', 'stack', 'pipe', 'byte'];

export const FALLBACK_GLITCH_BLUEPRINTS: readonly GlitchBlueprint[] = [
  {
    name: 'Null Pointer Shaft',
    theme: 'cipher',
    sectors: ['updraft_climb', 'node_vault', 'sentinel_gap'],
    sentinelSpeed: 84,
    nodeLayer: 'source',
    channelName: 'null',
    mutator: 'low_gravity',
  },
  {
    name: 'Bitflip Relay',
    theme: 'overclock',
    sectors: ['air_chain', 'qblock_run', 'node_vault'],
    sentinelSpeed: 92,
    nodeLayer: 'compiled',
    channelName: 'flip',
    mutator: 'coin_rush',
  },
  {
    name: 'Stack Underflow',
    theme: 'sunset',
    sectors: ['spring_tower', 'cipher_gauntlet', 'air_chain'],
    sentinelSpeed: 88,
    nodeLayer: 'source',
    channelName: 'stack',
    mutator: 'turbo_sentinels',
  },
  {
    name: 'Cache Miss Canyon',
    theme: 'meadow',
    sectors: ['qblock_run', 'sentinel_gap', 'spring_tower'],
    sentinelSpeed: 82,
    nodeLayer: 'compiled',
    channelName: 'cache',
    mutator: 'speed_bounty',
  },
];

let fallbackCursor = 0;
let generatedCounter = 0;
let lastOfflineSignature = '';

/** Type guard used by `askJson` to reject malformed or unreachable LLM blueprints. */
export function isValidGlitchBlueprint(value: unknown): value is GlitchBlueprint {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const candidate = value as Partial<GlitchBlueprint>;

  if (typeof candidate.name !== 'string' || candidate.name.trim().length < 2) return false;
  if (!VALID_GLITCH_THEMES.includes(candidate.theme as ThemeName)) return false;
  if (
    !Array.isArray(candidate.sectors) ||
    candidate.sectors.length !== 3 ||
    !candidate.sectors.every((s) => VALID_GLITCH_SECTORS.includes(s as GlitchSectorType))
  ) {
    return false;
  }
  if (
    typeof candidate.sentinelSpeed !== 'number' ||
    !Number.isFinite(candidate.sentinelSpeed) ||
    candidate.sentinelSpeed < 60 ||
    candidate.sentinelSpeed > 130
  ) {
    return false;
  }
  if (candidate.nodeLayer !== 'source' && candidate.nodeLayer !== 'compiled') return false;
  if (typeof candidate.channelName !== 'string' || candidate.channelName.trim().length === 0) {
    return false;
  }
  if (
    candidate.mutator !== undefined &&
    !VALID_GLITCH_MUTATORS.includes(candidate.mutator as GlitchMutator)
  ) {
    return false;
  }

  return true;
}

function emptyRows(): string[][] {
  return Array.from({ length: ROWS }, () => [] as string[]);
}

function appendTileBlock(target: string[][], block: string[]): void {
  for (let y = 0; y < ROWS; y++) {
    target[y].push(...(block[y] ?? '').split(''));
  }
}

function buildSolidFloorRows(width: number, fromRow: number): string[] {
  const rows: string[] = [];
  for (let y = 0; y < ROWS; y++) {
    rows.push((y >= fromRow ? '#' : '.').repeat(width));
  }
  return rows;
}

function buildPitWithEdgesRows(): string[] {
  const rows: string[] = [];
  for (let y = 0; y < ROWS; y++) {
    if (y >= 12 && y <= 15) {
      rows.push('###............###');
    } else if (y === 16) {
      rows.push('###^^^^^^^^^^^^###');
    } else if (y === 17) {
      rows.push('#'.repeat(SECTOR_WIDTH));
    } else {
      rows.push('.'.repeat(SECTOR_WIDTH));
    }
  }
  return rows;
}

function buildUpdraftSector(offsetX: number): { rows: string[]; objects: SpawnSpec[] } {
  const rows: string[] = [];
  for (let y = 0; y < ROWS; y++) {
    if (y >= 9 && y <= 11) {
      rows.push('.......####.......');
    } else if (y >= 12 && y <= 15) {
      rows.push('###....####....###');
    } else if (y === 16) {
      rows.push('###^^^^####^^^^###');
    } else if (y === 17) {
      rows.push('#'.repeat(SECTOR_WIDTH));
    } else {
      rows.push('.'.repeat(SECTOR_WIDTH));
    }
  }

  const objects: SpawnSpec[] = [
    { type: 'cipher.bridge', x: offsetX + 5, y: 12, w: 3, streamH: 6, solidIn: 'compiled' },
    { type: 'coin', x: offsetX + 5, y: 9 },
    { type: 'coin', x: offsetX + 8, y: 8 },
    { type: 'coin', x: offsetX + 9, y: 8 },
    { type: 'cipher.bridge', x: offsetX + 13, y: 11, w: 3, streamH: 5, solidIn: 'source' },
  ];

  return { rows, objects };
}

function buildAirChainSector(offsetX: number): { rows: string[]; objects: SpawnSpec[] } {
  const objects: SpawnSpec[] = [
    { type: 'cipher.bridge', x: offsetX + 5, y: 12, w: 3, streamH: 5, solidIn: 'compiled' },
    { type: 'coin', x: offsetX + 5, y: 10 },
    { type: 'cipher.bridge', x: offsetX + 9, y: 10, w: 3, streamH: 5, solidIn: 'source' },
    { type: 'coin', x: offsetX + 9, y: 8 },
    { type: 'cipher.bridge', x: offsetX + 13, y: 12, w: 3, streamH: 5, solidIn: 'compiled' },
    { type: 'coin', x: offsetX + 13, y: 10 },
  ];
  return { rows: buildPitWithEdgesRows(), objects };
}

function buildSentinelSector(
  offsetX: number,
  speed: number,
): { rows: string[]; objects: SpawnSpec[] } {
  const objects: SpawnSpec[] = [
    {
      type: 'enemy.sentinel',
      x: offsetX + 5,
      y: 12,
      dx: 8,
      dy: 0,
      speed,
      safeIn: 'source',
    },
    { type: 'coin', x: offsetX + 7, y: 10 },
    { type: 'coin', x: offsetX + 9, y: 10 },
    { type: 'coin', x: offsetX + 11, y: 10 },
  ];
  return { rows: buildPitWithEdgesRows(), objects };
}

function buildNodeVaultSector(
  offsetX: number,
  channel: string,
  nodeLayer: RealityLayer,
): { rows: string[]; objects: SpawnSpec[] } {
  const rows: string[] = [];
  for (let y = 0; y < ROWS; y++) {
    if (y === 8) {
      rows.push('........===.......');
    } else if (y >= 12) {
      rows.push('#'.repeat(SECTOR_WIDTH));
    } else {
      rows.push('.'.repeat(SECTOR_WIDTH));
    }
  }

  const objects: SpawnSpec[] = [
    { type: 'cipher.bridge', x: offsetX + 9, y: 11, w: 3, streamH: 5, solidIn: 'compiled' },
    { type: 'cipher.node', x: offsetX + 9, y: 7, channel, requireLayer: nodeLayer },
    { type: 'coin', x: offsetX + 8, y: 7 },
    { type: 'coin', x: offsetX + 10, y: 7 },
    { type: 'enemy.walker', x: offsetX + 12, y: 11 },
    { type: 'enemy.spiny', x: offsetX + 15, y: 11 },
  ];
  return { rows, objects };
}

function buildQBlockRunSector(offsetX: number): { rows: string[]; objects: SpawnSpec[] } {
  const rows = buildSolidFloorRows(SECTOR_WIDTH, 12);
  const objects: SpawnSpec[] = [
    { type: 'cipher.qblock', x: offsetX + 5, y: 8, reward: 'coins3' },
    { type: 'cipher.qblock', x: offsetX + 12, y: 8, reward: 'bonus100' },
    { type: 'coin', x: offsetX + 5, y: 7 },
    { type: 'coin', x: offsetX + 9, y: 10 },
    { type: 'coin', x: offsetX + 12, y: 7 },
    { type: 'enemy.walker', x: offsetX + 7, y: 11 },
    { type: 'enemy.shell', x: offsetX + 11, y: 11 },
  ];
  return { rows, objects };
}

function buildSpringTowerSector(offsetX: number): { rows: string[]; objects: SpawnSpec[] } {
  const rows: string[] = [];
  for (let y = 0; y < ROWS; y++) {
    if (y === 9 || y === 10) {
      rows.push('.......####.......');
    } else if (y === 11) {
      rows.push('..S....####.......');
    } else if (y >= 12 && y <= 15) {
      rows.push('####...####..#####');
    } else if (y === 16) {
      rows.push('####^^^####^^#####');
    } else if (y === 17) {
      rows.push('#'.repeat(SECTOR_WIDTH));
    } else {
      rows.push('.'.repeat(SECTOR_WIDTH));
    }
  }

  const objects: SpawnSpec[] = [
    { type: 'coin', x: offsetX + 5, y: 7 },
    { type: 'coin', x: offsetX + 8, y: 7 },
    { type: 'coin', x: offsetX + 11, y: 7 },
    { type: 'cipher.bridge', x: offsetX + 12, y: 11, w: 3, streamH: 5, solidIn: 'source' },
  ];
  return { rows, objects };
}

function buildCipherGauntletSector(
  offsetX: number,
  speed: number,
): { rows: string[]; objects: SpawnSpec[] } {
  const rows: string[] = [];
  for (let y = 0; y < ROWS; y++) {
    if (y >= 12 && y <= 15) {
      rows.push('###....####...####');
    } else if (y === 16) {
      rows.push('###^^^^####^^^####');
    } else if (y === 17) {
      rows.push('#'.repeat(SECTOR_WIDTH));
    } else {
      rows.push('.'.repeat(SECTOR_WIDTH));
    }
  }

  const objects: SpawnSpec[] = [
    { type: 'cipher.bridge', x: offsetX + 5, y: 12, w: 3, streamH: 5, solidIn: 'compiled' },
    { type: 'cipher.qblock', x: offsetX + 9, y: 8 },
    { type: 'enemy.hopper', x: offsetX + 9, y: 11 },
    {
      type: 'enemy.sentinel',
      x: offsetX + 11,
      y: 12,
      dx: 2,
      dy: 0,
      speed,
      safeIn: 'source',
    },
    { type: 'coin', x: offsetX + 5, y: 10 },
    { type: 'coin', x: offsetX + 12, y: 10 },
  ];
  return { rows, objects };
}

function buildExitRows(): string[] {
  const rows: string[] = [];
  for (let y = 0; y < ROWS; y++) {
    if (y <= 6) {
      rows.push('....##########');
    } else if (y >= 12) {
      rows.push('#'.repeat(EXIT_WIDTH));
    } else {
      rows.push('.'.repeat(EXIT_WIDTH));
    }
  }
  return rows;
}

/**
 * Compiles a structured `GlitchBlueprint` deterministically into a validated
 * `LevelDef` where every sector boundary and jump is guaranteed reachable.
 */
export function compileGlitchBlueprint(
  blueprint: GlitchBlueprint,
  id = 'glitch-room',
  source: 'live' | 'offline' = 'offline',
): LevelDef {
  const cleanName = blueprint.name.trim().slice(0, 28) || 'Glitch Room';
  const channel =
    blueprint.channelName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .slice(0, 10) || 'glitch';
  const clampedSpeed = Math.min(120, Math.max(70, Math.round(blueprint.sentinelSpeed)));

  const grid = emptyRows();
  const objects: SpawnSpec[] = [];

  appendTileBlock(grid, buildSolidFloorRows(START_WIDTH, 12));
  objects.push(
    {
      type: 'npc.keeper',
      x: 5,
      y: 11,
      name: 'Kernel',
      lines: [
        `Glitch Room [${cleanName}] (${source.toUpperCase()}).`,
        `Patch [${channel.toUpperCase()}] nodes to open the exit gate!`,
        'Press E or Shift to shift reality layers.',
      ],
    },
    { type: 'coin', x: 8, y: 11 },
    { type: 'coin', x: 9, y: 11 },
  );

  let offsetX = START_WIDTH;
  let hasNode = false;
  const mutator: GlitchMutator = blueprint.mutator ?? 'none';

  for (const sector of blueprint.sectors) {
    if (sector === 'updraft_climb') {
      const built = buildUpdraftSector(offsetX);
      appendTileBlock(grid, built.rows);
      objects.push(...built.objects);
    } else if (sector === 'air_chain') {
      const built = buildAirChainSector(offsetX);
      appendTileBlock(grid, built.rows);
      objects.push(...built.objects);
    } else if (sector === 'sentinel_gap') {
      const built = buildSentinelSector(offsetX, clampedSpeed);
      appendTileBlock(grid, built.rows);
      objects.push(...built.objects);
    } else if (sector === 'qblock_run') {
      const built = buildQBlockRunSector(offsetX);
      appendTileBlock(grid, built.rows);
      objects.push(...built.objects);
    } else if (sector === 'spring_tower') {
      const built = buildSpringTowerSector(offsetX);
      appendTileBlock(grid, built.rows);
      objects.push(...built.objects);
    } else if (sector === 'cipher_gauntlet') {
      const built = buildCipherGauntletSector(offsetX, clampedSpeed);
      appendTileBlock(grid, built.rows);
      objects.push(...built.objects);
    } else {
      const built = buildNodeVaultSector(offsetX, channel, blueprint.nodeLayer);
      appendTileBlock(grid, built.rows);
      objects.push(...built.objects);
      hasNode = true;
    }
    offsetX += SECTOR_WIDTH;
  }

  appendTileBlock(grid, buildExitRows());
  if (!hasNode) {
    objects.push({
      type: 'cipher.node',
      x: offsetX + 2,
      y: 11,
      channel,
      requireLayer: blueprint.nodeLayer,
    });
  }
  objects.push(
    { type: 'cipher.gate', x: offsetX + 6, y: 9, h: 6, channel },
    { type: 'coin', x: offsetX + 8, y: 11 },
    { type: 'goal', x: offsetX + 11, y: 11 },
  );

  return {
    id,
    world: 1,
    name: `Glitch: ${cleanName}`,
    theme: blueprint.theme,
    mutator,
    playerStart: { x: 2, y: 11 },
    legend: {
      '#': 'solid',
      '=': 'oneway',
      '^': 'spike',
      S: 'spring',
    },
    hint: `Bonus Glitch Room (${source.toUpperCase()}): Patch [${channel.toUpperCase()}] and reach the flag!`,
    map: grid.map((row) => row.join('')),
    objects,
  };
}

function blueprintSignature(bp: GlitchBlueprint): string {
  return `${bp.theme}|${bp.mutator ?? 'none'}|${bp.sectors.join(',')}`;
}

export function nextFallbackBlueprint(rng: () => number = Math.random): GlitchBlueprint {
  // Shuffle 3 distinct sectors + theme + mutator so consecutive Glitch Rooms never feel identical.
  for (let attempt = 0; attempt < 8; attempt++) {
    const pool = [...VALID_GLITCH_SECTORS];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const sectors = pool.slice(0, 3);
    const theme = VALID_GLITCH_THEMES[Math.floor(rng() * VALID_GLITCH_THEMES.length)];
    const mutator = VALID_GLITCH_MUTATORS[Math.floor(rng() * VALID_GLITCH_MUTATORS.length)];
    const name = RANDOM_ROOM_NAMES[Math.floor(rng() * RANDOM_ROOM_NAMES.length)];
    const channelName = RANDOM_CHANNELS[Math.floor(rng() * RANDOM_CHANNELS.length)];
    const candidate: GlitchBlueprint = {
      name,
      theme,
      sectors,
      sentinelSpeed: 76 + Math.floor(rng() * 34),
      nodeLayer: rng() < 0.5 ? 'source' : 'compiled',
      channelName,
      mutator,
    };
    const sig = blueprintSignature(candidate);
    if (sig !== lastOfflineSignature) {
      lastOfflineSignature = sig;
      fallbackCursor += 1;
      return candidate;
    }
  }

  const bp = FALLBACK_GLITCH_BLUEPRINTS[fallbackCursor % FALLBACK_GLITCH_BLUEPRINTS.length];
  fallbackCursor += 1;
  lastOfflineSignature = blueprintSignature(bp);
  return bp;
}

/**
 * Demo B: Generates a constrained, guaranteed-solvable Glitch Room via `askJson`,
 * validates it with `validateLevel()`, registers it via `registerLevel()`, and
 * falls back seamlessly to verified local blueprints when offline or invalid.
 */
export async function generateGlitchRoom(
  options: {
    knownStatus?: AiConnectionStatus;
    timeoutMs?: number;
    askJsonFn?: AskJsonFn;
    onStatus?: (status: AiConnectionStatus) => void;
    register?: boolean;
  } = {},
): Promise<GlitchRoomResult> {
  generatedCounter += 1;
  const levelId = `ai-glitch-${generatedCounter}`;

  const finishOffline = (): GlitchRoomResult => {
    options.onStatus?.('offline');
    const level = compileGlitchBlueprint(nextFallbackBlueprint(), levelId, 'offline');
    if (options.register !== false) registerLevel(level);
    return { level, source: 'offline' };
  };

  if (options.knownStatus === 'offline') {
    return finishOffline();
  }

  const prompt = [
    'Design a bonus Decodify platformer Glitch Room blueprint.',
    'Return one JSON object matching this exact schema:',
    '{',
    '  "name": string (2-24 chars, creative tech/glitch title),',
    '  "theme": "meadow" | "sunset" | "cipher" | "overclock",',
    '  "sectors": array of exactly 3 items from ["updraft_climb", "air_chain", "sentinel_gap", "node_vault", "qblock_run", "spring_tower", "cipher_gauntlet"],',
    '  "sentinelSpeed": number (70 to 115),',
    '  "nodeLayer": "source" | "compiled",',
    '  "channelName": string (short alphanumeric word, e.g. "flux", "kern", "sync"),',
    '  "mutator": "none" | "low_gravity" | "coin_rush" | "turbo_sentinels" | "speed_bounty"',
    '}',
  ].join('\n');

  const askJsonFn = options.askJsonFn ?? askJson;
  const timeoutMs = options.timeoutMs ?? 3000;
  let timer: ReturnType<typeof setTimeout> | undefined;

  try {
    const blueprint = await Promise.race<GlitchBlueprint | null>([
      askJsonFn(prompt, isValidGlitchBlueprint, {
        system: 'You design compact, fair platformer puzzle rooms. Return JSON only.',
        temperature: 0.8,
      }),
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), timeoutMs);
      }),
    ]);

    if (blueprint) {
      const candidate = compileGlitchBlueprint(blueprint, levelId, 'live');
      if (validateLevel(candidate, levelId).errors.length === 0) {
        options.onStatus?.('live');
        if (options.register !== false) registerLevel(candidate);
        return { level: candidate, source: 'live' };
      }
    }
  } catch {
    // Fall through cleanly to deterministic fallback room.
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }

  return finishOffline();
}
