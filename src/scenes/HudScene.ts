import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { getLevel } from '@/levels/worlds';
import { assist } from '@/systems/AssistMode';
import { audio } from '@/systems/AudioSynth';
import { MAX_PLAYER_LIVES } from '@/systems/CoinEconomy';
import { gameState } from '@/systems/GameState';
import { formatTimeMs, getLiveParMilestone, MUTATOR_LABELS } from '@/systems/RunMetrics';
import { TouchControls } from '@/ui/TouchControls';
import type { AiConnectionStatus, GlitchMutator, TimeBonusAward } from '@/types';

/**
 * Heads-up display, running as a parallel scene above the game.
 *
 * It listens to the event bus rather than reaching into GameScene. That keeps
 * the HUD replaceable: delete this file and the game still runs.
 */
export class HudScene extends Phaser.Scene {
  private topBar!: Phaser.GameObjects.Rectangle;
  private titleText!: Phaser.GameObjects.Text;
  private pauseBtn!: Phaser.GameObjects.Text;
  private coinsText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private timerText!: Phaser.GameObjects.Text;
  private aiBadge!: Phaser.GameObjects.Text;
  private assistBadge!: Phaser.GameObjects.Text;
  private parBadge!: Phaser.GameObjects.Text;
  private mutatorBadge!: Phaser.GameObjects.Text;
  private timeBonusBorder!: Phaser.GameObjects.Rectangle;
  private timeBonusText!: Phaser.GameObjects.Text;
  private layerText!: Phaser.GameObjects.Text;
  private livesText!: Phaser.GameObjects.Text;
  private controlsStrip!: Phaser.GameObjects.Text;
  private toast!: Phaser.GameObjects.Text;
  private toastBorder!: Phaser.GameObjects.Rectangle;
  private toastTimer?: Phaser.Time.TimerEvent;
  private touch?: TouchControls;
  private unsubscribers: Array<() => void> = [];
  private levelId = '';

  constructor() {
    super(SCENES.HUD);
  }

  create(data: { levelId?: string }): void {
    this.levelId = data.levelId ?? gameState.currentLevelId;
    const level = getLevel(this.levelId);
    const w = this.scale.width;
    const h = this.scale.height;

    this.topBar = this.add
      .rectangle(0, 0, w, 54, 0x0b1220, 0.5)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud - 1);

    this.add.image(24, 27, TEX.coin).setScrollFactor(0).setDepth(DEPTH.hud);

