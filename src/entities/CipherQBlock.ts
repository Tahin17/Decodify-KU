import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TEX } from '@/core/textures';
import { resolveQBlockReward, type QBlockReward } from '@/systems/CoinEconomy';
import type { GameScene } from '@/scenes/GameScene';

export interface CipherQBlockOptions {
  reward?: QBlockReward;
}

/**
 * Classic headbuttable `?` Cipher Block (`cipher.qblock`):
 * - Solid block players can stand on top of or bump from underneath.
 * - On upward headbutt, flips to a spent metallic block and pops a fair reward
 *   (`coins3` fountain or `bonus100` score burst).
 */
export class CipherQBlock extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.StaticBody;

  private used = false;
  private readonly preferredReward?: QBlockReward;

  constructor(scene: GameScene, x: number, y: number, options: CipherQBlockOptions = {}) {
    super(scene, x, y, TEX.qblockIdle);
    this.preferredReward = options.reward;

    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    this.setDepth(DEPTH.tiles + 1);
    this.body.setSize(32, 32);
    scene.groups.qblocks.add(this);

    this.once('destroy', () => {
      scene.tweens.killTweensOf(this);
    });
  }

  get isUsed(): boolean {
    return this.used;
  }

  hit(): QBlockReward | null {
    if (this.used) return null;
    this.used = true;
    this.setTexture(TEX.qblockUsed);

    this.scene.tweens.add({
      targets: this,
      y: this.y - 10,
      duration: 75,
      yoyo: true,
      ease: 'Quad.easeOut',
    });

    return resolveQBlockReward(this.preferredReward);
  }
}
