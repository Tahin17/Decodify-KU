# Decodify Competition — Update Log

Chronological log of milestones, environment checks, architectural decisions, and verification runs.

---

## [2026-12-08 18:35 +06:00] — Entry #1: Initial Environment Audit & Master Plan
- **Focus:** Read competition brief (`Decodify_Problem_Statement.pdf`), `TeamCodes.txt`, and bootstrap skill guides; audit local workspace and toolchain.
- **Findings:**
  - `d:\Programming\Decodify-KU\Nafee` is empty; starter Decodify codebase is not yet present.
  - `git` (`2.56.1.windows.2`) and `winget` are available; `node`, `npx`, and `agy` CLI are missing from `PATH`.
  - No project or custom global skills installed yet; only domain science/android plugins exist under `~/.gemini/config/plugins/`.
- **Decisions:**
  - Selected lean 7-skill loadout tailored to Phaser 3 + TypeScript + Vite (skipping React/Cloud/Office packs).
  - Locked in creative direction: *"DECODIFY: Signal & Cipher"* (`Decoder Pulse`, `Packet Echo`, 3 new stages, plus AI `Kernel` debugger / Glitch Room with deterministic offline fallbacks).
  - Created `AUDIT_LOG.md`, `UPDATE_LOG.md`, and `CHANGELOG.md` (subsequently moved to `d:\Programming\Decodify-KU\` root).
- **Next Action:** Awaiting user confirmation on starter codebase source and approval to install Node.js 22.12+ LTS + the 7 lean skills.

---

## [2026-12-08 18:47 +06:00] — Entry #2: Node.js Installed & Tightened Scope Locked In
- **Environment Update:** Installed **Node.js `v26.14.0` LTS** via `winget install OpenJS.NodeJS.LTS` (`npm.cmd` `11.21.3`, `npx.cmd` `11.21.3` verified).
- **Plan Tightened & Locked:**
  - **Skill Policy:** Skipped skill bloat; holding off on `upstash/context7` unless needed during Phaser implementation.
  - **R1 Identity Lock:** Keep `Decodify` exact string untouched on Title, `index.html`, `package.json`, and `README.md` (`Signal & Cipher` used only as a World/Stage subtitle after inspecting `npm.cmd run check`).
  - **Single-Mechanic Depth:** Cut `Packet Echo` (`Q`/`F`) to prevent Pause `Q` conflict; locked `Decoder Pulse` on `E` and `Shift` with `PhaseBridge`, `PolaritySentinel`, `LogicNode`, plus mandatory anti-crush & clean reset/respawn guards.
  - **3 Stages:** Stage 3 (*Uncompiled Ruins*), Stage 4 (*Race Condition*), Stage 5 (*Kernel Panic* — 3-node gauntlet with timed combos).
  - **AI Bonus (Track E):** Demo A (`Kernel` reactive NPC via `askLines` + `Npc.setLines`) + Demo C (`[H]` adaptive sector hints via `ask`), deterministic offline fallbacks, and an `AI: LIVE` / `AI: OFFLINE` HUD badge. Deferred `askJson` Glitch Room to stretch goal only.
- **Starter Codebase Check:** `git ls-remote origin` (`https://github.com/Tahin17/Decodify-KU.git`) is empty; no starter zip/folder found in `Downloads`, `Desktop`, or `Documents`; `[PASTE THE STARTER REPO URL, LOCAL FOLDER PATH, OR ZIP PATH HERE]` placeholder was left unfilled in user prompt.
- **Blocker:** Need the Decodify starter repo URL, local folder path, or `.zip` path from the user to finish Step 1 (`npm.cmd install` + baseline `npm.cmd run check`).

---

## [2026-12-08 18:52 +06:00] — Entry #3: Workspace Consolidated at Repository Root
- **Changes:**
  - Moved `AUDIT_LOG.md`, `CHANGELOG.md`, and `UPDATE_LOG.md` from `d:\Programming\Decodify-KU\Nafee\` to `d:\Programming\Decodify-KU\`.
  - Updated workspace path references inside all three logs and deleted the empty `Nafee\` directory.
  - Preserved Git remote `origin` (`https://github.com/Tahin17/Decodify-KU.git`) on branch `main`.
- **Blocker:** `[PASTE STARTER REPO URL OR ZIP PATH HERE]` was still unfilled in the latest prompt; awaiting the actual starter repo URL or local `.zip`/folder path to load into `d:\Programming\Decodify-KU\` and run `npm.cmd install` + `npm.cmd run check`.

---

## [2026-12-08 19:03 +06:00] — Entry #4: Step 1 & Step 2 Vertical Slice Complete
- **Step 1 Completed:**
  - Added `upstream` (`https://github.com/Forkship/Decodify_Starter.git`) and merged `upstream/main` into `main` while preserving `origin` (`https://github.com/Tahin17/Decodify-KU.git`).
  - Confirmed `.gitignore` excludes `node_modules/` and `*.local` / `.env.*`.
  - Installed dependencies (`npm.cmd install`, 48 packages, 0 vulnerabilities).
  - Audited `docs/EXTENDING.md`, `docs/LEVEL_FORMAT.md`, `docs/AI.md`, `scripts/verify-submission.ts`, and `scripts/validate-levels.ts`.
  - Baseline `npm.cmd run check` exited `0` (25/25 unit tests, 2/2 levels valid).
- **Step 2 Vertical Slice Completed:**
  - Added `RealityLayer` (`'compiled' | 'source'`), `cipher` theme, and `decoder:changed` / `channel:unlocked` events (`src/types.ts`, `src/config/theme.ts`).
  - Bound `Decoder Pulse` (`E`, `ShiftLeft`, `ShiftRight`) in `src/systems/InputManager.ts` via `consumePulse()` and `clearTransient()`.
  - Implemented pure `DecoderSystem`, `resolveLayerSwitchSafety` (upward anti-crush nudge <= 14px + ceiling/deep-embed block), `isSentinelSafeInLayer`, and `CipherChannelTracker` in `src/systems/DecoderSystem.ts`.
  - Generated procedural textures in `src/core/textures.ts` and implemented `PhaseBridge`, `PolaritySentinel`, `LogicNode`, and `LaserGate` (`src/entities/`), registered in `src/content/index.ts`.
  - Wired `GameScene` (layer overlay, anti-crush check, updraft physics, sentinel hazard/platform switching, `carryRiders()`, clean `create()`/`shutdown` resets) and `HudScene` (live `COMPILED` / `SOURCE · E/Shift` badge).
  - Added 7 unit tests in `tests/unit/decoderSystem.test.ts` and authored/registered Stage 3 `src/levels/world1/1-3.json` (*Uncompiled Ruins*) in `src/levels/worlds.ts` (automatically unlocked by `U` in `LevelSelectScene.ts`).
- **Verification (`npm.cmd run check`):** Passed exit `0` — Identity & Secret checks passed, 3/3 levels valid (0 warnings), `tsc --noEmit` clean, 32/32 Vitest tests passing (5 files), Vite build succeeded.
- **Next Action:** Proceed to Step 3 (Stages 4 & 5, Level Select card layout for 5 stages, game feel/WebAudio synth/speedrun timer polish, and AI Demo A + Demo C with `AI: LIVE` / `AI: OFFLINE` badge).

---

## [2026-12-08 19:11 +06:00] — Entry #5: Step 3 Complete (5 Stages + Polish + Audio + AI Bonus Track)
- **Stages 4 & 5 + Progression:**
  - Authored `src/levels/world1/1-4.json` (*Race Condition*, `cipher` theme) and `src/levels/world1/1-5.json` (*Kernel Panic*, `overclock` theme, 3-node `kernel` channel gauntlet), registered in `src/levels/worlds.ts`.
  - Audited gaps, jump heights (`<= 3` tiles), horizontal distances (`<= 4` tiles), updraft reaches, sentinel spans, and laser gate seals against `src/config/physics.ts`.
  - Updated `src/scenes/LevelSelectScene.ts` to a clean wrapped 3-per-row grid displaying all 5 stages with best time & medal rank (`[S]`/`[A]`/`[B]`), `↑ ↓ ← →` navigation, and `U` unlock-all preserved.
- **Polish, Audio & Game Feel:**
  - Added `sourceGrid` world-locked blueprint overlay + floating cyan `sourceDust` particles in Source mode (`src/core/textures.ts`, `src/scenes/GameScene.ts`).
  - Added deadlock-proof ~28–38ms hitstop (`performance.now()` guard in `update()` + clean reset on `pause`/`kill`/`complete`/`shutdown`) and rising-pitch air-swap combo tracking.
  - Created `src/systems/AudioSynth.ts` (WebAudio procedural synth for Compiled/Source toggles, rising mid-air combos, blocked buzz, node patch/unlock chords, jump/coin/spring/hurt/hint/complete, plus `M` mute toggle).
  - Created `src/systems/RunMetrics.ts` and updated `SaveManager.ts`, `GameState.ts`, `HudScene.ts`, and `ResultScene.ts` for live speedrun timer, `S`/`A`/`B` medals, and non-overlapping key hint bar.
- **AI Bonus Track (`src/ai/kernelAi.ts`):**
  - Implemented **Demo A** (`fetchKernelDialogue` via `askLines` + `Npc.setLines` reacting to deaths, swaps, coins, elapsed time) and **Demo C** (`fetchAdaptiveHint` via `[H]` key + `ask` with 2.5s race timeout).
  - Guaranteed zero-stall offline fallbacks (`getFallbackKernelLines`, `getFallbackSectorHint`) and added `AI: LIVE` / `AI: OFFLINE` / `AI: CHECK` badge in `HudScene.ts`.
  - Added 10 new unit tests across `tests/unit/kernelAi.test.ts` and `tests/unit/runMetrics.test.ts`.
- **Verification (`npm.cmd run check`):** Passed exit `0` — Identity & Secret checks passed, 5/5 levels valid (0 warnings), `tsc --noEmit` clean, 42/42 Vitest tests passing (7 files), Vite build succeeded.
- **Next Action:** Proceed to Step 4 (Hard feature freeze: `README.md` update, TypeScript cleanup verification, offline AI + full manual playthrough checklist, final `npm.cmd run check`, and 2–5 min demo video script).

---

## [2026-12-08 19:16 +06:00] — Entry #6: Phase 3.5 Complete (Visual/UX Overhaul, Assist Mode & Live AI Resilience)
- **Visual & Parallax Overhaul:**
  - Upgraded `src/core/background.ts` to return a `BackgroundHandle` with multi-layer procedural circuit skylines, wireframe towers, dual sun/halo rings, and floating hex glyphs (`0x01`, `SRC`, `<>`, `::`, `FF`, `10`) transitioning cleanly between `compiled` and `source` layers.
  - Added screen-edge swap pulse ripple in `src/scenes/GameScene.ts` on `Decoder Pulse`.
- **Entity Polish & Telegraphing:**
  - `PhaseBridge`: staggered animated upward chevron arrows (`^ ^`) inside active Source updraft streams.
  - `PolaritySentinel`: pulsing beacon bar (crimson hazard flicker vs calm cyan/emerald platform glow) with tween cleanup on `destroy`.
  - `LogicNode`: pulsing outer ring + shockwave expand on patch + live sibling channel progress tags (`0/3 -> 1/3 -> 2/3`).
  - `LaserGate`: locked beam flicker animation + emerald particle burst at gate position on unlock.
- **UI, Menus & Assist Mode:**
  - Created `src/systems/AssistMode.ts` (`+90ms` coyote time, `+60ms` jump buffer, `0.75x` Walker & Sentinel speed, `-340` updraft target), persisted cleanly in `localStorage`.
  - Polished `BootScene.ts` (`TitleScene`, keeping `'DECODIFY'` exact), `LevelSelectScene.ts` (accent stripes + `Assist: ON/OFF [A]` + `U` unlock-all intact), `PauseScene.ts` (framed modal + `Assist Mode [A]`), `ResultScene.ts` (framed card + color-coded Medal display), and `HudScene.ts` (terminal diagnostic `toastBorder`, `ASSIST ON` badge, cancelable `toastTimer` preventing premature fadeouts).
- **Live/Offline AI Resilience:**
  - Added `2500ms` timeout race to `fetchKernelDialogue` in `src/ai/kernelAi.ts` and hooked `Npc.setOnTalk` in `GameScene.ts` so bumping `Kernel` or pressing `H` after stopping an AI server flips `AI: LIVE` -> `AI: OFFLINE` cleanly with zero stalls.
  - Added `fetchKernelDialogue` timeout unit test (`43/43` unit tests total).
- **Verification (`npm.cmd run check`):** Passed exit `0`, zero `any` types in `src/`, 5/5 levels valid, 43/43 tests passing (7 files), Vite build succeeded (`1.16s`).

---

## [2026-12-08 19:24 +06:00] — Entry #7: Assist Keybind Fix, HTTPS Proxy Hardening & Demo B Glitch Room Generator
- **Keybind Collision Fixed:**
  - Remapped Assist Mode shortcut from `[A]` to **`[T]`** in `src/scenes/LevelSelectScene.ts` and `src/scenes/PauseScene.ts`, freeing `A` / `D` for left/right card navigation alongside arrow keys.
- **Proxy Hardening (`vite.config.ts`):**
  - Confirmed `changeOrigin: true`, enabled explicit `secure: true`, and trimmed trailing slashes on `FREELLMAPI_URL` so both `http://localhost:3001` and external HTTPS `/v1` endpoints work cleanly.
- **Demo B — Constrained AI Glitch Room (`src/ai/glitchRoom.ts`):**
  - Implemented `GlitchBlueprint` schema + `isValidGlitchBlueprint` guard for `askJson` (3-sector composition from pre-verified reachable chunks: `updraft_climb`, `air_chain`, `sentinel_gap`, `node_vault`).
  - Implemented deterministic `compileGlitchBlueprint` (auto-injecting a `LogicNode` if omitted, sealing the exit `LaserGate`, and validating via `validateLevel()`) + `registerLevel()` integration.
  - Added 3 verified offline fallback Glitch Rooms (`Null Pointer Shaft`, `Bitflip Relay`, `Stack Underflow`) with `3000ms` timeout race and instant offline switching.
  - Added `[G] Generate Bonus Glitch Room` button/shortcut in `src/scenes/LevelSelectScene.ts` (preserving `U` unlock-all and `1-1` -> `1-5` progression).
  - Added 6 unit tests in `tests/unit/glitchRoom.test.ts` (49/49 total tests passing).
- **Verification (`npm.cmd run check`):** Passed exit `0`, zero `any` types or `[A]` Assist collisions in `src/`, 5/5 levels valid, 49/49 tests passing (8 files), Vite build succeeded (`1.51s`).

---

## [2026-12-08 19:29 +06:00] — Entry #8: Hardening Pass, Glitch Room Lifecycle Audit & R6 README
- **Glitch Room Lifecycle & Save Isolation:**
  - Updated `src/levels/worlds.ts` (`isRuntimeLevel`, `nextLevel`) so runtime Glitch Rooms (`ai-glitch-*`) never bleed into story progression (`1-5 -> undefined`).
  - Updated `src/scenes/GameScene.ts` so runtime Glitch Rooms do not pollute `SaveManager` (`decodify.save.v1`) unlocks or level bests.
  - Updated `src/scenes/ResultScene.ts` so completing a Glitch Room offers `[G] Next Glitch Room` and `[Enter] Back to level select`, while `[R]` still retries the same Glitch Room cleanly.
  - Audited all 4 Glitch Room chunk templates and exit seal; added Vitest test validating all 64 (`4^3`) 3-sector chunk permutations + progression isolation in `tests/unit/glitchRoom.test.ts`.
- **Repo Hygiene & Documentation:**
  - Updated `README.md` with full R6 summary (stages `1-3`–`1-5` + `[G]` Glitch Rooms, mechanics, controls table, procedural visual/audio credits, AI Bonus Track & offline fallback behavior) while preserving `# Decodify`.
  - Removed stale `AUDIT_LOG.md` and cleaned up duplicate `### Changed` heading in `CHANGELOG.md`.

---

## [2026-12-08 19:56 +06:00] — Entry #9: Critical Playtest Bugfixes & Headless Browser Verification
- **Root Causes Diagnosed & Fixed:**
  1. **Freeze on Pit Fall / Death / `R` Restart (`GameScene.ts`):** Phaser's `ArcadePhysics` shuts down and nulls `this.physics.world` *before* `GameScene`'s user `shutdown` listener executes. Unconditionally calling `this.physics.world.resume()` inside `shutdown` threw `TypeError: Cannot read properties of null (reading 'resume')`, halting `scene.restart()` and `scene.start('Result')`. Guarded `this.physics?.world?.isPaused`, `HUD` stop, and emitter/resize cleanup in `GameScene.ts`.
  2. **Weak Spring Bounce (`Player.ts`):** `springBounce()` set `jumpCutDone = false` (causing `update()` to cut upward velocity by `0.45x` unless Jump was held) and `setMaxVelocity(..., TUNING.maxFall)` capped `-1000 px/s` springs at `-900 px/s`. Fixed both (`jumpCutDone = true` + manual downward-only fall clamp).
  3. **Pit Coins in `1-1.json`:** Raised pit coins at `x: 20..23` and `x: 40..43` from `y: 14` (inside the pits) to jump arcs (`y: 11–12`), and raised spring coins (`x: 49..52`) to `y: 9–10`.
  4. **Toast Blocking Terrain (`HudScene.ts`):** Moved `toast` + `toastBorder` to top-center (`y: 78`, directly below the 54px HUD bar) with compact semi-transparent styling.
  5. **Black Sidebars (`main.ts` + all scenes):** Switched `Phaser.Scale.FIT` -> `Phaser.Scale.EXPAND` and anchored all scenes, `background.ts`, `TuningPanel.ts`, and `TouchControls.ts` to dynamic `scale.width`/`scale.height` + resize events.
  6. **Offline `502` Console Error (`vite.config.ts`):** Added `proxy.on('error')` fallback returning `200 { offline: true, choices: [] }` so offline runs produce zero browser console errors.
- **Browser & Gate Verification:**
  - `npm.cmd run test:e2e` (Chromium): **5/5 Playwright E2E tests passed** (`50.2s`) with zero `pageerror` and zero `console.error`.
  - `npm.cmd run check`: Pending final run after log updates.

---

## [2026-12-08 20:15 +06:00] — Entry #10: Safe Ground Respawn, Full-HP `R` Restart, Result Layout & Walker Spike Fix
- **Safe Ground Respawn:**
  - Created `src/systems/SafeRespawn.ts` (`computeSafeGroundPoint` with static-ground verification, spike/spring exclusion, dynamic-support exclusion, and cliff-edge inset).
  - Updated `LevelManager.ts` (`isSpikeAt`, `isTileHazardAt`, `isWalkableForEnemy`) and `Player.ts` (`respawnAt` with zeroed velocity + invuln blink).
  - Updated `GameScene.ts` (`handleHazardHit`, `updateLastSafeGround`, `killPlayerFinal`) so pit falls and spike hits respawn at `lastSafePos` when lives remain and trigger Game Over only when lives reach `0`.
- **Full-HP `R` & Retry Restart:**
  - Added `stageStartCoins` / `stageStartScore` snapshots and `restartStage()` in `GameState.ts`; wired into `GameScene` (`R`), `PauseScene` (`Restart`), and `ResultScene` (`Retry`) so restarts always restore 3/3 hearts and reset stage timer/swaps/deaths/coins in `compiled` mode.
- **Result Screen Polish (`ResultScene.ts`):**
  - Expanded card to `540x304`, framed medal inside top-right `RANK` badge (`cx + 224`), aligned stat labels left & values right across `340px`, and padded `best` summary `30px` above the bottom border.
- **Walker Spike Traversal (`Walker.ts`):**
  - Switched ledge lookahead to `isWalkableForEnemy()` grounded-only checks so Walkers patrol seamlessly over/through spikes.
- **Verification:**
  - Added unit tests in `tests/unit/safeRespawn.test.ts`.
  - `npm.cmd run test:e2e` (Chromium): **5/5 Playwright E2E tests passed** (`45.6s`) with zero `pageerror` / `console.error`.

---

## [2026-12-08 20:42 +06:00] — Entry #11: Gameplay Depth, Coin Economy, Non-Repeating Glitch Rooms & Leaderboard
- **Mario Mechanics & Economy:**
  - Added `CipherQBlock` (`cipher.qblock`) across Stages `1-1`–`1-5` and Glitch Rooms (`coins3` fountain, `Cipher Shield` 1-hit aura, `+1 Heart`).
  - Added escalating mid-air `Walker` stomp combo (`100 -> 200 -> 400 -> 800`), `+250` High-Flagpole bonus, `[C]` active coin shop (`12c` Heal / `10c` Shield), and `PERFECT COINS +300` with clean HUD pills (`SHIELD`, `[C]` prompt, `MUTATOR`).
  - Fixed two Walkers getting stuck together via `resolveWalkerPairCollision` (`WalkerPhysics.ts`).
- **AI Co-Pilot & Non-Repeating 7-Chunk Glitch Rooms:**
  - Expanded `glitchRoom.ts` to 7 verified chunks (`qblock_run`, `spring_tower`, `cipher_gauntlet` added), 4 themes (`sunset` added), and 5 mutators (`low_gravity`, `coin_rush`, `turbo_sentinels`, `speed_bounty`, `none`) with non-repeating offline procedural generation.
  - Added `lastDeathCause` telemetry counterplay to `kernelAi.ts` + auto-hint & nearest unpatched `LogicNode` pulse ring after 2 resets.
- **Score Breakdown & Leaderboard:**
  - Created `src/data/leaderboard.json`, `LeaderboardManager.ts`, and `LeaderboardScene.ts` (`[L]` from `LevelSelectScene` & `ResultScene`, stage filters, tag edit `[N]`, JSON export `[X]`) and wired unified `ScoreBreakdown` onto `ResultScene.ts`.

---

## [2026-12-08 21:20 +06:00] — Entry #12: Fair Economy, 6 Cosmetic Skins, 3 Cyber Enemies, Homepage & Time Bonus Banner
- **Removed `[C]` Mid-Run Heal/Shield Shop:** Removed `[C]` coin spending and shield protection across `GameScene`, `GameState`, `HudScene`, `CoinEconomy`, `CipherQBlock`, `kernelAi`, and `README.md` so all runs remain 100% skill-based.
- **Persistent Coin Bank & Cosmetics (`CosmeticsScene.ts` `[B]`):**
  - Extended `SaveManager` v1 schema with backward-compatible migration (`coinBank`, `ownedSkins`, `equippedSkin`), anti-farm completion-only banking, and full Title `R`x2 reset.
  - Procedurally generated 6 multi-frame hero skins (`classic`, `visor`, `retro`, `golden`, `phantom`, `overclock`) with colored particle trails in `textures.ts` & `animations.ts`.
- **Upgraded Homepage & Unified UI:** Created `src/config/uiTheme.ts` (`drawCornerTicks`, palette tokens) and upgraded `TitleScene` with equipped skin pedestal on `PhaseBridge`, live Coin Bank / Story Progress / AI badge, `[B]` Cosmetics, `[L]` Leaderboard, `[G]` Glitch Room, and `[T]` Assist while preserving `'DECODIFY'` and `Enter`→`Enter` flow.
- **3 Mario-Inspired Cyber Enemies:** Added `Shellback` (`patrol → shell_idle → shell_sliding`, `180ms` post-kick immunity, wall ricochet, enemy bowling combos), `Hopper` (parabolic bounces + higher rebound), and `SpinyBit` (un-stompable in `Compiled`, stompable flat wireframe in `Source`) across Stages `1-2`–`1-5` and Glitch Rooms.
- **Top-of-Screen Time Bonus Indicator:** Added live `PAR S/A/B` badge beside the HUD timer and animated `⚡ TIME BONUS AWARDED!` top-center banner on Goal touch + Result mirror.

---

## [2026-12-08 21:28 +06:00] — Entry #13: Tuned Default Physics Lock, Reachability Audit & TuningPanel Layout Fix
- **Locked Physics Defaults (`src/config/physics.ts`):** Updated baseline defaults (`gravity: 1300`, `maxFall: 550`, `runAccel: 2400`, `runDecel: 3000`, `airAccel: 1700`, `maxRun: 265`, `jumpVelocity: 550`, `jumpCut: 0.45`, `coyoteMs: 110`, `jumpBufferMs: 130`, `stompBounce: 430`, `springVelocity: 660`, `invulnMs: 1200`, `knockbackX: 210`, `knockbackY: 300`); verified `[0]` resets cleanly to these values.
- **Reachability Audit:** Confirmed ~`3.63`-tile jump height / `7.0`-tile jump span / `5.23`-tile spring rise clears all gaps, one-ways, Q-blocks, and updrafts cleanly across `1-1`–`1-5` and all 7 Glitch Room chunks.
- **Fixed `TuningPanel` Top Overlap (`src/ui/TuningPanel.ts`):** Shifted `TuningPanel` Y anchor from `height / 2 + 16` down by `48px` (`height / 2 + 64`) below the 54px HUD bar.

---

## [2026-12-08 21:32 +06:00] — Entry #14: Final Bug-Fix & Pre-Freeze Gate
- **Mojibake Cleanup (`ResultScene.ts` & `src/**/*.ts` scan):** Replaced non-ASCII separators in `ResultScene.ts` with clean ASCII (`|`, `x`, `*`) and verified zero garbled UTF-8/CJK characters across `src/**/*.ts`.
- **Live Kernel Refresh (`GameScene.ts`):** Removed `result.source === 'offline'` filter in `refreshKernelOnTalk()` so Kernel refreshes on re-talk for both live AI and offline modes.
- **Menu Resize Handlers & `LevelSelect` Keys:** Added guarded `scale.on('resize')` + `shutdown` cleanup across `TitleScene`, `LevelSelectScene`, `CosmeticsScene`, `LeaderboardScene`, and `ResultScene`, plus `W`/`S` row navigation in `LevelSelectScene`.
- **HUD Narrow-Screen Spacing (`HudScene.ts`):** Shifted `timerText` to `192` / `parBadge` to `264`, and tucked `parBadge` cleanly below `timerText` when `w < 1100`.
- **Glitch Room Sentinel & Mutator (`glitchRoom.ts`, `PolaritySentinel.ts`):** Shifted `buildCipherGauntletSector()` Sentinel to `x: offsetX + 11, dx: 2` cleanly inside the open gap; confirmed `turbo_sentinels` (`1.35x`) applies once in `PolaritySentinel`.

---

## [2026-12-08 21:38 +06:00] — Entry #15: Micro-Polish Pass & Hard Feature Freeze
- **Time Bonus When Par Is Missed (`RunMetrics.ts`, `GameScene.ts`):** `evaluateTimeBonus()` returns `undefined` (`0` speed points) when `elapsedMs > par.b`, suppressing unearned celebration banners, while `getLiveParMilestone()` displays `'NO TIME BONUS'` (`#7d8ea6`).
- **Cosmetic Death Skin & Wardrobe Alignment (`Player.ts`, `CosmeticsScene.ts`):** Updated `Player.kill()` to play `getAnimKey(this.skinId, 'hurt')` so equipped skins persist through death; re-centered `CosmeticsScene` (`pedX = cx - 210`, `gridOriginX = cx - 35`) and wrapped skin titles (`width: w - 74`).
- **Pause, SpinyBit Counterplay & Pit Cleanup (`PauseScene.ts`, `GameScene.ts`, `Enemy.ts`):** Added `scale.on('resize')` + `gameState.reset()` in `PauseScene.quit()`, `'spiny'` death cause + helpful `COMPILED` toast on SpinyBit hits, and automatic pit cleanup (`y > level.heightPx + 120`) inside `Enemy.preUpdate()`.
- **Feature Freeze Locked:** Ready for final playtest, Vercel deployment, and demo video recording.

---

## [2026-12-08 22:10 +06:00] — Entry #16: Global Leaderboard, Player Names, Reactive Music & Pre-Submission Gate
- **Handoff:** Previous agent hit its API quota after 4/5 steps of this pass; work was taken over and verified, no new features added.
- **Global Leaderboard:** `api/leaderboard.ts` (Vercel serverless, native `fetch` to Vercel KV / Upstash REST, no keys in repo) with `GET`, `claim_name` (`409` on duplicate) and `submit_score`; returns `{ offline: true, entries: [] }` without env vars. `LeaderboardManager.ts` uses a `2.5s` timeout and `localStorage` fallback. `src/data/leaderboard.json` and `[X]` export removed. Made `LPUSH` → `LTRIM` sequential.
- **Player Names:** Inline Homepage name field (`NameEditor.ts`), `[N]` Change Name, case-insensitive uniqueness, default `DECODER` handle on `Enter`; `R`x2 resets progress, Coin Bank, Cosmetics and name state. Fixed the opening `N` keypress being typed into the name.
- **Reactive Music:** `menu` / `stage` / `overclock` modes, Compiled/Source layer variation, `0.35x` Pause ducking, stop on Result, instant `M` mute. New `tests/unit/audioSynth.test.ts`.
- **Result Screen:** Card (`cardY = 216`, `cardH = 330/300`) clears the `Next` (`418`) / `Retry` (`470`) buttons; `No-Death (1 hit)` pluralization fixed.
- **Verification:** `npm.cmd run check` exit `0` (identity, secret scan, 5 levels valid, `tsc`, 12 suites / 77 unit tests, build). `npm.cmd run test:e2e` 6/6 passed with zero `pageerror` / `console.error`.

