import Phaser from 'phaser';
import {
  COSMETIC_SKINS,
  getAnimKey,
  getSkinDef,
  type SkinDef,
} from '@/config/cosmetics';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { drawCornerTicks, UI_THEME } from '@/config/uiTheme';
import { createBackground } from '@/core/background';
import { resolveTheme } from '@/config/theme';
import { TEX } from '@/core/textures';
import { audio } from '@/systems/AudioSynth';
import { save } from '@/systems/SaveManager';

interface SkinCard {
  skin: SkinDef;
  container: Phaser.GameObjects.Container;
  bg: Phaser.GameObjects.Rectangle;
  badgeText: Phaser.GameObjects.Text;
}

interface CosmeticsSceneData {
  from?: string;
}

/**
 * Interactive Cosmetic Wardrobe (`[B]`):
 * Live 4x animated preview pedestal with skin-specific particle trail,
 * selectable 6-skin cyber grid, and Coin Bank unlock/equip flow.
 */
export class CosmeticsScene extends Phaser.Scene {
  private returnTo: string = SCENES.LEVEL_SELECT;
  private selectedIndex = 0;
  private cards: SkinCard[] = [];
  private coinBankText!: Phaser.GameObjects.Text;
  private previewSprite!: Phaser.GameObjects.Sprite;
  private previewTitle!: Phaser.GameObjects.Text;
  private previewTagline!: Phaser.GameObjects.Text;
  private actionBtnBg!: Phaser.GameObjects.Rectangle;
  private actionBtnText!: Phaser.GameObjects.Text;
  private feedbackText!: Phaser.GameObjects.Text;
  private trailEmitter?: Phaser.GameObjects.Particles.ParticleEmitter;

  constructor() {
    super(SCENES.COSMETICS);
  }

