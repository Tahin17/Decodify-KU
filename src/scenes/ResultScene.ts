import Phaser from 'phaser';
import { generateGlitchRoom } from '@/ai/glitchRoom';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { bus } from '@/core/EventBus';
import { getLevel, isRuntimeLevel, nextLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { formatTimeMs } from '@/systems/RunMetrics';
import { save } from '@/systems/SaveManager';
import { Button } from '@/ui/Button';
import type { RunResult } from '@/types';

/** End-of-level / game-over screen. */
export class ResultScene extends Phaser.Scene {
  private result!: RunResult;
  private launchingGlitch = false;

  constructor() {
    super(SCENES.RESULT);
  }

  create(data: RunResult): void {
    this.result = data;
    this.launchingGlitch = false;
    const complete = data.outcome === 'complete';
    const isGlitch = isRuntimeLevel(data.levelId);
    const level = getLevel(data.levelId);
    const next = nextLevel(data.levelId);
    const best = isGlitch ? undefined : save.bestFor(data.levelId);

    this.add
      .rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, complete ? 0x0b1d19 : 0x221017, 0.94)
      .setOrigin(0)
      .setDepth(DEPTH.background);

    const card = this.add
      .rectangle(GAME.WIDTH / 2, 212, 520, 260, 0x0d1726, 0.92)
      .setOrigin(0.5)
      .setDepth(DEPTH.background + 1);
    card.setStrokeStyle(2, complete ? 0x7ef2d0 : 0xff6b8b, 0.45);

    this.add
      .text(GAME.WIDTH / 2, 114, complete ? 'LEVEL COMPLETE' : 'GAME OVER', {
        fontFamily: GAME.FONT,
        fontSize: '46px',
        fontStyle: 'bold',
        color: complete ? '#b7f0c8' : '#ffb4b4',
        stroke: '#0b1220',
        strokeThickness: 8,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.add
      .text(GAME.WIDTH / 2, 162, level?.name ?? data.levelId, {
        fontFamily: GAME.FONT,
        fontSize: '19px',
        color: '#eaf3ff',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    if (complete && data.medal) {
      const medalColor =
        data.medal === 'S' ? '#ffd166' : data.medal === 'A' ? '#38e8ff' : '#dbe7ff';
      this.add
        .text(GAME.WIDTH / 2 + 205, 134, data.medal, {
          fontFamily: GAME.FONT,
          fontSize: '44px',
          fontStyle: 'bold',
          color: medalColor,
          stroke: '#09121e',
          strokeThickness: 6,
        })
        .setOrigin(0.5)
        .setDepth(DEPTH.overlay);
    }

    const timeLine =
      data.elapsedMs !== undefined ? `Clear time        ${formatTimeMs(data.elapsedMs)}` : null;
    const medalLine = data.medal ? `Rank medal        [${data.medal}]` : null;
    const lines = complete
      ? [
          `Coins collected   ${data.coins}`,
          `Score             ${data.score}`,
          ...(timeLine ? [timeLine] : []),
          ...(medalLine ? [medalLine] : []),
          `Lives remaining   ${data.lives}`,
        ]
      : [`Coins collected   ${data.coins}`, `Score             ${data.score}`];

    this.add
      .text(GAME.WIDTH / 2, 212, lines.join('\n'), {
        fontFamily: GAME.MONO,
        fontSize: '16px',
        color: '#dbe7ff',
        align: 'center',
        lineSpacing: 6,
      })
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.overlay);

    if (complete && best) {
      const bestTime = best.bestTimeMs !== undefined ? ` · ${formatTimeMs(best.bestTimeMs)}` : '';
      const bestMedal = best.medal ? ` [${best.medal}]` : '';
      this.add
        .text(
          GAME.WIDTH / 2,
          342,
          `best${bestMedal}  ${best.coins} coins · ${best.score} pts${bestTime}`,
          {
            fontFamily: GAME.MONO,
            fontSize: '13px',
            color: '#9fb4cc',
          },
        )
        .setOrigin(0.5)
        .setDepth(DEPTH.overlay);
    }

    if (complete && next) {
      new Button(this, GAME.WIDTH / 2, 392, `Next: ${next.name}`, {
        primary: true,
        onClick: () => this.startNext(next.id),
      });
      new Button(this, GAME.WIDTH / 2, 452, 'Retry this level', { onClick: () => this.retry() });
    } else if (isGlitch) {
      new Button(this, GAME.WIDTH / 2, 392, complete ? 'Next Glitch Room [G]' : 'Try again', {
        primary: true,
        onClick: () => (complete ? this.nextGlitch() : this.retry()),
      });
      new Button(this, GAME.WIDTH / 2, 452, 'Back to level select', {
        onClick: () => this.toSelect(),
      });
    } else {
      new Button(this, GAME.WIDTH / 2, 392, complete ? 'Back to level select' : 'Try again', {
        primary: !complete,
        onClick: () => (complete ? this.toSelect() : this.retry()),
      });
      new Button(this, GAME.WIDTH / 2, 452, 'Level select', { onClick: () => this.toSelect() });
    }

    this.add
      .text(
        GAME.WIDTH / 2,
        GAME.HEIGHT - 26,
        complete && next
          ? 'ENTER  next      R  retry      ESC  level select'
          : isGlitch
            ? 'ENTER / ESC  level select      G  next glitch room      R  retry'
            : 'ENTER / ESC  level select      R  retry',
        { fontFamily: GAME.MONO, fontSize: '12px', color: '#c9d6e8' },
      )
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.input.keyboard?.on('keydown-ENTER', () => {
      if (complete && next) this.startNext(next.id);
      else this.toSelect();
    });
    this.input.keyboard?.on('keydown-ESC', () => this.toSelect());
    this.input.keyboard?.on('keydown-R', () => this.retry());
    if (isGlitch) {
      this.input.keyboard?.on('keydown-G', () => this.nextGlitch());
    }
  }

  private nextGlitch(): void {
    if (this.launchingGlitch) return;
    this.launchingGlitch = true;
    void generateGlitchRoom({
      knownStatus: gameState.aiStatus === 'offline' ? 'offline' : 'checking',
      timeoutMs: 3000,
      onStatus: (status) => gameState.setAiStatus(status),
    }).then((result) => {
      if (!this.sys.isActive()) return;
      gameState.startRun(result.level.id);
      this.scene.start(SCENES.GAME, { levelId: result.level.id });
    });
  }

  private startNext(levelId: string): void {
    gameState.startLevel(levelId);
    this.scene.start(SCENES.GAME, { levelId });
  }

  private retry(): void {
    gameState.startRun(this.result.levelId);
    this.scene.start(SCENES.GAME, { levelId: this.result.levelId });
  }

  private toSelect(): void {
    bus.emit('toast', { text: '' });
    gameState.reset();
    this.scene.start(SCENES.LEVEL_SELECT);
  }
}
