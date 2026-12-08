import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

export interface LaserGateOptions {
  channel?: string;
  /** Height in tiles (default 3). */
  h?: number;
}

const GATE_WIDTH = 20;

/**
 * Channel-linked security barrier (`cipher.gate`) that blocks passage until
 * all `LogicNode`s on its `channel` are patched.
 */
export class LaserGate extends Phaser.GameObjects.TileSprite {
  declare body: Phaser.Physics.Arcade.Body;

  readonly channel: string;
  private locked = true;

  constructor(scene: GameScene, x: number, y: number, options: LaserGateOptions = {}) {
    const heightPx = Math.max(1, options.h ?? 3) * GAME.TILE_SIZE;
    super(scene, x, y, GATE_WIDTH, heightPx, TEX.laserGate);
    this.channel = options.channel?.trim() || 'alpha';

    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(DEPTH.hazards);

    scene.groups.laserGates.add(this);
    this.body.setAllowGravity(false);
    this.body.setImmovable(true);
    this.body.setSize(GATE_WIDTH, heightPx);

    scene.tweens.add({
      targets: this,
      alpha: 0.72,
      duration: 280,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.once('destroy', () => {
      scene.tweens.killTweensOf(this);
    });
  }

  get isLocked(): boolean {
    return this.locked;
  }

  unlock(): void {
    if (!this.locked) return;
    this.locked = false;
    this.body.enable = false;
    this.scene.tweens.killTweensOf(this);

    this.scene.tweens.add({
      targets: this,
      scaleX: 0,
      alpha: 0,
      duration: 240,
      ease: 'Cubic.easeOut',
    });
  }
}
