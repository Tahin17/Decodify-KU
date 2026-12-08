import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { TEX } from '@/core/textures';
import { assist } from '@/systems/AssistMode';
import { isSentinelSafeInLayer, type RectBounds } from '@/systems/DecoderSystem';
import { gameState } from '@/systems/GameState';
import type { GameScene } from '@/scenes/GameScene';
import type { RealityLayer } from '@/types';

export interface PolaritySentinelOptions {
  /** Horizontal patrol distance in tiles (default 4). */
  dx?: number;
  /** Vertical patrol distance in tiles (default 0). */
  dy?: number;
  /** Average travel speed in px/s (default 75). */
  speed?: number;
  /** Which reality layer renders this sentinel as a safe moving platform (default 'source'). */
  safeIn?: RealityLayer;
}

const SENTINEL_W = 56;
const SENTINEL_H = 22;

/**
 * Dual-polarity patrol entity (`enemy.sentinel`):
 * - Hazard polarity (default in `compiled`): hurts the player on contact.
 * - Platform polarity (default in `source`): converts into a safe, rideable moving platform.
 */
export class PolaritySentinel extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.Body;

  readonly safeIn: RealityLayer;
  private safe = false;
  private beacon: Phaser.GameObjects.Rectangle;

  constructor(scene: GameScene, x: number, y: number, options: PolaritySentinelOptions = {}) {
    super(scene, x, y, TEX.sentinelHazard);
    this.safeIn = options.safeIn === 'compiled' ? 'compiled' : 'source';

    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(DEPTH.enemies);

    scene.groups.sentinels.add(this);
    this.body.setAllowGravity(false);
    this.body.setImmovable(true);
    this.body.setSize(SENTINEL_W - 4, SENTINEL_H - 4);
    this.body.setOffset(2, 2);

    this.beacon = scene.add
      .rectangle(x, y - 14, 34, 3, 0xff4d6d, 0.75)
      .setDepth(DEPTH.enemies + 1);

    scene.tweens.add({
      targets: this.beacon,
      alpha: 0.25,
      duration: 420,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.syncLayer('compiled');

    this.once('destroy', () => {
      scene.tweens.killTweensOf(this);
      scene.tweens.killTweensOf(this.beacon);
      this.beacon.destroy();
    });

    const dx = (options.dx ?? 4) * GAME.TILE_SIZE;
    const dy = (options.dy ?? 0) * GAME.TILE_SIZE;
    const distance = Math.hypot(dx, dy);
    if (distance < 1) return;

    const mutatorScale = gameState.activeMutator === 'turbo_sentinels' ? 1.35 : 1;
    const speed = Math.max(15, (options.speed ?? 75) * assist.hazardSpeedScale * mutatorScale);
    const duration = (distance / speed) * 1000;

    scene.tweens.add({
      targets: [this, this.beacon],
      x: x + dx,
      y: (_target: unknown, _key: string, value: number) => value + dy,
      duration,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  get isSafe(): boolean {
    return this.safe;
  }

  syncLayer(layer: RealityLayer): void {
    this.safe = isSentinelSafeInLayer(this.safeIn, layer);
    this.setTexture(this.safe ? TEX.sentinelSafe : TEX.sentinelHazard);
    this.setDepth(this.safe ? DEPTH.platforms : DEPTH.enemies);
    this.beacon.setFillStyle(this.safe ? 0x7ef2d0 : 0xff4d6d, 0.85);
    this.beacon.setSize(this.safe ? 42 : 28, 3);
  }

  /** Returns solid bounds if `layer` makes this sentinel rideable, otherwise `null`. */
  getSolidBoundsForLayer(layer: RealityLayer): RectBounds | null {
    if (!isSentinelSafeInLayer(this.safeIn, layer)) return null;
    const halfW = (SENTINEL_W - 4) / 2;
    const halfH = (SENTINEL_H - 4) / 2;
    return {
      left: this.x - halfW,
      right: this.x + halfW,
      top: this.y - halfH,
      bottom: this.y + halfH,
    };
  }
}
