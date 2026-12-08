# Changelog

All notable changes to the **Decodify** project in `d:\Programming\Decodify-KU` will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added
- Added Vercel KV / Upstash Redis global leaderboard (`api/leaderboard.ts`, native `fetch`, no new dependencies) with `GET`, `claim_name` (case-insensitive, `409` on duplicate) and `submit_score`; `LeaderboardManager.ts` calls it with a `2.5s` timeout and falls back to `localStorage`.
- Added first-time inline Player Name entry and `[N]` Change Name (`src/ui/NameEditor.ts`) on the Homepage and Leaderboard, with unique default handles (`DECODER`, `DECODER2`, …) on quick `Enter` play.
- Added reactive procedural BGM (`menu` / `stage` / `overclock` modes, Compiled/Source layer variation, Pause ducking, Result stop, instant `M` mute) in `AudioSynth.ts`, plus `tests/unit/audioSynth.test.ts`.

### Fixed
- Fixed the `N` keypress that opens the name editor also being typed into the name.
- `api/leaderboard.ts` now runs `LPUSH` before `LTRIM` sequentially so a new score is never trimmed by a race.
- Updated `tests/unit/gameplayAndLeaderboard.test.ts` to the new leaderboard API (no JSON seeds, no export).

### Removed
- Removed `src/data/leaderboard.json` seed scores and the `[X]` Export JSON action.

### Added (earlier in this cycle)
- Added 3 Mario-inspired cyber enemies (`src/entities/enemies/Shellback.ts`, `Hopper.ts`, `SpinyBit.ts`, pure resolver `src/systems/EnemyLogic.ts`) with procedural animations (`src/core/textures.ts`, `src/core/animations.ts`) and placements across Stages `1-2`–`1-5` and Glitch Rooms (`src/ai/glitchRoom.ts`).
- Added Persistent Coin Bank & 6 Procedural Character Cosmetics (`src/config/cosmetics.ts`, `src/scenes/CosmeticsScene.ts`, `[B]` hotkey) with backward-compatible `SaveManager.ts` migration, anti-farm banking only on level completion, 4x animated preview pedestal + trail, and WebAudio purchase/equip SFX.
- Upgraded Homepage (`TitleScene` in `src/scenes/BootScene.ts`) and unified cyber UI design tokens (`src/config/uiTheme.ts`) across all menus while keeping `DECODIFY` and the 2-Enter judge flow intact.
- Added live Par Target pill (`PAR S` / `PAR A` / `PAR B`) next to HUD timer (`HudScene.ts`) and top-of-screen `⚡ TIME BONUS AWARDED!` celebration banner (`evaluateTimeBonus()` in `RunMetrics.ts`) mirrored on `ResultScene.ts` alongside `+XX COINS BANKED`.
- Added unit tests in `tests/unit/enemies.test.ts` and expanded `saveManager.test.ts` + `runMetrics.test.ts`.
- Added `?` Cipher Blocks (`src/entities/CipherQBlock.ts`, `cipher.qblock`) across Stages `1-1`–`1-5` and Glitch Rooms (`coins3` fountain or `bonus100` score burst).

