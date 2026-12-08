import type { RealityLayer } from '@/types';

/** Axis-aligned bounding box in world pixel coordinates. */
export interface RectBounds {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface SwitchSafetyResult {
  safe: boolean;
  nudgeY: number;
}

export interface ToggleOutcome {
  toggled: boolean;
  layer: RealityLayer;
  nudgeY: number;
  reason?: 'cooldown' | 'blocked';
}

export const DECODER_COOLDOWN_MS = 140;
export const MAX_ANTICRUSH_NUDGE_PX = 14;

/** Returns the opposite reality layer. */
export function oppositeLayer(layer: RealityLayer): RealityLayer {
  return layer === 'compiled' ? 'source' : 'compiled';
}

/** Returns true when a PolaritySentinel is in its safe, rideable platform polarity. */
export function isSentinelSafeInLayer(safeIn: RealityLayer, layer: RealityLayer): boolean {
  return safeIn === layer;
}

/** Strict AABB overlap test (touching edges alone do not overlap). */
export function rectsOverlap(a: RectBounds, b: RectBounds): boolean {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

/** Shift a bounding box vertically by `dy` pixels. */
export function shiftRectY(rect: RectBounds, dy: number): RectBounds {
  return {
    left: rect.left,
    right: rect.right,
    top: rect.top + dy,
    bottom: rect.bottom + dy,
  };
}

/**
 * Checks whether toggling layers would embed `playerBox` inside any body in
 * `nextSolidBoxes`. If the overlap is shallow (<= `maxNudgePx` from the top),
 * proposes a gentle upward nudge provided the nudged box is clear of both
 * `nextSolidBoxes` and `staticObstacles`.
 */
export function resolveLayerSwitchSafety(
  playerBox: RectBounds,
  nextSolidBoxes: readonly RectBounds[],
  staticObstacles: readonly RectBounds[] = [],
  maxNudgePx = MAX_ANTICRUSH_NUDGE_PX,
): SwitchSafetyResult {
  const overlapping = nextSolidBoxes.filter((box) => rectsOverlap(playerBox, box));
  if (overlapping.length === 0) {
    return { safe: true, nudgeY: 0 };
  }

  let neededLift = 0;
  for (const box of overlapping) {
    const lift = playerBox.bottom - box.top;
    if (lift > neededLift) neededLift = lift;
  }

  if (neededLift <= 0 || neededLift > maxNudgePx) {
    return { safe: false, nudgeY: 0 };
  }

  const nudged = shiftRectY(playerBox, -neededLift);
  const hitsTarget = nextSolidBoxes.some((box) => rectsOverlap(nudged, box));
  const hitsStatic = staticObstacles.some((box) => rectsOverlap(nudged, box));
  if (hitsTarget || hitsStatic) {
    return { safe: false, nudgeY: 0 };
  }

  return { safe: true, nudgeY: -neededLift };
}

/**
 * Pure state machine for the `Decoder Pulse` (`E` / `Shift`) mechanic.
 *
 * Framework-free so state transitions, cooldowns, and anti-crush checks are
 * directly unit-tested in Vitest.
 */
export class DecoderSystem {
  private currentLayer: RealityLayer = 'compiled';
  private swapTotal = 0;
  private cooldownUntil = 0;

  constructor(private readonly cooldownMs = DECODER_COOLDOWN_MS) {}

  get layer(): RealityLayer {
    return this.currentLayer;
  }

  get swaps(): number {
    return this.swapTotal;
  }

  canToggle(nowMs: number): boolean {
    return nowMs >= this.cooldownUntil;
  }

  reset(): void {
    this.currentLayer = 'compiled';
    this.swapTotal = 0;
    this.cooldownUntil = 0;
  }

  tryToggle(
    nowMs: number,
    playerBox: RectBounds,
    nextSolidBoxes: readonly RectBounds[],
    staticObstacles: readonly RectBounds[] = [],
  ): ToggleOutcome {
    if (!this.canToggle(nowMs)) {
      return {
        toggled: false,
        layer: this.currentLayer,
        nudgeY: 0,
        reason: 'cooldown',
      };
    }

    const safety = resolveLayerSwitchSafety(playerBox, nextSolidBoxes, staticObstacles);
    if (!safety.safe) {
      return {
        toggled: false,
        layer: this.currentLayer,
        nudgeY: 0,
        reason: 'blocked',
      };
    }

    this.currentLayer = oppositeLayer(this.currentLayer);
    this.swapTotal += 1;
    this.cooldownUntil = nowMs + this.cooldownMs;

    return {
      toggled: true,
      layer: this.currentLayer,
      nudgeY: safety.nudgeY,
    };
  }
}

/**
 * Tracks `LogicNode` activations per named channel so multi-node gates
 * (e.g. Stage 5's 3-node Kernel Panic) unlock only when every linked node is patched.
 */
export class CipherChannelTracker {
  private registered = new Map<string, Set<string>>();
  private activated = new Map<string, Set<string>>();

  registerNode(channel: string, nodeId: string): void {
    let nodes = this.registered.get(channel);
    if (!nodes) {
      nodes = new Set();
      this.registered.set(channel, nodes);
    }
    nodes.add(nodeId);
  }

  activateNode(channel: string, nodeId: string): { unlocked: boolean; done: number; total: number } {
    this.registerNode(channel, nodeId);
    let active = this.activated.get(channel);
    if (!active) {
      active = new Set();
      this.activated.set(channel, active);
    }
    active.add(nodeId);

    const total = this.registered.get(channel)?.size ?? 0;
    const done = active.size;
    return {
      unlocked: total > 0 && done >= total,
      done,
      total,
    };
  }

  isUnlocked(channel: string): boolean {
    const total = this.registered.get(channel)?.size ?? 0;
    const done = this.activated.get(channel)?.size ?? 0;
    return total > 0 && done >= total;
  }

  progress(channel: string): { done: number; total: number } {
    return {
      done: this.activated.get(channel)?.size ?? 0,
      total: this.registered.get(channel)?.size ?? 0,
    };
  }

  reset(): void {
    this.registered.clear();
    this.activated.clear();
  }
}
