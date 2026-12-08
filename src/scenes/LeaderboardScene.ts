import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { drawCornerTicks, UI_THEME } from '@/config/uiTheme';
import { resolveTheme } from '@/config/theme';
import { createBackground } from '@/core/background';
import { leaderboard } from '@/systems/LeaderboardManager';
import { formatTimeMs, MUTATOR_LABELS } from '@/systems/RunMetrics';
import { NameEditor } from '@/ui/NameEditor';
import type { RunResult } from '@/types';

const FILTERS = ['ALL', '1-1', '1-2', '1-3', '1-4', '1-5', 'GLITCH'] as const;

interface LeaderboardSceneData {
  from?: string;
  runResult?: RunResult;
  filter?: string;
}

/**
 * Global Vercel KV + local `localStorage` fallback Leaderboard scene:
 * supports stage filtering, inline unique player name claims (`[N]`),
 * and asynchronous remote sync without blocking gameplay.
 */
export class LeaderboardScene extends Phaser.Scene {
  private filterIndex = 0;
  private returnTo: string = SCENES.LEVEL_SELECT;
  private runResult?: RunResult;
  private rowsGroup?: Phaser.GameObjects.Container;
  private filterTabs: Phaser.GameObjects.Text[] = [];
  private syncBadge?: Phaser.GameObjects.Text;
  private nameEditor?: NameEditor;

  constructor() {
    super(SCENES.LEADERBOARD);
  }

