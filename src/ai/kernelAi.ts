import { ask, askLines, type AskOptions } from '@/ai/client';
import type { AiConnectionStatus, RealityLayer } from '@/types';

export interface RunTelemetry {
  levelId: string;
  levelName: string;
  deaths: number;
  swaps: number;
  coins: number;
  elapsedMs: number;
  playerTileX: number;
  playerTileY: number;
  layer: RealityLayer;
}

export interface KernelDialogueResult {
  lines: string[];
  source: 'live' | 'offline';
}

export interface AdaptiveHintResult {
  text: string;
  source: 'live' | 'offline';
}

type AskLinesFn = (prompt: string, options?: AskOptions) => Promise<string[] | null>;
type AskFn = (prompt: string, options?: AskOptions) => Promise<string | null>;

interface SectorHintRule {
  maxTileX: number;
  hint: string;
}

const SECTOR_HINTS: Record<string, SectorHintRule[]> = {
  '1-1': [
    { maxTileX: 22, hint: 'Use A/D or arrows to move and Space/W to jump across small gaps.' },
    { maxTileX: 999, hint: 'Stomp purple Walkers from above to bounce higher toward coins and the goal.' },
  ],
  '1-2': [
    { maxTileX: 30, hint: 'Ride the moving platform carefully across the first pit.' },
    { maxTileX: 999, hint: 'Bounce on the red spring, avoid floor spikes, and reach the flag on the right.' },
  ],
  '1-3': [
    { maxTileX: 20, hint: 'Stand on the Phase Bridge and press E or Shift to ride its cyan updraft up.' },
    { maxTileX: 40, hint: 'Mid-air pulse! Swap layers mid-jump so the second Phase Bridge turns solid.' },
    { maxTileX: 58, hint: 'Pulse to SOURCE (E/Shift) to flip the crimson Sentinel into a safe rideable lift.' },
    { maxTileX: 999, hint: 'Take the updraft up to the [SRC] Logic Node while in SOURCE mode to open the gate.' },
  ],
  '1-4': [
    { maxTileX: 28, hint: 'Chain E/Shift mid-air between alternating Compiled and Source Phase Bridges.' },
    { maxTileX: 50, hint: 'Patch the [SRC] upper Logic Node first before attempting the laser gate crossing.' },
    { maxTileX: 74, hint: 'Switch to SOURCE to ride the Sentinel over spikes, then pulse mid-jump onto the bridge.' },
    { maxTileX: 999, hint: 'Patch the second node inside the vault, then clear the final Sentinel gap to the flag.' },
  ],
  '1-5': [
    { maxTileX: 30, hint: 'Sector 1/3: Ride the Phase updraft to reach the first [SRC:KERNEL] node above.' },
    { maxTileX: 60, hint: 'Sector 2/3: Swap layers mid-air across the twin Sentinels to patch node 2.' },
    { maxTileX: 88, hint: 'Sector 3/3: Climb the staggered updraft shaft in SOURCE mode for the 3rd node.' },
    { maxTileX: 999, hint: 'All 3 Kernel nodes unlock the exit gate—stay calm on the final Sentinel glide!' },
  ],
};

/** Builds a concise telemetry-grounded prompt for Demo A (`Kernel` NPC). */
export function buildKernelNpcPrompt(t: RunTelemetry): string {
  const sec = Math.round(t.elapsedMs / 1000);
  return [
    `Stage: "${t.levelName}" (${t.levelId}).`,
    `Telemetry: ${t.deaths} deaths, ${t.swaps} Decoder Pulse swaps, ${t.coins} coins, ${sec}s elapsed, current layer=${t.layer}.`,
    'Write 3 crisp dialogue lines (max 11 words each) as Kernel, a witty game-debugger NPC in Decodify.',
    'React directly to their deaths or swap pace and remind them E/Shift shifts reality.',
    'Plain text only, one line per sentence, no numbering or quotes.',
  ].join('\n');
}

/** Deterministic telemetry-aware fallback lines when offline or timed out. */
export function getFallbackKernelLines(t: RunTelemetry): string[] {
  const sec = Math.round(t.elapsedMs / 1000);

  if (t.deaths >= 3) {
    return [
      `Kernel log: ${t.deaths} resets in ${t.levelName}.`,
      'Pulse E or Shift early—let updrafts catch your fall.',
      'Press H anytime for a live sector hint.',
    ];
  }

  if (t.swaps === 0) {
    return [
      `${t.levelName} diagnostic: 0 Decoder Pulses logged.`,
      'Press E or Shift to reveal SOURCE updrafts and safe platforms.',
      'Sentinels turn friendly green when shifted to SOURCE!',
    ];
  }

  if (t.deaths === 0 && sec <= 25) {
    return [
      `Clean run: ${t.swaps} pulses, 0 crashes in ${sec}s.`,
      'Chain E/Shift mid-air to link alternating bridges.',
      'Patch every [SRC] node to unlock the laser gates.',
    ];
  }

  return [
    `Debugger online in ${t.levelName} (${t.coins} coins logged).`,
    'Compiled = solid steel. Source = cyan updrafts & safe Sentinels.',
    'Stuck ahead? Tap H for a sector diagnostic.',
  ];
}

