import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';
import type { RealityLayer } from '@/types';

export interface LogicNodeOptions {
  channel?: string;
  requireLayer?: RealityLayer | 'any';
}

let nextNodeUid = 0;

/**
 * Pulse-reactive circuit terminal (`cipher.node`).
 *
 * Overlapping (or pulsing near) the terminal in `requireLayer` patches it and
 * notifies `scene.cipherChannels` to unlock any matching `LaserGate`.
 */
export class LogicNode extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.StaticBody;

  readonly channel: string;
  readonly requireLayer: RealityLayer | 'any';
  readonly nodeId: string;

  private activated = false;
  private tag: Phaser.GameObjects.Text;
  private ring: Phaser.GameObjects.Arc;

  constructor(scene: GameScene, x: number, y: number, options: LogicNodeOptions = {}) {
    super(scene, x, y, TEX.logicNodeIdle);
    this.channel = options.channel?.trim() || 'alpha';
    this.requireLayer = options.requireLayer ?? 'source';
    nextNodeUid += 1;
    this.nodeId = `node-${nextNodeUid}`;

    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    this.setDepth(DEPTH.items);
    this.body.setSize(28, 28);
    scene.groups.logicNodes.add(this);
    scene.cipherChannels.registerNode(this.channel, this.nodeId);

    this.ring = scene.add
      .circle(x, y, 20)
      .setStrokeStyle(2, 0xffd166, 0.75)
      .setDepth(DEPTH.items - 1);

    scene.tweens.add({
      targets: this.ring,
      scale: 1.28,
      alpha: 0.25,
      duration: 850,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    const reqLabel = this.requireLayer === 'source' ? 'SRC' : this.requireLayer === 'compiled' ? 'CMP' : 'ANY';
    this.tag = scene.add
      .text(x, y - 24, `${reqLabel}:${this.channel.toUpperCase()}`, {
        fontFamily: GAME.MONO,
        fontSize: '10px',
        color: '#ffd166',
      })
      .setOrigin(0.5, 1)
      .setDepth(DEPTH.items + 1);

    scene.tweens.add({
      targets: this,
      scale: 1.07,
      duration: 680,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.once('destroy', () => {
      scene.tweens.killTweensOf(this);
      scene.tweens.killTweensOf(this.ring);
      this.tag.destroy();
      this.ring.destroy();
    });
  }

  get isActivated(): boolean {
    return this.activated;
  }

  canActivateIn(layer: RealityLayer): boolean {
    return this.requireLayer === 'any' || this.requireLayer === layer;
  }

  updateChannelProgress(done: number, total: number): void {
    if (this.activated || total <= 1) return;
    const reqLabel = this.requireLayer === 'source' ? 'SRC' : this.requireLayer === 'compiled' ? 'CMP' : 'ANY';
    this.tag.setText(`${reqLabel}:${this.channel.toUpperCase()} (${done}/${total})`);
  }

  activate(): boolean {
    if (this.activated) return false;
    this.activated = true;
    this.setTexture(TEX.logicNodeDone);
    this.tag.setText(`OK:${this.channel.toUpperCase()}`).setColor('#7ef2d0');

    this.scene.tweens.killTweensOf(this);
    this.scene.tweens.killTweensOf(this.ring);
    this.ring.setStrokeStyle(2, 0x7ef2d0, 0.9).setScale(1).setAlpha(0.85);
    this.scene.tweens.add({
      targets: this.ring,
      scale: 1.75,
      alpha: 0,
      duration: 380,
      ease: 'Cubic.easeOut',
    });

    this.setScale(1.25);
    this.scene.tweens.add({
      targets: this,
      scale: 1,
      duration: 180,
      ease: 'Back.easeOut',
    });

    return true;
  }
}
