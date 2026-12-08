import { describe, expect, it } from 'vitest';
import { getShellBowlComboPoints } from '@/systems/CoinEconomy';
import {
  isSpinyStompable,
  resolveShellPlayerInteraction,
  SHELL_KICK_IMMUNITY_MS,
} from '@/systems/EnemyLogic';

describe('Shellback Mario-style state machine', () => {
  it('retracts to shell_idle when stomped during patrol', () => {
    const outcome = resolveShellPlayerInteraction({
      state: 'patrol',
      stomping: true,
      playerX: 100,
      shellX: 110,
      nowMs: 1000,
      kickImmunityUntil: 0,
    });
    expect(outcome).toEqual({ kind: 'retract', nextState: 'shell_idle', points: 100 });
  });

  it('hurts player on non-stomp contact during patrol', () => {
    const outcome = resolveShellPlayerInteraction({
      state: 'patrol',
      stomping: false,
      playerX: 90,
      shellX: 110,
      nowMs: 1000,
      kickImmunityUntil: 0,
    });
    expect(outcome).toEqual({ kind: 'hurt_player' });
  });

  it('kicks shell_idle away from player with post-kick immunity window', () => {
    const kickRight = resolveShellPlayerInteraction({
      state: 'shell_idle',
      stomping: false,
      playerX: 95,
      shellX: 110,
      nowMs: 2000,
      kickImmunityUntil: 0,
    });
    expect(kickRight).toEqual({
      kind: 'kick',
      nextState: 'shell_sliding',
      dir: 1,
      kickImmunityUntil: 2000 + SHELL_KICK_IMMUNITY_MS,
      bouncePlayer: false,
    });

    const kickLeft = resolveShellPlayerInteraction({
      state: 'shell_idle',
      stomping: true,
      playerX: 130,
      shellX: 110,
      nowMs: 2000,
      kickImmunityUntil: 0,
    });
    expect(kickLeft).toEqual({
      kind: 'kick',
      nextState: 'shell_sliding',
      dir: -1,
      kickImmunityUntil: 2000 + SHELL_KICK_IMMUNITY_MS,
      bouncePlayer: true,
    });
  });

  it('respects post-kick immunity window while sliding, then hurts side touch or halts on stomp', () => {
    const immune = resolveShellPlayerInteraction({
      state: 'shell_sliding',
      stomping: false,
      playerX: 105,
      shellX: 110,
      nowMs: 2100,
      kickImmunityUntil: 2180,
    });
    expect(immune).toEqual({ kind: 'ignore' });

    const hazard = resolveShellPlayerInteraction({
      state: 'shell_sliding',
      stomping: false,
      playerX: 105,
      shellX: 110,
      nowMs: 2200,
      kickImmunityUntil: 2180,
    });
    expect(hazard).toEqual({ kind: 'hurt_player' });

    const halt = resolveShellPlayerInteraction({
      state: 'shell_sliding',
      stomping: true,
      playerX: 110,
      shellX: 110,
      nowMs: 2200,
      kickImmunityUntil: 2180,
    });
    expect(halt).toEqual({ kind: 'halt', nextState: 'shell_idle', points: 50, bouncePlayer: true });
  });

  it('escalates Shellback enemy-bowling combo points cleanly', () => {
    expect(getShellBowlComboPoints(1)).toBe(150);
    expect(getShellBowlComboPoints(2)).toBe(300);
    expect(getShellBowlComboPoints(3)).toBe(600);
    expect(getShellBowlComboPoints(4)).toBe(1000);
    expect(getShellBowlComboPoints(7)).toBe(1000);
  });
});

describe('SpinyBit layer-dependent stompability', () => {
  it('is lethal/unstompable in compiled layer and stompable in source layer', () => {
    expect(isSpinyStompable('compiled')).toBe(false);
    expect(isSpinyStompable('source')).toBe(true);
  });
});
