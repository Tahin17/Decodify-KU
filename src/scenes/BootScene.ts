import Phaser from 'phaser';
import { generateGlitchRoom } from '@/ai/glitchRoom';
import { getAnimKey, getSkinDef, hasAffordableLockedSkin } from '@/config/cosmetics';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { loadTuningOverrides } from '@/config/physics';
import { resolveTheme } from '@/config/theme';
import { drawCornerTicks, UI_THEME } from '@/config/uiTheme';
import { registerAnimations } from '@/core/animations';
import { createBackground } from '@/core/background';
import { createGameTextures, TEX } from '@/core/textures';
import { PLAYER_SPEC } from '@/content/player';
import { WORLDS } from '@/levels/worlds';
import { assist } from '@/systems/AssistMode';
import { audio } from '@/systems/AudioSynth';
import { gameState } from '@/systems/GameState';
import { leaderboard } from '@/systems/LeaderboardManager';
import { save } from '@/systems/SaveManager';
import { Button } from '@/ui/Button';
import { NameEditor } from '@/ui/NameEditor';

/**
 * Boot: build the generated art and restore tuning, then move on.
 * Nothing is drawn here — this scene exists so the rest of the game can assume
 * textures already exist. Animations are registered at the end of preload, so
 * custom spritesheets have loaded by then.
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super(SCENES.BOOT);
  }

  create(): void {
    loadTuningOverrides();
    createGameTextures(this);
    this.scene.start(SCENES.PRELOAD);
  }
}

/**
 * Preload: the place to load external files.
 *
 * The starter has none, so this scene is instant. It is still here because
 * every workshop participant eventually adds a sprite, and this is where it
 * goes. See docs/CHARACTERS.md for the full draw → export → load walkthrough.
 */
export class PreloadScene extends Phaser.Scene {
  constructor() {
    super(SCENES.PRELOAD);
  }

  preload(): void {
    // Ready-made examples live in public/assets/demo-*.png. Uncomment to try
    // them before drawing your own (see docs/CHARACTERS.md).
    // this.load.spritesheet('demo-hero', 'assets/demo-hero.png', {
    //   frameWidth: 32,
    //   frameHeight: 32,
    // });
    // this.load.image('demo-npc', 'assets/demo-npc.png');
    // this.load.spritesheet('demo-enemy', 'assets/demo-enemy.png', {
    //   frameWidth: 32,
    //   frameHeight: 32,
    // });
    //
    // Your hero: an 8-frame strip, 32×32 per frame (256×32 total).
    // this.load.spritesheet('my-hero', 'assets/hero.png', {
    //   frameWidth: 32,
    //   frameHeight: 32,
    // });
    //
    // NPC or single sprite: a 32×32 PNG with a transparent background.
    // this.load.image('npc-smith', 'assets/npc-smith.png');
    //
    // Then point `PLAYER_SPEC.texture` (src/content/player.ts) or the level
    // object's `"texture"` at the new key.
  }

  create(): void {
    // Animations are registered *after* preload, so a custom hero sheet is
    // guaranteed to exist when the animation frames are resolved.
    registerAnimations(this, PLAYER_SPEC);
    this.scene.start(SCENES.TITLE);
  }
}

export class TitleScene extends Phaser.Scene {
  private resetArmed = false;
  private launchingGlitch = false;
  private footer!: Phaser.GameObjects.Text;
  private trailEmitter?: Phaser.GameObjects.Particles.ParticleEmitter;
  private nameEditor?: NameEditor;

  constructor() {
    super(SCENES.TITLE);
  }