  create(data?: CosmeticsSceneData): void {
    this.returnTo = data?.from ?? SCENES.LEVEL_SELECT;
    this.cards = [];
    const equippedIdx = COSMETIC_SKINS.findIndex((s) => s.id === save.equippedSkin);
    this.selectedIndex = equippedIdx >= 0 ? equippedIdx : 0;

    const w = this.scale.width;
    const h = this.scale.height;
    const cx = w / 2;
    const offsetY = (h - GAME.HEIGHT) / 2;

    createBackground(this, resolveTheme('cipher'), w);

    this.add
      .text(cx, 38 + offsetY, 'COSMETICS WARDROBE', {
        fontFamily: GAME.FONT,
        fontSize: '34px',
        fontStyle: 'bold',
        color: '#9ff6ff',
        stroke: '#0b1220',
        strokeThickness: 8,
      })
      .setOrigin(0.5);

    this.coinBankText = this.add
      .text(w - 24, 22, '', {
        fontFamily: GAME.MONO,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#ffe9a8',
        backgroundColor: '#132238d9',
        padding: { x: 12, y: 6 },
      })
      .setOrigin(1, 0);

    const backBtn = this.add
      .text(24, 22, '← Back [ESC]', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: '#dbe7ff',
        backgroundColor: '#132238d9',
        padding: { x: 10, y: 5 },
      })
      .setOrigin(0, 0)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.goBack());

    backBtn
      .on('pointerover', () => backBtn.setColor('#7ef2d0'))
      .on('pointerout', () => backBtn.setColor('#dbe7ff'));

    // --- Left 4x Animated Pedestal ---
    const pedX = cx - 210;
    const pedY = 266 + offsetY;
    const pedPanel = this.add
      .rectangle(pedX, pedY, 280, 340, UI_THEME.panelBg, 0.92)
      .setOrigin(0.5)
      .setDepth(DEPTH.background + 1);
    pedPanel.setStrokeStyle(1.5, UI_THEME.cyanBorder, 0.45);
    drawCornerTicks(this, pedX, pedY, 280, 340, UI_THEME.cyanBorder, DEPTH.overlay);

    // PhaseBridge pedestal platform
    for (let i = -1; i <= 1; i++) {
      this.add
        .image(pedX + i * 32, pedY + 42, TEX.phaseBridge)
        .setDepth(DEPTH.overlay);
    }

    this.trailEmitter = this.add
      .particles(pedX - 18, pedY + 12, TEX.particle, {
        speedX: { min: -70, max: -25 },
        speedY: { min: -16, max: 16 },
        lifespan: 520,
        scale: { start: 1.1, end: 0 },
        alpha: { start: 0.85, end: 0 },
        frequency: 70,
        tint: getSkinDef(save.equippedSkin).trailTint,
      })
      .setDepth(DEPTH.overlay);

    this.previewSprite = this.add
      .sprite(pedX, pedY - 14, getSkinDef(save.equippedSkin).textureKey, 0)
      .setScale(4)
      .setDepth(DEPTH.overlay + 1);

    this.tweens.add({
      targets: this.previewSprite,
      y: pedY - 22,
      duration: 460,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.previewTitle = this.add
      .text(pedX, pedY + 78, '', {
        fontFamily: GAME.FONT,
        fontSize: '21px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.previewTagline = this.add
      .text(pedX, pedY + 104, '', {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        color: '#9fb4cc',
        align: 'center',
        wordWrap: { width: 264 },
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.actionBtnBg = this.add
      .rectangle(pedX, pedY + 140, 240, 34, 0x1e3554, 0.96)
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.activateSelected());
    this.actionBtnBg.setStrokeStyle(1.5, UI_THEME.cyanBorder, 0.8);

    this.actionBtnText = this.add
      .text(pedX, pedY + 140, '', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay + 1);

    this.feedbackText = this.add
      .text(cx, 72 + offsetY, '', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: '#7ef2d0',
      })
      .setOrigin(0.5);

    // --- Right 2x3 Skin Grid ---
    const gridOriginX = cx - 35;
    const gridOriginY = 160 + offsetY;
    const cardW = 196;
    const cardH = 100;
    const gapX = 16;
    const gapY = 16;

    COSMETIC_SKINS.forEach((skin, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = gridOriginX + col * (cardW + gapX) + cardW / 2;
      const y = gridOriginY + row * (cardH + gapY);
      this.createCard(skin, idx, x, y, cardW, cardH);
    });

    this.add
      .text(
        cx,
        h - 20,
        '← → ↑ ↓ / WASD  select   ·   ENTER / SPACE  buy or equip   ·   ESC / B  back',
        { fontFamily: GAME.MONO, fontSize: '11px', color: '#dbe7ff' },
      )
      .setOrigin(0.5);

    this.refreshView();

    this.input.keyboard?.on('keydown-LEFT', () => this.move(-1));
    this.input.keyboard?.on('keydown-A', () => this.move(-1));
    this.input.keyboard?.on('keydown-RIGHT', () => this.move(1));
    this.input.keyboard?.on('keydown-D', () => this.move(1));
    this.input.keyboard?.on('keydown-UP', () => this.move(-2));
    this.input.keyboard?.on('keydown-W', () => this.move(-2));
    this.input.keyboard?.on('keydown-DOWN', () => this.move(2));
    this.input.keyboard?.on('keydown-S', () => this.move(2));
    this.input.keyboard?.on('keydown-ENTER', () => this.activateSelected());
    this.input.keyboard?.on('keydown-SPACE', () => this.activateSelected());
    this.input.keyboard?.on('keydown-ESC', () => this.goBack());
    this.input.keyboard?.on('keydown-B', () => this.goBack());

    const onResize = (size: Phaser.Structs.Size) => {
      if (!this.sys.isActive()) return;
      if (size.width === w && size.height === h) return;
      this.scene.restart({ from: this.returnTo });
    };
    this.scale.on('resize', onResize);

    this.events.once('shutdown', () => {
      this.scale.off('resize', onResize);
      this.trailEmitter?.destroy();
      this.trailEmitter = undefined;
    });
  }

  private createCard(
    skin: SkinDef,
    index: number,
    x: number,
    y: number,
    w: number,
    h: number,
  ): void {
    const bg = this.add.rectangle(0, 0, w, h, UI_THEME.cardBg, 0.94).setOrigin(0.5);
    bg.setStrokeStyle(1.5, 0xffffff, 0.22);

    const icon = this.add.sprite(-w / 2 + 34, 0, skin.textureKey, 0).setScale(1.8);
    icon.play(getAnimKey(skin.id, 'idle'));

    const title = this.add
      .text(-w / 2 + 66, -18, skin.name, {
        fontFamily: GAME.FONT,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#ffffff',
        wordWrap: { width: w - 74 },
      })
      .setOrigin(0, 0.5);

    const badgeText = this.add
      .text(-w / 2 + 66, 14, '', {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        color: '#ffe9a8',
      })
      .setOrigin(0, 0.5);

    const container = this.add
      .container(x, y, [bg, icon, title, badgeText])
      .setDepth(DEPTH.overlay)
      .setSize(w, h)
      .setInteractive({ useHandCursor: true })
      .on('pointerover', () => {
        if (this.selectedIndex !== index) {
          this.selectedIndex = index;
          this.refreshView();
        }
      })
      .on('pointerdown', () => {
        if (this.selectedIndex === index) {
          this.activateSelected();
        } else {
          this.selectedIndex = index;
          this.refreshView();
        }
      });

    this.cards.push({ skin, container, bg, badgeText });
  }

  private move(delta: number): void {
    const count = this.cards.length;
    this.selectedIndex = ((this.selectedIndex + delta) % count + count) % count;
    this.refreshView();
  }

  private activateSelected(): void {
    const skin = this.cards[this.selectedIndex]?.skin;
    if (!skin) return;

    if (save.isSkinOwned(skin.id)) {
      if (save.equippedSkin === skin.id) {
        this.feedbackText.setText(`${skin.name} is already equipped.`).setColor('#9ff6ff');
        return;
      }
      save.equipSkin(skin.id);
      audio.playEquip();
      this.feedbackText.setText(`Equipped ${skin.name}!`).setColor('#7ef2d0');
      this.refreshView();
      return;
    }

    if (save.coinBank < skin.cost) {
      audio.playBlocked();
      const short = skin.cost - save.coinBank;
      this.feedbackText
        .setText(`Need ${short} more coin${short === 1 ? '' : 's'} to unlock ${skin.name}!`)
        .setColor('#ff8ba5');
      return;
    }

    if (save.unlockSkin(skin.id, skin.cost)) {
      audio.playBuy();
      this.feedbackText
        .setText(`Unlocked & equipped ${skin.name}!`)
        .setColor('#ffd166');
      this.refreshView();
    }
  }

  private refreshView(): void {
    this.coinBankText.setText(`COIN BANK: ${save.coinBank}`);
    const selected = this.cards[this.selectedIndex]?.skin ?? getSkinDef(save.equippedSkin);

    this.previewSprite.setTexture(selected.textureKey, 0);
    this.previewSprite.play(getAnimKey(selected.id, 'run'));
    if (this.trailEmitter) {
      this.trailEmitter.setParticleTint(selected.trailTint);
    }

    this.previewTitle.setText(selected.name).setColor(selected.accentColor);
    this.previewTagline.setText(selected.tagline);

    const owned = save.isSkinOwned(selected.id);
    const equipped = save.equippedSkin === selected.id;
    const canBuy = !owned && save.coinBank >= selected.cost;

    if (equipped) {
      this.actionBtnBg.setFillStyle(0x143e38, 0.96).setStrokeStyle(1.5, 0x7ef2d0, 0.85);
      this.actionBtnText.setText('✓ EQUIPPED').setColor('#7ef2d0');
    } else if (owned) {
      this.actionBtnBg.setFillStyle(0x1e3554, 0.98).setStrokeStyle(1.5, 0x38e8ff, 0.9);
      this.actionBtnText.setText('EQUIP [ENTER]').setColor('#ffffff');
    } else if (canBuy) {
      this.actionBtnBg.setFillStyle(0x47340d, 0.98).setStrokeStyle(1.5, 0xffd166, 0.95);
      this.actionBtnText.setText(`UNLOCK · ${selected.cost}c [ENTER]`).setColor('#ffd166');
    } else {
      this.actionBtnBg.setFillStyle(0x1a2333, 0.92).setStrokeStyle(1.5, 0x62738c, 0.55);
      this.actionBtnText
        .setText(`NEED ${selected.cost - save.coinBank} MORE (${selected.cost}c)`)
        .setColor('#9fb4cc');
    }

    this.cards.forEach((card, idx) => {
      const isSelected = idx === this.selectedIndex;
      const cardOwned = save.isSkinOwned(card.skin.id);
      const cardEquipped = save.equippedSkin === card.skin.id;

      card.bg.setFillStyle(isSelected ? UI_THEME.cardHover : UI_THEME.cardBg, 0.95);
      card.bg.setStrokeStyle(
        isSelected ? 2.5 : 1.5,
        cardEquipped ? UI_THEME.mintBorder : isSelected ? UI_THEME.cyanBorder : 0xffffff,
        isSelected || cardEquipped ? 0.9 : 0.2,
      );

      if (cardEquipped) {
        card.badgeText.setText('★ EQUIPPED').setColor('#7ef2d0');
      } else if (cardOwned) {
        card.badgeText.setText('OWNED').setColor('#9ff6ff');
      } else {
        const afford = save.coinBank >= card.skin.cost;
        card.badgeText
          .setText(`🔒 ${card.skin.cost} COINS`)
          .setColor(afford ? '#ffd166' : '#9fb4cc');
      }
    });
  }

  private goBack(): void {
    this.scene.start(this.returnTo === SCENES.TITLE ? SCENES.TITLE : SCENES.LEVEL_SELECT);
  }
}
