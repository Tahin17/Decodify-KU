import Phaser from 'phaser';
import { COSMETIC_SKINS, type SkinDef } from '@/config/cosmetics';
import { seededRandom } from '@/utils/math';

/**
 * All art in the starter is **generated at runtime** with the canvas API.
 *
 * That is a deliberate choice:
 *  - no external asset downloads, no licensing questions
 *  - every pixel is replaceable — see docs/ASSETS.md
 *  - participants can read exactly how a sprite is made
 *
 * To use your own art, drop a PNG in `public/assets/` and either load it in
 * PreloadScene or replace a generator here.
 */

export const TEX = {
  hero: 'hero',
  heroVisor: 'hero-visor',
  heroRetro: 'hero-retro',
  heroGolden: 'hero-golden',
  heroPhantom: 'hero-phantom',
  heroOverclock: 'hero-overclock',
  walker: 'walker',
  shell: 'enemy-shell',
  hopper: 'enemy-hopper',
  spiny: 'enemy-spiny',
  npc: 'npc',
  coin: 'coin',
  goal: 'goal',
  spring: 'spring',
  spike: 'spike',
  platform: 'platform',
  particle: 'particle',
  tileGrass: 'tile-grass',
  tileDirt: 'tile-dirt',
  tileOneway: 'tile-oneway',
  phaseBridge: 'phase-bridge',
  sentinelHazard: 'sentinel-hazard',
  sentinelSafe: 'sentinel-safe',
  logicNodeIdle: 'logic-node-idle',
  logicNodeDone: 'logic-node-done',
  laserGate: 'laser-gate',
  sourceGrid: 'source-grid',
  qblockIdle: 'qblock-idle',
  qblockUsed: 'qblock-used',
} as const;

/** The hero sheet is 8 frames of 32×32, laid out left to right. */
export const HERO_FRAME_SIZE = 32;
export const HERO_FRAME_COUNT = 8;

type Ctx = CanvasRenderingContext2D;

function makeCanvas(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  draw: (ctx: Ctx) => void,
): void {
  if (scene.textures.exists(key)) return;
  const texture = scene.textures.createCanvas(key, width, height);
  if (!texture) return;
  const ctx = texture.getContext();
  ctx.imageSmoothingEnabled = false;
  draw(ctx);
  texture.refresh();
}

