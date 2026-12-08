// Records a captioned demo video of the live build: node scripts/record-demo.mjs
import { chromium } from 'playwright';

const SITE = 'https://decodify-ku.vercel.app/';
const REPO = 'https://github.com/Tahin17/Decodify-KU/blob/main/';
const W = 1280;
const H = 720;

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: W, height: H },
  recordVideo: { dir: 'demo/raw', size: { width: W, height: H } },
});
const page = await context.newPage();
const kb = page.keyboard;
const wait = (ms) => page.waitForTimeout(ms);

async function caption(title, sub = '') {
  await page.evaluate(
    ([t, s]) => {
      let el = document.getElementById('__cap');
      if (!el) {
        el = document.createElement('div');
        el.id = '__cap';
        el.style.cssText =
          'position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:99999;' +
          'max-width:88%;padding:10px 18px;border-radius:10px;background:rgba(5,12,24,.86);' +
          'border:1px solid #2fd2ff;color:#fff;font:600 20px/1.35 system-ui,Segoe UI,sans-serif;' +
          'text-align:center;box-shadow:0 6px 24px rgba(0,0,0,.5);pointer-events:none';
        document.body.appendChild(el);
      }
      el.innerHTML =
        `<div>${t}</div>` +
        (s ? `<div style="font-weight:400;font-size:16px;color:#9ff6ff;margin-top:4px">${s}</div>` : '');
    },
    [title, sub],
  );
}

async function hold(key, ms) {
  await kb.down(key);
  await wait(ms);
  await kb.up(key);
}

async function runRight(ms, jumpEvery = 700) {
  await kb.down('KeyD');
  const end = Date.now() + ms;
  while (Date.now() < end) {
    await wait(jumpEvery);
    await kb.down('Space');
    await wait(260);
    await kb.up('Space');
  }
  await kb.up('KeyD');
}

async function scene(name) {
  await page.waitForFunction(
    (n) => window.__DECODIFY__?.scene.isActive(n),
    name,
    { timeout: 10000 },
  );
}

async function toSelect() {
  await page.evaluate(() => {
    const g = window.__DECODIFY__;
    for (const s of g.scene.getScenes(true)) s.scene.stop();
    g.scene.start('LevelSelect');
  });
  await scene('LevelSelect');
  await wait(700);
}

// ---------- 1. Title ----------
await page.goto(SITE);
await page.waitForFunction(() => window.__DECODIFY__?.isBooted, null, { timeout: 30000 });
await wait(800);
await page.mouse.click(W / 2, H / 2 - 150);
await caption('DECODIFY — Signal & Cipher', 'Decode December Online Preliminary · Phaser 3 + TypeScript + Vite');
await wait(4500);
await caption('First visit: pick a unique player name', 'Inline name field · case-insensitive uniqueness checked on the global leaderboard');
await kb.press('KeyN');
await wait(400);
await kb.type('KUDEMO' + Math.floor(Math.random() * 90 + 10), { delay: 140 });
await wait(500);
await kb.press('Enter');
await wait(2500);

// ---------- 2. Level 1-1 ----------
await caption('Enter → Enter goes straight into Level 1-1', 'Procedural textures, parallax and a reactive chiptune soundtrack (all WebAudio, zero asset files)');
await kb.press('Enter');
await scene('LevelSelect');
await wait(1200);
await kb.press('Enter');
await scene('Game');
await wait(1200);
await caption('Stomp combos +100 → +200 → +400 → +800 · ? Cipher Blocks · coins bank into cosmetics', 'Tuned movement: coyote time, jump buffer, variable jump height');
await runRight(9000, 650);
await caption('R restarts the stage with full 3/3 HP', 'Safe-ground respawn after pits and spikes');
await kb.press('KeyR');
await wait(1500);
await runRight(4000, 800);

// ---------- 3. Decoder Pulse in 1-3 ----------
await toSelect();
await caption('Judge shortcut: U on Level Select unlocks all 5 stages');
await kb.press('KeyU');
await wait(1800);
await kb.press('Digit3');
await scene('Game');
await wait(1000);
await caption('Core mechanic — the DECODER PULSE (E / Shift)', 'Flip reality between COMPILED and SOURCE: bridges appear, hazards change, the music changes');
for (let i = 0; i < 4; i += 1) {
  await kb.press('KeyE');
  await wait(1100);
}
await caption('Polarity Sentinel: deadly in Compiled, a rideable platform in Source', 'LogicNodes (0/3 → 3/3) unlock sealed LaserGates');
await runRight(4500, 700);
await kb.press('KeyE');
await runRight(4000, 700);
await caption('[H] Adaptive sector hint — AI track Demo C', 'Live AI when a /v1 gateway is reachable; instant deterministic hint when offline');
await kb.press('KeyH');
await wait(4000);

// ---------- 4. Stage 1-5 ----------
await toSelect();
await kb.press('Digit5');
await scene('Game');
await wait(800);
await caption('Stage 1-5 “Kernel Panic”: 3-node gauntlet · overclock music mode', 'New enemies: Shellback (kick & ricochet), Hopper, SpinyBit (stompable only in Source)');
await runRight(5000, 650);
await kb.press('KeyE');
await runRight(4500, 650);

// ---------- 5. Glitch Room ----------
await toSelect();
await caption('[G] Glitch Room — AI track Demo B', 'askJson blueprint → compileGlitchBlueprint → validateLevel() → registerLevel()');
await kb.press('KeyG');
await scene('Game');
await wait(1500);
await caption('Offline right now? No stall: a verified fallback room loads instantly', '7 reachability-checked chunks · 4 themes · 5 mutators · HUD shows AI: LIVE / OFFLINE');
await runRight(7000, 650);

// ---------- 6. Pause + tuning ----------
await caption('~ opens the live physics tuning panel · Esc / P pauses (music ducks) · Q quits');
await kb.press('Backquote');
await wait(3000);
await kb.press('Backquote');
await wait(500);
await toSelect();

// ---------- 7. Leaderboard ----------
await caption('[L] Global leaderboard on Vercel KV / Upstash Redis', 'Stage filters · 2.5 s timeout with localStorage fallback · no score JSON, every row is a real run');
await kb.press('KeyL');
await wait(5000);

// ---------- 8. Code tour ----------
const files = [
  ['src/entities/PolaritySentinel.ts', 'One entity, two behaviours keyed off the reality layer'],
  ['src/ai/glitchRoom.ts', 'Demo B: model output is untrusted → type guard + validateLevel() before registerLevel()'],
  ['src/ai/kernelAi.ts', 'Demo A/C: telemetry-aware prompts, 2–3 s timeout race, deterministic fallbacks'],
  ['api/leaderboard.ts', 'Zero-dependency Vercel function over Upstash REST · unique names via HTTP 409'],
  ['tests/unit/gameplayAndLeaderboard.test.ts', 'npm run check exits 0: identity, secret scan, levels, tsc, 77 unit tests, build + 6 Playwright E2E flows'],
];
for (const [file, note] of files) {
  await page.goto(REPO + file, { waitUntil: 'domcontentloaded' });
  await wait(1500);
  await caption(file, note);
  await wait(2500);
  await page.mouse.wheel(0, 500);
  await wait(3000);
}

// ---------- 9. Close ----------
await page.goto(SITE);
await page.waitForFunction(() => window.__DECODIFY__?.isBooted, null, { timeout: 30000 });
await wait(800);
await caption('One mechanic drives levels, enemies, puzzles and music', 'Play: decodify-ku.vercel.app · Judges: U unlocks all · G Glitch Room · ~ tuning');
await wait(6000);

await context.close();
await browser.close();
console.log('done');
