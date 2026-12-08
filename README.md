# Decodify — Signal & Cipher

**▶ Play live:** https://decodify-ku.vercel.app/ (global leaderboard via Vercel KV / Upstash Redis)

**Decodify** is a 2D Phaser 3 + TypeScript platformer built for the **Decode December: Online Preliminary Hackathon**. Expanding on the 2-level starter kit, this entry introduces **dual-layer reality shifting (`Decoder Pulse`)**, 3 new handcrafted stages (`1-3` through `1-5`), procedural parallax + WebAudio synth feedback, Assist Mode accessibility, and a 3-part **non-blocking AI Bonus Track** with verified offline fallbacks.

---

## Prerequisites & Quick Start

Requires **Node.js 22.12+ LTS** (`node -v` to verify).

```bash
npm install
npm run dev
```

*(On Windows PowerShell, use `npm.cmd install`, `npm.cmd run dev`, and `npm.cmd run check`.)*

Open the Vite URL in your browser and press `Enter` twice to move past the Title screen and Level Select.

> **Judge Shortcut:** On **Level Select**, press **`U`** to unlock all 5 main stages (`1-1` through `1-5`) immediately, or press **`G`** to launch a bonus **Glitch Room**.

---

## What We Built

### 1. Playable Stages (`1-1` → `1-5` + Bonus Glitch Rooms)
| ID | Stage Name | Theme | Focus |
| :--- | :--- | :--- | :--- |
| `1-1` | First Steps | `meadow` | Starter movement, coins, and stompable Walkers |
| `1-2` | The Toolkit | `dusk` | Springs, spikes, and moving platforms |
| `1-3` | **Uncompiled Ruins** *(New)* | `cipher` | Introduces `Decoder Pulse`, `PhaseBridge` updrafts, `PolaritySentinel`, and `LogicNode` → `LaserGate` |
| `1-4` | **Race Condition** *(New)* | `cipher` | Mid-air `Decoder Pulse` chaining between alternating bridges and dual `alpha`/`beta` gate puzzles |
| `1-5` | **Kernel Panic** *(New)* | `overclock` | Climactic 3-sector gauntlet requiring **3 `kernel` `LogicNode`s** (`0/3 → 3/3`) to unlock the exit gate |
| `ai-glitch-*` | **Bonus Glitch Rooms** *(New, `[G]`)* | `meadow` / `sunset` / `cipher` / `overclock` | Non-repeating procedural 3-sector challenge rooms built from 7 verified chunks + 5 gameplay mutators |

### 2. Original Mechanics & Custom Entities
- **`Decoder Pulse` (`E` or `Shift`):** Toggles the world live between **Compiled Layer** (physical world) and **Source Layer** (cyan wireframe blueprint) with deadlock-proof ~28–38ms hitstop, screen-edge pulse ripple, and floating hex glyphs.
- **Anti-Crush Safety Solver (`src/systems/DecoderSystem.ts`):** Before shifting layers, checks target solid AABBs and static ceilings. Shallow foot overlaps (`<= 14px`) gently nudge the player upward; deep overlaps or ceiling blocks reject the toggle safely with a visual/audio buzz so players can never get embedded or softlocked.
- **`PhaseBridge` (`src/entities/PhaseBridge.ts`, `cipher.bridge`):** Solid platform in one layer, holographic emitter + animated vertical cyan data updraft in the opposite layer.
- **`PolaritySentinel` (`src/entities/PolaritySentinel.ts`, `enemy.sentinel`):** Pulsing crimson patrol hazard in Compiled mode that inverts into a safe, rideable moving platform in Source mode (`carryRiders()` supported).
- **`LogicNode` & `LaserGate` (`src/entities/LogicNode.ts`, `src/entities/LaserGate.ts`):** Layer-gated circuit terminals (`[SRC]` / `[CMP]`) linked by named channels (`CipherChannelTracker`), tracking multi-node progress (`0/3 → 3/3`) to unlock sealed laser barriers.
- **`?` Cipher Blocks (`src/entities/CipherQBlock.ts`, `cipher.qblock`):** Fair, skill-neutral headbuttable blocks placed across `1-1`–`1-5` and Glitch Rooms that pop 3-coin fountains or `+100` score bursts.
- **3 Mario-Inspired Cyber Enemies (`src/entities/enemies/`):**
  - **`Shellback` (`enemy.shell`):** Armored patrol bot (`patrol → shell_idle → shell_sliding`) that retracts when stomped, kicks across arenas (`320 px/s` with `180ms` self-immunity), ricochets off walls, and bowls through enemies for escalating combos (`+150 → +300 → +600 → +1000`).
  - **`Hopper` (`enemy.hopper`):** Winged cyber-hopper bouncing along steady parabolic arcs that grants an extra-high aerial rebound bounce (`+150 pts`).
  - **`SpinyBit` (`enemy.spiny`):** Crimson spiked crawler (un-stompable in `Compiled`) that decompiles into a flat, stompable cyan wireframe (`+150 pts`) when shifted to `Source` mode.
