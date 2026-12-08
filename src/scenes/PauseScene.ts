import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { assist } from '@/systems/AssistMode';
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

    this.add
      .rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, 0x05080d, 0.72)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DEPTH.overlay - 2);

    const panel = this.add
      .rectangle(GAME.WIDTH / 2, GAME.HEIGHT / 2, 420, 400, 0x0f1928, 0.96)
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay - 1);
    panel.setStrokeStyle(2, 0x38e8ff, 0.45);

    this.add
      .text(GAME.WIDTH / 2, 118, 'PAUSED', {
        fontFamily: GAME.FONT,
        fontSize: '48px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#0b1220',
        strokeThickness: 8,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    new Button(this, GAME.WIDTH / 2, 200, 'Resume', {
      primary: true,
      onClick: () => this.resume(),
    }).setDepth(DEPTH.overlay);
    new Button(this, GAME.WIDTH / 2, 256, 'Restart level', {
      onClick: () => this.restart(),
    }).setDepth(DEPTH.overlay);
    new Button(this, GAME.WIDTH / 2, 312, 'Quit to level select', {
      onClick: () => this.quit(),
    }).setDepth(DEPTH.overlay);

    const assistLabel = () => `Assist Mode: ${assist.isEnabled ? 'ON' : 'OFF'} [T]`;
    const assistText = this.add
      .text(GAME.WIDTH / 2, 368, assistLabel(), {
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
      .text(GAME.WIDTH / 2, 424, 'ESC / P  resume   ·   R  restart   ·   T  assist   ·   Q  quit', {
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
  }

  private resume(): void {
    this.scene.resume(SCENES.GAME);
    this.scene.stop();
  }

  private restart(): void {
    const manager = this.scene.manager;
    manager.stop(SCENES.PAUSE);
    manager.stop(SCENES.HUD);
    manager.stop(SCENES.GAME);
    manager.start(SCENES.GAME, { levelId: this.levelId });
  }

  private quit(): void {
    const manager = this.scene.manager;
    manager.stop(SCENES.PAUSE);
    manager.stop(SCENES.HUD);
    manager.stop(SCENES.GAME);
    manager.start(SCENES.LEVEL_SELECT);
  }
}
