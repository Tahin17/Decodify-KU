import { describe, expect, it } from 'vitest';
import { gameState } from '@/systems/GameState';
import { computeSafeGroundPoint } from '@/systems/SafeRespawn';

describe('computeSafeGroundPoint', () => {
  const solidCols = new Set([2, 3, 4, 5, 6]);
  const hazardTiles = new Set(['4,14']);
  const isSolidAt = (px: number, py: number) => {
    const col = Math.floor(px / 32);
    const row = Math.floor(py / 32);
    return row === 15 && solidCols.has(col);
  };
  const isHazardAt = (px: number, py: number) => {
    const col = Math.floor(px / 32);
    const row = Math.floor(py / 32);
    return hazardTiles.has(`${col},${row}`);
  };

  it('returns null when airborne or standing on dynamic support', () => {
    expect(
      computeSafeGroundPoint({
        playerX: 112,
        playerY: 467,
        playerBottom: 480,
        playerHalfW: 8,
        grounded: false,
        onDynamicSupport: false,
        tileSize: 32,
        isSolidAt,
        isHazardAt,
      }),
    ).toBeNull();

    expect(
      computeSafeGroundPoint({
        playerX: 112,
        playerY: 467,
        playerBottom: 480,
        playerHalfW: 8,
        grounded: true,
        onDynamicSupport: true,
        tileSize: 32,
        isSolidAt,
        isHazardAt,
      }),
    ).toBeNull();
  });

  it('rejects positions overlapping spikes or tile hazards', () => {
    expect(
      computeSafeGroundPoint({
        playerX: 144, // col 4 -> spike tile
        playerY: 467,
        playerBottom: 480,
        playerHalfW: 8,
        grounded: true,
        onDynamicSupport: false,
        tileSize: 32,
        isSolidAt,
        isHazardAt,
      }),
    ).toBeNull();
  });

  it('insets away from left and right cliff edges so respawn stays on solid ground', () => {
    // Left cliff edge at col 2 (x = 64..96); col 1 is a pit.
    const leftEdge = computeSafeGroundPoint({
      playerX: 66,
      playerY: 467,
      playerBottom: 480,
      playerHalfW: 8,
      grounded: true,
      onDynamicSupport: false,
      tileSize: 32,
      isSolidAt,
      isHazardAt,
    });
    expect(leftEdge).not.toBeNull();
    expect(leftEdge!.x).toBeGreaterThanOrEqual(64 + 8 + 6);

    // Right cliff edge at col 6 (x = 192..224); col 7 is a pit.
    const rightEdge = computeSafeGroundPoint({
      playerX: 222,
      playerY: 467,
      playerBottom: 480,
      playerHalfW: 8,
      grounded: true,
      onDynamicSupport: false,
      tileSize: 32,
      isSolidAt,
      isHazardAt,
    });
    expect(rightEdge).not.toBeNull();
    expect(rightEdge!.x).toBeLessThanOrEqual(224 - 8 - 6);
  });
});

describe('GameState full-HP R restart', () => {
  it('restores 3/3 lives and stage baseline coins/score while resetting stage metrics', () => {
    gameState.reset();
    gameState.startRun('1-1');
    gameState.addCoin(); // 1 coin, 10 score
    gameState.startLevel('1-3', false); // snapshot baseline = 1 coin, 10 score

    gameState.addCoin(); // +1 coin, +10 score in 1-3
    gameState.addTime(14_200);
    gameState.recordSwap();
    gameState.recordDeath();
    gameState.loseLife(); // lives = 2
    gameState.loseLife(); // lives = 1

    expect(gameState.lives).toBe(1);
    expect(gameState.coins).toBe(2);

    gameState.restartStage('1-3');
    expect(gameState.lives).toBe(3);
    expect(gameState.coins).toBe(1);
    expect(gameState.score).toBe(10);
    expect(gameState.levelCoins).toBe(0);
    expect(gameState.levelElapsedMs).toBe(0);
    expect(gameState.levelDeaths).toBe(0);
    expect(gameState.levelSwaps).toBe(0);
  });
});