- **Stomp Combo & Flagpole Height Bonus:** Chaining mid-air stomps escalates `+100 → +200 → +400 → +800` with rising synth pitch and floating popups; reaching the upper half of the exit flagpole awards `+250` High-Flag Bonus.
- **Live Par Target & Top-of-Screen Time Bonus Banner (`src/systems/RunMetrics.ts`, `HudScene.ts`, `ResultScene.ts`):** Displays the active target (`PAR S < 25s` → `PAR A < 40s` → `PAR B < 60s`) next to the timer and triggers a high-contrast `⚡ TIME BONUS AWARDED!` top-center banner + arpeggio the instant you clear a stage, mirrored above the `ResultScene` score breakdown.
- **Persistent Coin Bank & Procedural Cosmetics Wardrobe (`[B]`, `src/scenes/CosmeticsScene.ts`, `src/config/cosmetics.ts`):** Stage coins are banked into persistent `coinBank` **upon completion** (`+XX COINS BANKED`) to unlock 6 original procedural skins (`Classic Decoder`, `Neon Visor`, `Retro Jumper`, `Cipher Gold`, `Source Phantom`, `Crimson Overclock`) with custom silhouettes, multi-frame spritesheets, and colored particle trails.
- **Global Leaderboard (`[L]`, `api/leaderboard.ts` + `src/systems/LeaderboardManager.ts`):** A zero-dependency Vercel serverless function talks to **Vercel KV / Upstash Redis** over its REST API (`KV_REST_API_URL` / `KV_REST_API_TOKEN`, or `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`). The client calls `/api/leaderboard` asynchronously with a `2.5s` timeout and falls back silently to `localStorage` when the API or KV is unavailable (including local `npm run dev` / `preview`). No seed JSON file and no score export: every row is a real run. Stage filters: `ALL`, `1-1`–`1-5`, `GLITCH`.
- **Unique Player Names (`src/ui/NameEditor.ts`):** First-time visitors get an inline in-canvas name field on the Homepage (no blocking `window.prompt()`); `[N]` changes the name later. Names are 2–12 chars and unique case-insensitively (`409` from the API when taken online, local check offline). Pressing `Enter` without a name assigns a free default handle (`DECODER`, `DECODER2`, …).
- **Reactive Procedural Music (`src/systems/AudioSynth.ts`):** A WebAudio step sequencer with `menu`, `stage` and `overclock` (Stage `1-5`) modes. The lead line changes when you flip between Compiled and Source, music ducks to `0.35x` on Pause, stops on the Result screen, and `M` silences it immediately. Audio only starts after the first key/click.
- **Assist Mode (`[T]`, `src/systems/AssistMode.ts`):** Optional accessibility toggle on Title, Level Select, and Pause providing `+90ms` coyote time, `+60ms` jump buffer, `0.75x` enemy speed, and stronger updraft lift.

---

## Controls

