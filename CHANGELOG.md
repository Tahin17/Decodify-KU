# Changelog

All notable changes to the **Decodify** project in `d:\Programming\Decodify-KU` will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added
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

### Changed
- Remapped Assist Mode shortcut from `[A]` to `[T]` in `src/scenes/LevelSelectScene.ts` and `src/scenes/PauseScene.ts`, and enabled `A` / `D` card navigation in `LevelSelectScene.ts`.
- Hardened `/llm` Vite proxy in `vite.config.ts` (`changeOrigin: true`, `secure: true`, trailing-slash sanitization on `FREELLMAPI_URL`).
- Upgraded `src/core/background.ts` with procedural circuit skylines, wireframe towers, and floating glyphs reacting live to `compiled`/`source` layer shifts.
- Enhanced `PhaseBridge`, `PolaritySentinel`, `LogicNode`, `LaserGate`, and `Npc` with animated updraft arrows, danger/safe beacons, pulsing rings, channel progress tags, gate flicker/bursts, and `onTalk` live/offline AI refresh hook.
- Polished `BootScene.ts` (preserving `'DECODIFY'`), `LevelSelectScene.ts` (preserving `U` unlock-all), `PauseScene.ts`, `ResultScene.ts`, `HudScene.ts` (terminal toast frame + `toastTimer` overlap guard), and `GameScene.ts` (swap ripple FX).
- Updated `src/ai/kernelAi.ts` with 2.5s timeout race on `fetchKernelDialogue` for responsive real-time `AI: LIVE` <-> `AI: OFFLINE` switching.
- Updated `src/scenes/LevelSelectScene.ts` to a wrapped 3-column grid supporting all 5 stages, `↑ ↓ ← →` navigation, and medal/best-time display while preserving `U` unlock-all.
- Updated `src/scenes/HudScene.ts` and `src/scenes/ResultScene.ts` with live speedrun timer, `AI: LIVE` / `AI: OFFLINE` status badge, `S`/`A`/`B` medal ranks, and bottom control strip.
- Updated `src/scenes/GameScene.ts`, `src/entities/Player.ts`, `src/systems/GameState.ts`, `src/systems/SaveManager.ts`, and `src/types.ts` with Source-layer blueprint grid & data particles, ~28–38ms hitstop, WebAudio SFX hooks, run telemetry, and non-blocking Kernel AI integration.

### Changed
- Bound `Decoder Pulse` (`E` / `Shift`) in `src/systems/InputManager.ts`.
- Updated `src/types.ts` with `RealityLayer`, `cipher` theme, and `decoder:changed` / `channel:unlocked` bus events.
- Integrated `DecoderSystem`, anti-crush checks, updrafts, safe-sentinel riding, and `LogicNode`/`LaserGate` channel unlocking into `src/scenes/GameScene.ts` and live layer status pill into `src/scenes/HudScene.ts`.
- Consolidated workspace logs at repository root `d:\Programming\Decodify-KU\` and removed empty `Nafee\` folder.

### Environment
- Installed Node.js `v26.14.0` LTS (`npm.cmd` `11.21.3`, `npx.cmd` `11.21.3`) via `winget` (`OpenJS.NodeJS.LTS`) and installed npm dependencies (`48` packages).
