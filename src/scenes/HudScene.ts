import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { getLevel } from '@/levels/worlds';
import { assist } from '@/systems/AssistMode';
import { audio } from '@/systems/AudioSynth';
import { gameState } from '@/systems/GameState';
import { formatTimeMs } from '@/systems/RunMetrics';
import { TouchControls } from '@/ui/TouchControls';
import type { AiConnectionStatus } from '@/types';

/**
 * Heads-up display, running as a parallel scene above the game.
 *
 * It listens to the event bus rather than reaching into GameScene. That keeps
 * the HUD replaceable: delete this file and the game still runs.
 */
export class HudScene extends Phaser.Scene {
  private coinsText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private timerText!: Phaser.GameObjects.Text;
  private aiBadge!: Phaser.GameObjects.Text;
  private assistBadge!: Phaser.GameObjects.Text;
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

    this.add
      .rectangle(0, 0, GAME.WIDTH, 54, 0x0b1220, 0.5)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud - 1);

    this.add.image(24, 27, TEX.coin).setScrollFactor(0).setDepth(DEPTH.hud);

    this.coinsText = this.add
      .text(40, 27, '', { fontFamily: GAME.FONT, fontSize: '17px', color: '#ffe9a8' })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud);

    this.scoreText = this.add
      .text(88, 27, '', { fontFamily: GAME.MONO, fontSize: '13px', color: '#dbe7ff' })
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

    this.add
      .text(GAME.WIDTH / 2, 16, level?.name ?? '', {
        fontFamily: GAME.FONT,
        fontSize: '17px',
        color: '#ffffff',
      })
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.hud)
      .setShadow(0, 2, '#00000088', 3);

    this.assistBadge = this.add
      .text(GAME.WIDTH / 2, 41, 'ASSIST ON', {
        fontFamily: GAME.MONO,
        fontSize: '10px',
        color: '#7ef2d0',
      })
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.hud)
      .setVisible(assist.isEnabled);

    this.aiBadge = this.add
      .text(650, 27, 'AI: CHECK', {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        color: '#b9c9dd',
        backgroundColor: '#16202ecc',
        padding: { x: 7, y: 4 },
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud);

    this.layerText = this.add
      .text(814, 27, 'COMPILED', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: '#ffd166',
        backgroundColor: '#16202ecc',
        padding: { x: 8, y: 4 },
      })
      .setOrigin(1, 0.5)
      .setDepth(DEPTH.hud);

    this.livesText = this.add
      .text(GAME.WIDTH - 52, 27, '', { fontFamily: GAME.FONT, fontSize: '19px', color: '#ff8ba5' })
      .setOrigin(1, 0.5)
      .setDepth(DEPTH.hud);

    this.add
      .text(GAME.WIDTH - 22, 27, '❚❚', {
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
        GAME.WIDTH / 2,
        GAME.HEIGHT - 16,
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

    this.toastBorder = this.add
      .rectangle(GAME.WIDTH / 2, GAME.HEIGHT - 74, 100, 32, 0x071426, 0.94)
      .setOrigin(0.5)
      .setDepth(DEPTH.hud - 1)
      .setStrokeStyle(1.5, 0x38e8ff, 0.75)
      .setAlpha(0);

    this.toast = this.add
      .text(GAME.WIDTH / 2, GAME.HEIGHT - 74, '', {
        fontFamily: GAME.MONO,
        fontSize: '13px',
        color: '#9ff6ff',
        padding: { x: 14, y: 8 },
        align: 'center',
        wordWrap: { width: 620 },
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud)
      .setAlpha(0);

    this.refreshStats();
    this.refreshAiBadge(gameState.aiStatus);

    this.unsubscribers.push(
      bus.on('coins:changed', () => this.refreshStats()),
      bus.on('score:changed', () => this.refreshStats()),
      bus.on('lives:changed', () => this.refreshStats()),
      bus.on('timer:tick', ({ elapsedMs }) => {
        if (this.timerText.active) this.timerText.setText(formatTimeMs(elapsedMs));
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
      this.toastTimer?.remove(false);
      this.toastTimer = undefined;
      this.unsubscribers.forEach((off) => off());
      this.unsubscribers = [];
      this.touch?.destroy();
      this.touch = undefined;
    });
  }

  private refreshStats(): void {
    this.coinsText.setText(`${gameState.coins}`);
    this.scoreText.setText(`SCORE ${gameState.score}`);
    const filled = '♥'.repeat(gameState.lives);
    const empty = '♡'.repeat(Math.max(0, 3 - gameState.lives));
    this.livesText.setText(filled + empty);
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
