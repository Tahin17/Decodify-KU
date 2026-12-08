import { TEX } from '@/core/textures';
import { Enemy } from '@/entities/Enemy';
import { assist } from '@/systems/AssistMode';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Standard cyber slime crawler (`enemy.walker`):
 * Walks back and forth cleanly across solids and spikes, turning at walls and ledges.
 */
export class Walker extends Enemy {
  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.walker, 0);
    this.body.setSize(24, 26);
    this.body.setOffset(4, 6);
    this.speed = 62 * assist.hazardSpeedScale;
    this.play('walker-walk');
    scene.groups.enemies.add(this);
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