function rounded(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function circle(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.closePath();
}

/* ------------------------------------------------------------------ tiles */

function drawDirt(ctx: Ctx): void {
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(0, 0, 32, 32);

  // subtle banding so large ground masses do not look flat
  ctx.fillStyle = 'rgba(0, 0, 0, 0.10)';
  ctx.fillRect(0, 22, 32, 10);

  const rand = seededRandom(7);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
  for (let i = 0; i < 9; i++) {
    ctx.fillRect(Math.floor(rand() * 28), 10 + Math.floor(rand() * 20), 3, 2);
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  for (let i = 0; i < 5; i++) {
    ctx.fillRect(Math.floor(rand() * 28), 4 + Math.floor(rand() * 16), 2, 2);
  }

  ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, 31, 31);
}

function drawGrassTop(ctx: Ctx): void {
  drawDirt(ctx);

  ctx.fillStyle = '#4fae56';
  ctx.fillRect(0, 0, 32, 9);
  ctx.fillStyle = '#6fd272';
  ctx.fillRect(0, 0, 32, 4);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
  ctx.fillRect(0, 9, 32, 2);

  // little blades poking down into the dirt
  ctx.fillStyle = '#4fae56';
  for (let i = 0; i < 4; i++) {
    const x = 3 + i * 8;
    ctx.fillRect(x, 9, 3, 3);
    ctx.fillRect(x + 1, 12, 1, 2);
  }
}

function drawOneway(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = '#c98a4b';
  ctx.fillRect(0, 6, 32, 8);
  ctx.fillStyle = '#e8ab63';
  ctx.fillRect(0, 6, 32, 3);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
  ctx.fillRect(0, 12, 32, 2);
  // a hint of support so the platform reads as solid
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.fillRect(6, 14, 3, 4);
  ctx.fillRect(23, 14, 3, 4);
}

function drawSpike(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = '#3d4450';
  ctx.fillRect(2, 26, 28, 5);
  ctx.fillStyle = '#c9d1d9';
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    const x = 2 + i * 7;
    ctx.beginPath();
    ctx.moveTo(x, 26);
    ctx.lineTo(x + 3.5, 12);
    ctx.lineTo(x + 7, 26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  for (let i = 0; i < 4; i++) {
    const x = 2 + i * 7;
    ctx.fillRect(x + 3, 16, 1, 8);
  }
}

function drawSpring(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  // base
  ctx.fillStyle = '#4b5563';
  ctx.fillRect(3, 27, 26, 5);
  // coil
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(9, 26);
  ctx.lineTo(23, 23);
  ctx.lineTo(9, 20);
  ctx.lineTo(23, 17);
  ctx.stroke();
  // top plate
  ctx.fillStyle = '#ef476f';
  rounded(ctx, 4, 11, 24, 7, 3);
  ctx.fill();
  ctx.fillStyle = '#ff7a99';
  ctx.fillRect(6, 11, 20, 3);
}

function drawPlatform(ctx: Ctx): void {
  ctx.clearRect(0, 0, 96, 24);
  ctx.fillStyle = '#b07a3c';
  rounded(ctx, 0, 2, 96, 18, 5);
  ctx.fill();
  ctx.fillStyle = '#d79a55';
  ctx.fillRect(2, 3, 92, 5);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.fillRect(2, 17, 92, 3);
  ctx.fillStyle = '#5d3d1c';
  [10, 48, 86].forEach((x) => {
    circle(ctx, x, 11, 2);
    ctx.fill();
  });
}

/* ------------------------------------------------------------------- items */

function drawCoin(ctx: Ctx): void {
  ctx.clearRect(0, 0, 24, 24);
  circle(ctx, 12, 12, 10);
  ctx.fillStyle = '#c98a12';
  ctx.fill();
  circle(ctx, 12, 12, 8);
  ctx.fillStyle = '#ffd166';
  ctx.fill();
  circle(ctx, 12, 12, 5);
  ctx.fillStyle = '#f2b632';
  ctx.fill();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(9, 8, 3, Math.PI * 0.9, Math.PI * 1.7);
  ctx.strokeStyle = '#fff3c4';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#b8790a';
  ctx.fillRect(11, 7, 2, 10);
}

function drawGoal(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 96);
  // pole
  ctx.fillStyle = '#b9c2cc';
  ctx.fillRect(13, 6, 6, 90);
  ctx.fillStyle = '#e8eef4';
  ctx.fillRect(13, 6, 2, 90);
  // ball on top
  circle(ctx, 16, 6, 4);
  ctx.fillStyle = '#ffd166';
  ctx.fill();
  // flag
  ctx.fillStyle = '#ef476f';
  ctx.beginPath();
  ctx.moveTo(19, 10);
  ctx.lineTo(31, 18);
  ctx.lineTo(19, 26);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ff8ba5';
  ctx.beginPath();
  ctx.moveTo(19, 10);
  ctx.lineTo(26, 14);
  ctx.lineTo(19, 18);
  ctx.closePath();
  ctx.fill();
}

function drawNpc(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  // antenna
  ctx.strokeStyle = '#9fb4cc';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(16, 7);
  ctx.lineTo(16, 3);
  ctx.stroke();
  circle(ctx, 16, 3, 2);
  ctx.fillStyle = '#ffd166';
  ctx.fill();
  // body
  ctx.fillStyle = '#5aa9f2';
  rounded(ctx, 7, 7, 18, 20, 7);
  ctx.fill();
  ctx.fillStyle = '#8ac6ff';
  rounded(ctx, 9, 8, 14, 8, 5);
  ctx.fill();
  // visor
  ctx.fillStyle = '#122030';
  rounded(ctx, 9, 14, 14, 7, 3);
  ctx.fill();
  ctx.fillStyle = '#7ef2d0';
  circle(ctx, 13, 17, 1.6);
  ctx.fill();
  circle(ctx, 19, 17, 1.6);
  ctx.fill();
  // feet
  ctx.fillStyle = '#2f5f8f';
  rounded(ctx, 8, 26, 6, 4, 2);
  ctx.fill();
  rounded(ctx, 18, 26, 6, 4, 2);
  ctx.fill();
}

function drawWalker(ctx: Ctx): void {
  // two 32×32 frames side by side
  ctx.clearRect(0, 0, 64, 32);
  const frame = (ox: number, squash: number, footShift: number) => {
    const h = 18 + squash;
    const top = 30 - h;
    ctx.fillStyle = '#8f5cf7';
    rounded(ctx, ox + 6, top, 20, h, 8);
    ctx.fill();
    ctx.fillStyle = '#b58bff';
    rounded(ctx, ox + 8, top + 2, 16, 7, 5);
    ctx.fill();

    // eyes
    ctx.fillStyle = '#ffffff';
    circle(ctx, ox + 12, top + 8, 3);
    ctx.fill();
    circle(ctx, ox + 20, top + 8, 3);
    ctx.fill();
    ctx.fillStyle = '#241a12';
    circle(ctx, ox + 12.8, top + 8.4, 1.4);
    ctx.fill();
    circle(ctx, ox + 20.8, top + 8.4, 1.4);
    ctx.fill();

    // feet
    ctx.fillStyle = '#4a2f99';
    rounded(ctx, ox + 7 + footShift, 27, 7, 4, 2);
    ctx.fill();
    rounded(ctx, ox + 18 - footShift, 27, 7, 4, 2);
    ctx.fill();
  };
  frame(0, 0, 1);
  frame(32, 2, -1);
}

function drawHero(ctx: Ctx, skin: SkinDef): void {
  const ink = '#241a12';
  const body = skin.bodyHex;
  const bodyDark = skin.bodyDarkHex;
  const scarf = skin.trimHex;
  const shoe = skin.shoeHex;
  const isPhantom = skin.id === 'phantom';

  const drawFrame = (index: number) => {
    const ox = index * HERO_FRAME_SIZE;
    ctx.save();
    ctx.clearRect(ox, 0, 32, 32);

    const isRun = index >= 1 && index <= 4;
    const phase = isRun ? index - 1 : 0;
    const bob = isRun && phase % 2 === 1 ? 1 : 0;
    const hurt = index === 7;

    let footA = 26;
    let footB = 26;
    let offA = -6;
    let offB = 2;

    if (isRun) {
      const swing = [0, 2, 0, -2][phase] ?? 0;
      const lift = [0, 1, 0, 1][phase] ?? 0;
      offA = -6 + swing;
      offB = 2 - swing;
      footA = 26 - lift;
      footB = 26 - (1 - lift);
    } else if (index === 5) {
      footA = 24;
      footB = 24;
      offA = -5;
      offB = 1;
    } else if (index === 6) {
      offA = -8;
      offB = 4;
    } else if (hurt) {
      footA = 25;
      footB = 25;
      offA = -8;
      offB = 4;
    }

    // shoes
    ctx.fillStyle = shoe;
    rounded(ctx, ox + 16 + offA, footA, 6, 4, 2);
    ctx.fill();
    rounded(ctx, ox + 16 + offB, footB, 6, 4, 2);
    ctx.fill();

    // torso
    ctx.globalAlpha = isPhantom ? 0.72 : 1;
    ctx.fillStyle = skin.id === 'retro' ? '#ffc999' : body;
    rounded(ctx, ox + 8, 7 + bob, 16, 20, 7);
    ctx.fill();

    if (skin.id === 'retro') {
      // overalls lower torso + straps
      ctx.fillStyle = body;
      rounded(ctx, ox + 8, 17 + bob, 16, 10, 5);
      ctx.fill();
      ctx.fillRect(ox + 10, 14 + bob, 3, 4);
      ctx.fillRect(ox + 19, 14 + bob, 3, 4);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(ox + 11, 18 + bob, 2, 2);
      ctx.fillRect(ox + 19, 18 + bob, 2, 2);
    } else {
      ctx.fillStyle = bodyDark;
      rounded(ctx, ox + 8, 21 + bob, 16, 6, 5);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // scarf / chest belt or core
    if (skin.id === 'phantom') {
      ctx.fillStyle = '#9b72ff';
      ctx.fillRect(ox + 13, 18 + bob, 6, 4);
      ctx.fillStyle = '#38e8ff';
      ctx.fillRect(ox + 15, 19 + bob, 2, 2);
    } else if (skin.id !== 'retro') {
      ctx.fillStyle = scarf;
      rounded(ctx, ox + 8, 16 + bob, 16, 4, 2);
      ctx.fill();
      ctx.fillRect(ox + 21, 18 + bob, 5, 3);
    }

    // eyes / visor per skin
    if (skin.id === 'visor') {
      ctx.fillStyle = '#091522';
      rounded(ctx, ox + 10, 10 + bob, 14, 6, 2);
      ctx.fill();
      ctx.fillStyle = hurt ? '#ff4d6d' : '#38e8ff';
      ctx.fillRect(ox + 12, 12 + bob, 11, 2);
    } else if (skin.id === 'overclock') {
      ctx.fillStyle = '#0f0a14';
      rounded(ctx, ox + 10, 10.5 + bob, 13, 5.5, 2);
      ctx.fill();
      ctx.fillStyle = hurt ? '#ffffff' : '#ff2a5f';
      ctx.fillRect(ox + 12, 12.5 + bob, 9, 2);
    } else if (skin.id === 'phantom') {
      ctx.fillStyle = hurt ? '#ff6b8b' : '#7ef2d0';
      circle(ctx, ox + 13, 12.5 + bob, 2.3);
      ctx.fill();
      circle(ctx, ox + 20, 12.5 + bob, 2.3);
      ctx.fill();
    } else {
      ctx.fillStyle = '#ffffff';
      circle(ctx, ox + 13, 12.5 + bob, 2.9);
      ctx.fill();
      circle(ctx, ox + 20, 12.5 + bob, 2.9);
      ctx.fill();

      if (hurt) {
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.4;
        [13, 20].forEach((x) => {
          ctx.beginPath();
          ctx.moveTo(ox + x - 1.6, 11 + bob);
          ctx.lineTo(ox + x + 1.6, 14.2 + bob);
          ctx.moveTo(ox + x + 1.6, 11 + bob);
          ctx.lineTo(ox + x - 1.6, 14.2 + bob);
          ctx.stroke();
        });
      } else {
        ctx.fillStyle = skin.id === 'golden' ? '#2c5f3f' : ink;
        circle(ctx, ox + 14, 13.2 + bob, 1.3);
        ctx.fill();
        circle(ctx, ox + 21, 13.2 + bob, 1.3);
        ctx.fill();
      }
    }

    // arms
    ctx.fillStyle = skin.id === 'retro' ? '#e63946' : body;
    if (index === 5) {
      rounded(ctx, ox + 5, 10 + bob, 4, 8, 2);
      ctx.fill();
    } else {
      rounded(ctx, ox + 5, 15 + bob, 4, 7, 2);
      ctx.fill();
      rounded(ctx, ox + 23, 15 + bob, 4, 7, 2);
      ctx.fill();
    }

    // outline (glowing wireframe for phantom, crisp dark ink otherwise)
    ctx.strokeStyle = isPhantom ? '#38e8ff' : 'rgba(36, 26, 18, 0.6)';
    ctx.lineWidth = isPhantom ? 1.4 : 1;
    rounded(ctx, ox + 8, 7 + bob, 16, 20, 7);
    ctx.stroke();

    // distinct headgear / crest silhouettes on top
    if (skin.id === 'visor') {
      ctx.fillStyle = '#38e8ff';
      ctx.fillRect(ox + 9, 6 + bob, 2, 4);
      ctx.fillRect(ox + 8, 4 + bob, 4, 2);
    } else if (skin.id === 'retro') {
      ctx.fillStyle = '#e63946';
      rounded(ctx, ox + 8, 5 + bob, 16, 5, 3);
      ctx.fill();
      ctx.fillRect(ox + 15, 8 + bob, 12, 2.5);
      ctx.fillStyle = '#ffffff';
      circle(ctx, ox + 17, 7.2 + bob, 1.5);
      ctx.fill();
    } else if (skin.id === 'golden') {
      ctx.fillStyle = '#fff3b0';
      ctx.fillRect(ox + 10, 5 + bob, 12, 3);
      ctx.fillRect(ox + 10, 2 + bob, 2.5, 4);
      ctx.fillRect(ox + 15, 1.5 + bob, 2.5, 4.5);
      ctx.fillRect(ox + 20, 2 + bob, 2.5, 4);
    } else if (skin.id === 'phantom') {
      ctx.strokeStyle = '#9b72ff';
      ctx.lineWidth = 1.3;
      ctx.strokeRect(ox + 11, 3 + bob, 10, 2);
    } else if (skin.id === 'overclock') {
      ctx.fillStyle = '#ff2a5f';
      ctx.beginPath();
      ctx.moveTo(ox + 9, 8 + bob);
      ctx.lineTo(ox + 6, 2 + bob);
      ctx.lineTo(ox + 13, 7 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(ox + 23, 8 + bob);
      ctx.lineTo(ox + 26, 2 + bob);
      ctx.lineTo(ox + 19, 7 + bob);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  };

  for (let i = 0; i < HERO_FRAME_COUNT; i++) drawFrame(i);
}

function drawShellback(ctx: Ctx): void {
  // 4 frames of 32x32: 0,1 patrol | 2 shell_idle | 3 shell_sliding
  ctx.clearRect(0, 0, 128, 32);
  const drawShellDome = (ox: number, top: number, sliding: boolean) => {
    ctx.fillStyle = sliding ? '#0e7c66' : '#189e78';
    rounded(ctx, ox + 4, top, 24, 14, 7);
    ctx.fill();
    ctx.fillStyle = sliding ? '#7ef2d0' : '#4ef2c4';
    ctx.fillRect(ox + 8, top + 2, 16, 3);
    ctx.fillStyle = sliding ? '#ffffff' : '#0f382d';
    ctx.fillRect(ox + 11, top + 6, 4, 4);
    ctx.fillRect(ox + 17, top + 6, 4, 4);
    ctx.strokeStyle = '#9ff6ff';
    ctx.lineWidth = 1.2;
    rounded(ctx, ox + 4, top, 24, 14, 7);
    ctx.stroke();
  };

  for (let i = 0; i < 2; i++) {
    const ox = i * 32;
    const shift = i === 0 ? 1 : -1;
    // belly + head peeking left
    ctx.fillStyle = '#e8c47a';
    rounded(ctx, ox + 6, 17, 20, 10, 4);
    ctx.fill();
    ctx.fillStyle = '#122030';
    ctx.fillRect(ox + 7, 19, 4, 4);
    ctx.fillStyle = '#7ef2d0';
    ctx.fillRect(ox + 8, 20, 2, 2);
    // feet
    ctx.fillStyle = '#1f4d43';
    rounded(ctx, ox + 7 + shift, 27, 7, 4, 2);
    ctx.fill();
    rounded(ctx, ox + 18 - shift, 27, 7, 4, 2);
    ctx.fill();
    drawShellDome(ox, 9 + (i % 2), false);
  }

  // frame 2: retracted idle shell
  drawShellDome(64, 16, false);
  // frame 3: sliding bright shell
  drawShellDome(96, 16, true);
}

function drawHopper(ctx: Ctx): void {
  // 2 frames of 32x32: 0 wings down, 1 wings raised
  ctx.clearRect(0, 0, 64, 32);
  for (let i = 0; i < 2; i++) {
    const ox = i * 32;
    const wingY = i === 0 ? 13 : 4;
    // wings behind body
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.moveTo(ox + 16, 15);
    ctx.lineTo(ox + 29, wingY);
    ctx.lineTo(ox + 25, wingY + 7);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(ox + 12, 15);
    ctx.lineTo(ox + 3, wingY + 1);
    ctx.lineTo(ox + 7, wingY + 7);
    ctx.closePath();
    ctx.fill();

    // body
    ctx.fillStyle = '#f59e0b';
    rounded(ctx, ox + 6, 10, 20, 18, 8);
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    rounded(ctx, ox + 8, 12, 16, 6, 4);
    ctx.fill();
    // eyes
    ctx.fillStyle = '#1b2430';
    ctx.fillRect(ox + 9, 16, 4, 4);
    ctx.fillRect(ox + 19, 16, 4, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ox + 10, 17, 2, 2);
    ctx.fillRect(ox + 20, 17, 2, 2);
    // boots
    ctx.fillStyle = '#92400e';
    ctx.fillRect(ox + 9, 27, 5, 4);
    ctx.fillRect(ox + 18, 27, 5, 4);
  }
}

function drawSpinyBit(ctx: Ctx): void {
  // 4 frames of 32x32: 0,1 compiled crimson spiked | 2,3 source cyan flat wireframe
  ctx.clearRect(0, 0, 128, 32);
  for (let i = 0; i < 4; i++) {
    const ox = i * 32;
    const isSource = i >= 2;
    const shift = i % 2 === 0 ? 1 : -1;

    if (!isSource) {
      // jagged top spikes (lethal)
      ctx.fillStyle = '#ffd6df';
      for (let sx = 6; sx <= 22; sx += 5) {
        ctx.beginPath();
        ctx.moveTo(ox + sx, 13);
        ctx.lineTo(ox + sx + 2.5, 4);
        ctx.lineTo(ox + sx + 5, 13);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#c92a4a';
      rounded(ctx, ox + 4, 12, 24, 15, 6);
      ctx.fill();
      ctx.fillStyle = '#ff6b8b';
      ctx.fillRect(ox + 6, 14, 20, 3);
      ctx.fillStyle = '#1b1429';
      ctx.fillRect(ox + 8, 19, 4, 3);
      ctx.fillRect(ox + 20, 19, 4, 3);
      ctx.fillStyle = '#ffccd5';
      ctx.fillRect(ox + 9, 20, 2, 1.5);
      ctx.fillRect(ox + 21, 20, 2, 1.5);
      ctx.fillStyle = '#731126';
      ctx.fillRect(ox + 7 + shift, 27, 6, 4);
      ctx.fillRect(ox + 19 - shift, 27, 6, 4);
    } else {
      // flat cyan wireframe (stompable in SOURCE)
      ctx.fillStyle = 'rgba(56, 232, 255, 0.25)';
      rounded(ctx, ox + 4, 14, 24, 13, 4);
      ctx.fill();
      ctx.strokeStyle = '#38e8ff';
      ctx.lineWidth = 1.8;
      rounded(ctx, ox + 4, 14, 24, 13, 4);
      ctx.stroke();
      ctx.fillStyle = '#9ff6ff';
      ctx.fillRect(ox + 6, 14, 20, 2);
      ctx.fillRect(ox + 9, 19, 3, 2);
      ctx.fillRect(ox + 20, 19, 3, 2);
      ctx.fillStyle = '#38e8ff';
      ctx.fillRect(ox + 7 + shift, 27, 6, 3);
      ctx.fillRect(ox + 19 - shift, 27, 6, 3);
    }
  }
}

function drawPhaseBridge(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 20);
  ctx.fillStyle = '#182b3a';
  ctx.fillRect(0, 2, 32, 16);
  ctx.fillStyle = '#38e8ff';
  ctx.fillRect(0, 1, 32, 4);
  ctx.fillStyle = '#9ff6ff';
  ctx.fillRect(2, 2, 28, 1);
  ctx.fillStyle = '#254b66';
  ctx.fillRect(4, 9, 8, 4);
  ctx.fillRect(20, 9, 8, 4);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.fillRect(0, 17, 32, 3);
}

function drawSentinelHazard(ctx: Ctx): void {
  ctx.clearRect(0, 0, 56, 22);
  ctx.fillStyle = '#4a1020';
  rounded(ctx, 2, 4, 52, 14, 5);
  ctx.fill();
  ctx.strokeStyle = '#ff4d6d';
  ctx.lineWidth = 2;
  rounded(ctx, 2, 4, 52, 14, 5);
  ctx.stroke();

  // top and bottom hazard teeth
  ctx.fillStyle = '#ff6b8b';
  for (let x = 8; x <= 44; x += 12) {
    ctx.beginPath();
    ctx.moveTo(x, 4);
    ctx.lineTo(x + 3, 0);
    ctx.lineTo(x + 6, 4);
    ctx.closePath();
    ctx.fill();
  }
  // glowing crimson core
  circle(ctx, 28, 11, 4);
  ctx.fillStyle = '#ff2a5f';
  ctx.fill();
  circle(ctx, 28, 11, 2);
  ctx.fillStyle = '#ffd6df';
  ctx.fill();
}

function drawSentinelSafe(ctx: Ctx): void {
  ctx.clearRect(0, 0, 56, 22);
  ctx.fillStyle = '#103b38';
  rounded(ctx, 2, 3, 52, 16, 5);
  ctx.fill();
  ctx.fillStyle = '#4ef2d2';
  ctx.fillRect(4, 3, 48, 4);
  ctx.strokeStyle = '#7ef2d0';
  ctx.lineWidth = 1.5;
  rounded(ctx, 2, 3, 52, 16, 5);
  ctx.stroke();
  ctx.fillStyle = '#b9fff0';
  [14, 28, 42].forEach((cx) => {
    circle(ctx, cx, 12, 2.2);
    ctx.fill();
  });
}

function drawLogicNode(ctx: Ctx, done: boolean): void {
  ctx.clearRect(0, 0, 28, 28);
  ctx.fillStyle = done ? '#0f382d' : '#261b3a';
  rounded(ctx, 2, 2, 24, 24, 6);
  ctx.fill();
  ctx.strokeStyle = done ? '#5ef2b8' : '#ffd166';
  ctx.lineWidth = 2;
  rounded(ctx, 2, 2, 24, 24, 6);
  ctx.stroke();

  ctx.fillStyle = done ? '#7ef2d0' : '#ffd166';
  ctx.beginPath();
  ctx.moveTo(14, 7);
  ctx.lineTo(21, 14);
  ctx.lineTo(14, 21);
  ctx.lineTo(7, 14);
  ctx.closePath();
  ctx.fill();

  circle(ctx, 14, 14, 2.5);
  ctx.fillStyle = done ? '#ffffff' : '#1b1429';
  ctx.fill();
}

function drawLaserGate(ctx: Ctx): void {
  ctx.clearRect(0, 0, 20, 32);
  ctx.fillStyle = 'rgba(255, 64, 129, 0.35)';
  ctx.fillRect(2, 0, 16, 32);
  ctx.fillStyle = '#ff4d7d';
  ctx.fillRect(6, 0, 8, 32);
  ctx.fillStyle = '#ffe3ec';
  ctx.fillRect(9, 0, 2, 32);
}

function drawSourceGrid(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.strokeStyle = 'rgba(56, 232, 255, 0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0.5, 0);
  ctx.lineTo(0.5, 32);
  ctx.moveTo(0, 0.5);
  ctx.lineTo(32, 0.5);
  ctx.stroke();
  ctx.fillStyle = 'rgba(159, 246, 255, 0.28)';
  ctx.fillRect(0, 0, 2, 2);
}

function drawQBlock(ctx: Ctx, used: boolean): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = used ? '#2a3342' : '#e09f24';
  rounded(ctx, 1, 1, 30, 30, 4);
  ctx.fill();

  ctx.fillStyle = used ? '#39465a' : '#ffd166';
  rounded(ctx, 3, 3, 26, 24, 3);
  ctx.fill();

  ctx.strokeStyle = used ? '#18202c' : '#8a5508';
  ctx.lineWidth = 2;
  rounded(ctx, 1, 1, 30, 30, 4);
  ctx.stroke();

  // corner rivets
  ctx.fillStyle = used ? '#56677d' : '#9c6410';
  [5, 27].forEach((rx) => {
    [5, 27].forEach((ry) => {
      ctx.fillRect(rx - 1, ry - 1, 2, 2);
    });
  });

  if (!used) {
    ctx.fillStyle = '#5c3400';
    ctx.font = 'bold 18px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', 16, 17);
  }
}

/* ------------------------------------------------------------------- entry */

export function createGameTextures(scene: Phaser.Scene): void {
  makeCanvas(scene, TEX.tileDirt, 32, 32, drawDirt);
  makeCanvas(scene, TEX.tileGrass, 32, 32, drawGrassTop);
  makeCanvas(scene, TEX.tileOneway, 32, 32, drawOneway);
  makeCanvas(scene, TEX.spike, 32, 32, drawSpike);
  makeCanvas(scene, TEX.spring, 32, 32, drawSpring);
  makeCanvas(scene, TEX.platform, 96, 24, drawPlatform);
  makeCanvas(scene, TEX.phaseBridge, 32, 20, drawPhaseBridge);
  makeCanvas(scene, TEX.sentinelHazard, 56, 22, drawSentinelHazard);
  makeCanvas(scene, TEX.sentinelSafe, 56, 22, drawSentinelSafe);
  makeCanvas(scene, TEX.logicNodeIdle, 28, 28, (ctx) => drawLogicNode(ctx, false));
  makeCanvas(scene, TEX.logicNodeDone, 28, 28, (ctx) => drawLogicNode(ctx, true));
  makeCanvas(scene, TEX.laserGate, 20, 32, drawLaserGate);
  makeCanvas(scene, TEX.sourceGrid, 32, 32, drawSourceGrid);
  makeCanvas(scene, TEX.qblockIdle, 32, 32, (ctx) => drawQBlock(ctx, false));
  makeCanvas(scene, TEX.qblockUsed, 32, 32, (ctx) => drawQBlock(ctx, true));
  makeCanvas(scene, TEX.coin, 24, 24, drawCoin);
  makeCanvas(scene, TEX.goal, 32, 96, drawGoal);
  makeCanvas(scene, TEX.npc, 32, 32, drawNpc);
  makeCanvas(scene, TEX.walker, 64, 32, drawWalker);
  makeCanvas(scene, TEX.shell, 128, 32, drawShellback);
  makeCanvas(scene, TEX.hopper, 64, 32, drawHopper);
  makeCanvas(scene, TEX.spiny, 128, 32, drawSpinyBit);
  makeCanvas(scene, TEX.particle, 8, 8, (ctx) => {
    circle(ctx, 4, 4, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  });

  // Generate all cosmetic hero sprite strips and enemy sheets, then slice frames.
  for (const skin of COSMETIC_SKINS) {
    makeCanvas(
      scene,
      skin.textureKey,
      HERO_FRAME_SIZE * HERO_FRAME_COUNT,
      HERO_FRAME_SIZE,
      (ctx) => drawHero(ctx, skin),
    );
    addStripFrames(scene, skin.textureKey, HERO_FRAME_COUNT, HERO_FRAME_SIZE);
  }

  addStripFrames(scene, TEX.walker, 2, 32);
  addStripFrames(scene, TEX.shell, 4, 32);
  addStripFrames(scene, TEX.hopper, 2, 32);
  addStripFrames(scene, TEX.spiny, 4, 32);
}

function addStripFrames(scene: Phaser.Scene, key: string, count: number, size: number): void {
  const texture = scene.textures.get(key);
  if (texture.frameTotal > 1) return;
  for (let i = 0; i < count; i++) {
    texture.add(i, 0, i * size, 0, size, size);
  }
}
