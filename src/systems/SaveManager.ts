import { DEFAULT_SKIN_ID, getSkinDef } from '@/config/cosmetics';
import { SAVE_KEY } from '@/config/game';
import { medalRankValue } from '@/systems/RunMetrics';
import type { MedalRank } from '@/types';

/** Minimal storage interface so the save system is testable in Node. */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface BestEntry {
  coins: number;
  score: number;
  bestTimeMs?: number;
  medal?: MedalRank;
}

export interface SaveData {
  version: 1;
  /** Level ids the player may enter. */
  unlocked: string[];
  /** Personal bests per level id. */
  best: Record<string, BestEntry>;
  /** Persistent spendable coin bank (deposited on stage completion only). */
  coinBank: number;
  /** Cosmetic skin IDs unlocked by the player. */
  ownedSkins: string[];
  /** Currently equipped cosmetic skin ID. */
  equippedSkin: string;
}

const DEFAULT_UNLOCKED = ['1-1'];

function defaultSave(): SaveData {
  return {
    version: 1,
    unlocked: [...DEFAULT_UNLOCKED],
    best: {},
    coinBank: 0,
    ownedSkins: [DEFAULT_SKIN_ID],
    equippedSkin: DEFAULT_SKIN_ID,
  };
}

function detectStorage(): StorageLike | null {
  try {
    if (typeof window === 'undefined') return null;
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
}

/**
 * Progress persistence. Deliberately boring: one JSON blob, one version field.
 *
 * If you add fields later, bump `version` and extend `migrate()` so old saves
 * keep working instead of silently resetting a participant's progress.
 */
export class SaveManager {
  private data: SaveData;

  constructor(private storage: StorageLike | null = detectStorage()) {
    this.data = this.load();
  }

  private load(): SaveData {
    if (!this.storage) return defaultSave();
    try {
      const raw = this.storage.getItem(SAVE_KEY);
      if (!raw) return defaultSave();
      return this.migrate(JSON.parse(raw) as Partial<SaveData>);
    } catch {
      return defaultSave();
    }
  }

  private migrate(raw: Partial<SaveData>): SaveData {
    if (raw.version !== 1) return defaultSave();
    const owned =
      Array.isArray(raw.ownedSkins) && raw.ownedSkins.length > 0
        ? [...new Set([DEFAULT_SKIN_ID, ...raw.ownedSkins.filter((s) => typeof s === 'string')])]
        : [DEFAULT_SKIN_ID];
    const rawEquipped = typeof raw.equippedSkin === 'string' ? raw.equippedSkin : DEFAULT_SKIN_ID;
    const equipped = owned.includes(rawEquipped) ? rawEquipped : DEFAULT_SKIN_ID;
    const coinBank =
      typeof raw.coinBank === 'number' && Number.isFinite(raw.coinBank) && raw.coinBank >= 0
        ? Math.floor(raw.coinBank)
        : 0;

    return {
      version: 1,
      unlocked:
        Array.isArray(raw.unlocked) && raw.unlocked.length > 0
          ? [...new Set([...DEFAULT_UNLOCKED, ...raw.unlocked])]
          : [...DEFAULT_UNLOCKED],
      best: raw.best && typeof raw.best === 'object' ? raw.best : {},
      coinBank,
      ownedSkins: owned,
      equippedSkin: equipped,
    };
  }

  private persist(): void {
    if (!this.storage) return;
    try {
      this.storage.setItem(SAVE_KEY, JSON.stringify(this.data));
    } catch {
      // Private mode / quota — progress simply will not persist.
    }
  }

  get snapshot(): SaveData {
    return {
      version: this.data.version,
      unlocked: [...this.data.unlocked],
      best: { ...this.data.best },
      coinBank: this.data.coinBank,
      ownedSkins: [...this.data.ownedSkins],
      equippedSkin: this.data.equippedSkin,
    };
  }

  get coinBank(): number {
    return this.data.coinBank;
  }

  get ownedSkins(): readonly string[] {
    return this.data.ownedSkins;
  }

  get equippedSkin(): string {
    return this.data.equippedSkin;
  }

  isSkinOwned(skinId: string): boolean {
    return this.data.ownedSkins.includes(skinId);
  }

  addCoinsToBank(amount: number): number {
    const clean = Math.max(0, Math.floor(amount));
    if (clean === 0) return this.data.coinBank;
    this.data.coinBank += clean;
    this.persist();
    return this.data.coinBank;
  }

  unlockSkin(skinId: string, cost: number): boolean {
    if (this.isSkinOwned(skinId)) return false;
    const skin = getSkinDef(skinId);
    const price = Math.max(0, Math.floor(cost));
    if (skin.id !== skinId || this.data.coinBank < price) return false;
    this.data.coinBank -= price;
    this.data.ownedSkins.push(skinId);
    this.data.equippedSkin = skinId;
    this.persist();
    return true;
  }

  equipSkin(skinId: string): boolean {
    if (!this.isSkinOwned(skinId)) return false;
    this.data.equippedSkin = skinId;
    this.persist();
    return true;
  }

  isUnlocked(levelId: string): boolean {
    return this.data.unlocked.includes(levelId);
  }

  unlock(levelId: string): void {
    if (this.isUnlocked(levelId)) return;
    this.data.unlocked.push(levelId);
    this.persist();
  }

  /** Unlock every provided level id (used by the Level Select judge shortcut). */
  unlockAll(levelIds: string[]): void {
    let changed = false;
    for (const id of levelIds) {
      if (!this.isUnlocked(id)) {
        this.data.unlocked.push(id);
        changed = true;
      }
    }
    if (changed) this.persist();
  }

  bestFor(levelId: string): BestEntry | undefined {
    return this.data.best[levelId];
  }

  recordBest(levelId: string, entry: BestEntry): void {
    const previous = this.data.best[levelId];
    const next: BestEntry = {
      coins: Math.max(previous?.coins ?? 0, entry.coins),
      score: Math.max(previous?.score ?? 0, entry.score),
    };

    const bestTime =
      entry.bestTimeMs !== undefined && previous?.bestTimeMs !== undefined
        ? Math.min(previous.bestTimeMs, entry.bestTimeMs)
        : (entry.bestTimeMs ?? previous?.bestTimeMs);
    if (bestTime !== undefined) next.bestTimeMs = bestTime;

    const medal =
      entry.medal && previous?.medal
        ? medalRankValue(entry.medal) >= medalRankValue(previous.medal)
          ? entry.medal
          : previous.medal
        : (entry.medal ?? previous?.medal);
    if (medal !== undefined) next.medal = medal;

    this.data.best[levelId] = next;
    this.persist();
  }

  reset(): void {
    this.data = defaultSave();
    this.persist();
  }
}

export const save = new SaveManager();
