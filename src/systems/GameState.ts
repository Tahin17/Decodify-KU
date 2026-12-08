import { bus } from '@/core/EventBus';
import type { AiConnectionStatus } from '@/types';

/**
 * Run state that must survive a scene restart: lives, coins, score.
 *
 * Kept as a module singleton on purpose — restarting the GameScene (death,
 * retry) should not wipe the run.
 */
class GameState {
  lives = 3;
  /** Coins collected across the whole run (shown in the HUD). */
  coins = 0;
  score = 0;
  /** Coins collected in the current level (saved as the level best). */
  levelCoins = 0;
  /** Elapsed active time on the current stage attempt, ms. */
  levelElapsedMs = 0;
  /** Deaths sustained during the current stage attempt. */
  levelDeaths = 0;
  /** Decoder Pulse toggles performed on the current stage attempt. */
  levelSwaps = 0;
  aiStatus: AiConnectionStatus = 'checking';
  currentLevelId = '';

  startRun(levelId: string): void {
    this.lives = 3;
    this.coins = 0;
    this.score = 0;
    this.startLevel(levelId, false);
  }

  /** Entering a new level keeps lives/score, resets per-level counters unless respawning. */
  startLevel(levelId: string, preserveAttempt = false): void {
    const sameLevel = this.currentLevelId === levelId;
    this.currentLevelId = levelId;
    this.levelCoins = 0;
    if (!preserveAttempt || !sameLevel) {
      this.levelElapsedMs = 0;
      this.levelDeaths = 0;
      this.levelSwaps = 0;
    }
  }

  addTime(deltaMs: number): void {
    this.levelElapsedMs += Math.max(0, deltaMs);
  }

  recordDeath(): void {
    this.levelDeaths += 1;
  }

  recordSwap(): void {
    this.levelSwaps += 1;
  }

  setAiStatus(status: AiConnectionStatus): void {
    this.aiStatus = status;
    bus.emit('ai:status', { status });
  }

  addCoin(): void {
    this.coins += 1;
    this.levelCoins += 1;
    this.addScore(10);
    bus.emit('coins:changed', { coins: this.coins });
  }

  addScore(points: number): void {
    this.score += points;
    bus.emit('score:changed', { score: this.score });
  }

  /** Returns true when the player still has lives left. */
  loseLife(): boolean {
    this.lives = Math.max(0, this.lives - 1);
    bus.emit('lives:changed', { lives: this.lives });
    return this.lives > 0;
  }

  reset(): void {
    this.lives = 3;
    this.coins = 0;
    this.score = 0;
    this.levelCoins = 0;
    this.levelElapsedMs = 0;
    this.levelDeaths = 0;
    this.levelSwaps = 0;
    this.currentLevelId = '';
  }
}

export const gameState = new GameState();
