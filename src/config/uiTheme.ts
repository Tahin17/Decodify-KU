import type Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';

/** Shared design tokens so all Decodify menus share one crisp cyber-indie identity. */
export const UI_THEME = {
  panelBg: 0x0b1628,
  panelBgAlt: 0x132238,
  cardBg: 0x142236,
  cardHover: 0x1e3554,
  cyanBorder: 0x38e8ff,
  goldBorder: 0xffd166,
  mintBorder: 0x7ef2d0,
  crimsonBorder: 0xff4d7d,
  textPrimary: '#eaf3ff',
  textMuted: '#9fb4cc',
  textCyan: '#9ff6ff',
  textGold: '#ffd166',
  textMint: '#7ef2d0',
  textCrimson: '#ff8ba5',
} as const;

export const UI_FONT = {
  heading: {
    fontFamily: GAME.FONT,
    fontStyle: 'bold',
    color: '#ffffff',
    stroke: '#0b1220',
    strokeThickness: 8,
  },
  monoBadge: {
    fontFamily: GAME.MONO,
    fontSize: '12px',
    backgroundColor: '#132238d9',
    padding: { x: 10, y: 5 },
  },
  footer: {
    fontFamily: GAME.MONO,
    fontSize: '11px',
    color: '#c9d6e8',
  },
} as const;

/** Draws subtle L-shaped neon corner brackets around a panel rectangle for visual unity. */
export function drawCornerTicks(
  scene: Phaser.Scene,
  cx: number,
  cy: number,
  width: number,
  height: number,
  color: number = UI_THEME.cyanBorder,
  depth: number = DEPTH.overlay,
): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics().setDepth(depth);
  const left = cx - width / 2;
  const right = cx + width / 2;
  const top = cy - height / 2;
  const bottom = cy + height / 2;
  const arm = 12;

  g.lineStyle(2, color, 0.85);
  // Top-left
  g.lineBetween(left, top + arm, left, top);
  g.lineBetween(left, top, left + arm, top);
  // Top-right
  g.lineBetween(right - arm, top, right, top);
  g.lineBetween(right, top, right, top + arm);
  // Bottom-left
  g.lineBetween(left, bottom - arm, left, bottom);
  g.lineBetween(left, bottom, left + arm, bottom);
  // Bottom-right
  g.lineBetween(right - arm, bottom, right, bottom);
  g.lineBetween(right, bottom, right, bottom - arm);

  return g;
}
