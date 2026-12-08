import Phaser from 'phaser';
import { generateGlitchRoom } from '@/ai/glitchRoom';
import { hasAffordableLockedSkin } from '@/config/cosmetics';
import { GAME, SCENES } from '@/config/game';
import { resolveTheme } from '@/config/theme';
import { createBackground } from '@/core/background';
import { WORLDS } from '@/levels/worlds';
import { assist } from '@/systems/AssistMode';
import { audio } from '@/systems/AudioSynth';
import { gameState } from '@/systems/GameState';
import { formatTimeMs } from '@/systems/RunMetrics';
import { save } from '@/systems/SaveManager';
import type { LevelDef } from '@/types';

interface Card {
  level: LevelDef;
  container: Phaser.GameObjects.Container;
  frame: Phaser.GameObjects.Rectangle;
  locked: boolean;
}

/**
 * Level select. Shows every level in the world, greys out locked ones, and
 * starts the chosen level. Progression is read from the save file.
 */
export class LevelSelectScene extends Phaser.Scene {
  private cards: Card[] = [];
  private selected = 0;
  private launchingGlitch = false;

  constructor() {
    super(SCENES.LEVEL_SELECT);
  }

  create(): void {
    this.cards = [];
    this.launchingGlitch = false;
    audio.duckMusic(false);
    audio.setMusicLayer('compiled');
    audio.startMusic('menu');
    const w = this.scale.width;
    const h = this.scale.height;
    const offsetY = (h - GAME.HEIGHT) / 2;
    const theme = resolveTheme('meadow');
    createBackground(this, theme, w);

    this.add
      .text(w / 2, 42 + offsetY, 'Choose a Level', {
        fontFamily: GAME.FONT,
        fontSize: '38px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#1b2430',
        strokeThickness: 8,
      })
      .setOrigin(0.5);

    this.add
      .text(w / 2, 80 + offsetY, 'Beat a stage to unlock the next  ·  Press U to unlock all', {
        fontFamily: GAME.FONT,
        fontSize: '14px',
        color: '#e6f0ff',
      })
      .setOrigin(0.5);

    const leaderboardBtn = this.add
      .text(24, 22, '[L] Leaderboard', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: '#9ff6ff',
        backgroundColor: '#132238d9',
        padding: { x: 10, y: 5 },
      })
      .setOrigin(0, 0)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.scene.start(SCENES.LEADERBOARD, { from: SCENES.LEVEL_SELECT }));

    leaderboardBtn
      .on('pointerover', () => leaderboardBtn.setColor('#ffd166'))
      .on('pointerout', () => leaderboardBtn.setColor('#9ff6ff'));

    const skinBadge = hasAffordableLockedSkin(save.coinBank, save.ownedSkins) ? ' ★NEW' : '';
    const cosmeticsBtn = this.add
      .text(158, 22, `[B] Skins (${save.coinBank}c)${skinBadge}`, {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: skinBadge ? '#ffd166' : '#ffe9a8',
        backgroundColor: '#132238d9',
        padding: { x: 10, y: 5 },
      })
      .setOrigin(0, 0)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.scene.start(SCENES.COSMETICS, { from: SCENES.LEVEL_SELECT }));

    cosmeticsBtn
      .on('pointerover', () => cosmeticsBtn.setColor('#7ef2d0'))
      .on('pointerout', () => cosmeticsBtn.setColor(skinBadge ? '#ffd166' : '#ffe9a8'));

    const assistLabel = () => `Assist: ${assist.isEnabled ? 'ON' : 'OFF'} [T]`;
    const assistBtn = this.add
      .text(w - 24, 22, assistLabel(), {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: assist.isEnabled ? '#7ef2d0' : '#c9d6e8',
        backgroundColor: '#16202ecc',
        padding: { x: 10, y: 5 },
      })
      .setOrigin(1, 0)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => {
        const on = assist.toggle();
        assistBtn.setText(assistLabel()).setColor(on ? '#7ef2d0' : '#c9d6e8');
      });

    let worldIndex = 0;
    for (const world of WORLDS) {
      this.add
        .text(w / 2, 114 + offsetY + worldIndex * 260, `${world.name}  ·  Signal & Cipher`, {
          fontFamily: GAME.MONO,
          fontSize: '13px',
          color: '#ffe9a8',
        })
        .setOrigin(0.5);

      const cols = 3;
      const cardW = 230;
      const cardH = 132;
      const gapX = 28;
      const gapY = 18;
      const baseY = 200 + offsetY + worldIndex * 260;

      world.levels.forEach((level, localIndex) => {
        const row = Math.floor(localIndex / cols);
        const col = localIndex % cols;
        const rowCount = Math.min(cols, world.levels.length - row * cols);
        const rowWidth = rowCount * cardW + (rowCount - 1) * gapX;
        const x = w / 2 - rowWidth / 2 + cardW / 2 + col * (cardW + gapX);
        const y = baseY + row * (cardH + gapY);
        this.createCard(level, x, y, cardW, cardH);
      });
      worldIndex += 1;
    }

    const glitchBtnBg = this.add
      .rectangle(w / 2, 462 + offsetY, 340, 36, 0x16243a, 0.94)
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    glitchBtnBg.setStrokeStyle(1.5, 0x38e8ff, 0.75);

    const glitchBtnText = this.add
      .text(w / 2, 462 + offsetY, '[G]  Generate Bonus Glitch Room', {
        fontFamily: GAME.MONO,
        fontSize: '13px',
        color: '#9ff6ff',
      })
      .setOrigin(0.5);

    const launchGlitch = () => {
      if (this.launchingGlitch) return;
      this.launchingGlitch = true;
      glitchBtnText.setText('Compiling Glitch Room...').setColor('#ffd166');
      void generateGlitchRoom({
        knownStatus: gameState.aiStatus === 'offline' ? 'offline' : 'checking',
        timeoutMs: 3000,
        onStatus: (status) => gameState.setAiStatus(status),
      }).then((result) => {
        if (!this.sys.isActive()) return;
        gameState.startRun(result.level.id);
        this.scene.start(SCENES.GAME, { levelId: result.level.id });
      });
    };

    glitchBtnBg
      .on('pointerover', () => glitchBtnBg.setFillStyle(0x1e3554, 0.98))
      .on('pointerout', () => glitchBtnBg.setFillStyle(0x16243a, 0.94))
      .on('pointerdown', launchGlitch);

    this.add
      .text(
        w / 2,
        h - 22,
        '←→↑↓ select · ENTER play · B cosmetics · G glitch · L board · T assist · U unlock · ESC back',
        { fontFamily: GAME.MONO, fontSize: '11px', color: '#dbe7ff' },
      )
      .setOrigin(0.5);

    this.select(0);

    this.input.keyboard?.on('keydown-LEFT', () => this.move(-1));
    this.input.keyboard?.on('keydown-RIGHT', () => this.move(1));
    this.input.keyboard?.on('keydown-A', () => this.move(-1));
    this.input.keyboard?.on('keydown-D', () => this.move(1));
    this.input.keyboard?.on('keydown-UP', () => this.move(-3));
    this.input.keyboard?.on('keydown-W', () => this.move(-3));
    this.input.keyboard?.on('keydown-DOWN', () => this.move(3));
    this.input.keyboard?.on('keydown-S', () => this.move(3));
    this.input.keyboard?.on('keydown-T', () => {
      const on = assist.toggle();
      assistBtn.setText(assistLabel()).setColor(on ? '#7ef2d0' : '#c9d6e8');
    });
    this.input.keyboard?.on('keydown-B', () =>
      this.scene.start(SCENES.COSMETICS, { from: SCENES.LEVEL_SELECT }),
    );
    this.input.keyboard?.on('keydown-L', () =>
      this.scene.start(SCENES.LEADERBOARD, { from: SCENES.LEVEL_SELECT }),
    );
    this.input.keyboard?.on('keydown-G', launchGlitch);
    this.input.keyboard?.on('keydown-ENTER', () => this.startSelected());
    this.input.keyboard?.on('keydown-SPACE', () => this.startSelected());
    this.input.keyboard?.on('keydown-U', () => {
      save.unlockAll(WORLDS.flatMap((w) => w.levels.map((l) => l.id)));
      this.scene.restart();
    });
    this.input.keyboard?.on('keydown-ESC', () => this.scene.start(SCENES.TITLE));
    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => {
      const match = /^Digit([1-9])$/.exec(event.code);
      if (!match) return;
      const index = Number(match[1]) - 1;
      if (index < this.cards.length) {
        this.select(index);
        this.startSelected();
      }
    });

    const onResize = (size: Phaser.Structs.Size) => {
      if (!this.sys.isActive()) return;
      if (size.width === w && size.height === h) return;
      this.scene.restart();
    };
    this.scale.on('resize', onResize);
    this.events.once('shutdown', () => {
      this.scale.off('resize', onResize);
    });
  }

  private createCard(
    level: LevelDef,
    x: number,
    y: number,
    width: number,
    height: number,
  ): void {
    const unlocked = save.isUnlocked(level.id);

    const frame = this.add.rectangle(0, 0, width, height, 0x16202e, 0.92).setOrigin(0.5);
    frame.setStrokeStyle(2, 0xffffff, 0.2);

    const accentColor =
      level.theme === 'overclock' ? 0xff6b8b : level.theme === 'cipher' ? 0x38e8ff : 0xffd166;
    const accentStripe = this.add
      .rectangle(-width / 2 + 4, 0, 5, height - 16, accentColor, unlocked ? 0.88 : 0.25)
      .setOrigin(0.5);

    const number = this.add
      .text(0, -height / 2 + 8, level.id, {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: '#9fb4cc',
      })
      .setOrigin(0.5, 0);

    const name = this.add
      .text(0, -18, level.name, {
        fontFamily: GAME.FONT,
        fontSize: '20px',
        color: unlocked ? '#ffffff' : '#7d8ea6',
        align: 'center',
        wordWrap: { width: width - 26 },
      })
      .setOrigin(0.5);

    const best = save.bestFor(level.id);
    const medalPart = best?.medal ? `[${best.medal}] ` : '';
    const timePart = best?.bestTimeMs !== undefined ? ` · ${formatTimeMs(best.bestTimeMs)}` : '';
    const statsLabel = best
      ? `${medalPart}${best.coins}c · ${best.score}pts${timePart}`
      : 'not played yet';

    const stats = this.add
      .text(0, 20, statsLabel, {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        color: best?.medal === 'S' ? '#ffd166' : '#b9c9dd',
        align: 'center',
      })
      .setOrigin(0.5);

    const badge = this.add
      .text(0, height / 2 - 20, unlocked ? 'PLAY' : 'LOCKED', {
        fontFamily: GAME.FONT,
        fontSize: '13px',
        fontStyle: 'bold',
        color: unlocked ? '#7ef2d0' : '#c98a8a',
      })
      .setOrigin(0.5);

    const container = this.add.container(x, y, [frame, accentStripe, number, name, stats, badge]);
    container.setSize(width, height);
    container.setInteractive({ useHandCursor: true });

    const cardIndex = this.cards.length;
    container.on('pointerover', () => this.select(cardIndex));
    container.on('pointerdown', () => {
      this.select(cardIndex);
      this.startSelected();
    });

    this.cards.push({ level, container, frame, locked: !unlocked });
  }

  private select(index: number): void {
    if (this.cards.length === 0) return;
    this.selected = (index + this.cards.length) % this.cards.length;
    this.cards.forEach((card, i) => {
      const active = i === this.selected;
      card.frame.setStrokeStyle(active ? 3 : 2, active ? 0xffd166 : 0xffffff, active ? 0.95 : 0.2);
      card.frame.setFillStyle(active ? 0x1f2d40 : 0x16202e, 0.94);
    });
  }

  private move(delta: number): void {
    this.select(this.selected + delta);
  }

  private startSelected(): void {
    const card = this.cards[this.selected];
    if (!card) return;

    if (card.locked) {
      this.cameras.main.shake(120, 0.004);
      return;
    }

    gameState.startRun(card.level.id);
    this.scene.start(SCENES.GAME, { levelId: card.level.id });
  }
}
