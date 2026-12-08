import Phaser from 'phaser';
import { generateGlitchRoom } from '@/ai/glitchRoom';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { drawCornerTicks, UI_THEME } from '@/config/uiTheme';
import { bus } from '@/core/EventBus';
import { getLevel, isRuntimeLevel, nextLevel } from '@/levels/worlds';
import { audio } from '@/systems/AudioSynth';
import { gameState } from '@/systems/GameState';
import { formatTimeMs, MUTATOR_LABELS } from '@/systems/RunMetrics';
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
    audio.stopMusic();
    const complete = data.outcome === 'complete';
    const isGlitch = isRuntimeLevel(data.levelId);
    const level = getLevel(data.levelId);
    const next = nextLevel(data.levelId);
    const best = isGlitch ? undefined : save.bestFor(data.levelId);

    const w = this.scale.width;
    const h = this.scale.height;
    const cx = w / 2;
    const offsetY = (h - GAME.HEIGHT) / 2;

    this.add
      .rectangle(0, 0, w, h, complete ? 0x0b1d19 : 0x221017, 0.94)
      .setOrigin(0)
      .setDepth(DEPTH.background);

    const cardY = 216 + offsetY;
    const cardW = 580;
    const cardH = complete ? 330 : 300;
    const card = this.add
      .rectangle(cx, cardY, cardW, cardH, UI_THEME.panelBg, 0.95)
      .setOrigin(0.5)
      .setDepth(DEPTH.background + 1);
    card.setStrokeStyle(2, complete ? UI_THEME.mintBorder : UI_THEME.crimsonBorder, 0.55);
    drawCornerTicks(
      this,
      cx,
      cardY,
      cardW,
      cardH,
      complete ? UI_THEME.cyanBorder : UI_THEME.crimsonBorder,
      DEPTH.overlay,
    );

    if (complete && data.timeBonus) {
      const tbColor =
        data.timeBonus.tier === 'S'
          ? '#ffd166'
          : data.timeBonus.tier === 'A'
            ? '#38e8ff'
            : '#dbe7ff';
      const tbHex =
        data.timeBonus.tier === 'S'
          ? 0xffd166
          : data.timeBonus.tier === 'A'
            ? 0x38e8ff
            : 0xdbe7ff;
      const tbPill = this.add
        .rectangle(cx, 28 + offsetY, 540, 24, 0x102238, 0.96)
        .setOrigin(0.5)
        .setDepth(DEPTH.overlay);
      tbPill.setStrokeStyle(1.5, tbHex, 0.85);
      this.add
        .text(cx, 28 + offsetY, data.timeBonus.bannerText, {
          fontFamily: GAME.MONO,
          fontSize: '11px',
          fontStyle: 'bold',
          color: tbColor,
        })
        .setOrigin(0.5)
        .setDepth(DEPTH.overlay + 1);
    }

    this.add
      .text(cx, 76 + offsetY, complete ? 'LEVEL COMPLETE' : 'GAME OVER', {
        fontFamily: GAME.FONT,
        fontSize: '34px',
        fontStyle: 'bold',
        color: complete ? '#b7f0c8' : '#ffb4b4',
        stroke: '#0b1220',
        strokeThickness: 8,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    const mutatorTag =
      data.mutator && data.mutator !== 'none' ? `  |  ${MUTATOR_LABELS[data.mutator]}` : '';
    this.add
      .text(cx, 106 + offsetY, `${level?.name ?? data.levelId}${mutatorTag}`, {
        fontFamily: GAME.FONT,
        fontSize: '14px',
        color: '#eaf3ff',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    if (complete && data.medal) {
      const medalColor =
        data.medal === 'S' ? '#ffd166' : data.medal === 'A' ? '#38e8ff' : '#dbe7ff';
      const medalHex = data.medal === 'S' ? 0xffd166 : data.medal === 'A' ? 0x38e8ff : 0xdbe7ff;
      const badgeBox = this.add
        .rectangle(cx + 242, 90 + offsetY, 50, 50, 0x132236, 0.96)
        .setOrigin(0.5)
        .setDepth(DEPTH.overlay);
      badgeBox.setStrokeStyle(2, medalHex, 0.85);

      this.add
        .text(cx + 242, 74 + offsetY, 'RANK', {
          fontFamily: GAME.MONO,
          fontSize: '9px',
          color: '#9fb4cc',
        })
        .setOrigin(0.5)
        .setDepth(DEPTH.overlay + 1);

      this.add
        .text(cx + 242, 95 + offsetY, data.medal, {
          fontFamily: GAME.FONT,
          fontSize: '24px',
          fontStyle: 'bold',
          color: medalColor,
        })
        .setOrigin(0.5)
        .setDepth(DEPTH.overlay + 1);
    }

    this.add
      .rectangle(cx, 126 + offsetY, 490, 1, 0xffffff, 0.14)
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    const breakdown = data.breakdown;
    const banked = data.bankedCoins ?? 0;
    const deaths = data.deaths ?? 0;
    const hitWord = deaths === 1 ? 'hit' : 'hits';
    const rows: Array<[string, string, string?]> =
      complete && breakdown
        ? [
            ['Enemy Kills & Combos', `+${breakdown.enemyScore}`],
            [`Coins (${data.coins} x 25)`, `+${breakdown.coinBonus}`],
            [
              'Perfect Stage Coins',
              breakdown.perfectCoinsBonus > 0 ? `+${breakdown.perfectCoinsBonus} *` : '+0',
              breakdown.perfectCoinsBonus > 0 ? '#ffd166' : undefined,
            ],
            [
              `Time Bonus (${formatTimeMs(data.elapsedMs ?? 0)})`,
              `+${breakdown.speedBonus}`,
              '#9ff6ff',
            ],
            [
              `No-Death (${deaths} ${hitWord})`,
              `+${breakdown.noDeathBonus}`,
              breakdown.noDeathBonus > 0 ? '#7ef2d0' : undefined,
            ],
            [
              'High-Flag / Mutator',
              `+${breakdown.flagBonus + breakdown.mutatorBonus}`,
              breakdown.flagBonus + breakdown.mutatorBonus > 0 ? '#ffd166' : undefined,
            ],
            ['TOTAL SCORE', `${breakdown.total}`, '#ffd166'],
          ]
        : [
            ['Coins collected', `${data.coins}`],
            ['Score', `${data.score}`],
            ...(data.elapsedMs !== undefined
              ? [['Clear time', formatTimeMs(data.elapsedMs)] as [string, string]]
              : []),
          ];

    const colLeft = cx - 215;
    const colRight = cx + 215;
    const startRowY = complete && breakdown ? 144 + offsetY : 192 + offsetY;
    const rowStep = complete && breakdown ? 21 : 28;
    rows.forEach(([label, value, highlightColor], index) => {
      const y = startRowY + index * rowStep;
      const isTotal = label === 'TOTAL SCORE';
      this.add
        .text(colLeft, y, label, {
          fontFamily: GAME.MONO,
          fontSize: isTotal ? '14px' : '13px',
          fontStyle: isTotal ? 'bold' : 'normal',
          color: isTotal ? '#ffd166' : '#9fb4cc',
        })
        .setOrigin(0, 0.5)
        .setDepth(DEPTH.overlay);
      this.add
        .text(colRight, y, value, {
          fontFamily: GAME.MONO,
          fontSize: isTotal ? '16px' : '13px',
          fontStyle: 'bold',
          color: highlightColor ?? '#eaf3ff',
        })
        .setOrigin(1, 0.5)
        .setDepth(DEPTH.overlay);
    });

    if (complete) {
      this.add
        .text(
          cx,
          304 + offsetY,
          `+${banked} COINS BANKED  |  Coin Bank: ${save.coinBank}`,
          {
            fontFamily: GAME.MONO,
            fontSize: '12px',
            fontStyle: 'bold',
            color: '#ffe9a8',
            backgroundColor: '#13283ed9',
            padding: { x: 10, y: 4 },
          },
        )
        .setOrigin(0.5)
        .setDepth(DEPTH.overlay);
    }

    if (complete && best) {
      this.add
        .rectangle(cx, 328 + offsetY, 490, 1, 0xffffff, 0.14)
        .setOrigin(0.5)
        .setDepth(DEPTH.overlay);

      const bestTime = best.bestTimeMs !== undefined ? ` | ${formatTimeMs(best.bestTimeMs)}` : '';
      const bestMedal = best.medal ? ` [${best.medal}]` : '';
      this.add
        .text(
          cx,
          350 + offsetY,
          `best${bestMedal}  |  ${best.coins} coins  |  ${best.score} pts${bestTime}`,
          {
            fontFamily: GAME.MONO,
            fontSize: '12px',
            color: '#9fb4cc',
          },
        )
        .setOrigin(0.5)
        .setDepth(DEPTH.overlay);
    }

    const leaderboardBtn = this.add
      .text(cx + 215, 444 + offsetY, '[L] Leaderboard', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: '#9ff6ff',
        backgroundColor: '#16243acc',
        padding: { x: 10, y: 7 },
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.openLeaderboard(isGlitch));

    leaderboardBtn
      .on('pointerover', () => leaderboardBtn.setColor('#ffd166'))
      .on('pointerout', () => leaderboardBtn.setColor('#9ff6ff'));

    if (complete && next) {
      new Button(this, cx, 418 + offsetY, `Next: ${next.name}`, {
        primary: true,
        onClick: () => this.startNext(next.id),
      });
      new Button(this, cx, 470 + offsetY, 'Retry this level', { onClick: () => this.retry() });
    } else if (isGlitch) {
      new Button(this, cx, 418 + offsetY, complete ? 'Next Glitch Room [G]' : 'Try again', {
        primary: true,
        onClick: () => (complete ? this.nextGlitch() : this.retry()),
      });
      new Button(this, cx, 470 + offsetY, 'Back to level select', {
        onClick: () => this.toSelect(),
      });
    } else {
      new Button(this, cx, 418 + offsetY, complete ? 'Back to level select' : 'Try again', {
        primary: true,
        onClick: () => (complete ? this.toSelect() : this.retry()),
      });
      new Button(this, cx, 470 + offsetY, 'Level select', { onClick: () => this.toSelect() });
    }

    this.add
      .text(
        cx,
        h - 20,
        complete && next
          ? 'ENTER  next     R  retry     L  leaderboard     ESC  level select'
          : isGlitch
            ? 'ENTER / ESC  select     G  next glitch     L  leaderboard     R  retry'
            : complete
              ? 'ENTER / ESC  level select     L  leaderboard     R  retry'
              : 'ENTER / R  try again     L  leaderboard     ESC  level select',
        { fontFamily: GAME.MONO, fontSize: '12px', color: '#c9d6e8' },
      )
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.input.keyboard?.on('keydown-ENTER', () => {
      if (complete && next) this.startNext(next.id);
      else if (!complete) this.retry();
      else this.toSelect();
    });
    this.input.keyboard?.on('keydown-ESC', () => this.toSelect());
    this.input.keyboard?.on('keydown-R', () => this.retry());
    this.input.keyboard?.on('keydown-L', () => this.openLeaderboard(isGlitch));
    if (isGlitch) {
      this.input.keyboard?.on('keydown-G', () => this.nextGlitch());
    }

    const onResize = (size: Phaser.Structs.Size) => {
      if (!this.sys.isActive()) return;
      if (size.width === w && size.height === h) return;
      this.scene.restart(this.result);
    };
    this.scale.on('resize', onResize);
    this.events.once('shutdown', () => {
      this.scale.off('resize', onResize);
    });
  }

  private openLeaderboard(isGlitch: boolean): void {
    this.scene.start(SCENES.LEADERBOARD, {
      from: SCENES.RESULT,
      runResult: this.result,
      filter: isGlitch ? 'GLITCH' : this.result.levelId,
    });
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
    gameState.restartStage(this.result.levelId);
    this.scene.start(SCENES.GAME, { levelId: this.result.levelId, respawn: false });
  }

  private toSelect(): void {
    bus.emit('toast', { text: '' });
    gameState.reset();
    this.scene.start(SCENES.LEVEL_SELECT);
  }
}