/** Builds a non-spoiler sector hint prompt for Demo C (`[H]` key). */
export function buildSectorHintPrompt(t: RunTelemetry): string {
  const sec = Math.round(t.elapsedMs / 1000);
  const sectorHint = getFallbackSectorHint(t.levelId, t.playerTileX, t.deaths);
  return [
    `Stage: "${t.levelName}" (${t.levelId}), player at tile (${t.playerTileX}, ${t.playerTileY}), layer=${t.layer}.`,
    `Stats: ${t.deaths} deaths, ${t.swaps} swaps, ${sec}s elapsed.`,
    `Sector context: ${sectorHint}`,
    'Rewrite this into ONE punchy, non-spoiler tactical hint (max 16 words) mentioning the exact control (E/Shift) if relevant.',
  ].join('\n');
}

/** Instant deterministic sector hint based on level ID, horizontal position, and death count. */
export function getFallbackSectorHint(levelId: string, tileX: number, deaths: number): string {
  const rules = SECTOR_HINTS[levelId];
  if (!rules || rules.length === 0) {
    return 'Pulse E or Shift to toggle reality layers and inspect nearby bridges or Sentinels.';
  }

  const matched = rules.find((rule) => tileX <= rule.maxTileX) ?? rules[rules.length - 1];
  if (deaths >= 3) {
    return `[Hint · ${deaths} resets] ${matched.hint}`;
  }
  return `[Hint] ${matched.hint}`;
}

/**
 * Demo A: Non-blocking reactive dialogue fetch with snappy timeout and instant offline fallback.
 */
export async function fetchKernelDialogue(
  telemetry: RunTelemetry,
  askLinesFn: AskLinesFn = askLines,
  onStatus?: (status: AiConnectionStatus) => void,
  timeoutMs = 2500,
): Promise<KernelDialogueResult> {
  onStatus?.('checking');
  let timer: ReturnType<typeof setTimeout> | undefined;

  try {
    const lines = await Promise.race<string[] | null>([
      askLinesFn(buildKernelNpcPrompt(telemetry), {
        system: 'You are Kernel, a witty 2D platformer debugger AI. Keep lines concise and readable.',
        temperature: 0.6,
      }),
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), timeoutMs);
      }),
    ]);

    if (lines && lines.length > 0) {
      onStatus?.('live');
      return { lines: lines.slice(0, 3), source: 'live' };
    }
  } catch {
    // Fall through cleanly to deterministic fallback.
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }

  onStatus?.('offline');
  return { lines: getFallbackKernelLines(telemetry), source: 'offline' };
}

/**
 * Demo C: Non-blocking `[H]` hint fetch with snappy timeout and instant offline fallback.
 */
export async function fetchAdaptiveHint(
  telemetry: RunTelemetry,
  options: {
    knownStatus?: AiConnectionStatus;
    timeoutMs?: number;
    askFn?: AskFn;
    onStatus?: (status: AiConnectionStatus) => void;
  } = {},
): Promise<AdaptiveHintResult> {
  const fallback = getFallbackSectorHint(telemetry.levelId, telemetry.playerTileX, telemetry.deaths);
  if (options.knownStatus === 'offline') {
    options.onStatus?.('offline');
    return { text: fallback, source: 'offline' };
  }

  const askFn = options.askFn ?? ask;
  const timeoutMs = options.timeoutMs ?? 2500;
  let timer: ReturnType<typeof setTimeout> | undefined;

  try {
    const reply = await Promise.race<string | null>([
      askFn(buildSectorHintPrompt(telemetry), {
        system: 'Give one short tactical platformer hint in <= 16 words. No markdown.',
        temperature: 0.5,
      }),
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), timeoutMs);
      }),
    ]);

    if (reply && reply.trim().length > 0) {
      options.onStatus?.('live');
      return { text: `[AI Hint] ${reply.trim()}`, source: 'live' };
    }
  } catch {
    // Fall through cleanly to offline fallback.
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }

  options.onStatus?.('offline');
  return { text: fallback, source: 'offline' };
}
