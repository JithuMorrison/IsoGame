/**
 * Fixed-timestep game loop.
 * Simulation runs at SIM_TPS ticks/second (at 1× speed).
 * Rendering is decoupled — fires every animation frame with interpolation.
 * @module core/GameLoop
 */
import { SIM_TPS } from '../constants.js';

const SPEED_OPTIONS = [0, 1, 2, 4]; // 0 = paused

export class GameLoop {
  /**
   * @param {{ onTick: (tick:number)=>void, onRender: (interp:number, fps:number)=>void }} opts
   */
  constructor({ onTick, onRender }) {
    this._onTick   = onTick;
    this._onRender = onRender;

    this._speed      = 1;    // current multiplier (0 = paused)
    this._running    = false;
    this._rafId      = null;

    this._lastTime   = 0;
    this._accumulator = 0;
    this._tickCount  = 0;

    // FPS tracking
    this._frameTimes = new Float64Array(60);
    this._frameIdx   = 0;
    this._fps        = 0;
  }

  // ── Controls ───────────────────────────────────────────────────────────

  start() {
    if (this._running) return;
    this._running  = true;
    this._lastTime = performance.now();
    this._accumulator = 0;
    this._rafId = requestAnimationFrame(ts => this._frame(ts));
  }

  stop() {
    this._running = false;
    if (this._rafId !== null) {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
  }

  pause()  { this._speed = 0; }
  resume() { if (this._speed === 0) this._speed = 1; }

  /**
   * Set simulation speed.
   * @param {0|1|2|4} multiplier  (0 = pause)
   */
  setSpeed(multiplier) {
    if (!SPEED_OPTIONS.includes(multiplier)) return;
    this._speed = multiplier;
  }

  get paused()     { return this._speed === 0; }
  get speed()      { return this._speed; }
  get tickCount()  { return this._tickCount; }
  get fps()        { return this._fps; }

  getStats() {
    return { fps: this._fps, tickCount: this._tickCount, speed: this._speed, paused: this._speed === 0 };
  }

  // ── Internal loop ──────────────────────────────────────────────────────

  _frame(timestamp) {
    if (!this._running) return;
    this._rafId = requestAnimationFrame(ts => this._frame(ts));

    const dt = Math.min(timestamp - this._lastTime, 100); // cap at 100ms to avoid spiral of death
    this._lastTime = timestamp;

    // FPS rolling average
    this._frameTimes[this._frameIdx] = dt;
    this._frameIdx = (this._frameIdx + 1) % 60;
    const avgDt = this._frameTimes.reduce((a, b) => a + b, 0) / 60;
    this._fps = avgDt > 0 ? Math.round(1000 / avgDt) : 0;

    if (this._speed > 0) {
      const msPerTick = 1000 / (SIM_TPS * this._speed);
      this._accumulator += dt;

      // cap ticks per frame to avoid freeze
      let maxTicks = Math.min(SIM_TPS * this._speed, 20);
      while (this._accumulator >= msPerTick && maxTicks-- > 0) {
        this._accumulator -= msPerTick;
        this._tickCount++;
        try { this._onTick(this._tickCount); } catch(e) { console.error('[GameLoop] onTick error', e); }
      }
      // If accumulator grew too big (long pause), clamp it
      if (this._accumulator > msPerTick * 3) this._accumulator = 0;
    }

    // Always render even when paused (for smooth camera pan)
    const msPerTick = 1000 / (SIM_TPS * Math.max(this._speed, 1));
    const interp = this._speed > 0 ? Math.min(this._accumulator / msPerTick, 1) : 0;
    try { this._onRender(interp, this._fps); } catch(e) { console.error('[GameLoop] onRender error', e); }
  }
}
