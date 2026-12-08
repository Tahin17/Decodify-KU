import { registerEntity } from '@/core/Registry';
import { CipherQBlock } from '@/entities/CipherQBlock';
import { Coin } from '@/entities/Coin';
import { Goal } from '@/entities/Goal';
import { LaserGate } from '@/entities/LaserGate';
import { LogicNode } from '@/entities/LogicNode';
import { MovingPlatform } from '@/entities/MovingPlatform';
import { Npc } from '@/entities/Npc';
import { PhaseBridge } from '@/entities/PhaseBridge';
import { PolaritySentinel } from '@/entities/PolaritySentinel';
import { Hopper } from '@/entities/enemies/Hopper';
import { Shellback } from '@/entities/enemies/Shellback';
import { SpinyBit } from '@/entities/enemies/SpinyBit';
import { Walker } from '@/entities/enemies/Walker';

/**
 * ┌──────────────────────────────────────────────────────────────────┐
 * │  YOUR GAME LIVES HERE                                            │
 * └──────────────────────────────────────────────────────────────────┘
 *
 * Every object in a level JSON is created by a factory registered below.
 * `"type": "coin"` in JSON -> the coin factory -> `new Coin(...)`.
 *
 * The built-ins are registered first. Add your own in the PARTICIPANT ZONE.
 *
 * The factory receives pixel coordinates (the level loader has already
 * converted the tile position for you).
 */

/* ------------------------------------------------------------ built-ins */

registerEntity('coin', (scene, spec) => new Coin(scene, spec.x, spec.y));

registerEntity('enemy.walker', (scene, spec) => new Walker(scene, spec.x, spec.y));

registerEntity('goal', (scene, spec) => new Goal(scene, spec.x, spec.y));

registerEntity('platform.moving', (scene, spec) => {
  return new MovingPlatform(scene, spec.x, spec.y, {
    dx: Number(spec.dx ?? 0),
    dy: Number(spec.dy ?? 0),
    speed: Number(spec.speed ?? 80),
  });
});

registerEntity('npc.keeper', (scene, spec) => {
  return new Npc(scene, spec.x, spec.y, {
    name: String(spec.name ?? 'Keeper'),
    lines: Array.isArray(spec.lines) ? spec.lines.map(String) : [],
    // Optional: `"texture": "npc-smith"` in level JSON after preloading
    // `assets/npc-smith.png`. See docs/CHARACTERS.md.
    texture: typeof spec.texture === 'string' ? spec.texture : undefined,
  });
});

/* ------------------------------------------------- PARTICIPANT ZONE ___ */

registerEntity('cipher.bridge', (scene, spec) => {
  return new PhaseBridge(scene, spec.x, spec.y, {
    w: spec.w !== undefined ? Number(spec.w) : undefined,
    streamH: spec.streamH !== undefined ? Number(spec.streamH) : undefined,
    solidIn: spec.solidIn === 'source' ? 'source' : 'compiled',
  });
});

registerEntity('enemy.sentinel', (scene, spec) => {
  return new PolaritySentinel(scene, spec.x, spec.y, {
    dx: spec.dx !== undefined ? Number(spec.dx) : undefined,
    dy: spec.dy !== undefined ? Number(spec.dy) : undefined,
    speed: spec.speed !== undefined ? Number(spec.speed) : undefined,
    safeIn: spec.safeIn === 'compiled' ? 'compiled' : 'source',
  });
});

registerEntity('cipher.node', (scene, spec) => {
  return new LogicNode(scene, spec.x, spec.y, {
    channel: typeof spec.channel === 'string' ? spec.channel : undefined,
    requireLayer:
      spec.requireLayer === 'compiled' || spec.requireLayer === 'any'
        ? spec.requireLayer
        : 'source',
  });
});

registerEntity('cipher.gate', (scene, spec) => {
  return new LaserGate(scene, spec.x, spec.y, {
    channel: typeof spec.channel === 'string' ? spec.channel : undefined,
    h: spec.h !== undefined ? Number(spec.h) : undefined,
  });
});

registerEntity('cipher.qblock', (scene, spec) => {
  const reward =
    spec.reward === 'coins3' || spec.reward === 'bonus100'
      ? spec.reward
      : undefined;
  return new CipherQBlock(scene, spec.x, spec.y, { reward });
});

registerEntity('enemy.shell', (scene, spec) => new Shellback(scene, spec.x, spec.y));

registerEntity('enemy.hopper', (scene, spec) => new Hopper(scene, spec.x, spec.y));

registerEntity('enemy.spiny', (scene, spec) => new SpinyBit(scene, spec.x, spec.y));

/**
 * A second NPC type. Copy this pattern for your own characters.
 *
 *   import { Npc } from '@/entities/Npc';
 *
 *   registerEntity('npc.smith', (scene, spec) =>
 *     new Npc(scene, spec.x, spec.y, {
 *       name: 'Smith',
 *       lines: ['I fix things.', 'Mostly things I broke.'],
 *     }),
 *   );
 *
 * Then in any level JSON:
 *
 *   { "type": "npc.smith", "x": 12, "y": 13 }
 */

/**
 * Your first enemy. Copy `Walker` (src/entities/enemies/Walker.ts) to a new
 * file, change how it moves, then register it here.
 *
 *   import { MySlime } from '@/entities/enemies/MySlime';
 *   registerEntity('enemy.slime', (scene, spec) => new MySlime(scene, spec.x, spec.y));
 */

// Nothing else needed: importing this file runs the registrations.
