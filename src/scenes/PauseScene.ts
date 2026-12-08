import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { drawCornerTicks, UI_THEME } from '@/config/uiTheme';
import { assist } from '@/systems/AssistMode';
import { audio } from '@/systems/AudioSynth';
import { gameState } from '@/systems/GameState';
import { Button } from '@/ui/Button';
import { input } from '@/systems/InputManager';

/** Pause overlay. Runs above the frozen game scene. */
export class PauseScene extends Phaser.Scene {
  private levelId = '1-1';

  constructor() {
    super(SCENES.PAUSE);
  }

  create(data: { levelId?: string }): void {
    this.levelId = data.levelId ?? '1-1';
    input.clearTransient();
    audio.duckMusic(true);

    const w = this.scale.width;
    const h = this.scale.height;
    const cx = w / 2;
    const cy = h / 2;

    this.add
      .rectangle(0, 0, w, h, 0x05080d, 0.72)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DEPTH.overlay - 2);

    const panel = this.add
      .rectangle(cx, cy, 420, 400, UI_THEME.panelBg, 0.96)
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay - 1);
    panel.setStrokeStyle(2, UI_THEME.cyanBorder, 0.5);
    drawCornerTicks(this, cx, cy, 420, 400, UI_THEME.cyanBorder, DEPTH.overlay);

    this.add
      .text(cx, cy - 152, 'PAUSED', {
        fontFamily: GAME.FONT,
        fontSize: '48px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#0b1220',
        strokeThickness: 8,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    new Button(this, cx, cy - 70, 'Resume', {
      primary: true,
      onClick: () => this.resume(),
    }).setDepth(DEPTH.overlay);
    new Button(this, cx, cy - 14, 'Restart level', {
      onClick: () => this.restart(),
    }).setDepth(DEPTH.overlay);
    new Button(this, cx, cy + 42, 'Quit to level select', {
      onClick: () => this.quit(),
    }).setDepth(DEPTH.overlay);

    const assistLabel = () => `Assist Mode: ${assist.isEnabled ? 'ON' : 'OFF'} [T]`;
    const assistText = this.add
      .text(cx, cy + 98, assistLabel(), {
        fontFamily: GAME.MONO,
        fontSize: '13px',
        color: assist.isEnabled ? '#7ef2d0' : '#b9c9dd',
        backgroundColor: '#162438',
        padding: { x: 12, y: 6 },
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => {
        const on = assist.toggle();
        assistText.setText(assistLabel()).setColor(on ? '#7ef2d0' : '#b9c9dd');
      });

    this.add
      .text(cx, cy + 154, 'ESC / P  resume   ·   R  restart   ·   T  assist   ·   Q  quit', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: '#c9d6e8',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.input.keyboard?.on('keydown-ESC', () => this.resume());
    this.input.keyboard?.on('keydown-P', () => this.resume());
    this.input.keyboard?.on('keydown-R', () => this.restart());
    this.input.keyboard?.on('keydown-T', () => {
      const on = assist.toggle();
      assistText.setText(assistLabel()).setColor(on ? '#7ef2d0' : '#b9c9dd');
    });
    this.input.keyboard?.on('keydown-Q', () => this.quit());

    const onResize = (size: Phaser.Structs.Size) => {
      if (!this.sys.isActive()) return;
      if (size.width === w && size.height === h) return;
      this.scene.restart({ levelId: this.levelId });
    };
    this.scale.on('resize', onResize);
    this.events.once('shutdown', () => {
      this.scale.off('resize', onResize);
    });
  }

  private resume(): void {
    audio.duckMusic(false);
    this.scene.resume(SCENES.GAME);
    this.scene.stop();
  }

  private restart(): void {
    audio.duckMusic(false);
    gameState.restartStage(this.levelId);
    const manager = this.scene.manager;
    manager.stop(SCENES.PAUSE);
    manager.stop(SCENES.HUD);
    manager.stop(SCENES.GAME);
    manager.start(SCENES.GAME, { levelId: this.levelId, respawn: false });
  }

  private quit(): void {
    audio.duckMusic(false);
    audio.startMusic('menu');
    gameState.reset();
    const manager = this.scene.manager;
    manager.stop(SCENES.PAUSE);
    manager.stop(SCENES.HUD);
    manager.stop(SCENES.GAME);
    manager.start(SCENES.LEVEL_SELECT);
  }
}