    this.coinsText = this.add
      .text(40, 27, '', { fontFamily: GAME.FONT, fontSize: '17px', color: '#ffe9a8' })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud);

    this.scoreText = this.add
      .text(80, 27, '', { fontFamily: GAME.MONO, fontSize: '13px', color: '#dbe7ff' })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud);

    this.timerText = this.add
      .text(192, 27, formatTimeMs(gameState.levelElapsedMs), {
        fontFamily: GAME.MONO,
        fontSize: '13px',
        color: '#9ff6ff',
      })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud);

    const initialPar = getLiveParMilestone(this.levelId, gameState.levelElapsedMs);
    this.parBadge = this.add
      .text(264, 27, initialPar.label, {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        color: initialPar.color,
        backgroundColor: '#132238cc',
        padding: { x: 6, y: 3 },
      })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud);

    this.titleText = this.add
      .text(w / 2, 16, level?.name ?? '', {
        fontFamily: GAME.FONT,
        fontSize: '17px',
        color: '#ffffff',
      })
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.hud)
      .setShadow(0, 2, '#00000088', 3);

    this.assistBadge = this.add
      .text(w / 2, 41, 'ASSIST ON', {
        fontFamily: GAME.MONO,
        fontSize: '10px',
        color: '#7ef2d0',
      })
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.hud)
      .setVisible(assist.isEnabled);

    this.mutatorBadge = this.add
      .text(w - 14, 62, '', {
        fontFamily: GAME.MONO,
        fontSize: '10px',
        color: '#ffb457',
        backgroundColor: '#16202ecc',
        padding: { x: 7, y: 3 },
      })
      .setOrigin(1, 0)
      .setDepth(DEPTH.hud)
      .setVisible(false);

    this.timeBonusBorder = this.add
      .rectangle(w / 2, 78, 480, 36, 0x091628, 0.95)
      .setOrigin(0.5)
      .setDepth(DEPTH.hud + 2)
      .setStrokeStyle(2, 0xffd166, 0.92)
      .setAlpha(0);

    this.timeBonusText = this.add
      .text(w / 2, 78, '', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#ffd166',
        align: 'center',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud + 3)
      .setAlpha(0);

    this.aiBadge = this.add
      .text(w - 295, 27, 'AI: CHECK', {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        color: '#b9c9dd',
        backgroundColor: '#16202ecc',
        padding: { x: 7, y: 4 },
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud);

    this.layerText = this.add
      .text(w - 150, 27, 'COMPILED', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: '#ffd166',
        backgroundColor: '#16202ecc',
        padding: { x: 8, y: 4 },
      })
      .setOrigin(1, 0.5)
      .setDepth(DEPTH.hud);

    this.livesText = this.add
      .text(w - 52, 27, '', { fontFamily: GAME.FONT, fontSize: '19px', color: '#ff8ba5' })
      .setOrigin(1, 0.5)
      .setDepth(DEPTH.hud);

    this.pauseBtn = this.add
      .text(w - 22, 27, '❚❚', {
        fontFamily: GAME.MONO,
        fontSize: '16px',
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.pauseGame());

    this.controlsStrip = this.add
      .text(
        w / 2,
        h - 16,
        `E / Shift: Pulse   ·   H: Hint   ·   M: ${audio.isMuted ? 'Unmute' : 'Mute'}   ·   R: Restart   ·   ~: Tune`,
        {
          fontFamily: GAME.MONO,
          fontSize: '11px',
          color: '#dbe7ff',
          backgroundColor: '#0b122099',
          padding: { x: 10, y: 3 },
        },
      )
      .setOrigin(0.5)
      .setDepth(DEPTH.hud);

    // Top-center toast right below the 54px HUD bar so terrain & hazards stay unobstructed.
    this.toastBorder = this.add
      .rectangle(w / 2, 78, 180, 28, 0x071426, 0.86)
      .setOrigin(0.5)
      .setDepth(DEPTH.hud)
      .setStrokeStyle(1.2, 0x38e8ff, 0.72)
      .setAlpha(0);

    this.toast = this.add
      .text(w / 2, 78, '', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: '#9ff6ff',
        padding: { x: 12, y: 5 },
        align: 'center',
        wordWrap: { width: Math.min(540, w - 80) },
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud + 1)
      .setAlpha(0);

    const onResize = (size: Phaser.Structs.Size) => {
      if (!this.sys.isActive()) return;
      this.layoutHud(size.width, size.height);
    };
    this.scale.on('resize', onResize);

    this.refreshStats();
    this.refreshAiBadge(gameState.aiStatus);
    this.refreshMutator(gameState.activeMutator);
    this.layoutHud(w, h);

    this.unsubscribers.push(
      bus.on('coins:changed', () => this.refreshStats()),
      bus.on('score:changed', () => this.refreshStats()),
      bus.on('lives:changed', () => this.refreshStats()),
      bus.on('mutator:changed', ({ mutator }) => this.refreshMutator(mutator)),
      bus.on('timebonus:awarded', (award) => this.showTimeBonusBanner(award)),
      bus.on('timer:tick', ({ elapsedMs }) => {
        if (this.timerText.active) this.timerText.setText(formatTimeMs(elapsedMs));
        if (this.parBadge.active) {
          const target = getLiveParMilestone(this.levelId, elapsedMs);
          this.parBadge.setText(target.label).setColor(target.color);
        }
      }),
      bus.on('ai:status', ({ status }) => this.refreshAiBadge(status)),
      bus.on('assist:changed', ({ enabled }) => {
        if (this.assistBadge.active) this.assistBadge.setVisible(enabled);
      }),
      bus.on('audio:muted', ({ muted }) => {
        if (this.controlsStrip.active) {
          this.controlsStrip.setText(
            `E / Shift: Pulse   ·   H: Hint   ·   M: ${muted ? 'Unmute' : 'Mute'}   ·   R: Restart   ·   ~: Tune`,
          );
        }
      }),
      bus.on('decoder:changed', ({ layer, blocked }) => this.refreshLayer(layer, blocked)),
      bus.on('toast', ({ text }) => this.showToast(text)),
    );

    if (level?.hint) {
      this.time.delayedCall(400, () => this.showToast(level.hint ?? ''));
    }

    if (typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches) {
      this.touch = new TouchControls(this);
    }

    this.events.once('shutdown', () => {
      this.scale.off('resize', onResize);
      this.toastTimer?.remove(false);
      this.toastTimer = undefined;
      this.unsubscribers.forEach((off) => off());
      this.unsubscribers = [];
      this.touch?.destroy();
      this.touch = undefined;
    });
  }

  private layoutHud(w: number, h: number): void {
    this.topBar.setSize(w, 54);
    this.titleText.setX(w / 2);
    this.assistBadge.setX(w / 2);

    if (w < 1100) {
      this.timerText.setPosition(192, 18);
      this.parBadge.setPosition(192, 40).setFontSize('10px');
      this.aiBadge.setX(w - 280);
      this.layerText.setX(w - 146);
    } else {
      this.timerText.setPosition(192, 27);
      this.parBadge.setPosition(264, 27).setFontSize('11px');
      this.aiBadge.setX(w - 295);
      this.layerText.setX(w - 150);
    }

    this.mutatorBadge.setPosition(w - 14, 62);
    this.livesText.setX(w - 52);
    this.pauseBtn.setX(w - 22);
    this.controlsStrip.setPosition(w / 2, h - 16);
    this.toast.setX(w / 2);
    this.toastBorder.setX(w / 2);
    this.timeBonusText.setX(w / 2);
    this.timeBonusBorder.setX(w / 2);
  }

  private refreshStats(): void {
    this.coinsText.setText(`${gameState.coins}`);
    this.scoreText.setText(`SCORE ${gameState.score}`);
    const filled = '♥'.repeat(gameState.lives);
    const empty = '♡'.repeat(Math.max(0, MAX_PLAYER_LIVES - gameState.lives));
    this.livesText.setText(filled + empty);
  }

  private showTimeBonusBanner(award: TimeBonusAward): void {
    this.showToast('');
    const color =
      award.tier === 'S' ? '#ffd166' : award.tier === 'A' ? '#38e8ff' : '#dbe7ff';
    const borderHex =
      award.tier === 'S' ? 0xffd166 : award.tier === 'A' ? 0x38e8ff : 0xdbe7ff;

    this.timeBonusText.setText(award.bannerText).setColor(color).setY(52).setAlpha(0);
    this.timeBonusBorder
      .setSize(Math.max(360, this.timeBonusText.width + 28), 36)
      .setStrokeStyle(2, borderHex, 0.94)
      .setY(52)
      .setAlpha(0);

    this.tweens.killTweensOf(this.timeBonusText);
    this.tweens.killTweensOf(this.timeBonusBorder);
    this.tweens.add({
      targets: [this.timeBonusText, this.timeBonusBorder],
      y: 78,
      alpha: 1,
      duration: 240,
      ease: 'Back.easeOut',
    });
  }

  private refreshMutator(mutator: GlitchMutator): void {
    if (!this.mutatorBadge.active) return;
    if (mutator === 'none') {
      this.mutatorBadge.setVisible(false);
    } else {
      this.mutatorBadge.setText(`MUTATOR: ${MUTATOR_LABELS[mutator]}`).setVisible(true);
    }
  }

  private refreshLayer(layer: 'compiled' | 'source', blocked?: boolean): void {
    if (blocked) {
      this.layerText.setText('BLOCKED!').setColor('#ff8a8a');
      this.time.delayedCall(260, () => {
        if (this.layerText.active) this.refreshLayer(layer);
      });
      return;
    }

    if (layer === 'source') {
      this.layerText.setText('SOURCE').setColor('#38e8ff');
    } else {
      this.layerText.setText('COMPILED').setColor('#ffd166');
    }
  }

  private refreshAiBadge(status: AiConnectionStatus): void {
    if (!this.aiBadge.active) return;
    if (status === 'live') {
      this.aiBadge.setText('AI: LIVE').setColor('#7ef2d0');
    } else if (status === 'offline') {
      this.aiBadge.setText('AI: OFFLINE').setColor('#f4a261');
    } else {
      this.aiBadge.setText('AI: CHECK').setColor('#b9c9dd');
    }
  }

  private showToast(text: string): void {
    this.toastTimer?.remove(false);
    this.toastTimer = undefined;
    this.tweens.killTweensOf(this.toast);
    this.tweens.killTweensOf(this.toastBorder);
    if (!text) {
      this.toast.setAlpha(0);
      this.toastBorder.setAlpha(0);
      return;
    }

    this.toast.setText(text).setAlpha(0);
    this.toastBorder.setSize(Math.max(180, this.toast.width + 12), Math.max(32, this.toast.height + 6));
    this.toastBorder.setAlpha(0);

    this.tweens.add({
      targets: [this.toast, this.toastBorder],
      alpha: 1,
      duration: 160,
      onComplete: () => {
        this.toastTimer = this.time.delayedCall(4200, () => {
          if (!this.toast.active) return;
          this.tweens.add({ targets: [this.toast, this.toastBorder], alpha: 0, duration: 360 });
        });
      },
    });
  }

  private pauseGame(): void {
    if (this.scene.isPaused(SCENES.GAME)) return;
    this.scene.pause(SCENES.GAME);
    this.scene.launch(SCENES.PAUSE, { levelId: this.levelId });
  }
}