  create(data?: LeaderboardSceneData): void {
    this.returnTo = data?.from ?? SCENES.LEVEL_SELECT;
    this.runResult = data?.runResult;
    const requestedFilter = data?.filter ?? 'ALL';
    const foundIdx = FILTERS.indexOf(requestedFilter as (typeof FILTERS)[number]);
    this.filterIndex = foundIdx >= 0 ? foundIdx : 0;
    this.filterTabs = [];

    const w = this.scale.width;
    const h = this.scale.height;
    const cx = w / 2;
    const offsetY = (h - GAME.HEIGHT) / 2;

    createBackground(this, resolveTheme('cipher'), w);

    this.add
      .text(cx, 36 + offsetY, 'DECODIFY LEADERBOARD', {
        fontFamily: GAME.FONT,
        fontSize: '34px',
        fontStyle: 'bold',
        color: '#9ff6ff',
        stroke: '#0b1220',
        strokeThickness: 8,
      })
      .setOrigin(0.5);

    this.syncBadge = this.add
      .text(w - 24, 22, 'SYNC: CHECK', {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        color: '#9fb4cc',
        backgroundColor: '#132238d9',
        padding: { x: 10, y: 5 },
      })
      .setOrigin(1, 0);

    this.nameEditor = new NameEditor(this, {
      x: cx,
      y: 78 + offsetY,
      width: 430,
      promptMode: !leaderboard.hasSetTag,
      onCommitted: () => this.renderRows(FILTERS[this.filterIndex]),
    });

    // Filter tabs row
    const tabSpacing = 82;
    const startTabX = cx - ((FILTERS.length - 1) * tabSpacing) / 2;
    FILTERS.forEach((filter, idx) => {
      const tab = this.add
        .text(startTabX + idx * tabSpacing, 128 + offsetY, filter, {
          fontFamily: GAME.MONO,
          fontSize: '12px',
          color: '#b9c9dd',
          backgroundColor: '#16202ecc',
          padding: { x: 9, y: 4 },
        })
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true })
        .on('pointerdown', () => this.selectFilter(idx));
      this.filterTabs.push(tab);
    });

    // Main table panel
    const panelW = Math.min(760, w - 60);
    const panel = this.add
      .rectangle(cx, 312 + offsetY, panelW, 326, 0x0d1726, 0.92)
      .setOrigin(0.5)
      .setDepth(DEPTH.background + 1);
    panel.setStrokeStyle(1.5, UI_THEME.cyanBorder, 0.5);
    drawCornerTicks(this, cx, 312 + offsetY, panelW, 326, UI_THEME.cyanBorder, DEPTH.overlay);

    this.rowsGroup = this.add.container(cx, 168 + offsetY).setDepth(DEPTH.overlay);

    const backBtn = this.add
      .text(24, 22, '← Back [ESC]', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: '#dbe7ff',
        backgroundColor: '#16202ecc',
        padding: { x: 10, y: 5 },
      })
      .setOrigin(0, 0)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.goBack());

    backBtn
      .on('pointerover', () => backBtn.setColor('#7ef2d0'))
      .on('pointerout', () => backBtn.setColor('#dbe7ff'));

    this.add
      .text(
        cx,
        h - 20,
        '← / →  filter stage   |   N  change unique name   |   ESC  back',
        { fontFamily: GAME.MONO, fontSize: '11px', color: '#dbe7ff' },
      )
      .setOrigin(0.5);

    this.selectFilter(this.filterIndex);

    this.input.keyboard?.on('keydown-LEFT', () => {
      if (!this.nameEditor?.isEditing) this.cycleFilter(-1);
    });
    this.input.keyboard?.on('keydown-RIGHT', () => {
      if (!this.nameEditor?.isEditing) this.cycleFilter(1);
    });
    this.input.keyboard?.on('keydown-A', () => {
      if (!this.nameEditor?.isEditing) this.cycleFilter(-1);
    });
    this.input.keyboard?.on('keydown-D', () => {
      if (!this.nameEditor?.isEditing) this.cycleFilter(1);
    });
    this.input.keyboard?.on('keydown-N', (event: KeyboardEvent) => {
      if (!this.nameEditor?.isEditing) this.nameEditor?.startEditing(event);
    });
    this.input.keyboard?.on('keydown-ESC', () => {
      if (!this.nameEditor?.isEditing) this.goBack();
    });
    this.input.keyboard?.on('keydown-L', () => {
      if (!this.nameEditor?.isEditing) this.goBack();
    });

    const onResize = (size: Phaser.Structs.Size) => {
      if (!this.sys.isActive()) return;
      if (size.width === w && size.height === h) return;
      this.scene.restart({
        from: this.returnTo,
        runResult: this.runResult,
        filter: FILTERS[this.filterIndex],
      });
    };
    this.scale.on('resize', onResize);
    this.events.once('shutdown', () => {
      this.scale.off('resize', onResize);
    });
  }

  private cycleFilter(delta: number): void {
    const next = (this.filterIndex + delta + FILTERS.length) % FILTERS.length;
    this.selectFilter(next);
  }

  private selectFilter(index: number): void {
    this.filterIndex = index;
    this.filterTabs.forEach((tab, i) => {
      const active = i === index;
      tab.setColor(active ? '#0b1220' : '#b9c9dd');
      tab.setBackgroundColor(active ? '#38e8ff' : '#16202ecc');
    });
    const activeFilter = FILTERS[index];
    this.renderRows(activeFilter);

    void leaderboard.syncRemote(activeFilter).then((res) => {
      if (!this.sys.isActive()) return;
      if (this.syncBadge?.active) {
        this.syncBadge
          .setText(res.source === 'live' ? 'KV: GLOBAL' : 'LOCAL ONLY')
          .setColor(res.source === 'live' ? '#7ef2d0' : '#f4a261');
      }
      this.renderRows(FILTERS[this.filterIndex]);
    });
  }

  private renderRows(filter: string): void {
    if (!this.rowsGroup) return;
    this.rowsGroup.removeAll(true);

    const header = this.add
      .text(
        -348,
        0,
        'RANK   PLAYER         STAGE        MEDAL   SCORE     TIME      MUTATOR',
        {
          fontFamily: GAME.MONO,
          fontSize: '11px',
          color: '#7f95b2',
        },
      )
      .setOrigin(0, 0.5);
    this.rowsGroup.add(header);

    const entries = leaderboard.getEntries(filter).slice(0, 10);
    if (entries.length === 0) {
      const empty = this.add
        .text(0, 120, `No runs recorded yet for "${filter}". Clear a stage to post a score!`, {
          fontFamily: GAME.MONO,
          fontSize: '13px',
          color: '#9fb4cc',
        })
        .setOrigin(0.5);
      this.rowsGroup.add(empty);
      return;
    }

    entries.forEach((entry, idx) => {
      const y = 28 + idx * 27;
      const rankStr = `#${idx + 1}`.padEnd(5);
      const playerStr = entry.player.slice(0, 12).padEnd(14);
      const stageLabel = (entry.levelId.startsWith('ai-glitch-') ? 'GLITCH' : entry.levelId).padEnd(11);
      const medalStr = `[${entry.medal}]`.padEnd(7);
      const scoreStr = String(entry.score).padStart(6).padEnd(9);
      const timeStr = formatTimeMs(entry.timeMs).padEnd(9);
      const mutLabel =
        (entry.mutator && entry.mutator !== 'none' ? MUTATOR_LABELS[entry.mutator] : 'STANDARD') +
        (entry.assist ? ' [ASSIST]' : '');

      const color =
        idx === 0
          ? '#ffd166'
          : entry.player === leaderboard.playerTag
            ? '#9ff6ff'
            : '#dbe7ff';

      const row = this.add
        .text(
          -348,
          y,
          `${rankStr} ${playerStr} ${stageLabel} ${medalStr} ${scoreStr} ${timeStr} ${mutLabel}`,
          {
            fontFamily: GAME.MONO,
            fontSize: '12px',
            color,
          },
        )
        .setOrigin(0, 0.5);
      this.rowsGroup?.add(row);
    });
  }

  private goBack(): void {
    if (this.returnTo === SCENES.RESULT && this.runResult) {
      this.scene.start(SCENES.RESULT, this.runResult);
      return;
    }
    if (this.returnTo === SCENES.TITLE) {
      this.scene.start(SCENES.TITLE);
      return;
    }
    this.scene.start(SCENES.LEVEL_SELECT);
  }
}
