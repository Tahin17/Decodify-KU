import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import type { RealityLayer, Theme } from '@/types';

export interface BackgroundHandle {
  setLayer(layer: RealityLayer): void;
  destroy(): void;
}

/**
 * Multi-layer procedural parallax backdrop with live Compiled <-> Source
 * layer-swap transitions (circuit skylines, wireframe towers, and floating glyphs).
 */
export function createBackground(
  scene: Phaser.Scene,
  theme: Theme,
  widthPx: number,
): BackgroundHandle {
  const viewW = scene.scale.width;
  const viewH = scene.scale.height;
  const spanW = Math.max(widthPx, viewW, 1920);

  scene.cameras.main.setBackgroundColor(theme.sky);

  // Sun / moon + wireframe ring
  const sun = scene.add
    .graphics()
    .setScrollFactor(0)
    .setDepth(DEPTH.hills - 3);
  sun.fillStyle(0xffffff, 0.14);
  sun.fillCircle(viewW - 150, 110, 82);
  sun.fillStyle(0xffffff, 0.28);
  sun.fillCircle(viewW - 150, 110, 50);

  const sunWire = scene.add
    .graphics()
    .setScrollFactor(0)
    .setDepth(DEPTH.hills - 2)
    .setAlpha(0);
  sunWire.lineStyle(2, 0x38e8ff, 0.65);
  sunWire.strokeCircle(viewW - 150, 110, 66);
  sunWire.lineStyle(1, 0x9ff6ff, 0.4);
  sunWire.strokeCircle(viewW - 150, 110, 90);

  // Distant circuit skyline (Compiled silhouettes + Source wireframe)
  const skylineWidth = spanW * 0.32 + viewW;
  const skyline = scene.add.graphics().setScrollFactor(0.32).setDepth(DEPTH.hills - 1);
  const skylineWire = scene.add
    .graphics()
    .setScrollFactor(0.32)
    .setDepth(DEPTH.hills - 1)
    .setAlpha(0);

  let towerSeed = 11;
  for (let x = -40; x < skylineWidth + 240; x += 92) {
    towerSeed = (towerSeed * 13 + 7) % 97;
    const h = 95 + (towerSeed % 120);
    const w = 48 + (towerSeed % 28);
    const topY = viewH - h - 30;

    skyline.fillStyle(theme.hillFar, 0.62);
    skyline.fillRect(x, topY, w, h + 180);
    skyline.fillStyle(theme.accent, 0.25);
    skyline.fillRect(x + 8, topY + 12, 6, 10);
    skyline.fillRect(x + w - 16, topY + 26, 6, 10);

    skylineWire.lineStyle(1.5, 0x38e8ff, 0.42);
    skylineWire.strokeRect(x + 0.5, topY + 0.5, w, h + 180);
    skylineWire.fillStyle(0x7ef2d0, 0.5);
    skylineWire.fillCircle(x + w / 2, topY, 2.5);
  }

  // Far hills
  const farWidth = spanW * 0.25 + viewW;
  const far = scene.add.graphics().setScrollFactor(0.25).setDepth(DEPTH.hills);
  far.fillStyle(theme.hillFar, 1);
  for (let x = -80; x < farWidth + 260; x += 180) {
    far.fillEllipse(x, viewH - 6, 340, 220);
  }

  // Near hills
  const nearWidth = spanW * 0.45 + viewW;
  const near = scene.add
    .graphics()
    .setScrollFactor(0.45)
    .setDepth(DEPTH.hills + 1);
  near.fillStyle(theme.hillNear, 1);
  for (let x = 40; x < nearWidth + 260; x += 240) {
    near.fillEllipse(x, viewH + 18, 420, 210);
  }

  // Clouds
  const cloudWidth = spanW * 0.1 + viewW;
  const clouds = scene.add.graphics().setScrollFactor(0.1).setDepth(DEPTH.clouds);
  clouds.fillStyle(theme.cloud, 0.72);
  let seed = 3;
  for (let x = 0; x < cloudWidth + 320; x += 260) {
    const y = 70 + ((seed = (seed * 7 + 5) % 11) / 11) * 110;
    clouds.fillEllipse(x, y, 150, 34);
    clouds.fillEllipse(x + 50, y - 12, 100, 30);
  }

  // Source-layer floating hex glyphs
  const glyphTokens = ['0x01', 'SRC', '<>', '::', 'FF', '10'];
  const glyphs: Phaser.GameObjects.Text[] = [];
  const glyphWidth = spanW * 0.18 + viewW;
  for (let i = 0, x = 80; x < glyphWidth + 120; i += 1, x += 175) {
    const y = 76 + ((i * 53) % 190);
    const label = scene.add
      .text(x, y, glyphTokens[i % glyphTokens.length], {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: '#38e8ff',
      })
      .setScrollFactor(0.18)
      .setDepth(DEPTH.clouds + 1)
      .setAlpha(0);
    glyphs.push(label);
  }

  const handle: BackgroundHandle = {
    setLayer(layer: RealityLayer): void {
      const inSource = layer === 'source';
      scene.cameras.main.setBackgroundColor(inSource ? 0x061320 : theme.sky);
      skyline.setAlpha(inSource ? 0.25 : 1);
      skylineWire.setAlpha(inSource ? 1 : 0);
      sun.setAlpha(inSource ? 0.3 : 1);
      sunWire.setAlpha(inSource ? 1 : 0);
      far.setAlpha(inSource ? 0.35 : 1);
      near.setAlpha(inSource ? 0.38 : 1);
      clouds.setAlpha(inSource ? 0.2 : 0.72);
      glyphs.forEach((glyph, idx) => glyph.setAlpha(inSource ? 0.28 + (idx % 3) * 0.1 : 0));
    },
    destroy(): void {
      sun.destroy();
      sunWire.destroy();
      skyline.destroy();
      skylineWire.destroy();
      far.destroy();
      near.destroy();
      clouds.destroy();
      glyphs.forEach((g) => g.destroy());
    },
  };

  scene.events.once('shutdown', () => handle.destroy());
  return handle;
}
