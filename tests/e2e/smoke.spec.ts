import { expect, test, type Page } from '@playwright/test';

/**
 * Comprehensive headless browser E2E tests covering:
 * - Zero pageerror / console.error across every flow
 * - Full-viewport canvas expansion (zero black sidebars)
 * - R restart, pit-fall respawn, Game Over -> Retry, and Pause -> Quit
 * - Full spring bounce height without jump-held clamping
 * - U judge unlock-all -> 1-3, 1-5, and [G] Glitch Room + E/Shift & H hint
 */

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`);
  });
  return errors;
}

async function activeScenes(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    return (game?.scene.getScenes(true) ?? []).map((scene: any) => scene.scene.key as string);
  });
}

async function bootToTitle(page: Page): Promise<void> {
  await page.goto('/');
  await page.waitForFunction(() => {
    const game = (window as { __DECODIFY__?: { isBooted?: boolean } }).__DECODIFY__;
    return Boolean(game?.isBooted);
  });
  await page.waitForTimeout(600);
  await expect.poll(() => activeScenes(page)).toContain('Title');
}

async function bootToLevel(page: Page): Promise<void> {
  await bootToTitle(page);

  await page.keyboard.press('Enter');
  await page.waitForTimeout(350);
  expect(await activeScenes(page)).toContain('LevelSelect');

  await page.keyboard.press('Enter');
  await page.waitForTimeout(650);

  const scenes = await activeScenes(page);
  expect(scenes).toContain('Game');
  expect(scenes).toContain('Hud');
}

test('fills widescreen viewport with zero black sidebars and survives movement + R restart', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  const errors = collectErrors(page);
  await bootToLevel(page);

  const canvasBox = await page.locator('#game canvas').boundingBox();
  expect(canvasBox).not.toBeNull();
  expect(canvasBox!.width).toBeGreaterThanOrEqual(1360);
  expect(canvasBox!.height).toBeGreaterThanOrEqual(760);

  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(350);
  await page.keyboard.press('Space');
  await page.waitForTimeout(350);
  await page.keyboard.up('ArrowRight');

  await page.keyboard.press('KeyR');
  await page.waitForTimeout(600);

  const stateAfterR = await page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    const g = game?.scene.getScene('Game');
    return {
      gameActive: game?.scene.isActive('Game'),
      hudActive: game?.scene.isActive('Hud'),
      dying: g?.dying,
      finished: g?.finished,
      x: g?.player?.x ?? 0,
      paused: g?.physics?.world?.isPaused,
    };
  });

  expect(stateAfterR.gameActive).toBe(true);
  expect(stateAfterR.hudActive).toBe(true);
  expect(stateAfterR.dying).toBe(false);
  expect(stateAfterR.finished).toBe(false);
  expect(stateAfterR.paused).toBe(false);
  expect(stateAfterR.x).toBeLessThan(120);

  // Confirm controls still move the player after R restart.
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(300);
  await page.keyboard.up('ArrowRight');
  const movedX = await page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    return game?.scene.getScene('Game')?.player?.x ?? 0;
  });
  expect(movedX).toBeGreaterThan(stateAfterR.x + 25);

  expect(errors, errors.join('\n')).toEqual([]);
});

test('spring launches player cleanly without holding jump and toast sits below top HUD', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await bootToLevel(page);

  const toastY = await page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    const hud = game?.scene.getScene('Hud');
    return hud?.toast?.y ?? 999;
  });
  expect(toastY).toBeLessThan(120);

  // Place player just above the 1-1 spring at (50, 14) with jump NOT held.
  const startY = await page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    const g = game.scene.getScene('Game');
    const spring = g.groups.springs.getChildren()[0];
    g.player.body.reset(spring.x, spring.y - 26);
    return g.player.y as number;
  });

  let minY = startY;
  for (let i = 0; i < 12; i++) {
    await page.waitForTimeout(45);
    const y = await page.evaluate(() => {
      const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
      return (game?.scene.getScene('Game')?.player?.y as number) ?? 999;
    });
    if (y < minY) minY = y;
  }

  // Spring at -660 px/s (gravity 1300) launches ~165px above startY (well past the 43px jumpCut bug).
  expect(startY - minY).toBeGreaterThan(145);
  expect(errors, errors.join('\n')).toEqual([]);
});

test('pit fall and spike hit respawn at lastSafePos, and R restores 3/3 hearts', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await bootToLevel(page);

  // Move right onto solid ground at x ~ 420 so lastSafePos updates away from start spawn.
  await page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    const g = game.scene.getScene('Game');
    g.player.body.reset(420, 460);
  });
  await page.waitForTimeout(160);

  // Fall 1 into pit -> should respawn near x ~ 420 with 2 lives left (NOT x=80 spawn)
  await page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    const g = game.scene.getScene('Game');
    g.player.body.reset(672, g.level.heightPx + 200);
  });
  await page.waitForTimeout(250);

  const afterFall1 = await page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    const g = game.scene.getScene('Game');
    return {
      gameActive: game.scene.isActive('Game'),
      hudActive: game.scene.isActive('Hud'),
      dying: g?.dying,
      x: g?.player?.x ?? 0,
      livesText: game.scene.getScene('Hud')?.livesText?.text ?? '',
    };
  });
  expect(afterFall1.gameActive).toBe(true);
  expect(afterFall1.hudActive).toBe(true);
  expect(afterFall1.dying).toBe(false);
  expect(afterFall1.x).toBeGreaterThan(350);
  expect(afterFall1.livesText).toBe('♥♥♡');

  // Spike hit -> also respawns at lastSafePos (not spawn) and drops to 1 life
  await page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    const g = game.scene.getScene('Game');
    const spike = g.groups.hazards.getChildren()[0];
    g.player.invulnUntil = 0;
    g.player.body.reset(spike.x, spike.y);
  });
  await page.waitForTimeout(250);
  const afterSpike = await page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    const g = game.scene.getScene('Game');
    return {
      x: g?.player?.x ?? 0,
      livesText: game.scene.getScene('Hud')?.livesText?.text ?? '',
      walkerAlive: g?.groups?.enemies?.getChildren()?.[1]?.alive ?? false,
    };
  });
  expect(afterSpike.x).toBeGreaterThan(350);
  expect(afterSpike.x).toBeLessThan(600);
  expect(afterSpike.livesText).toBe('♥♡♡');
  expect(afterSpike.walkerAlive).toBe(true);

  // Press R -> should restart stage cleanly with 3/3 hearts at spawn (x < 120)
  await page.keyboard.press('KeyR');
  await page.waitForTimeout(600);
  const afterR = await page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    const g = game.scene.getScene('Game');
    return {
      x: g?.player?.x ?? 999,
      livesText: game.scene.getScene('Hud')?.livesText?.text ?? '',
    };
  });
  expect(afterR.x).toBeLessThan(120);
  expect(afterR.livesText).toBe('♥♥♥');

  // Lose all 3 lives via pit falls -> triggers Game Over -> ResultScene -> Enter retries with 3/3 lives
  for (let expectedLives = 2; expectedLives >= 0; expectedLives--) {
    await page.evaluate(() => {
      const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
      const g = game.scene.getScene('Game');
      g.player.body.reset(672, g.level.heightPx + 200);
    });
    if (expectedLives > 0) {
      await page.waitForFunction(
        (exp) => {
          const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
          const hud = game?.scene.getScene('Hud');
          const hearts = (hud?.livesText?.text ?? '').split('♥').length - 1;
          return hearts === exp;
        },
        expectedLives,
        { timeout: 4000 },
      );
    }
  }

  await page.waitForFunction(
    () => (window as { __DECODIFY__?: any }).__DECODIFY__.scene.isActive('Result'),
    null,
    { timeout: 8000 },
  );

  const outcome = await page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    return game.scene.getScene('Result')?.result?.outcome ?? null;
  });
  expect(outcome).toBe('gameover');

  // Press Enter ("Try again") -> restarts 1-1 cleanly with 3/3 hearts
  await page.keyboard.press('Enter');
  await page.waitForTimeout(650);
  const scenesAfterRetry = await activeScenes(page);
  expect(scenesAfterRetry).toContain('Game');
  expect(scenesAfterRetry).toContain('Hud');
  const retryLives = await page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    return game.scene.getScene('Hud')?.livesText?.text ?? '';
  });
  expect(retryLives).toBe('♥♥♥');
  expect(errors, errors.join('\n')).toEqual([]);
});

test('completing 1-1 unlocks 1-2 and Enter starts the next level', async ({ page }) => {
  const errors = collectErrors(page);
  await bootToLevel(page);

  await page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    const scene = game.scene.getScene('Game');
    scene.player.body.reset(scene.level.goal.x, scene.level.goal.y - 30);
  });

  await page.waitForFunction(
    () => (window as { __DECODIFY__?: any }).__DECODIFY__.scene.isActive('Result'),
    null,
    { timeout: 8000 },
  );

  const result = await page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    const scene = game.scene.getScene('Result');
    const save = JSON.parse(localStorage.getItem('decodify.save.v1') ?? 'null');
    return {
      outcome: scene?.result?.outcome ?? null,
      unlocked: save?.unlocked ?? [],
      best: save?.best ?? {},
    };
  });

  expect(result.outcome).toBe('complete');
  expect(result.unlocked).toContain('1-2');
  expect(result.best['1-1']).toBeTruthy();

  await page.keyboard.press('Enter');
  await page.waitForFunction(
    () => {
      const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
      const scene = game.scene.getScene('Game');
      return game.scene.isActive('Game') && scene?.levelDef?.id === '1-2';
    },
    null,
    { timeout: 8000 },
  );

  expect(await activeScenes(page)).toContain('Hud');
  expect(errors, errors.join('\n')).toEqual([]);
});

test('U unlock-all opens 1-3, 1-5, and G Glitch Room with Pulse, Hint, and R restart', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await bootToTitle(page);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(350);

  // Unlock all 5 stages via judge shortcut U
  await page.keyboard.press('KeyU');
  await page.waitForTimeout(350);

  // Quick-play 1-3 via Digit3
  await page.keyboard.press('Digit3');
  await page.waitForTimeout(650);

  let levelId = await page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    return game?.scene.getScene('Game')?.levelDef?.id ?? null;
  });
  expect(levelId).toBe('1-3');

  // Pulse E -> Source layer, press H -> Hint, press R -> back to Compiled
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(250);
  const layerAfterPulse = await page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    return game?.scene.getScene('Game')?.decoder?.layer ?? null;
  });
  expect(layerAfterPulse).toBe('source');

  await page.keyboard.press('KeyH');
  await page.waitForTimeout(400);

  await page.keyboard.press('KeyR');
  await page.waitForTimeout(650);
  const layerAfterRestart = await page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    return game?.scene.getScene('Game')?.decoder?.layer ?? null;
  });
  expect(layerAfterRestart).toBe('compiled');

  // Pause (Esc) -> Quit (Q) -> LevelSelect -> Digit5 (1-5)
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);
  await page.keyboard.press('KeyQ');
  await page.waitForTimeout(350);
  await page.keyboard.press('Digit5');
  await page.waitForTimeout(650);

  const stage5Info = await page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    const g = game?.scene.getScene('Game');
    return {
      id: g?.levelDef?.id ?? null,
      nodes: g?.groups?.logicNodes?.getChildren()?.length ?? 0,
      gates: g?.groups?.laserGates?.getChildren()?.length ?? 0,
    };
  });
  expect(stage5Info).toEqual({ id: '1-5', nodes: 3, gates: 1 });

  // Pause -> Quit -> [G] Bonus Glitch Room
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);
  await page.keyboard.press('KeyQ');
  await page.waitForTimeout(350);
  await page.keyboard.press('KeyG');
  await page.waitForFunction(
    () => (window as { __DECODIFY__?: any }).__DECODIFY__?.scene.isActive('Game'),
    null,
    { timeout: 8000 },
  );
  await page.waitForTimeout(400);

  levelId = await page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    return game?.scene.getScene('Game')?.levelDef?.id ?? null;
  });
  expect(levelId).toMatch(/^ai-glitch-/);

  await page.keyboard.press('KeyR');
  await page.waitForTimeout(600);
  expect(await activeScenes(page)).toContain('Game');
  expect(errors, errors.join('\n')).toEqual([]);
});

test('Cosmetics [B], Leaderboard [L], Coin Bank deposit, and Time Bonus banner work end-to-end', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await bootToTitle(page);

  // Seed Coin Bank cleanly via SaveManager storage and reload Title to inspect badge + open Cosmetics [B]
  await page.evaluate(() => {
    const save = {
      version: 1,
      unlocked: ['1-1'],
      best: {},
      coinBank: 40,
      ownedSkins: ['classic'],
      equippedSkin: 'classic',
    };
    localStorage.setItem('decodify.save.v1', JSON.stringify(save));
  });
  await bootToTitle(page);

  await page.keyboard.press('KeyB');
  await expect.poll(() => activeScenes(page)).toContain('Cosmetics');
  await page.waitForTimeout(250);

  // Move right to Neon Visor (30c) and press Enter to unlock & equip
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(200);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(250);

  const afterBuy = await page.evaluate(() => {
    const save = JSON.parse(localStorage.getItem('decodify.save.v1') ?? '{}');
    return {
      coinBank: save.coinBank,
      equippedSkin: save.equippedSkin,
      ownedSkins: save.ownedSkins,
    };
  });

  expect(errors, errors.join('\n')).toEqual([]);
  expect(afterBuy).toEqual({
    coinBank: 10,
    equippedSkin: 'visor',
    ownedSkins: ['classic', 'visor'],
  });

  // Back to Title -> [L] Leaderboard -> Back -> Play -> clear 1-1 & verify Time Bonus banner
  await page.keyboard.press('Escape');
  await expect.poll(() => activeScenes(page)).toContain('Title');
  await page.keyboard.press('KeyL');
  await expect.poll(() => activeScenes(page)).toContain('Leaderboard');
  await page.keyboard.press('Escape');
  await expect.poll(() => activeScenes(page)).toContain('Title');

  await page.keyboard.press('Enter');
  await expect.poll(() => activeScenes(page)).toContain('LevelSelect');
  await page.keyboard.press('Enter');
  await expect.poll(() => activeScenes(page)).toContain('Game');

  await page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    const g = game.scene.getScene('Game');
    g.player.body.reset(g.level.goal.x, g.level.goal.y - 30);
  });

  await page.waitForFunction(
    () => {
      const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
      const hud = game?.scene.getScene('Hud');
      return (hud?.timeBonusText?.text ?? '').includes('TIME BONUS AWARDED!');
    },
    null,
    { timeout: 5000 },
  );

  await page.waitForFunction(
    () => (window as { __DECODIFY__?: any }).__DECODIFY__?.scene.isActive('Result'),
    null,
    { timeout: 8000 },
  );

  expect(errors, errors.join('\n')).toEqual([]);
});
