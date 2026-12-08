import { bus } from '@/core/EventBus';
import { MUTATOR_LABELS } from '@/systems/RunMetrics';
import type { AiConnectionStatus, DeathCause, GlitchMutator } from '@/types';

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
  /** Coins collected at entry to the current stage (used to cleanly restore on `R` restart). */
  private stageStartCoins = 0;
  /** Score at entry to the current stage (used to cleanly restore on `R` restart). */
  private stageStartScore = 0;
  currentLevelId = '';
  enemyScore = 0;
  lastDeathCause: DeathCause = 'none';
  activeMutator: GlitchMutator = 'none';

  startRun(levelId: string): void {
    this.lives = 3;
    this.coins = 0;
    this.score = 0;
    this.stageStartCoins = 0;
    this.stageStartScore = 0;
    this.startLevel(levelId, false);
  }

  /** Entering a new level keeps lives/score, snapshots stage baseline, and resets stage counters. */
  startLevel(levelId: string, preserveAttempt = false): void {
    const sameLevel = this.currentLevelId === levelId;
    this.currentLevelId = levelId;
    this.levelCoins = 0;
    if (!preserveAttempt || !sameLevel) {
      this.stageStartCoins = this.coins;
      this.stageStartScore = this.score;
      this.levelElapsedMs = 0;
      this.levelDeaths = 0;
      this.levelSwaps = 0;
      this.enemyScore = 0;
      this.lastDeathCause = 'none';
    }
  }

  /** Full stage restart (`R` or Retry): restores 3/3 hearts and resets stage timer, swaps, deaths, and stage coins. */
  restartStage(levelId: string): void {
    if (this.currentLevelId !== levelId) {
      this.startRun(levelId);
      return;
    }
    this.lives = 3;
    this.coins = this.stageStartCoins;
    this.score = this.stageStartScore;
    this.levelCoins = 0;
    this.levelElapsedMs = 0;
    this.levelDeaths = 0;
    this.levelSwaps = 0;
    this.enemyScore = 0;
    this.lastDeathCause = 'none';
    bus.emit('lives:changed', { lives: this.lives });
    bus.emit('coins:changed', { coins: this.coins });
    bus.emit('score:changed', { score: this.score });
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

  addCoin(multiplier = 1): void {
    const count = Math.max(1, Math.round(multiplier));
    this.coins += count;
    this.levelCoins += count;
    this.addScore(10 * count);
    bus.emit('coins:changed', { coins: this.coins });
  }

  addEnemyScore(points: number): void {
    if (points <= 0) return;
    this.enemyScore += points;
    this.addScore(points);
  }

  setDeathCause(cause: DeathCause): void {
    this.lastDeathCause = cause;
  }

  setMutator(mutator: GlitchMutator): void {
    if (this.activeMutator === mutator) return;
    this.activeMutator = mutator;
    bus.emit('mutator:changed', { mutator, label: MUTATOR_LABELS[mutator] });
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
    this.stageStartCoins = 0;
    this.stageStartScore = 0;
    this.levelCoins = 0;
    this.levelElapsedMs = 0;
    this.levelDeaths = 0;
    this.levelSwaps = 0;
    this.currentLevelId = '';
    this.enemyScore = 0;
    this.lastDeathCause = 'none';
    this.activeMutator = 'none';
    bus.emit('mutator:changed', { mutator: 'none', label: MUTATOR_LABELS.none });
  }
}

export const gameState = new GameState();
