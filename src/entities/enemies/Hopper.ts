import { TEX } from '@/core/textures';
import { Enemy } from '@/entities/Enemy';
import { assist } from '@/systems/AssistMode';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Winged Cyber-Hopper (`enemy.hopper` — Paratroopa archetype):
 * Bounces along steady, readable parabolic arcs and rewards a higher
 * stomp bounce (`+150 pts`) to help chain into elevated platforms or coins.
 */
export class Hopper extends Enemy {
  private readonly hopVelocityY = -360;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.hopper, 0);
    this.points = 150;
    this.stompBounceScale = 1.18;
    this.speed = 54 * assist.hazardSpeedScale;
    this.body.setSize(22, 24);
    this.body.setOffset(5, 7);
    this.play('hopper-fly');
    scene.groups.enemies.add(this);
  }

  protected tick(time: number, _delta: number): void {
    if (this.body.blocked.left) this.dir = 1;
    if (this.body.blocked.right) this.dir = -1;

    const level = (this.scene as GameScene).level;
    if (this.body.blocked.down) {
      if (level && time >= this.pairDebounceUntil) {
        const aheadX = this.x + this.dir * (this.body.halfWidth + 8);
        const footY = this.body.bottom + 4;
        if (!level.isWalkableForEnemy(aheadX, footY)) {
          this.dir = this.dir === 1 ? -1 : 1;
        }
      }
      this.body.setVelocityY(this.hopVelocityY);
    }

    this.setVelocityX(this.dir * this.speed);
    this.setFlipX(this.dir > 0);
  }
}
