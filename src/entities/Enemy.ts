import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { resolveWalkerPairCollision } from '@/systems/WalkerPhysics';

/**
 * Base class for patrolling and bouncing cyber-enemies.
 *
 * Subclasses implement `tick(time, delta)` and inherit physics, shared
 * enemy-to-enemy separation (preventing jitter-locking), and stomp defeat.
 */
export abstract class Enemy extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;

  alive = true;
  points = 100;
  /** How fast the enemy patrols, px/s. */
  speed = 60;
  /** Override upward stomp rebound if desired (e.g. Hopper aerial boost). */
  stompBounceScale = 1;
  protected dir: -1 | 1 = -1;
  protected pairDebounceUntil = 0;

  constructor(scene: Phaser.Scene, x: number, y: number, texture: string, frame = 0) {
    super(scene, x, y, texture, frame);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(DEPTH.enemies);
    this.body.setCollideWorldBounds(false);
  }

  canSeparateFromPair(): boolean {
    return this.alive;
  }

  isStompable(): boolean {
    return true;
  }

  /**
   * Separates two patrolling enemies when they meet head-on so they walk apart
   * cleanly instead of jitter-locking in place.
   */
  separateFrom(other: Enemy, nowMs: number): void {
    if (this === other || !this.canSeparateFromPair() || !other.canSeparateFromPair()) return;
    if (nowMs < this.pairDebounceUntil && nowMs < other.pairDebounceUntil) return;

    const res = resolveWalkerPairCollision(
      { x: this.x, halfW: this.body.halfWidth },
      { x: other.x, halfW: other.body.halfWidth },
    );

    this.x = res.aX;
    other.x = res.bX;
    this.dir = res.aDir;
    other.dir = res.bDir;
    this.setVelocityX(this.dir * this.speed);
    other.setVelocityX(other.dir * other.speed);
    this.setFlipX(this.dir > 0);
    other.setFlipX(other.dir > 0);
    this.body.updateFromGameObject();
    other.body.updateFromGameObject();

    this.pairDebounceUntil = nowMs + 140;
    other.pairDebounceUntil = nowMs + 140;
  }

  override preUpdate(time: number, delta: number): void {
    super.preUpdate(time, delta);
    if (!this.alive) return;
    const level = (this.scene as { level?: { heightPx: number } }).level;
    if (level && this.y > level.heightPx + 120) {
      this.alive = false;
      this.destroy();
      return;
    }
    this.tick(time, delta);
  }

  protected abstract tick(time: number, delta: number): void;

  /** Stomped: flatten, fade, then remove. */
  kill(): void {
    if (!this.alive) return;
    this.alive = false;
    this.body.checkCollision.none = true;
    this.body.setVelocity(0, 0);
    this.body.setAllowGravity(false);
    this.scene.tweens.add({
      targets: this,
      scaleY: 0.15,
      alpha: 0,
      y: this.y + 10,
      duration: 160,
      onComplete: () => this.destroy(),
    });
  }
}
