import { TEX } from '@/core/textures';
import { Enemy } from '@/entities/Enemy';
import { assist } from '@/systems/AssistMode';
import { audio } from '@/systems/AudioSynth';
import { SHELL_SLIDE_SPEED, type ShellState } from '@/systems/EnemyLogic';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Mario Koopa-inspired Cyber Shellback (`enemy.shell`):
 * - `patrol`: armored emerald crawler that retracts when stomped.
 * - `shell_idle`: stationary shell waiting to be kicked or knocked.
 * - `shell_sliding`: rockets forward at 320 px/s, ricochets off walls, and bowls through enemies!
 */
export class Shellback extends Enemy {
  shellState: ShellState = 'patrol';
  kickImmunityUntil = 0;
  bowlCombo = 0;
  private lastWallClangAt = 0;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.shell, 0);
    this.points = 100;
    this.speed = 56 * assist.hazardSpeedScale;
    this.body.setSize(24, 24);
    this.body.setOffset(4, 8);
    this.play('shell-walk');
    scene.groups.enemies.add(this);
  }

  get isSliding(): boolean {
    return this.alive && this.shellState === 'shell_sliding';
  }

  override canSeparateFromPair(): boolean {
    return this.alive && this.shellState === 'patrol';
  }

  retractToShell(): void {
    this.shellState = 'shell_idle';
    this.bowlCombo = 0;
    this.speed = 0;
    this.body.setSize(24, 16);
    this.body.setOffset(4, 16);
    this.setVelocityX(0);
    this.play('shell-idle', true);
  }

  kickShell(dir: -1 | 1, immunityUntil: number): void {
    this.shellState = 'shell_sliding';
    this.dir = dir;
    this.bowlCombo = 0;
    this.kickImmunityUntil = immunityUntil;
    this.speed = SHELL_SLIDE_SPEED;
    this.body.setSize(24, 16);
    this.body.setOffset(4, 16);
    this.setVelocityX(this.dir * SHELL_SLIDE_SPEED);
    this.play('shell-spin', true);
  }

  protected tick(time: number, _delta: number): void {
    if (this.shellState === 'shell_idle') {
      this.setVelocityX(0);
      return;
    }

    if (this.shellState === 'shell_sliding') {
      let bounced = false;
      if (this.body.blocked.left) {
        this.dir = 1;
        bounced = true;
      } else if (this.body.blocked.right) {
        this.dir = -1;
        bounced = true;
      }

      if (bounced && time - this.lastWallClangAt > 120) {
        this.lastWallClangAt = time;
        audio.playShellClang();
      }

      this.setVelocityX(this.dir * SHELL_SLIDE_SPEED);
      return;
    }

    // patrol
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
