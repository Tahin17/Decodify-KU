export type QBlockReward = 'coins3' | 'bonus100';

export const MAX_PLAYER_LIVES = 3;

/**
 * Resolves the fair, skill-neutral reward popped from a `?` Cipher Block:
 * either a 3-coin fountain (collected + banked on clear) or a +100 score burst.
 */
export function resolveQBlockReward(prefer?: QBlockReward): QBlockReward {
  return prefer === 'bonus100' ? 'bonus100' : 'coins3';
}

/** Escalates stomp points on consecutive mid-air stomps: +100 -> +200 -> +400 -> +800. */
export function getStompComboPoints(comboIndex: number): number {
  const step = Math.max(0, Math.min(3, Math.floor(comboIndex) - 1));
  return 100 * Math.pow(2, step);
}

/** Escalates Shellback shell-bowling kill points: +150 -> +300 -> +600 -> +1000. */
export function getShellBowlComboPoints(comboIndex: number): number {
  const table = [150, 300, 600, 1000];
  const idx = Math.max(0, Math.min(table.length - 1, Math.floor(comboIndex) - 1));
  return table[idx];
}
