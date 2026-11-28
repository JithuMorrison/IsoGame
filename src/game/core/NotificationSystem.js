/**
 * NotificationSystem — alert feed with severity, dedup, locate support.
 * @module core/NotificationSystem
 */

let _nextAlertId = 1;

const MAX_ALERTS = 100;
const DEDUP_WINDOW = 100; // ticks
const DISMISS_LINGER = 20; // ticks after dismissal before removal

export class NotificationSystem {
  constructor() {
    /** @type {object[]} */
    this._alerts = [];
    /** @type {Map<string, number>} dedupKey → last push tick */
    this._dedupTicks = new Map();
    /** @type {Map<string, number>} alert id → dismiss tick */
    this._dismissedAt = new Map();
    this._tick = 0;
  }

  /** Track current tick (called by VillagerSystem or externally). */
  setTick(t) { this._tick = t; }

  /**
   * Push a new alert.
   * @param {string} message
   * @param {'info'|'warning'|'danger'} severity
   * @param {{ tileX?: number, tileY?: number, dedupKey?: string }} [opts]
   * @returns {object|null} the alert, or null if suppressed
   */
  push(message, severity = 'info', opts = {}) {
    const { tileX = null, tileY = null, dedupKey = null } = opts;

    // Dedup: same key pushed in last 100 ticks → suppress
    if (dedupKey) {
      const last = this._dedupTicks.get(dedupKey);
      if (last !== undefined && this._tick - last < DEDUP_WINDOW) {
        return null;
      }
      this._dedupTicks.set(dedupKey, this._tick);
    }

    const alert = {
      id: _nextAlertId++,
      message,
      severity,
      tick: this._tick,
      tileX,
      tileY,
      dedupKey,
      dismissed: false,
    };

    this._alerts.push(alert);

    // Ring buffer: keep max 100
    if (this._alerts.length > MAX_ALERTS) {
      this._alerts.shift();
    }

    this._cleanup();
    return alert;
  }

  /** Mark an alert dismissed (kept for 20 more ticks, then removed). */
  dismiss(id) {
    const a = this._alerts.find(a => a.id === id);
    if (a && !a.dismissed) {
      a.dismissed = true;
      this._dismissedAt.set(id, this._tick);
    }
  }

  dismissAll() {
    for (const a of this._alerts) {
      a.dismissed = true;
      this._dismissedAt.set(a.id, this._tick);
    }
  }

  /**
   * Get recent undismissed alerts, newest first.
   * @param {number} limit
   * @returns {object[]}
   */
  getRecent(limit = 10) {
    this._cleanup();
    return this._alerts
      .filter(a => !a.dismissed)
      .slice(-limit)
      .reverse();
  }

  /** Remove dismissed alerts after their linger window. */
  _cleanup() {
    for (let i = this._alerts.length - 1; i >= 0; i--) {
      const a = this._alerts[i];
      if (a.dismissed) {
        const at = this._dismissedAt.get(a.id) ?? 0;
        if (this._tick - at > DISMISS_LINGER) {
          this._dismissedAt.delete(a.id);
          this._alerts.splice(i, 1);
        }
      }
    }
    // Clean old dedup keys
    if (this._dedupTicks.size > 50) {
      for (const [k, t] of this._dedupTicks) {
        if (this._tick - t > DEDUP_WINDOW) this._dedupTicks.delete(k);
      }
    }
  }

  serialize() {
    return { alerts: this._alerts, tick: this._tick };
  }

  deserialize(data) {
    this._alerts = data.alerts ?? [];
    this._tick = data.tick ?? 0;
  }
}
