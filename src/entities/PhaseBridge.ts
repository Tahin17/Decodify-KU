import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { TEX } from '@/core/textures';
import { assist } from '@/systems/AssistMode';
import { approach } from '@/utils/math';
import type { RectBounds } from '@/systems/DecoderSystem';
import type { GameScene } from '@/scenes/GameScene';
import type { RealityLayer } from '@/types';
import type { Player } from '@/entities/Player';

export interface PhaseBridgeOptions {
  /** Width in tiles (default 3). */
  w?: number;
  /** Updraft stream height above the bridge, in tiles (default 4). */
  streamH?: number;
  /** Which reality layer makes the bridge solid (default 'compiled'). */
  solidIn?: RealityLayer;
}

const BRIDGE_HEIGHT = 20;
const UPDRAFT_TARGET_VY = -310;
const UPDRAFT_ACCEL = 3300;

/**
 * Dual-state platform (`cipher.bridge`):
 * - Solid bridge in `solidIn` layer (default: `compiled`).
 * - Holographic emitter + vertical low-gravity data updraft in the opposite layer.
 */
export class PhaseBridge extends Phaser.GameObjects.TileSprite {
  declare body: Phaser.Physics.Arcade.Body;

  readonly solidIn: RealityLayer;
  readonly widthPx: number;
  readonly streamHeightPx: number;

  private updraftActive = false;
  private streamBg: Phaser.GameObjects.Rectangle;
  private streamStripe: Phaser.GameObjects.Rectangle;
  private streamArrows: Phaser.GameObjects.Text[] = [];
  private animPhase = 0;

  constructor(scene: GameScene, x: number, y: number, options: PhaseBridgeOptions = {}) {
    const tilesW = Math.max(1, options.w ?? 3);
    const streamTiles = Math.max(1, options.streamH ?? 4);
    const widthPx = tilesW * GAME.TILE_SIZE;

    super(scene, x, y, widthPx, BRIDGE_HEIGHT, TEX.phaseBridge);
    this.widthPx = widthPx;
    this.streamHeightPx = streamTiles * GAME.TILE_SIZE;
    this.solidIn = options.solidIn === 'source' ? 'source' : 'compiled';

    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(DEPTH.platforms);

    scene.groups.phaseBridges.add(this);
    this.body.setAllowGravity(false);
    this.body.setImmovable(true);
    this.body.setSize(widthPx, BRIDGE_HEIGHT);

    const streamCenterY = y - BRIDGE_HEIGHT / 2 - this.streamHeightPx / 2;
    this.streamBg = scene.add
      .rectangle(x, streamCenterY, widthPx - 6, this.streamHeightPx, 0x38e8ff, 0.08)
      .setDepth(DEPTH.platforms - 2);

    this.streamStripe = scene.add
      .rectangle(x, y - BRIDGE_HEIGHT / 2 - 12, widthPx - 14, 6, 0x9ff6ff, 0.15)
      .setDepth(DEPTH.platforms - 1);

    for (let i = 0; i < 3; i++) {
      const arrow = scene.add
        .text(x, y - BRIDGE_HEIGHT / 2 - 18, '^ ^', {
          fontFamily: GAME.MONO,
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#9ff6ff',
        })
        .setOrigin(0.5)
        .setDepth(DEPTH.platforms - 1)
        .setAlpha(0);
      this.streamArrows.push(arrow);
    }

    this.syncLayer('compiled');

    this.once('destroy', () => {
      this.streamBg.destroy();
      this.streamStripe.destroy();
      this.streamArrows.forEach((arrow) => arrow.destroy());
      this.streamArrows = [];
    });
  }

  get isSolid(): boolean {
    return !this.updraftActive;
  }

  syncLayer(layer: RealityLayer): void {
    const solid = layer === this.solidIn;
    this.updraftActive = !solid;
    this.body.enable = solid;

    if (solid) {
      this.clearTint();
      this.setAlpha(1);
      this.streamBg.setFillStyle(0x38e8ff, 0.06);
      this.streamStripe.setAlpha(0.1);
      this.streamArrows.forEach((arrow) => arrow.setAlpha(0));
    } else {
      this.setTint(0x6ff2ff);
      this.setAlpha(0.32);
      this.streamBg.setFillStyle(0x38e8ff, 0.22);
      this.streamStripe.setAlpha(0.55);
      this.streamArrows.forEach((arrow) => arrow.setAlpha(0.75));
    }
  }

  /** Returns the solid hitbox if `layer` makes this bridge solid, otherwise `null`. */
  getSolidBoundsForLayer(layer: RealityLayer): RectBounds | null {
    if (layer !== this.solidIn) return null;
    return {
      left: this.x - this.widthPx / 2,
      right: this.x + this.widthPx / 2,
      top: this.y - BRIDGE_HEIGHT / 2,
      bottom: this.y + BRIDGE_HEIGHT / 2,
    };
  }

  animateUpdraft(delta: number): void {
    if (!this.updraftActive) return;
    this.animPhase = (this.animPhase + delta * 0.0022) % 1;
    const baseBottom = this.y - BRIDGE_HEIGHT / 2 - 8;
    const travel = Math.max(8, this.streamHeightPx - 16);
    this.streamStripe.y = baseBottom - this.animPhase * travel;

    const count = this.streamArrows.length;
    this.streamArrows.forEach((arrow, index) => {
      const phase = (this.animPhase + index / count) % 1;
      arrow.y = baseBottom - phase * travel;
      arrow.setAlpha(Math.sin(phase * Math.PI) * 0.8);
    });
  }

  /** Lifts the player smoothly upward while inside an active updraft stream. */
  applyUpdraft(player: Player, deltaMs: number): boolean {
    if (!this.updraftActive || player.dead) return false;

    const top = this.y - BRIDGE_HEIGHT / 2 - this.streamHeightPx;
    const bottom = this.y + BRIDGE_HEIGHT / 2;
    const left = this.x - this.widthPx / 2 + 2;
    const right = this.x + this.widthPx / 2 - 2;

    const pb = player.body;
    const overlaps = pb.right > left && pb.left < right && pb.bottom > top && pb.top < bottom;
    if (!overlaps) return false;

    const dt = Math.min(deltaMs, 40) / 1000;
    const targetVy = assist.isEnabled ? UPDRAFT_TARGET_VY - 30 : UPDRAFT_TARGET_VY;
    const nextVy = approach(pb.velocity.y, targetVy, UPDRAFT_ACCEL * dt);
    pb.setVelocityY(nextVy);
    return true;
  }
}
