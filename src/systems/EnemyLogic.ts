import type { RealityLayer } from '@/types';

export type ShellState = 'patrol' | 'shell_idle' | 'shell_sliding';

export const SHELL_KICK_IMMUNITY_MS = 180;
export const SHELL_SLIDE_SPEED = 320;

export type ShellPlayerOutcome =
  | { kind: 'retract'; nextState: 'shell_idle'; points: number }
  | {
      kind: 'kick';
      nextState: 'shell_sliding';
      dir: -1 | 1;
      kickImmunityUntil: number;
      bouncePlayer: boolean;
    }
  | { kind: 'halt'; nextState: 'shell_idle'; points: number; bouncePlayer: boolean }
  | { kind: 'hurt_player' }
  | { kind: 'ignore' };

export interface ShellInteractionInput {
  state: ShellState;
  stomping: boolean;
  playerX: number;
  shellX: number;
  nowMs: number;
  kickImmunityUntil: number;
}

/** Pure state-machine resolver for Mario-style Shellback interactions. */
export function resolveShellPlayerInteraction(
  input: ShellInteractionInput,
): ShellPlayerOutcome {
  if (input.state === 'patrol') {
    if (input.stomping) {
      return { kind: 'retract', nextState: 'shell_idle', points: 100 };
    }
    return { kind: 'hurt_player' };
  }

  if (input.state === 'shell_idle') {
    const dir: -1 | 1 = input.playerX <= input.shellX ? 1 : -1;
    return {
      kind: 'kick',
      nextState: 'shell_sliding',
      dir,
      kickImmunityUntil: input.nowMs + SHELL_KICK_IMMUNITY_MS,
      bouncePlayer: input.stomping,
    };
  }

  // shell_sliding
  if (input.stomping) {
    return { kind: 'halt', nextState: 'shell_idle', points: 50, bouncePlayer: true };
  }
  if (input.nowMs < input.kickImmunityUntil) {
    return { kind: 'ignore' };
  }
  return { kind: 'hurt_player' };
}

/** SpinyBit spikes are only decompiled (safely stompable) in `source` layer. */
export function isSpinyStompable(layer: RealityLayer): boolean {
  return layer === 'source';
}
