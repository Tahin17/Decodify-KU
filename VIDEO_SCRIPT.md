# Decodify — Signal & Cipher · 4-minute demo script

Follows the rulebook's recommended split (40% gameplay / 30% architecture / 20% AI proof / 10% close).
Record with OBS or Xbox Game Bar (`Win+Alt+R`). Use voiceover or captions.

## Before you hit record (2 min)
- Fresh browser tab on https://decodify-ku.vercel.app/ (or `npm.cmd run dev` if showing live AI).
- Have VS Code open on: `src/entities/PolaritySentinel.ts`, `src/levels/world1/1-5.json`,
  `src/ai/glitchRoom.ts`, `api/leaderboard.ts`, and a terminal.
- Volume on (the music and SFX are part of the polish score).

---

## 0:00 – 1:40 · Live gameplay
1. **Homepage (0:00).** "This is Decodify — Signal & Cipher." Type a player name (`N`), press Enter. Point out the equipped skin, Coin Bank, and AI badge.
2. **Level Select → 1-1 (0:15).** Enter twice. Show stomp combo (+100 → +200 → +400), a `?` Cipher Block, coins.
3. **Core mechanic (0:35).** Press `U` on Level Select, open **1-3**. Press `E`/Shift: **Decoder Pulse** flips Compiled ↔ Source. Show:
   - PhaseBridge appearing/disappearing,
   - Polarity Sentinel: deadly in Compiled, a rideable platform in Source,
   - LogicNode `0/3 → 3/3` opening a LaserGate,
   - the music changing when you flip layers.
4. **New enemies (1:05).** In 1-4/1-5: Shellback (stomp, kick, ricochet), Hopper, SpinyBit (only stompable in Source).
5. **Finish a stage (1:25).** Flag-height bonus, TIME BONUS banner, Result screen score breakdown, coins banked. Press `L` for the leaderboard.

## 1:40 – 2:50 · Technical architecture
- `src/levels/world1/1-5.json` — data-driven levels; run `npm.cmd run validate`.
- `src/entities/PolaritySentinel.ts` — one entity, two behaviours keyed off the reality layer.
- `src/systems/SafeRespawn.ts` / `EnemyLogic.ts` — pure, unit-tested logic separated from Phaser.
- `api/leaderboard.ts` — zero-dependency Vercel function over Upstash REST, unique names (HTTP 409), with `localStorage` fallback.
- Terminal: `npm.cmd run check` → **exit 0**, 12 suites / 77 unit tests, plus 6 Playwright E2E flows.

## 2:50 – 3:40 · AI and offline proof
- Local `npm.cmd run dev` with `.env.local` pointing at a free OpenAI-compatible endpoint: HUD shows **AI: LIVE**.
  - Talk to **Kernel** (Demo A): lines react to your deaths/swaps.
  - Press **H** (Demo C): sector-specific hint.
  - Press **G** (Demo B): AI blueprint → `validateLevel()` → `registerLevel()` → playable Glitch Room.
- Kill the gateway / switch Wi-Fi off, press H and G again: HUD flips to **AI: OFFLINE**, fallback hint and a verified offline Glitch Room load instantly. No stall, no crash.
- (No AI key? Show it on the deployed site: it runs fully on the offline fallbacks — say so.)

## 3:40 – 4:00 · Closing
"One mechanic — the Decoder Pulse — drives the levels, enemies, puzzles and even the music.
Judges: press `U` on Level Select to unlock everything, `G` for a Glitch Room, `~` for live physics tuning.
Play it at decodify-ku.vercel.app."