### Removed
- Removed mid-run `[C]` coin-spend Heal/Shield shop and `Cipher Shield` combat protection across `GameScene.ts`, `GameState.ts`, `HudScene.ts`, `CoinEconomy.ts`, `CipherQBlock.ts`, `kernelAi.ts`, and `README.md` to keep Leaderboard runs strictly skill-based.
- Added mid-air `Walker` stomp combo escalation (`+100 → +200 → +400 → +800` with rising pitch and floating popups) and `+250` High-Flagpole bonus on `GameScene.ts`.
- Added Active Coin Economy (`[C]` mid-run shop: `12c → +1 Heart` or `10c → Cipher Shield`, `+25 pts` per remaining coin, and `PERFECT COINS +300`) with non-overlapping HUD badges in `HudScene.ts`.
- Added pure physics & economy modules `src/systems/WalkerPhysics.ts` (`resolveWalkerPairCollision`) and `src/systems/CoinEconomy.ts` (`resolveQBlockReward`, `trySpendCoinsAction`, `getStompComboPoints`).
- Added `src/systems/LeaderboardManager.ts` and `src/scenes/LeaderboardScene.ts` (`[L]` hotkey, stage filters, player tag editor `[N]`) plus unified `ScoreBreakdown` display on `ResultScene.ts`.
- Expanded `src/ai/glitchRoom.ts` to 7 reachability-verified sector chunks (`updraft_climb`, `air_chain`, `sentinel_gap`, `node_vault`, `qblock_run`, `spring_tower`, `cipher_gauntlet`), 4 themes (including new `sunset` theme), 5 mutators (`low_gravity`, `coin_rush`, `turbo_sentinels`, `speed_bounty`, `none`), and non-repeating procedural offline generation.
- Added `lastDeathCause` counterplay telemetry to `src/ai/kernelAi.ts` and automatic non-blocking hint + unpatched `LogicNode` pulse highlight after 2 resets on a stage.
- Added `tests/unit/gameplayAndLeaderboard.test.ts` and expanded `tests/unit/glitchRoom.test.ts` + `tests/unit/kernelAi.test.ts`.
- Added `src/systems/SafeRespawn.ts` (`computeSafeGroundPoint`) and `tests/unit/safeRespawn.test.ts` covering pit/spike safe-ground tracking, cliff-edge inset, dynamic-support exclusion, and full-HP `R` restart resets.
- Added 64-permutation Glitch Room validation and runtime progression isolation tests in `tests/unit/glitchRoom.test.ts`.
- Added Demo B constrained Glitch Room generator `src/ai/glitchRoom.ts` (`askJson` blueprint -> deterministic `compileGlitchBlueprint` -> `validateLevel()` -> `registerLevel()`) with 3 verified offline fallback rooms and `[G]` launcher in `LevelSelectScene.ts`.
- Added 6 unit tests in `tests/unit/glitchRoom.test.ts` (49 total unit tests passing).
- Added `src/systems/AssistMode.ts` (`+90ms` coyote time, `+60ms` jump buffer, `0.75x` enemy/sentinel speed, stronger updraft catch) with `[T]` toggle in `LevelSelectScene` and `PauseScene` plus `ASSIST ON` indicator in `HudScene`.
- Added `fetchKernelDialogue` timeout fallback unit test in `tests/unit/kernelAi.test.ts` (43 total tests).
- Authored Stage 4 `src/levels/world1/1-4.json` (*Race Condition*) and Stage 5 `src/levels/world1/1-5.json` (*Kernel Panic*, 3-node `kernel` channel) and registered both in `src/levels/worlds.ts`.
- Added `overclock` visual theme in `src/config/theme.ts` and `sourceGrid` blueprint texture in `src/core/textures.ts`.
- Added `src/systems/AudioSynth.ts` for procedural WebAudio SFX (`M` mute toggle, rising mid-air toggle pitch, node unlock chords, error buzz).
- Added `src/systems/RunMetrics.ts` (`calculateMedal`, `formatTimeMs`, par time thresholds) and `src/ai/kernelAi.ts` (Demo A reactive `Kernel` NPC dialogue + Demo C `[H]` adaptive sector hints with instant deterministic offline fallbacks).
- Added 10 unit tests in `tests/unit/kernelAi.test.ts` and `tests/unit/runMetrics.test.ts`.
- Loaded official `Decodify_Starter` (`upstream/main`) at repository root while preserving `origin` (`Tahin17/Decodify-KU.git`).
- Added `src/systems/DecoderSystem.ts` (`DecoderSystem`, `resolveLayerSwitchSafety` anti-crush guard, `isSentinelSafeInLayer`, `CipherChannelTracker`).
- Added custom entities: `src/entities/PhaseBridge.ts` (`cipher.bridge`), `src/entities/PolaritySentinel.ts` (`enemy.sentinel`), `src/entities/LogicNode.ts` (`cipher.node`), and `src/entities/LaserGate.ts` (`cipher.gate`), registered in `src/content/index.ts`.
- Added `cipher` visual theme in `src/config/theme.ts` and procedural textures for all custom entities in `src/core/textures.ts`.
- Added Stage 3 `src/levels/world1/1-3.json` (*Uncompiled Ruins*) and registered it in `src/levels/worlds.ts`.
- Added 7 unit tests in `tests/unit/decoderSystem.test.ts`.
- Created `AUDIT_LOG.md`, `UPDATE_LOG.md`, and `CHANGELOG.md`.