| Action | Keys |
| :--- | :--- |
| Move | `A` / `D` or `←` / `→` |
| Jump (variable height, coyote time, buffer) | `Space`, `W`, `Z`, or `↑` |
| **Decoder Pulse (Compiled ↔ Source)** | **`E` or `Shift`** |
| **Cosmetics Wardrobe (Homepage / Level Select)** | **`B`** |
| **Adaptive Sector Hint (AI / Offline)** | **`H`** |
| **Toggle Audio Mute** | **`M`** |
| **Toggle Assist Mode (Homepage / Level Select / Pause)** | **`T`** (or click Assist pill) |
| **Leaderboard (Homepage / Level Select / Result)** | **`L`** |
| **Generate Bonus Glitch Room (Homepage / Level Select / Result)** | **`G`** |
| Unlock all stages (Judge shortcut on Level Select) | `U` |
| Restart current stage | `R` |
| Pause / Resume (press `Q` in Pause to quit) | `Esc` or `P` |
| Live Physics Tuning Panel | `` ` `` / `~` |
| Set / change unique player name (Homepage / Leaderboard) | `N` (or click the name pill) |
| Reset saved progress (Progress, Coin Bank & Cosmetics) | `R` twice on Homepage |

---

## Visuals, Audio & Asset Credits

- **Visuals & Shaders/Overlays:** 100% self-authored procedural Phaser Canvas2D textures (`src/core/textures.ts`) and multi-layer procedural parallax backgrounds (`src/core/background.ts` — circuit skylines, wireframe towers, dual sun/halo rings, and Source blueprint grids). No third-party sprites or licensed media used.
- **Audio:** 100% procedural WebAudio API synthesizer (`src/systems/AudioSynth.ts`) requiring zero external audio files — generates Compiled/Source toggle blips (rising pitch across mid-air swap chains), blocked-swap buzzes, `LogicNode` unlock chords, jump/coin/spring/hurt/hint/clear SFX, plus the reactive background music, and respects `M` mute persistence.
- **Speedrun HUD & Medals:** Live `MM:SS.t` timer, `S` / `A` / `B` medal calculation (`src/systems/RunMetrics.ts`), and per-stage best times saved for main stages (`1-1`–`1-5`) in `SaveManager.ts` (ephemeral Glitch Rooms are isolated from story progression).

---

## Optional AI Bonus Track & Offline Fallback

Implemented cleanly in `src/ai/kernelAi.ts` and `src/ai/glitchRoom.ts` on top of `src/ai/client.ts`:

1. **Demo A — Reactive `Kernel` Debugger NPC (`askLines` + `Npc.setLines`):** Reads real run telemetry (deaths, Decoder swaps, coins, elapsed time, active layer) to tailor `Kernel`'s dialogue in Stages `1-3`–`1-5`.
2. **Demo B — Constrained Glitch Room Generator (`[G]`, `askJson` + `validateLevel` + `registerLevel`):** Prompts the model for a structured `GlitchBlueprint` (`name`, `theme`, 3 sector archetypes, `sentinelSpeed`, `nodeLayer`, `channelName`), compiles it deterministically from verified reachable 18-row chunks, auto-injects a `LogicNode` if omitted, and validates with `validateLevel()` before calling `registerLevel()`.
3. **Demo C — `[H]` Adaptive Sector Hints (`ask`):** Gives concise, non-spoiler tactical hints based on the player's current stage, horizontal tile sector, and reset count.

### Verified Zero-Stall Offline Behavior
- Every AI call runs **asynchronously off the game loop** with a `2.0s–3.0s` timeout race (`fetchKernelDialogue`, `fetchAdaptiveHint`, `generateGlitchRoom`).
- When no `.env.local` is present, or if the AI gateway is stopped/unreachable mid-session, pressing `H`, bumping `Kernel`, or launching `[G]` immediately switches the HUD badge from **`AI: LIVE`** to **`AI: OFFLINE`** and serves:
  - Telemetry-aware deterministic `Kernel` dialogue lines (`getFallbackKernelLines` with hazard-specific counterplay for `pit`, `spikes`, `walker`, and `sentinel`),
  - Zone-aware per-stage sector hints (`getFallbackSectorHint`, auto-triggered with nearest unpatched `LogicNode` pulse highlight after 2 deaths in a stage), and
  - Non-repeating Glitch Rooms drawn from **7 verified chunks**, **4 themes**, and **5 mutators** (`low_gravity`, `coin_rush`, `turbo_sentinels`, `speed_bounty`, `none`).

### Optional Local `.env.local` Setup (Never Commit Keys)
Copy `.env.example` to `.env.local` (already gitignored) to test against a local **FreeLLMAPI** server (`http://localhost:3001`) or an OpenAI-compatible `/v1` endpoint via Vite's `/llm` proxy (`vite.config.ts` sets `changeOrigin: true` and `secure: true`):

```dotenv
# FreeLLMAPI local gateway
VITE_AI_BASE_URL=/llm/v1
VITE_AI_API_KEY=your-local-key
VITE_AI_MODEL=auto
FREELLMAPI_URL=http://localhost:3001
```

---

## Deploying to Vercel (Global Leaderboard)

1. Import the repo into Vercel (framework preset: **Vite**; build `npm run build`, output `dist`). `api/leaderboard.ts` deploys automatically as a serverless function.
2. In the Vercel project, open **Storage** and connect an **Upstash Redis (Vercel KV)** database. This injects `KV_REST_API_URL` and `KV_REST_API_TOKEN`; no keys live in the repo.
3. Redeploy. Without these variables the API answers `{ offline: true, entries: [] }` and the game keeps scores in `localStorage`.

---

## Verification & Scripts

| Command | Purpose |
| :--- | :--- |
| `npm run check` | Identity check (`Decodify`), secret scan in `src/`, `validate`, `typecheck`, `test`, and `build` |
| `npm run validate` | Validates all level JSON dimensions, spawns, legend chars, and goals |
| `npm run typecheck` | Strict `tsc --noEmit` check |
| `npm test` | Runs all 12 Vitest unit test suites (77 tests) |
| `npm run test:e2e` | Playwright Chromium smoke tests (6 flows, fails on any `pageerror` / `console.error`) |
| `npm run build` | Bundles production static output into `dist/` |
