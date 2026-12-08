import Phaser from 'phaser';
import { fetchAdaptiveHint, fetchKernelDialogue, getFallbackKernelLines, type RunTelemetry } from '@/ai/kernelAi';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { TUNING } from '@/config/physics';
import { resolveTheme } from '@/config/theme';
import { createBackground, type BackgroundHandle } from '@/core/background';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { createPlayer } from '@/content/player';
import type { Coin } from '@/entities/Coin';
import type { Enemy } from '@/entities/Enemy';
import type { LaserGate } from '@/entities/LaserGate';
import type { LogicNode } from '@/entities/LogicNode';
import type { MovingPlatform } from '@/entities/MovingPlatform';
import type { Npc } from '@/entities/Npc';
import type { PhaseBridge } from '@/entities/PhaseBridge';
import type { Player } from '@/entities/Player';
import type { PolaritySentinel } from '@/entities/PolaritySentinel';
import type { Spring } from '@/entities/Spring';
import { getLevel, isRuntimeLevel, nextLevel } from '@/levels/worlds';
import { audio } from '@/systems/AudioSynth';
import { CipherChannelTracker, DecoderSystem, oppositeLayer, type RectBounds } from '@/systems/DecoderSystem';
import { gameState } from '@/systems/GameState';
import { input } from '@/systems/InputManager';
import { LevelManager } from '@/systems/LevelManager';
import { calculateMedal } from '@/systems/RunMetrics';
import { save } from '@/systems/SaveManager';
import { TuningPanel } from '@/ui/TuningPanel';
import type { AiConnectionStatus, LevelDef, RunResult } from '@/types';

export interface WorldGroups {
  coins: Phaser.Physics.Arcade.Group;
  enemies: Phaser.Physics.Arcade.Group;
  npcs: Phaser.Physics.Arcade.StaticGroup;
  springs: Phaser.Physics.Arcade.StaticGroup;
  hazards: Phaser.Physics.Arcade.StaticGroup;
  platforms: Phaser.Physics.Arcade.Group;
  phaseBridges: Phaser.Physics.Arcade.Group;
  sentinels: Phaser.Physics.Arcade.Group;
  logicNodes: Phaser.Physics.Arcade.StaticGroup;
  laserGates: Phaser.Physics.Arcade.Group;
}

interface GameSceneData {
  levelId?: string;
  respawn?: boolean;
}

/**
 * The level scene: builds the world, owns the player, and resolves every
 * interaction (collect, stomp, hurt, bounce, finish).
 *
 * Deliberately flat — you can read it top to bottom. Systems live in
 * `src/systems` so this file stays about *rules*, not plumbing.
 */
export class GameScene extends Phaser.Scene {
  groups!: WorldGroups;
  level!: LevelManager;
  player!: Player;
  levelDef!: LevelDef;
  readonly decoder = new DecoderSystem();
  readonly cipherChannels = new CipherChannelTracker();

  private finished = false;
  private dying = false;
  private tuning?: TuningPanel;
  private bg!: BackgroundHandle;
  private layerOverlay!: Phaser.GameObjects.Rectangle;
  private sourceGrid!: Phaser.GameObjects.TileSprite;
  private sourceDust?: Phaser.GameObjects.Particles.ParticleEmitter;
  private hitstopUntil = 0;
  private airSwapCombo = 0;
  private lastTimerEmitAt = 0;
  private lastHintAt = 0;
  private lastNpcRefreshAt = 0;
  private aiStatus: AiConnectionStatus = 'checking';
  private lastBlockedToastAt = 0;
  private lastGateToastAt = 0;
  private lastNodeHintAt = 0;
  /** Last-seen platform positions, so we can compute their per-frame motion. */
  private platformPrev = new Map<Phaser.GameObjects.GameObject, { x: number; y: number }>();

  constructor() {
    super(SCENES.GAME);
  }

