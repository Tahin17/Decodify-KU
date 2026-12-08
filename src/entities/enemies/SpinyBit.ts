import { TEX } from '@/core/textures';
import { Enemy } from '@/entities/Enemy';
import { assist } from '@/systems/AssistMode';
import { isSpinyStompable } from '@/systems/EnemyLogic';
import type { GameScene } from '@/scenes/GameScene';
import type { RealityLayer } from '@/types';

/**
 * Layer-reactive Cyber Spiny (`enemy.spiny`):
 * - `compiled`: crowned with crimson spikes (un-stompable—hurts on top contact).
 * - `source`: decompiles into a flat cyan wireframe crawler, safely stompable (`+150 pts`).
 */
export class SpinyBit extends Enemy {
  private activeLayer: RealityLayer = 'compiled';

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.spiny, 0);
    this.points = 150;
    this.speed = 58 * assist.hazardSpeedScale;
    this.body.setSize(24, 22);
    this.body.setOffset(4, 10);
    this.syncLayer(scene.decoder?.layer ?? 'compiled');
    scene.groups.enemies.add(this);
  }

  override isStompable(): boolean {
    return isSpinyStompable(this.activeLayer);
  }

  syncLayer(layer: RealityLayer): void {
    this.activeLayer = layer;
    if (!this.alive) return;
    this.play(layer === 'source' ? 'spiny-source' : 'spiny-compiled', true);
  }

  protected tick(time: number, _delta: number): void {
    if (this.body.blocked.left) this.dir = 1;
    if (this.body.blocked.right) this.dir = -1;

    const level = (this.scene as GameScene).level;
    if (level && this.body.blocked.down && time >= this.pairDebounceUntil) {
      const aheadX = this.x + this.dir * (this.body.halfWidth + 4);
      const footY = this.body.bottom + 4;
      if (!level.isWalkableForEnemy(aheadX, footY)) {
        this.dir = this.dir === 1 ? -1 : 1;
      }
    }

    this.setVelocityX(this.dir * this.speed);
    this.setFlipX(this.dir > 0);
  }
}
