/**
 * One global input abstraction: keyboard today, touch (and whatever you add)
 * behind the same four intents.
 *
 * Game code never asks "is Space down?" — it asks for the *intent*:
 * `input.left`, `input.right`, `input.jumpHeld`, `input.consumeJump()`.
 */

const LEFT_KEYS = ['ArrowLeft', 'KeyA'];
const RIGHT_KEYS = ['ArrowRight', 'KeyD'];
const DOWN_KEYS = ['ArrowDown', 'KeyS'];
const JUMP_KEYS = ['Space', 'KeyZ', 'KeyW', 'ArrowUp'];
const PULSE_KEYS = ['KeyE', 'ShiftLeft', 'ShiftRight'];

const CAPTURED = new Set([...LEFT_KEYS, ...RIGHT_KEYS, ...DOWN_KEYS, ...JUMP_KEYS, ...PULSE_KEYS]);

class InputManager {
  private held = new Set<string>();
  private jumpQueued = false;
  private pulseQueued = false;
  private captureEvents = false;
  private touch = { left: false, right: false, jump: false };

  constructor() {
    if (typeof window === 'undefined') return;
    window.addEventListener('keydown', this.onKeyDown, { passive: false });
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
  }

  /** Only suppress browser default during active gameplay so menu scenes receive Arrow/WASD/Space keys. */
  setCapture(enabled: boolean): void {
    this.captureEvents = enabled;
  }

  private onKeyDown = (event: KeyboardEvent): void => {
    if (CAPTURED.has(event.code)) {
      if (this.captureEvents) event.preventDefault();
      if (event.repeat) return;
      this.held.add(event.code);
      if (JUMP_KEYS.includes(event.code)) this.jumpQueued = true;
      if (PULSE_KEYS.includes(event.code)) this.pulseQueued = true;
    }
  };

  private onKeyUp = (event: KeyboardEvent): void => {
    if (CAPTURED.has(event.code)) {
      if (this.captureEvents) event.preventDefault();
      this.held.delete(event.code);
    }
  };

  private onBlur = (): void => {
    this.held.clear();
    this.pulseQueued = false;
    this.touch.left = this.touch.right = this.touch.jump = false;
  };

  get left(): boolean {
    return this.touch.left || LEFT_KEYS.some((k) => this.held.has(k));
  }

  get right(): boolean {
    return this.touch.right || RIGHT_KEYS.some((k) => this.held.has(k));
  }

  get down(): boolean {
    return DOWN_KEYS.some((k) => this.held.has(k));
  }

  /** True while a jump button is held — used for variable jump height. */
  get jumpHeld(): boolean {
    return this.touch.jump || JUMP_KEYS.some((k) => this.held.has(k));
  }

  /**
   * Returns true exactly once per jump press. The player calls this every
   * frame; the result feeds the jump buffer.
   */
  consumeJump(): boolean {
    if (!this.jumpQueued) return false;
    this.jumpQueued = false;
    return true;
  }

  /** Returns true once per Decoder Pulse press (`E` or `Shift`). */
  consumePulse(): boolean {
    if (!this.pulseQueued) return false;
    this.pulseQueued = false;
    return true;
  }

  /** Called by on-screen touch buttons. */
  setTouch(action: 'left' | 'right' | 'jump', down: boolean): void {
    this.touch[action] = down;
    if (action === 'jump' && down) this.jumpQueued = true;
  }

  /** Drop transient state between levels so a held key does not leak. */
  clearTransient(): void {
    this.jumpQueued = false;
    this.pulseQueued = false;
  }

  destroy(): void {
    if (typeof window === 'undefined') return;
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
  }
}

export const input = new InputManager();
