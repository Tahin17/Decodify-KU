// Records the live build in sync with demo/durations.json; writes demo/offsets.json.
// node scripts/record-narrated.mjs
import fs from 'node:fs';
import { chromium } from 'playwright';

const SITE = 'https://decodify-ku.vercel.app/';
const REPO = 'https://github.com/Tahin17/Decodify-KU/blob/main/';
const W = 1280;
const H = 720;
const GAP = 350;
const durations = JSON.parse(fs.readFileSync('demo/durations.json', 'utf8').replace(/^﻿/, ''));

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: W, height: H },
  recordVideo: { dir: 'demo/raw2', size: { width: W, height: H } },
});
const page = await context.newPage();
const t0 = Date.now();
const kb = page.keyboard;
const wait = (ms) => page.waitForTimeout(Math.max(0, ms));
const offsets = [];
let segEnd = 0;

async function caption(title) {
  await page.evaluate((t) => {
    let el = document.getElementById('__cap');
    if (!el) {
      el = document.createElement('div');
      el.id = '__cap';
      el.style.cssText =
        'position:fixed;left:50%;bottom:26px;transform:translateX(-50%);z-index:99999;' +
        'max-width:86%;padding:8px 16px;border-radius:10px;background:rgba(5,12,24,.82);' +
        'border:1px solid #2fd2ff;color:#fff;font:600 19px/1.3 system-ui,Segoe UI,sans-serif;' +
        'text-align:center;pointer-events:none';
      document.body.appendChild(el);
    }
    el.textContent = t;
  }, title);
}

/** Starts narration segment i: waits for the previous one to finish, logs its video offset. */
async function seg(i, title) {
  await wait(segEnd - Date.now());
  offsets[i] = Date.now() - t0;
  segEnd = Date.now() + durations[i] + GAP;
  if (title) await caption(title);
}
const remaining = (margin = 600) => segEnd - Date.now() - margin;

async function runRight(ms, jumpEvery = 650) {
  const end = Date.now() + ms;
  await kb.down('KeyD');
  while (Date.now() < end - 300) {
    await wait(Math.min(jumpEvery, end - Date.now() - 300));
    await kb.down('Space');
    await wait(260);
    await kb.up('Space');
  }
  await kb.up('KeyD');
}

async function scene(name) {
  await page.waitForFunction((n) => window.__DECODIFY__?.scene.isActive(n), name, { timeout: 15000 });
}

async function toSelect() {
  await page.evaluate(() => {
    const g = window.__DECODIFY__;
    for (const s of g.scene.getScenes(true)) s.scene.stop();
    g.scene.start('LevelSelect');
  });
  await scene('LevelSelect');
  await wait(500);
}

async function boot() {
  await page.goto(SITE);
  await page.waitForFunction(() => window.__DECODIFY__?.isBooted, null, { timeout: 30000 });
  await wait(900);
  await page.mouse.click(W / 2, 30);
}

// 0 Intro
await boot();
await seg(0, 'Team Tessaract — Decodify: Signal & Cipher');
// 1 Name
await seg(1, 'Unique player names, no pop-ups');
await wait(1500);
await kb.press('KeyN');
await wait(500);
await kb.type('TESS' + Math.floor(Math.random() * 900 + 100), { delay: 180 });
await wait(800);
await kb.press('Enter');
// 2 Level 1
await seg(2, 'Enter → Enter: straight into Level 1-1');
await wait(1500);
await kb.press('Enter');
await scene('LevelSelect');
await wait(1500);
await kb.press('Enter');
await scene('Game');
await wait(800);
await runRight(remaining(), 750);
// 3 Feel + combos
await seg(3, 'Stomp combos +100 → +800 · Cipher Blocks');
await runRight(remaining(), 600);
// 4 Restart
await seg(4, 'R: restart with full HP · safe-ground respawn');
await wait(1200);
await kb.press('KeyR');
await wait(1200);
await runRight(remaining(), 700);
// 5 Unlock
await seg(5, 'Judge shortcut: U unlocks all stages');
await toSelect();
await wait(1200);
await kb.press('KeyU');
await wait(2200);
await kb.press('Digit3');
await scene('Game');
// 6 Decoder Pulse
await seg(6, 'Decoder Pulse (E / Shift): Compiled ↔ Source');
for (let i = 0; i < 5 && remaining() > 1500; i += 1) {
  await kb.press('KeyE');
  await wait(2200);
}
// 7 Sentinel + nodes
await seg(7, 'Polarity Sentinel · Logic Nodes · Laser Gates');
await runRight(remaining() / 2, 650);
await kb.press('KeyE');
await runRight(remaining(), 650);
// 8 Hint
await seg(8, '[H] Adaptive hint — AI with instant offline fallback');
await wait(1500);
await kb.press('KeyH');
// 9 Stage 1-5
await seg(9, 'Stage 1-5 “Kernel Panic” · Shellback · Hopper · SpinyBit');
await toSelect();
await kb.press('Digit5');
await scene('Game');
await wait(800);
await runRight(remaining() / 2, 600);
await kb.press('KeyE');
await runRight(remaining(), 600);
// 10 Glitch Room
await seg(10, '[G] Glitch Room: AI blueprint → validateLevel() → registerLevel()');
await toSelect();
await wait(1000);
await kb.press('KeyG');
await scene('Game');
await wait(1500);
await runRight(remaining(), 650);
// 11 Tuning + pause
await seg(11, '~ live tuning · Esc / P pause · Q quit');
await kb.press('Backquote');
await wait(3500);
await kb.press('Backquote');
await wait(500);
await kb.press('Escape');
await wait(2500);
await kb.press('KeyQ');
// 12 Leaderboard
await seg(12, 'Global leaderboard · Vercel KV / Upstash Redis');
await wait(800);
if (!(await page.evaluate(() => window.__DECODIFY__?.scene.isActive('LevelSelect')))) {
  await toSelect().catch(() => undefined);
}
await wait(800);
await kb.press('KeyL');

// 13-17 Code tour
const files = [
  [13, 'src/entities/PolaritySentinel.ts'],
  [14, 'src/ai/glitchRoom.ts'],
  [15, 'src/ai/kernelAi.ts'],
  [16, 'api/leaderboard.ts'],
  [17, 'tests/unit/leaderboardApi.test.ts'],
];
for (const [i, file] of files) {
  await seg(i);
  await page.goto(REPO + file, { waitUntil: 'domcontentloaded' });
  await wait(1200);
  await caption(file);
  while (remaining(1200) > 0) {
    await wait(Math.min(2500, remaining(1200)));
    await page.mouse.wheel(0, 380);
  }
}

// 18 Closing
await seg(18);
await boot();
await caption('decodify-ku.vercel.app · U unlock all · G Glitch Room · ~ tuning');
await wait(segEnd - Date.now() + 800);

fs.writeFileSync('demo/offsets.json', JSON.stringify(offsets));
await context.close();
await browser.close();
console.log('offsets', offsets.join(','));
