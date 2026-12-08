export interface WalkerSnapshot {
  x: number;
  halfW: number;
}

export interface WalkerSeparationResult {
  aX: number;
  bX: number;
  aDir: -1 | 1;
  bDir: -1 | 1;
}

/**
 * Resolves head-on or overlapping Walker-to-Walker meetings deterministically
 * so two patrolling enemies separate cleanly instead of jitter-locking.
 */
export function resolveWalkerPairCollision(
  a: WalkerSnapshot,
  b: WalkerSnapshot,
): WalkerSeparationResult {
  const aIsLeft = a.x <= b.x;
  const dist = Math.abs(b.x - a.x);
  const minDist = a.halfW + b.halfW;
  const overlap = Math.max(0, minDist - dist);
  const push = overlap * 0.5 + 2;

  if (aIsLeft) {
    return {
      aX: a.x - push,
      bX: b.x + push,
      aDir: -1,
      bDir: 1,
    };
  }

  return {
    aX: a.x + push,
    bX: b.x - push,
    aDir: 1,
    bDir: -1,
  };
}