  create(data: GameSceneData): void {
    const levelId = data.levelId ?? gameState.currentLevelId;
    const def = getLevel(levelId);
    if (!def) {
      this.scene.start(SCENES.LEVEL_SELECT);
      return;
    }

    this.levelDef = def;
    this.finished = false;
    this.dying = false;
    this.hitstopUntil = 0;
    this.airSwapCombo = 0;
    this.lastTimerEmitAt = 0;
    this.lastHintAt = 0;
    this.lastNpcRefreshAt = 0;
    this.lastBlockedToastAt = 0;
    this.lastGateToastAt = 0;
    this.lastNodeHintAt = 0;
    this.platformPrev.clear();
    this.decoder.reset();
    this.cipherChannels.reset();
    gameState.startLevel(def.id, Boolean(data.respawn));
    input.clearTransient();

    this.physics.world.gravity.y = TUNING.gravity;

    const theme = resolveTheme(def.theme);
    this.bg = createBackground(this, theme, (def.map[0]?.length ?? 0) * GAME.TILE_SIZE);

    this.sourceGrid = this.add
      .tileSprite(0, 0, GAME.WIDTH, GAME.HEIGHT, TEX.sourceGrid)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DEPTH.effects - 2)
      .setAlpha(0);

    this.layerOverlay = this.add
      .rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, 0x00e5ff, 0.1)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DEPTH.effects - 1)
      .setAlpha(0);

    this.sourceDust = this.add.particles(0, 0, TEX.particle, {
      x: { min: 0, max: GAME.WIDTH },
      y: { min: 0, max: GAME.HEIGHT },
      speedY: { min: -28, max: -10 },
      speedX: { min: -8, max: 8 },
      lifespan: 1400,
      scale: { start: 0.45, end: 0 },
      alpha: { start: 0.45, end: 0 },
      tint: 0x38e8ff,
      frequency: 90,
      emitting: false,
    });
    this.sourceDust.setScrollFactor(0).setDepth(DEPTH.effects);

    this.groups = {
      coins: this.physics.add.group({ allowGravity: false }),
      enemies: this.physics.add.group(),
      npcs: this.physics.add.staticGroup(),
      springs: this.physics.add.staticGroup(),
      hazards: this.physics.add.staticGroup(),
      platforms: this.physics.add.group({ allowGravity: false }),
      phaseBridges: this.physics.add.group({ allowGravity: false }),
      sentinels: this.physics.add.group({ allowGravity: false }),
      logicNodes: this.physics.add.staticGroup(),
      laserGates: this.physics.add.group({ allowGravity: false }),
    };

    this.level = new LevelManager(this, def);
    this.level.build();

    const spawn = this.level.tileToWorld(def.playerStart.x, def.playerStart.y);
    this.player = createPlayer(this, spawn.x, spawn.y);

    this.setupCamera();
    this.setupCollisions();

    // HUD is a parallel scene so it never scrolls or fades with the camera.
    this.scene.launch(SCENES.HUD, { levelId: def.id });
    this.scene.bringToTop(SCENES.HUD);

    bus.emit('level:started', {
      levelId: def.id,
      name: def.name,
      hint: def.hint,
      lives: gameState.lives,
      coins: gameState.coins,
      score: gameState.score,
    });

    bus.emit('decoder:changed', { layer: this.decoder.layer, swaps: this.decoder.swaps });
    bus.emit('timer:tick', { elapsedMs: gameState.levelElapsedMs });

    this.initKernelAi();
    this.bindKeys();

    this.events.once('shutdown', () => {
      this.hitstopUntil = 0;
      this.physics.world.resume();
      this.scene.stop(SCENES.HUD);
      this.tuning?.destroy();
      this.tuning = undefined;
      this.sourceDust?.destroy();
      this.sourceDust = undefined;
      this.platformPrev.clear();
      this.decoder.reset();
      this.cipherChannels.reset();
    });
  }

  override update(time: number, delta: number): void {
    if (!this.level || !this.player) return;

    if (this.hitstopUntil > 0) {
      if (performance.now() < this.hitstopUntil) return;
      this.hitstopUntil = 0;
      this.physics.world.resume();
    }

    // Live-tunable gravity.
    this.physics.world.gravity.y = TUNING.gravity;

    if (this.finished || this.dying) return;

    gameState.addTime(delta);
    if (time - this.lastTimerEmitAt >= 80) {
      this.lastTimerEmitAt = time;
      bus.emit('timer:tick', { elapsedMs: gameState.levelElapsedMs });
    }

    if (this.player.body.blocked.down) {
      this.airSwapCombo = 0;
    }

    if (input.consumePulse()) {
      this.handleDecoderPulse();
    }

    if (this.decoder.layer === 'source') {
      const cam = this.cameras.main;
      this.sourceGrid.tilePositionX = cam.scrollX;
      this.sourceGrid.tilePositionY = cam.scrollY;
    }

    for (const child of this.groups.phaseBridges.getChildren()) {
      const bridge = child as PhaseBridge;
      bridge.animateUpdraft(delta);
      bridge.applyUpdraft(this.player, delta);
    }

    this.player.update(time, delta);
    this.carryRiders();

    if (this.player.y > this.level.heightPx + 120) this.killPlayer();
  }

  /* ------------------------------------------------------------- setup */

  private setupCamera(): void {
    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.level.widthPx, Math.max(this.level.heightPx, GAME.HEIGHT));
    cam.startFollow(this.player, true, 0.14, 0.14);
    cam.setDeadzone(150, 90);
    cam.fadeIn(220, 0, 0, 0);
  }

  private setupCollisions(): void {
    this.physics.add.collider(this.player, this.level.solids);
    this.physics.add.collider(this.player, this.level.oneways);
    this.physics.add.collider(this.player, this.groups.platforms);
    this.physics.add.collider(this.player, this.groups.phaseBridges);
    this.physics.add.collider(
      this.player,
      this.groups.sentinels,
      undefined,
      (_p, object) => (object as PolaritySentinel).isSafe,
    );
    this.physics.add.collider(
      this.player,
      this.groups.laserGates,
      (_p, object) => this.handleLockedGate(object as LaserGate),
      (_p, object) => (object as LaserGate).isLocked,
    );

    this.physics.add.collider(this.groups.enemies, this.level.solids);
    this.physics.add.collider(this.groups.enemies, this.level.oneways);
    this.physics.add.collider(this.groups.enemies, this.groups.platforms);
    this.physics.add.collider(this.groups.enemies, this.groups.phaseBridges);
    this.physics.add.collider(this.groups.enemies, this.groups.enemies);

    this.physics.add.overlap(this.player, this.groups.coins, (_p, object) => {
      this.handleCoin(object as Coin);
    });

    this.physics.add.overlap(this.player, this.groups.enemies, (_p, object) => {
      this.handleEnemy(object as Enemy);
    });

    this.physics.add.overlap(
      this.player,
      this.groups.sentinels,
      (_p, object) => this.handleSentinelHazard(object as PolaritySentinel),
      (_p, object) => !(object as PolaritySentinel).isSafe,
    );

    this.physics.add.overlap(this.player, this.groups.logicNodes, (_p, object) => {
      this.handleLogicNode(object as LogicNode);
    });

    this.physics.add.overlap(this.player, this.groups.hazards, () => {
      this.killPlayer();
    });

    this.physics.add.overlap(this.player, this.groups.springs, (_p, object) => {
      this.handleSpring(object as Spring);
    });

    this.physics.add.overlap(this.player, this.groups.npcs, (_p, object) => {
      (object as Npc).talk(this.time.now);
    });

    if (this.level.goal) {
      this.physics.add.overlap(this.player, this.level.goal, () => {
        this.completeLevel();
      });
    }
  }

  private bindKeys(): void {
    this.input.keyboard?.on('keydown-ESC', () => this.pauseGame());
    this.input.keyboard?.on('keydown-P', () => this.pauseGame());
    this.input.keyboard?.on('keydown-R', () => {
      if (!this.finished) this.scene.restart({ levelId: this.levelDef.id, respawn: false });
    });
    this.input.keyboard?.on('keydown-H', () => {
      if (!this.finished && !this.dying) void this.handleAdaptiveHint();
    });
    this.input.keyboard?.on('keydown-M', () => {
      const muted = audio.toggleMute();
      bus.emit('toast', { text: muted ? 'Audio muted (M)' : 'Audio unmuted (M)' });
    });
    this.input.keyboard?.on('keydown-BACKTICK', () => {
      if (!this.tuning) this.tuning = new TuningPanel(this);
      this.tuning.toggle();
    });
  }

  /* ------------------------------------------------------- interaction */

  private handleCoin(coin: Coin): void {
    if (!coin.collect()) return;
    gameState.addCoin();
    audio.playCoin();
    this.burst(coin.x, coin.y, 0xffd166, 6);
  }

  private handleEnemy(enemy: Enemy): void {
    if (!enemy.alive) return;

    const player = this.player;
    const stomping = player.body.velocity.y > 40 && player.body.bottom <= enemy.body.top + 18;

    if (stomping) {
      enemy.kill();
      player.bounce();
      gameState.addScore(enemy.points);
      audio.playCoin();
      this.burst(enemy.x, enemy.y, 0x9a6cff, 8);
      this.cameras.main.shake(70, 0.0035);
      return;
    }

    if (!player.hurt(enemy.x, this.time.now)) return;
    audio.playHurt();
    this.burst(player.x, player.y, 0xff6b6b, 5);
    if (!gameState.loseLife()) {
      gameState.recordDeath();
      this.gameOver();
    }
  }

  private handleSpring(spring: Spring): void {
    const player = this.player;
    // Only launch when not already travelling upward: avoids re-triggering.
    if (player.body.velocity.y < -50 || !spring.canTrigger()) return;
    spring.trigger();
    player.springBounce();
    audio.playSpring();
    this.burst(spring.x, spring.y - 8, 0xff8ba5, 6);
  }

  private handleDecoderPulse(): void {
    const nextLayer = oppositeLayer(this.decoder.layer);
    const playerBox: RectBounds = {
      left: this.player.body.left,
      right: this.player.body.right,
      top: this.player.body.top,
      bottom: this.player.body.bottom,
    };

    const nextSolidBoxes: RectBounds[] = [];
    for (const child of this.groups.phaseBridges.getChildren()) {
      const bounds = (child as PhaseBridge).getSolidBoundsForLayer(nextLayer);
      if (bounds) nextSolidBoxes.push(bounds);
    }
    for (const child of this.groups.sentinels.getChildren()) {
      const bounds = (child as PolaritySentinel).getSolidBoundsForLayer(nextLayer);
      if (bounds) nextSolidBoxes.push(bounds);
    }

    const staticObstacles: RectBounds[] = [];
    for (const child of this.level.solids.getChildren()) {
      const body = (child as Phaser.GameObjects.GameObject & { body?: Phaser.Physics.Arcade.StaticBody }).body;
      if (body?.enable) {
        staticObstacles.push({ left: body.left, right: body.right, top: body.top, bottom: body.bottom });
      }
    }
    for (const child of this.groups.laserGates.getChildren()) {
      const gate = child as LaserGate;
      if (gate.isLocked && gate.body.enable) {
        staticObstacles.push({
          left: gate.body.left,
          right: gate.body.right,
          top: gate.body.top,
          bottom: gate.body.bottom,
        });
      }
    }

    const outcome = this.decoder.tryToggle(this.time.now, playerBox, nextSolidBoxes, staticObstacles);
    if (!outcome.toggled) {
      if (outcome.reason === 'blocked') {
        audio.playBlocked();
        this.player.setTint(0xff6b6b);
        this.time.delayedCall(140, () => {
          if (this.player.active && !this.player.dead) this.player.clearTint();
        });
        this.cameras.main.shake(70, 0.003);
        bus.emit('decoder:changed', {
          layer: this.decoder.layer,
          swaps: this.decoder.swaps,
          blocked: true,
        });
        if (this.time.now - this.lastBlockedToastAt > 1600) {
          this.lastBlockedToastAt = this.time.now;
          bus.emit('toast', { text: 'Shift blocked: clear solid geometry first!' });
        }
      }
      return;
    }

    if (outcome.nudgeY !== 0) {
      this.player.y += outcome.nudgeY;
      this.player.body.updateFromGameObject();
    }

    if (!this.player.body.blocked.down) {
      this.airSwapCombo += 1;
    }
    gameState.recordSwap();

    for (const child of this.groups.phaseBridges.getChildren()) {
      (child as PhaseBridge).syncLayer(outcome.layer);
    }
    for (const child of this.groups.sentinels.getChildren()) {
      (child as PolaritySentinel).syncLayer(outcome.layer);
    }

    const inSource = outcome.layer === 'source';
    this.bg.setLayer(outcome.layer);
    this.layerOverlay.setAlpha(inSource ? 1 : 0);
    this.sourceGrid.setAlpha(inSource ? 1 : 0);
    if (this.sourceDust) {
      if (inSource) this.sourceDust.start();
      else this.sourceDust.stop();
    }

    audio.playToggle(outcome.layer, this.airSwapCombo);
    this.triggerHitstop(28);
    this.spawnSwapRipple(outcome.layer);
    this.burst(this.player.x, this.player.y, inSource ? 0x38e8ff : 0xffd166, 10);
    bus.emit('decoder:changed', { layer: outcome.layer, swaps: gameState.levelSwaps });
  }

  private handleSentinelHazard(sentinel: PolaritySentinel): void {
    if (!this.player.hurt(sentinel.x, this.time.now)) return;
    audio.playHurt();
    this.burst(this.player.x, this.player.y, 0xff4d6d, 6);
    this.cameras.main.shake(90, 0.0045);
    if (!gameState.loseLife()) {
      gameState.recordDeath();
      this.gameOver();
    }
  }

  private handleLockedGate(gate: LaserGate): void {
    if (this.time.now - this.lastGateToastAt > 1800) {
      this.lastGateToastAt = this.time.now;
      const progress = this.cipherChannels.progress(gate.channel);
      bus.emit('toast', {
        text: `Gate [${gate.channel.toUpperCase()}] locked (${progress.done}/${progress.total} nodes patched)`,
      });
    }
  }

  private handleLogicNode(node: LogicNode): void {
    if (node.isActivated) return;

    if (!node.canActivateIn(this.decoder.layer)) {
      if (this.time.now - this.lastNodeHintAt > 1800) {
        this.lastNodeHintAt = this.time.now;
        bus.emit('toast', { text: 'Shift to SOURCE (E / Shift) to patch this Logic Node!' });
      }
      return;
    }

    if (!node.activate()) return;
    const status = this.cipherChannels.activateNode(node.channel, node.nodeId);
    gameState.addScore(50);
    audio.playNodePatch(status.unlocked);
    this.triggerHitstop(38);
    this.burst(node.x, node.y, 0x7ef2d0, 12);

    for (const child of this.groups.logicNodes.getChildren()) {
      const sibling = child as LogicNode;
      if (sibling.channel === node.channel) {
        sibling.updateChannelProgress(status.done, status.total);
      }
    }

    if (status.unlocked) {
      for (const child of this.groups.laserGates.getChildren()) {
        const gate = child as LaserGate;
        if (gate.channel === node.channel) {
          gate.unlock();
          this.burst(gate.x, gate.y, 0x7ef2d0, 14);
        }
      }
      bus.emit('channel:unlocked', { channel: node.channel });
      bus.emit('toast', { text: `Channel [${node.channel.toUpperCase()}] unlocked!` });
      this.cameras.main.flash(110, 126, 242, 208);
    } else {
      bus.emit('toast', {
        text: `Node patched (${status.done}/${status.total}) on [${node.channel.toUpperCase()}]`,
      });
    }
  }

  /* ------------------------------------------------------------- state */

  private killPlayer(): void {
    if (this.dying || this.finished) return;
    this.dying = true;
    this.hitstopUntil = 0;
    this.physics.world.resume();

    audio.playHurt();
    this.player.kill();
    gameState.recordDeath();
    const alive = gameState.loseLife();
    this.cameras.main.shake(140, 0.009);

    this.time.delayedCall(780, () => {
      if (alive) this.scene.restart({ levelId: this.levelDef.id, respawn: true });
      else this.gameOver();
    });
  }

  private gameOver(): void {
    if (this.finished) return;
    this.time.delayedCall(120, () => this.finishRun('gameover'));
  }

  private completeLevel(): void {
    if (this.finished || this.dying) return;
    this.finished = true;
    this.hitstopUntil = 0;
    this.physics.world.resume();

    this.player.body.setVelocity(0, 0);
    this.player.body.enable = false;
    audio.playComplete();

    const elapsedMs = gameState.levelElapsedMs;
    const deaths = gameState.levelDeaths;
    const medal = calculateMedal(this.levelDef.id, elapsedMs, deaths);

    if (!isRuntimeLevel(this.levelDef.id)) {
      save.recordBest(this.levelDef.id, {
        coins: gameState.levelCoins,
        score: gameState.score,
        bestTimeMs: elapsedMs,
        medal,
      });

      const next = nextLevel(this.levelDef.id);
      if (next) save.unlock(next.id);
    }

    bus.emit('level:complete', {
      levelId: this.levelDef.id,
      coins: gameState.levelCoins,
      score: gameState.score,
      lives: gameState.lives,
    });

    this.burst(this.player.x, this.player.y - 24, 0x7ef2d0, 18);
    this.cameras.main.flash(180, 255, 255, 255);

    this.time.delayedCall(550, () => this.finishRun('complete', elapsedMs, deaths, medal));
  }

  private finishRun(
    outcome: RunResult['outcome'],
    elapsedMs?: number,
    deaths?: number,
    medal?: RunResult['medal'],
  ): void {
    if (this.finished && outcome === 'gameover') return;
    this.finished = true;

    const result: RunResult = {
      outcome,
      levelId: this.levelDef.id,
      coins: gameState.coins,
      score: gameState.score,
      lives: outcome === 'gameover' ? 0 : gameState.lives,
      elapsedMs,
      deaths,
      medal,
    };

    this.scene.stop(SCENES.HUD);
    this.scene.start(SCENES.RESULT, result);
  }

  private pauseGame(): void {
    if (this.finished || this.dying) return;
    this.hitstopUntil = 0;
    this.physics.world.resume();
    this.scene.pause();
    this.scene.launch(SCENES.PAUSE, { levelId: this.levelDef.id });
  }

  /* -------------------------------------------------------- AI & juice */

  private triggerHitstop(durationMs: number): void {
    this.hitstopUntil = Math.max(this.hitstopUntil, performance.now() + durationMs);
    this.physics.world.pause();
  }

  private spawnSwapRipple(layer: 'compiled' | 'source'): void {
    const color = layer === 'source' ? 0x38e8ff : 0xffd166;
    const ripple = this.add
      .rectangle(GAME.WIDTH / 2, GAME.HEIGHT / 2, GAME.WIDTH - 16, GAME.HEIGHT - 16)
      .setScrollFactor(0)
      .setDepth(DEPTH.effects + 1)
      .setStrokeStyle(4, color, 0.85)
      .setFillStyle(0x000000, 0)
      .setScale(0.95);

    this.tweens.add({
      targets: ripple,
      scale: 1.03,
      alpha: 0,
      duration: 220,
      ease: 'Cubic.easeOut',
      onComplete: () => ripple.destroy(),
    });
  }

  private buildTelemetry(): RunTelemetry {
    return {
      levelId: this.levelDef.id,
      levelName: this.levelDef.name,
      deaths: gameState.levelDeaths,
      swaps: gameState.levelSwaps,
      coins: gameState.coins,
      elapsedMs: gameState.levelElapsedMs,
      playerTileX: Math.floor(this.player.x / this.level.tileSize),
      playerTileY: Math.floor(this.player.y / this.level.tileSize),
      layer: this.decoder.layer,
    };
  }

  private updateAiStatus(status: AiConnectionStatus): void {
    this.aiStatus = status;
    if (this.sys.isActive()) {
      gameState.setAiStatus(status);
    }
  }

  private initKernelAi(): void {
    const npc = this.groups.npcs.getChildren()[0] as Npc | undefined;
    const telemetry = this.buildTelemetry();
    if (npc) {
      if (telemetry.deaths > 0 || telemetry.swaps > 0) {
        npc.setLines(getFallbackKernelLines(telemetry));
      }
      npc.setOnTalk(() => this.refreshKernelOnTalk(npc));
    }

    this.updateAiStatus('checking');
    void fetchKernelDialogue(telemetry, undefined, (status) => this.updateAiStatus(status)).then(
      (result) => {
        if (this.sys.isActive() && npc?.active) {
          npc.setLines(result.lines);
        }
      },
    );
  }

  private refreshKernelOnTalk(npc: Npc): void {
    if (this.time.now - this.lastNpcRefreshAt < 5000) return;
    this.lastNpcRefreshAt = this.time.now;
    const telemetry = this.buildTelemetry();
    void fetchKernelDialogue(telemetry, undefined, (status) => this.updateAiStatus(status)).then(
      (result) => {
        if (this.sys.isActive() && npc.active && result.source === 'offline') {
          npc.setLines(result.lines);
        }
      },
    );
  }

  private async handleAdaptiveHint(): Promise<void> {
    if (this.time.now - this.lastHintAt < 1500) return;
    this.lastHintAt = this.time.now;
    audio.playHint();

    const telemetry = this.buildTelemetry();
    const result = await fetchAdaptiveHint(telemetry, {
      knownStatus: this.aiStatus === 'offline' ? 'offline' : 'checking',
      timeoutMs: 2000,
      onStatus: (status) => this.updateAiStatus(status),
    });

    if (this.sys.isActive() && !this.finished) {
      bus.emit('toast', { text: result.text });
    }
  }

  /* -------------------------------------------------------- platform ride */

  /**
   * Carry whoever stands on a moving platform by its per-frame motion.
   *
   * We cannot use `platform.body.deltaX()` here: Arcade resets its delta after
   * the physics step, so by the time the scene's `update` runs it is always 0.
   * Instead we remember where each platform was last frame and move the rider
   * by the difference.
   */
  private carryRiders(): void {
    const body = this.player.body;
    const seen = new Set<Phaser.GameObjects.GameObject>();

    const rideables: Array<{ obj: Phaser.GameObjects.GameObject & { x: number; y: number }; body: Phaser.Physics.Arcade.Body }> = [];
    for (const child of this.groups.platforms.getChildren()) {
      const platform = child as MovingPlatform;
      if (platform.body?.enable) rideables.push({ obj: platform, body: platform.body });
    }
    for (const child of this.groups.sentinels.getChildren()) {
      const sentinel = child as PolaritySentinel;
      if (sentinel.isSafe && sentinel.body?.enable) {
        rideables.push({ obj: sentinel, body: sentinel.body });
      }
    }

    for (const { obj, body: platformBody } of rideables) {
      seen.add(obj);
      const prev = this.platformPrev.get(obj);
      const dx = prev ? obj.x - prev.x : 0;
      const dy = prev ? obj.y - prev.y : 0;
      this.platformPrev.set(obj, { x: obj.x, y: obj.y });
      if (dx === 0 && dy === 0) continue;

      if (!body.blocked.down) continue;
      if (Math.abs(body.bottom - platformBody.top) > 8) continue;
      if (body.right <= platformBody.left || body.left >= platformBody.right) continue;

      this.player.x += dx;
      this.player.y += dy;
    }

    for (const platform of this.platformPrev.keys()) {
      if (!seen.has(platform)) this.platformPrev.delete(platform);
    }
  }

  /* ------------------------------------------------------------ effects */

  private burst(x: number, y: number, tint: number, quantity: number): void {
    const emitter = this.add.particles(x, y, TEX.particle, {
      speed: { min: 60, max: 190 },
      angle: { min: 200, max: 340 },
      lifespan: 420,
      gravityY: 520,
      scale: { start: 0.9, end: 0 },
      alpha: { start: 1, end: 0 },
      tint,
      emitting: false,
    });
    emitter.setDepth(DEPTH.effects);
    emitter.explode(quantity);
    this.time.delayedCall(700, () => emitter.destroy());
  }
}