  create(): void {
    this.resetArmed = false;
    this.launchingGlitch = false;
    audio.duckMusic(false);
    audio.setMusicLayer('compiled');
    audio.startMusic('menu');

    const w = this.scale.width;
    const h = this.scale.height;
    const theme = resolveTheme('cipher');
    createBackground(this, theme, w);

    const centerX = w / 2;
    const offsetY = (h - GAME.HEIGHT) / 2;

    // --- Top Status Strip ---
    const storyIds = WORLDS[0]?.levels.map((l) => l.id) ?? ['1-1', '1-2', '1-3', '1-4', '1-5'];
    const clearedCount = storyIds.filter((id) => Boolean(save.bestFor(id))).length;

    this.add
      .text(24, 18, `🪙 Coin Bank: ${save.coinBank}   ·   Story: ${clearedCount}/${storyIds.length} Cleared`, {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: '#ffe9a8',
        backgroundColor: '#132238d9',
        padding: { x: 10, y: 5 },
      })
      .setOrigin(0, 0)
      .setDepth(DEPTH.hud);

    const aiLabel =
      gameState.aiStatus === 'live'
        ? 'AI: LIVE'
        : gameState.aiStatus === 'offline'
          ? 'AI: OFFLINE'
          : 'AI: READY';
    const aiColor =
      gameState.aiStatus === 'live'
        ? '#7ef2d0'
        : gameState.aiStatus === 'offline'
          ? '#f4a261'
          : '#9ff6ff';
    this.add
      .text(w - 24, 18, aiLabel, {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: aiColor,
        backgroundColor: '#132238d9',
        padding: { x: 10, y: 5 },
      })
      .setOrigin(1, 0)
      .setDepth(DEPTH.hud);

    // --- Hero Framing ---
    // Team credit sits above the protected 'DECODIFY' title (rule R1 keeps that word unchanged).
    this.add
      .text(centerX, 42 + offsetY, 'TEAM TESSARACT  -', {
        fontFamily: GAME.MONO,
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#ffd166',
      })
      .setOrigin(0.5);

    this.add
      .text(centerX, 92 + offsetY, 'DECODIFY', {
        fontFamily: GAME.FONT,
        fontSize: '64px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#0b1628',
        strokeThickness: 10,
      })
      .setOrigin(0.5)
      .setShadow(0, 6, '#38e8ff66', 14);

    this.add
      .text(centerX, 140 + offsetY, 'SIGNAL & CIPHER   ·   SHIFT REALITY TO CLEAR THE BUILD', {
        fontFamily: GAME.MONO,
        fontSize: '13px',
        color: '#9ff6ff',
      })
      .setOrigin(0.5);

    // --- Equipped Skin on Animated PhaseBridge Pedestal ---
    const skin = getSkinDef(save.equippedSkin);
    const pedestalY = 236 + offsetY;
    for (let i = -1; i <= 1; i++) {
      this.add.image(centerX + i * 32, pedestalY + 26, TEX.phaseBridge).setDepth(DEPTH.tiles);
    }

    this.trailEmitter = this.add
      .particles(centerX - 14, pedestalY + 4, TEX.particle, {
        speedX: { min: -55, max: -20 },
        speedY: { min: -12, max: 12 },
        lifespan: 460,
        scale: { start: 0.8, end: 0 },
        alpha: { start: 0.8, end: 0 },
        frequency: 85,
        tint: skin.trailTint,
      })
      .setDepth(DEPTH.effects);

    const hero = this.add.sprite(centerX, pedestalY - 12, skin.textureKey, 0).setScale(2.8);
    hero.play(getAnimKey(skin.id, 'run'));
    this.tweens.add({
      targets: hero,
      y: pedestalY - 22,
      duration: 420,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // --- Unified Action Card ---
    const panelW = Math.min(720, w - 48);
    const panelY = 382 + offsetY;
    const panel = this.add
      .rectangle(centerX, panelY, panelW, 212, UI_THEME.panelBg, 0.9)
      .setOrigin(0.5)
      .setDepth(DEPTH.background + 1);
    panel.setStrokeStyle(1.5, UI_THEME.cyanBorder, 0.5);
    drawCornerTicks(this, centerX, panelY, panelW, 212, UI_THEME.cyanBorder, DEPTH.overlay);

    const playBtn = new Button(this, centerX, 304 + offsetY, '▶  PLAY  [ENTER]', {
      width: 280,
      height: 42,
      primary: true,
      onClick: () => this.play(),
    });
    playBtn.setSelected(true);
    playBtn.setDepth(DEPTH.overlay);

    const newBadge = hasAffordableLockedSkin(save.coinBank, save.ownedSkins) ? '  ★NEW!' : '';
    const rowY = 356 + offsetY;
    const secondaryBtn = (
      x: number,
      label: string,
      color: string,
      onClick: () => void,
    ): Phaser.GameObjects.Text => {
      const btn = this.add
        .text(x, rowY, label, {
          fontFamily: GAME.MONO,
          fontSize: '12px',
          fontStyle: 'bold',
          color,
          backgroundColor: '#16243ae6',
          padding: { x: 11, y: 7 },
        })
        .setOrigin(0.5)
        .setDepth(DEPTH.overlay)
        .setInteractive({ useHandCursor: true })
        .on('pointerdown', onClick);
      btn
        .on('pointerover', () => btn.setBackgroundColor('#213654'))
        .on('pointerout', () => btn.setBackgroundColor('#16243ae6'));
      return btn;
    };

    secondaryBtn(
      centerX - 205,
      `✦ COSMETICS [B]${newBadge}`,
      newBadge ? '#ffd166' : '#9ff6ff',
      () => this.scene.start(SCENES.COSMETICS, { from: SCENES.TITLE }),
    );
    secondaryBtn(centerX, '🏆 LEADERBOARD [L]', '#ffe9a8', () =>
      this.scene.start(SCENES.LEADERBOARD, { from: SCENES.TITLE }),
    );
    const glitchBtn = secondaryBtn(centerX + 200, '⚡ GLITCH ROOM [G]', '#7ef2d0', () =>
      this.launchGlitch(glitchBtn),
    );

    this.nameEditor = new NameEditor(this, {
      x: centerX,
      y: 398 + offsetY,
      width: Math.min(480, panelW - 40),
      promptMode: !leaderboard.hasSetTag,
    });

    const assistLabel = () => `Assist Mode: ${assist.isEnabled ? 'ON' : 'OFF'} [T]`;
    const assistBtn = this.add
      .text(centerX, 444 + offsetY, assistLabel(), {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        color: assist.isEnabled ? '#7ef2d0' : '#9fb4cc',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => {
        const on = assist.toggle();
        assistBtn.setText(assistLabel()).setColor(on ? '#7ef2d0' : '#9fb4cc');
      });

    this.add
      .text(
        centerX,
        468 + offsetY,
        'A/D Move  ·  Space Jump  ·  E/Shift Decoder Pulse  ·  H Hint  ·  M Mute  ·  ~ Tune',
        {
          fontFamily: GAME.MONO,
          fontSize: '11px',
          color: '#dbe7ff',
        },
      )
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.footer = this.add
      .text(centerX, h - 22, 'Decodify Hackathon Build   ·   Press R twice to reset save', {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        color: '#c9d6e8',
      })
      .setOrigin(0.5);

    this.input.keyboard?.on('keydown-N', (event: KeyboardEvent) => {
      if (!this.nameEditor?.isEditing) this.nameEditor?.startEditing(event);
    });
    this.input.keyboard?.on('keydown-ENTER', () => {
      if (!this.nameEditor?.isEditing) this.play();
    });
    this.input.keyboard?.on('keydown-SPACE', () => {
      if (!this.nameEditor?.isEditing) this.play();
    });
    this.input.keyboard?.on('keydown-B', () => {
      if (!this.nameEditor?.isEditing) this.scene.start(SCENES.COSMETICS, { from: SCENES.TITLE });
    });
    this.input.keyboard?.on('keydown-L', () => {
      if (!this.nameEditor?.isEditing) this.scene.start(SCENES.LEADERBOARD, { from: SCENES.TITLE });
    });
    this.input.keyboard?.on('keydown-G', () => {
      if (!this.nameEditor?.isEditing) this.launchGlitch(glitchBtn);
    });
    this.input.keyboard?.on('keydown-T', () => {
      if (this.nameEditor?.isEditing) return;
      const on = assist.toggle();
      assistBtn.setText(assistLabel()).setColor(on ? '#7ef2d0' : '#9fb4cc');
    });
    this.input.keyboard?.on('keydown-R', () => {
      if (!this.nameEditor?.isEditing) this.resetProgress();
    });

    const onResize = (size: Phaser.Structs.Size) => {
      if (!this.sys.isActive()) return;
      if (size.width === w && size.height === h) return;
      this.scene.restart();
    };
    this.scale.on('resize', onResize);

    this.events.once('shutdown', () => {
      this.scale.off('resize', onResize);
      this.trailEmitter?.destroy();
      this.trailEmitter = undefined;
    });
  }

  private launchGlitch(label: Phaser.GameObjects.Text): void {
    if (this.launchingGlitch) return;
    this.launchingGlitch = true;
    label.setText('Compiling Glitch...').setColor('#ffd166');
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

  private play(): void {
    leaderboard.ensureDefaultTag();
    this.scene.start(SCENES.LEVEL_SELECT);
  }

  private resetProgress(): void {
    if (!this.resetArmed) {
      this.resetArmed = true;
      this.footer.setText('Press R again to erase saved progress, Coin Bank & Cosmetics').setColor('#ffb4b4');
      this.time.delayedCall(2500, () => {
        if (!this.sys.isActive()) return;
        this.resetArmed = false;
        this.footer
          .setText('Decodify Hackathon Build   ·   Press R twice to reset save')
          .setColor('#c9d6e8');
      });
      return;
    }

    save.reset();
    leaderboard.resetTagState();
    this.resetArmed = false;
    this.scene.restart();
  }
}
