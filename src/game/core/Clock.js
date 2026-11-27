/**
 * Game clock — tracks simulated time derived from tick count.
 * @module core/Clock
 */
import {
  GAME_MINS_PER_TICK,
  SEASONS,
  DAYS_PER_SEASON,
  HOURS_PER_DAY,
  TICKS_PER_GAME_DAY,
  TICKS_PER_SEASON,
  TICKS_PER_YEAR,
} from '../constants.js';

export class Clock {
  constructor() {
    /** @type {number} current simulation tick */
    this.tick = 0;
    /** @type {number} total elapsed game minutes */
    this.totalGameMinutes = 0;
  }

  /** Advance by n ticks */
  advance(ticks = 1) {
    this.tick += ticks;
    this.totalGameMinutes = this.tick * GAME_MINS_PER_TICK;
  }

  // ── Derived getters ────────────────────────────────────────────────────

  get minute() {
    return this.totalGameMinutes % 60;
  }
  get hour() {
    return Math.floor(this.totalGameMinutes / 60) % HOURS_PER_DAY;
  }
  /** 1-indexed day within the current season */
  get day() {
    return (Math.floor(this.tick / TICKS_PER_GAME_DAY) % DAYS_PER_SEASON) + 1;
  }
  /** Season name string */
  get season() {
    const idx = Math.floor(this.tick / TICKS_PER_SEASON) % SEASONS.length;
    return SEASONS[idx];
  }
  get seasonIndex() {
    return Math.floor(this.tick / TICKS_PER_SEASON) % SEASONS.length;
  }
  /** 1-indexed year */
  get year() {
    return Math.floor(this.tick / TICKS_PER_YEAR) + 1;
  }

  // ── Day phase ──────────────────────────────────────────────────────────

  /**
   * Returns one of: 'dawn', 'day', 'dusk', 'night'
   * @returns {'dawn'|'day'|'dusk'|'night'}
   */
  getPhase() {
    const h = this.hour;
    if (h >= 5  && h < 7)  return 'dawn';
    if (h >= 7  && h < 18) return 'day';
    if (h >= 18 && h < 20) return 'dusk';
    return 'night';
  }

  /**
   * Sky brightness 0 (midnight) → 1 (noon).
   * @returns {number}
   */
  getSkyBrightness() {
    const h = this.hour + this.minute / 60;
    if (h >= 7 && h < 18) {
      // full day: peak at noon
      const noon = (h - 7) / 11; // 0→1→0
      return 0.6 + 0.4 * Math.sin(noon * Math.PI);
    }
    if (h >= 5 && h < 7)   return (h - 5) / 2 * 0.6;
    if (h >= 18 && h < 20) return (1 - (h - 18) / 2) * 0.6;
    return 0;
  }

  /**
   * Human-readable time string, e.g. "Day 3 · Spring · 06:30 AM"
   * @returns {string}
   */
  getTimeString() {
    const h = this.hour;
    const m = this.minute;
    const ampm = h >= 12 ? 'PM' : 'AM';
    const h12  = h % 12 === 0 ? 12 : h % 12;
    const mm   = String(m).padStart(2, '0');
    return `Day ${this.day} · ${this.season} · ${h12}:${mm} ${ampm}`;
  }

  // ── Serialization ──────────────────────────────────────────────────────

  serialize() {
    return { tick: this.tick };
  }

  deserialize(data) {
    this.tick = data.tick ?? 0;
    this.totalGameMinutes = this.tick * GAME_MINS_PER_TICK;
  }
}
