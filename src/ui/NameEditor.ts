import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { UI_THEME } from '@/config/uiTheme';
import { audio } from '@/systems/AudioSynth';
import { leaderboard, sanitizePlayerTag } from '@/systems/LeaderboardManager';

export interface NameEditorOptions {
  x: number;
  y: number;
  width?: number;
  promptMode: boolean;
  onCommitted?: (name: string) => void;
  onCancel?: () => void;
}

/**
 * Reusable in-canvas Player Name input & [N] Change Name controller.
 * Never blocks boot with `window.prompt()`; enforces unique names via `LeaderboardManager`.
 */
export class NameEditor {
  private editing = false;
  private buffer = '';
  private saving = false;
  private promptMode: boolean;
  private boxBg: Phaser.GameObjects.Rectangle;
  private labelText: Phaser.GameObjects.Text;
  private errorText: Phaser.GameObjects.Text;
  private cursorVisible = true;
  private blinkTimer?: Phaser.Time.TimerEvent;
  private destroyed = false;
  /** The keypress that opened the editor (e.g. `N`), so it is not typed into the name. */
  private openingEvent?: KeyboardEvent;

  constructor(
    private scene: Phaser.Scene,
    private options: NameEditorOptions,
  ) {
    this.promptMode = options.promptMode;
    const width = options.width ?? 360;

    this.boxBg = scene.add
      .rectangle(options.x, options.y, width, 30, 0x0e1d32, 0.96)
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.startEditing());
    this.boxBg.setStrokeStyle(1.5, UI_THEME.cyanBorder, 0.65);

    this.labelText = scene.add
      .text(options.x, options.y, '', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: '#ffe9a8',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay + 1);

    this.errorText = scene.add
      .text(options.x, options.y + 22, '', {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        color: '#ff8ba5',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay + 1);

    this.blinkTimer = scene.time.addEvent({
      delay: 420,
      loop: true,
      callback: () => {
        if (!this.editing || this.destroyed) return;
        this.cursorVisible = !this.cursorVisible;
        this.render();
      },
    });

    scene.input.keyboard?.on('keydown', this.onKeyDown);
    scene.events.once('shutdown', () => this.destroy());
    this.render();
  }

  get isEditing(): boolean {
    return this.editing;
  }

  startEditing(openingEvent?: KeyboardEvent): void {
    if (this.editing || this.saving || this.destroyed) return;
    this.openingEvent = openingEvent;
    this.editing = true;
    this.buffer = leaderboard.hasSetTag ? leaderboard.playerTag : '';
    this.errorText.setText('');
    this.cursorVisible = true;
    this.render();
  }

  cancel(): void {
    if (!this.editing || this.destroyed) return;
    this.editing = false;
    this.errorText.setText('');
    this.render();
    this.options.onCancel?.();
  }

  setPromptMode(promptMode: boolean): void {
    this.promptMode = promptMode;
    this.render();
  }

  private onKeyDown = (event: KeyboardEvent): void => {
    if (!this.editing || this.saving || this.destroyed) return;
    if (event === this.openingEvent) {
      this.openingEvent = undefined;
      return;
    }

    if (event.code === 'Escape') {
      event.stopPropagation();
      this.cancel();
      return;
    }

    if (event.code === 'Enter') {
      event.stopPropagation();
      void this.commit();
      return;
    }

    if (event.code === 'Backspace') {
      event.preventDefault();
      this.buffer = this.buffer.slice(0, -1);
      this.errorText.setText('');
      this.render();
      return;
    }

    if (event.key.length === 1 && /^[a-zA-Z0-9_-]$/.test(event.key)) {
      event.preventDefault();
      if (this.buffer.length < 12) {
        this.buffer = sanitizePlayerTag(this.buffer + event.key);
        this.errorText.setText('');
        this.render();
      }
    }
  };

  private async commit(): Promise<void> {
    if (this.saving || this.destroyed) return;
    this.saving = true;
    this.render();

    const result = await leaderboard.claimUniqueName(this.buffer);
    this.saving = false;
    if (this.destroyed || !this.scene.sys.isActive()) return;

    if (!result.ok || !result.name) {
      audio.playBlocked();
      this.errorText
        .setText(result.error ?? 'Name already taken — choose a unique name!')
        .setColor('#ff8ba5');
      this.render();
      return;
    }

    audio.playEquip();
    this.editing = false;
    this.promptMode = false;
    this.errorText.setText(`Handle claimed: ${result.name}`).setColor('#7ef2d0');
    this.render();
    this.options.onCommitted?.(result.name);
  }

  private render(): void {
    if (this.destroyed || !this.labelText.active) return;

    if (this.editing) {
      this.boxBg.setFillStyle(0x142c49, 0.98).setStrokeStyle(2, UI_THEME.cyanBorder, 0.98);
      if (this.saving) {
        this.labelText.setText('CLAIMING NAME...').setColor('#9ff6ff');
      } else {
        const cursor = this.cursorVisible ? '_' : ' ';
        this.labelText
          .setText(`TYPE HANDLE: ${this.buffer}${cursor}   (ENTER save · ESC cancel)`)
          .setColor('#ffffff');
      }
      return;
    }

    this.boxBg.setFillStyle(0x0e1d32, 0.95).setStrokeStyle(1.5, UI_THEME.cyanBorder, 0.55);
    if (this.promptMode) {
      this.labelText
        .setText('NEW PLAYER? [N] or Click to Enter Unique Name')
        .setColor('#9ff6ff');
    } else {
      this.labelText
        .setText(`PLAYER: ${leaderboard.playerTag}   |   [N] Change Name`)
        .setColor('#ffe9a8');
    }
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.blinkTimer?.remove(false);
    this.blinkTimer = undefined;
    this.scene.input.keyboard?.off('keydown', this.onKeyDown);
  }
}
