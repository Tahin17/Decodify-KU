import { bus } from '@/core/EventBus';

const ASSIST_KEY = 'decodify.assist.v1';

/**
 * Optional accessibility / assist mode:
 * - +90ms coyote time & +60ms jump buffer
 * - 25% slower enemy & sentinel patrol speed
 * - slightly stronger updraft catch
 */
class AssistManager {
  private enabled = false;

  constructor() {
    try {
      if (typeof localStorage !== 'undefined') {
        this.enabled = localStorage.getItem(ASSIST_KEY) === '1';
      }
    } catch {
      this.enabled = false;
    }
  }

  get isEnabled(): boolean {
    return this.enabled;
  }

  get coyoteBonusMs(): number {
    return this.enabled ? 90 : 0;
  }

  get bufferBonusMs(): number {
    return this.enabled ? 60 : 0;
  }

  get hazardSpeedScale(): number {
    return this.enabled ? 0.75 : 1;
  }

  toggle(): boolean {
    this.enabled = !this.enabled;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(ASSIST_KEY, this.enabled ? '1' : '0');
      }
    } catch {
      // ignore storage errors
    }
    bus.emit('assist:changed', { enabled: this.enabled });
    return this.enabled;
  }
}

export const assist = new AssistManager();