### Fixed
- **Micro-Polish & Hard Feature-Freeze Pass (`RunMetrics.ts`, `Player.ts`, `CosmeticsScene.ts`, `PauseScene.ts`, `GameScene.ts`, `Enemy.ts`):** Returned `undefined` time bonus (`0` speed points) and `'NO TIME BONUS'` HUD pill when `elapsedMs > par.b`, preserved equipped cosmetic skins during `Player.kill()`, re-centered `CosmeticsScene` pedestal + wrapped card titles, added `PauseScene` resize handling + `gameState.reset()` on quit, added `SpinyBit` `COMPILED` counterplay toast + `'spiny'` AI cause, and auto-cleaned enemies falling below pits in `Enemy.preUpdate()`.
- **Pre-Freeze Bugfix Pass (`ResultScene.ts`, `GameScene.ts`, `HudScene.ts`, `glitchRoom.ts`, Menu Scenes):** Replaced non-ASCII symbols in `ResultScene.ts` with clean mojibake-proof ASCII (`|`, `x`, `*`), removed `result.source === 'offline'` filter in `refreshKernelOnTalk()` so live AI Kernel dialogue updates on re-talk, added responsive `scale.on('resize')` + `shutdown` cleanup across all 5 menu scenes plus `W`/`S` row navigation in `LevelSelectScene`, spaced `HudScene` `timerText`/`parBadge` cleanly below `w < 1100` to avoid centered title overlap, and adjusted `buildCipherGauntletSector()` Sentinel spawn to `x: offsetX + 11, dx: 2` (`turbo_sentinels` `1.35x` speed verified single-applied in `PolaritySentinel.ts`).
- **Prevented Walker Pair Jitter-Lock (`src/systems/WalkerPhysics.ts`, `src/entities/enemies/Walker.ts`, `src/scenes/GameScene.ts`):** Replaced rigid enemy-to-enemy collider with debounced symmetric separation (`resolveWalkerPairCollision`) so meeting `Walker`s bounce cleanly apart.
- **Safe Ground Respawn (`src/systems/SafeRespawn.ts`, `src/systems/LevelManager.ts`, `src/entities/Player.ts`, `src/scenes/GameScene.ts`):** Continuously tracks `lastSafePos` only on static solid terrain away from spikes/springs and dynamic supports (insetting from ledge edges); pit falls and spike hits while lives remain deduct 1 heart, grant invulnerability blink, and respawn directly at `lastSafePos` instead of restarting from spawn.
- **Full-HP `R` & Retry Restart (`src/systems/GameState.ts`, `src/scenes/GameScene.ts`, `src/scenes/PauseScene.ts`, `src/scenes/ResultScene.ts`):** Added `restartStage()` so pressing `R` or clicking Retry restores 3/3 hearts and resets stage timer, swaps, deaths, and stage coins while preserving prior stages' totals and starting cleanly in `compiled` mode.
- **Result Screen Alignment & Card Padding (`src/scenes/ResultScene.ts`):** Expanded card to `540x304` with generous bottom padding around the `best` summary line, moved the medal into a framed top-right corner `RANK` badge inside the card, and left-aligned labels / right-aligned values in a structured stats table.
- **Walker Spike Traversal (`src/entities/enemies/Walker.ts`, `src/systems/LevelManager.ts`):** Added `isWalkableForEnemy()` so Walkers treat spike-topped tiles as walkable floor and check ledges only when grounded, passing cleanly over/through spikes.
- **Root-cause fix for pit-fall / death / `R` restart freeze (`src/scenes/GameScene.ts`):** Guarded `this.physics.world.resume()` (`this.physics?.world?.isPaused`), `this.scene.stop(SCENES.HUD)`, and `this.sourceDust.destroy()` inside `GameScene`'s `shutdown` handler; Phaser's `ArcadePhysics` plugin nulls `this.physics.world` earlier in the shutdown cycle, which previously threw `TypeError: Cannot read properties of null (reading 'resume')` and aborted restarts/Game Over transitions.
- **Root-cause fix for weak Spring bounce (`src/entities/Player.ts`):** `springBounce()` now sets `jumpCutDone = true` (preventing early jump-cut from halving bounce velocity when Space isn't held) and `Player.update()` raises `body.maxVelocity.y` above `TUNING.springVelocity` while clamping only downward fall speed (`TUNING.maxFall`).
- **Fixed unreachable pit coins in `src/levels/world1/1-1.json`:** Moved pit coins at `x: 20..23` and `x: 40..43` from floor pit level (`y: 14`) up into natural jump arcs (`y: 11–12`), and aligned spring coins (`x: 49..52`) along the spring trajectory (`y: 9–10`).
- **Fixed HUD toast blocking terrain (`src/scenes/HudScene.ts`):** Moved `toast` and `toastBorder` from bottom-center (`y: GAME.HEIGHT - 74`) to compact top-center just below the 54px HUD bar (`y: 78`).
- **Fixed offline `/llm` `502` browser console errors (`vite.config.ts`):** Added `configure` proxy error handler returning `{ offline: true, choices: [] }` when the local AI gateway is unreachable.

### Changed
- **Locked Final Tuned Physics Defaults (`src/config/physics.ts`):** Updated baseline physics to `gravity: 1300`, `maxFall: 550`, `runAccel: 2400`, `runDecel: 3000`, `airAccel: 1700`, `maxRun: 265`, `jumpVelocity: 550`, `jumpCut: 0.45`, `coyoteMs: 110`, `jumpBufferMs: 130`, `stompBounce: 430`, `springVelocity: 660`, `invulnMs: 1200`, `knockbackX: 210`, and `knockbackY: 300` (with `[0]` reset synced cleanly).
- **Fixed `TuningPanel` HUD Overlap (`src/ui/TuningPanel.ts`):** Shifted the live tuning panel `48px` downward (`y = height / 2 + 64`) cleanly below the 54px top HUD bar.
- Upgraded Phaser scaling in `src/main.ts` from `FIT` to `Phaser.Scale.EXPAND` and anchored `BootScene`, `LevelSelectScene`, `HudScene`, `PauseScene`, `ResultScene`, `GameScene`, `TuningPanel`, `TouchControls`, and `src/core/background.ts` to dynamic `scale.width`/`scale.height` (with resize listeners) for full-viewport edge-to-edge rendering with zero black sidebars.
- Updated `tests/e2e/smoke.spec.ts` with 5 headless Chromium E2E tests covering widescreen layout, `R` restart, spring launch height, pit-fall respawn + Game Over retry, `1-1 -> 1-2`, `U` unlock-all, `1-3`, `1-5`, and `[G]` Glitch Room with zero `pageerror`/`console.error`.
- Remapped Assist Mode shortcut from `[A]` to `[T]` in `src/scenes/LevelSelectScene.ts` and `src/scenes/PauseScene.ts`, and enabled `A` / `D` card navigation in `LevelSelectScene.ts`.
- Hardened `/llm` Vite proxy in `vite.config.ts` (`changeOrigin: true`, `secure: true`, trailing-slash sanitization on `FREELLMAPI_URL`).
- Upgraded `src/core/background.ts` with procedural circuit skylines, wireframe towers, and floating glyphs reacting live to `compiled`/`source` layer shifts.
- Enhanced `PhaseBridge`, `PolaritySentinel`, `LogicNode`, `LaserGate`, and `Npc` with animated updraft arrows, danger/safe beacons, pulsing rings, channel progress tags, gate flicker/bursts, and `onTalk` live/offline AI refresh hook.
- Polished `BootScene.ts` (preserving `'DECODIFY'`), `LevelSelectScene.ts` (preserving `U` unlock-all), `PauseScene.ts`, `ResultScene.ts`, `HudScene.ts` (terminal toast frame + `toastTimer` overlap guard), and `GameScene.ts` (swap ripple FX).
- Updated `src/ai/kernelAi.ts` with 2.5s timeout race on `fetchKernelDialogue` for responsive real-time `AI: LIVE` <-> `AI: OFFLINE` switching.
- Updated `src/scenes/LevelSelectScene.ts` to a wrapped 3-column grid supporting all 5 stages, `↑ ↓ ← →` navigation, and medal/best-time display while preserving `U` unlock-all.
- Updated `src/scenes/HudScene.ts` and `src/scenes/ResultScene.ts` with live speedrun timer, `AI: LIVE` / `AI: OFFLINE` status badge, `S`/`A`/`B` medal ranks, and bottom control strip.
- Updated `src/scenes/GameScene.ts`, `src/entities/Player.ts`, `src/systems/GameState.ts`, `src/systems/SaveManager.ts`, and `src/types.ts` with Source-layer blueprint grid & data particles, ~28–38ms hitstop, WebAudio SFX hooks, run telemetry, and non-blocking Kernel AI integration.
- Isolated runtime Glitch Rooms (`ai-glitch-*`) from main `WORLDS` progression and `SaveManager` persistence in `src/levels/worlds.ts`, `src/scenes/GameScene.ts`, and `src/scenes/ResultScene.ts` (adding `[G] Next Glitch Room` on Glitch Room completion).
- Bound `Decoder Pulse` (`E` / `Shift`) in `src/systems/InputManager.ts`.
- Updated `src/types.ts` with `RealityLayer`, `cipher` theme, and `decoder:changed` / `channel:unlocked` bus events.
- Integrated `DecoderSystem`, anti-crush checks, updrafts, safe-sentinel riding, and `LogicNode`/`LaserGate` channel unlocking into `src/scenes/GameScene.ts` and live layer status pill into `src/scenes/HudScene.ts`.
- Consolidated workspace logs at repository root `d:\Programming\Decodify-KU\` and removed empty `Nafee\` folder.
- Rewrote `README.md` with full R6 documentation (added stages, mechanics, controls, procedural asset/audio credits, AI Bonus Track, and offline fallback proof) while preserving `# Decodify`.

### Removed
- Removed stale `AUDIT_LOG.md` (early Phase 0 handoff notes) so repository root remains clean for submission.

### Environment
- Installed Node.js `v26.14.0` LTS (`npm.cmd` `11.21.3`, `npx.cmd` `11.21.3`) via `winget` (`OpenJS.NodeJS.LTS`) and installed npm dependencies (`48` packages).
