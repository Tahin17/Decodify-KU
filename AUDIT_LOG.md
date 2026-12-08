# Decodify Competition — Initial Audit Log (Handoff for Gemini Neon)

- **Timestamp:** 2026-12-08 18:35 (+06:00)
- **Workspace Root:** `d:\Programming\Decodify-KU`
- **Active Working Folder:** `d:\Programming\Decodify-KU` (Repository Root; `Nafee\` removed)
- **Git Status:** Branch `main` (no commits yet), `origin` = `https://github.com/Tahin17/Decodify-KU.git`

---

## 1. Sources Audited
1. `c:\Users\nafiu\Downloads\Decodify_Problem_Statement.pdf` (13 pages)
2. `c:\Users\nafiu\Downloads\TeamCodes.txt` (123 registered teams, `DD-2026-...`)
3. `c:\Users\nafiu\Downloads\Decodify_ Hack the Game Banner.png`
4. `c:\Users\nafiu\Downloads\antigravity_project_bootstrap_skills_guide (1).md` (and identical `(2).md`)

---

## 2. Environment & Codebase Audit (Observed State)
| Component | Status | Details |
| :--- | :--- | :--- |
| **Repo root (`d:\Programming\Decodify-KU`)** | Logs only | No starter codebase present yet |
| **Project skills (`.agents/skills/`, `.agent/skills/`)** | Missing | Not initialized yet |
| **Global custom skills (`~/.gemini/config/skills/`, `~/.gemini/antigravity/skills/`)** | Missing / Empty | Not initialized yet |
| **Global plugins (`~/.gemini/config/plugins/`)** | Present (domain only) | `android-cli-plugin`, `chemistry`, `genomics`, `science`, `science-overview`, `scientific-literature`, `structural-biology` |
| **`git`** | Installed | `git version 2.56.1.windows.2` |
| **`winget`** | Installed | Available at `WindowsApps\winget.exe` |
| **`node` / `npx`** | **NOT Installed** | Required: **Node.js 22.12+ LTS** (for Vite 8 + `npx skills`) |
| **`agy` CLI** | **NOT Installed on PATH** | Desktop app exists at `C:\Users\nafiu\AppData\Local\Programs\Antigravity` (no `bin/` CLI) |

---

## 3. Competition Rules, Scoring & Hard Constraints
- **Event:** Decode December — Online Preliminary Hackathon (**Decodify: Hack the Game**)
- **Build Window:** 5 Hours | **Cutoff:** Top 50 teams (out of 123 in `TeamCodes.txt`) advance to Onsite Final
- **Stack:** Phaser 3, TypeScript, Vite 8
- **Scoring Breakdown (100% + 15% Optional AI Bonus):**
  - **30%** Gameplay and Fun (responsive controls, fair pacing, clear challenge curve, fun custom mechanics)
  - **25%** Technical Execution (clean TypeScript, reliable collisions & restarts, green `npm run check`, unit tests)
  - **25%** Creativity and Identity (original mechanics, fresh level ideas, distinct identity beyond `docs/CHALLENGES.md`)
  - **20%** Craft and Polish (visual cohesion, audio feedback, readable UI, clear demo video & `README.md`)
  - **+15% Bonus** AI Integration (useful AI feature over OpenAI-compatible `/v1` or `FreeLLMAPI` via `src/ai/client.ts` with verified offline fallback)

### Core Deliverables (R1–R7) & Disqualification Guards
- **R1 — Keep the Name `Decodify`:** Must remain unchanged on Title screen, `index.html`, `README.md`, and `package.json`.
- **R2 — Playable Build:** Boot cleanly and play end-to-end from Level 1 through all added/updated stages with zero crashes.
- **R3 — New or Expanded Levels:** Build at least 2 new playable levels (or substantially rework starter levels).
- **R4 — Custom Mechanic or Entity:** Add original custom entities/mechanics (copying `Bouncer` or `Gem` unchanged from `docs/CHALLENGES.md` yields low Creativity).
- **R5 — Polish and Feedback:** Improve game feel, sound, visual clarity, HUD feedback, dialogue, or progression flow.
- **R6 — README Summary:** Document added levels, custom mechanics, new controls, asset credits, and offline AI behavior in `README.md`.
- **R7 — Clean Repo, Gate & Video:** Clean Git repo (no `node_modules`, no `.env.local`, zero hardcoded keys in `src/`), `npm run check` (`npm.cmd run check` on Windows) exiting `0`, plus a **2–5 minute demo video** (40% gameplay, 30% architecture, 20% AI + offline fallback proof, 10% closing summary).
- **Judge Shortcut Guard:** Keep **`U`** on `src/scenes/LevelSelectScene.ts` (`SaveManager.unlockAll(...)`) functional.
- **Offline AI Guard:** Judges test without `.env.local` or API keys; `ask` / `askJson` / `askLines` (`25_000 ms` timeout) must gracefully fall back to deterministic/static behavior with zero stalls or crashes.

---

## 4. Recommended Lean Skill Loadout (Install Necessary Skills Only)
Keep active skills lean (<15) and skip irrelevant React/CSS/Cloud/Office packs. Once **Node.js 22.12+ LTS** is installed and confirmed by the user, install these **7 targeted skills**:

1. `OthmanAdi/planning-with-files` (`planning-with-files`) — persistent `task_plan.md`, `findings.md`, `progress.md`
2. `mattpocock/skills` (`grill-me`, `improve-codebase-architecture`) — requirement interrogation + clean module architecture
3. `cursor/plugins` (`deslop`, `thermo-nuclear-code-quality-review`, `create-verification-skill`) — TypeScript anti-slop review + repo verification loop
4. `upstash/context7` (`context7-cli`) — accurate Phaser 3 / Vite 8 / Vitest docs
5. `anthropics/skills` (`webapp-testing`) — project-scoped browser verification for Phaser build

---

## 5. Creative Direction: *"DECODIFY: Signal & Cipher"*
Original concept built around **"decoding the game's own reality"** rather than generic coin-collection:
1. **`Decoder Pulse` (`E` or `Shift`):** Toggles reality between **Compiled Layer** (physical) and **Source Layer** (wireframe blueprint), mutating entity behavior in real time (even mid-air):
   - **Phase Bridges / Updraft Streams:** Solid platforms in Compiled mode become vertical low-gravity data-streams in Source mode.
   - **Polarity Sentinels:** Patrol hazards in Compiled mode invert into safe, rideable moving platforms in Source mode.
   - **Logic Nodes:** Pulse-activated switches rewiring laser barriers into launch rails.
2. **`Packet Echo` (`Q` or `F`, cooldown-based):** Leaves a 2.5s **Packet Ghost** at the player's position; pulsing again links a circuit between player and echo to hold distant switches or bridge gaps.
3. **3 New Stages (Beyond Starter Levels 1 & 2):**
   - **Stage 3 — *Uncompiled Ruins*:** Teaches `Decoder Pulse`, Phase Streams, and Polarity Sentinels.
   - **Stage 4 — *Race Condition*:** Mid-air Decoder swaps + `Packet Echo` circuit/gap puzzles.
   - **Stage 5 — *Kernel Panic*:** Dynamic escape / corrupted **Warden** encounter where incoming firewall projectiles are decodified into climbable stepping stones to patch 3 core nodes.
4. **Polish & Juice (Tracks C & D):** Subtle Source-layer visual FX, 35ms hitstop, squash-and-stretch + particles, procedural WebAudio synth chords (pitched combo chimes), speedrun timer + medal ranks.
5. **AI Bonus Track (+15%) + Verified Offline Fallback:**
   - **Reactive `Kernel` Debugger NPC (`Npc.setLines` + `askLines`):** Comments on real player telemetry (death hotspots, speedrun pace, 0-swap runs).
   - **Schema-Validated "Glitch Room" (`askJson` + `validateLevel` + `registerLevel`):** Bonus mini-puzzle room strictly validated before registration.
   - **Adaptive Hints (`[H]`):** Context-aware riddle when stuck >3 times at a checkpoint.
   - **Offline Guarantee:** Deterministic dialogue templates, 3 hand-crafted fallback Glitch Rooms, and static per-sector hints.

---

## 6. Master Objectives (`O1`–`O7`)
- [ ] **O1 — Environment & Starter Baseline:** Node.js 22.12+ LTS installed, 7 lean skills installed, starter repo at `d:\Programming\Decodify-KU`, baseline `npm run check` passing.
- [ ] **O2 — Clean Modular Architecture:** Isolated entities (`src/entities/`), systems (`src/systems/`), and AI (`src/ai/`) with strict TypeScript (zero `any`) and unit tests.
- [ ] **O3 — Original Mechanics (R4):** `DecoderSystem`, `PhaseBridge`, `PolaritySentinel`, `LogicNode`, and `PacketEcho`.
- [ ] **O4 — 3 New Playable Stages (R3, R2):** Stages 3, 4, and 5 passing `npm run validate` with `U` judge shortcut intact.
- [ ] **O5 — High-Craft Feel & UI (R5):** Source-layer FX, particles, hitstop, synth audio, speedrun HUD, clean Pause/Result flow.
- [ ] **O6 — AI Bonus + Offline Proof (Track E):** Reactive `Kernel` NPC, `[H]` hints, and Glitch Room generator with verified offline fallback.
- [ ] **O7 — Clean Repo, Docs & Video (R1, R6, R7):** `Decodify` identity intact, zero secrets/bloat, updated `README.md`, green `npm run check`, 2–5 min demo video.

---

## 7. Step-by-Step To-Do List (5-Hour Plan)
1. **Phase 0 — Setup & Audit (15–20 min):** Install Node.js 22.12+ LTS + 7 lean skills; place/clone Decodify starter at `d:\Programming\Decodify-KU`; run `npm install`; play Levels 1–2; read `docs/CHALLENGES.md`, `docs/EXTENDING.md`, `docs/LEVEL_FORMAT.md`, `docs/AI.md`.
2. **Phase 1 — Core Mechanics & Tests (75 min):** Implement `DecoderSystem`, `PacketEcho`, `PhaseBridge`, `PolaritySentinel`, `LogicNode`, `FirewallProjectile`, and Vitest unit tests.
3. **Phase 2 — Levels 3–5 & Validation (75 min):** Author and register Stages 3, 4, and 5; run `npm run validate` after every level edit; verify `U` unlock-all.
4. **Phase 3 — Game Feel, Audio & UI (45 min):** Visual FX, hitstop, particles, procedural WebAudio SFX, speedrun timer HUD, and control prompts.
5. **Phase 4 — AI Bonus & Offline Fallback (35 min):** Wire `src/ai/client.ts` features (`Kernel` NPC, `[H]` hints, Glitch Room) and test both online and offline.
6. **Phase 5 — Code Audit & Submission Gate (45 min):** Run `deslop` + `thermo-nuclear-code-quality-review`, update `README.md`, run full playthrough (`Level 1` → `Stage 5`, `R` restart, `U` unlock, offline AI), pass `npm run check` (`exit 0`), and record 2–5 min video.

---

## 8. Immediate Blockers / Pending User Confirmation
1. **Starter Codebase Location:** Confirm where to get the Decodify starter repo to place at `d:\Programming\Decodify-KU`.
2. **Install Approval:** Confirm installation of **Node.js 22.12+ LTS** (`winget install OpenJS.NodeJS.LTS`) and the **7 lean skills**.
