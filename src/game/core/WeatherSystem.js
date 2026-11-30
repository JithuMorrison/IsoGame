/**
 * Deterministic, tick-driven weather with season-weighted transitions.
 * @module core/WeatherSystem
 */
import { createRNG } from './SeededRNG.js';

const WEATHER_WEIGHTS = {
  Spring: { sunny: 24, cloudy: 25, rain: 32, storm: 11, fog: 8 },
  Summer: { sunny: 43, cloudy: 24, rain: 20, storm: 8, fog: 5 },
  Autumn: { sunny: 23, cloudy: 28, rain: 29, storm: 12, fog: 8 },
  Winter: { sunny: 29, cloudy: 30, rain: 17, storm: 7, fog: 17 },
};
const WEATHER_TYPES = new Set(['sunny', 'cloudy', 'rain', 'storm', 'fog']);
const MIN_WEATHER_TICKS = 240;
const MAX_WEATHER_TICKS = 720;

export class WeatherSystem {
  constructor(seed = 42, savedState = null) {
    this.seed = (savedState?.seed ?? seed) >>> 0;
    this.weather = WEATHER_TYPES.has(savedState?.weather) ? savedState.weather : 'sunny';
    this.nextChangeTick = Number.isFinite(savedState?.nextChangeTick)
      ? Math.max(0, savedState.nextChangeTick)
      : this._rng(0).nextInt(MIN_WEATHER_TICKS, MAX_WEATHER_TICKS);
    this.forcedUntilTick = Number.isFinite(savedState?.forcedUntilTick)
      ? Math.max(0, savedState.forcedUntilTick)
      : null;
    this.transitions = Number.isFinite(savedState?.transitions)
      ? Math.max(0, Math.floor(savedState.transitions))
      : 0;
  }

  tick(tickCount, season) {
    if (this.forcedUntilTick !== null) {
      if (tickCount < this.forcedUntilTick) return false;
      this.forcedUntilTick = null;
    }
    if (tickCount < this.nextChangeTick) return false;

    const rng = this._rng(this.transitions + 1);
    const weights = WEATHER_WEIGHTS[season] ?? WEATHER_WEIGHTS.Spring;
    const options = Object.entries(weights).filter(([weather]) => weather !== this.weather);
    const totalWeight = options.reduce((total, [, weight]) => total + weight, 0);
    let roll = rng.next() * totalWeight;
    let nextWeather = options[options.length - 1][0];
    for (const [weather, weight] of options) {
      roll -= weight;
      if (roll < 0) {
        nextWeather = weather;
        break;
      }
    }

    this.weather = nextWeather;
    this.transitions++;
    this.nextChangeTick = tickCount + rng.nextInt(MIN_WEATHER_TICKS, MAX_WEATHER_TICKS);
    return true;
  }

  forceWeather(weather, tickCount, durationTicks) {
    if (!WEATHER_TYPES.has(weather) || !Number.isInteger(tickCount) ||
        !Number.isInteger(durationTicks) || durationTicks < 1) return false;
    this.weather = weather;
    this.forcedUntilTick = tickCount + durationTicks;
    this.nextChangeTick = this.forcedUntilTick;
    return true;
  }

  isRaining() {
    return this.weather === 'rain' || this.weather === 'storm';
  }

  getWorkMultiplier() {
    if (this.weather === 'storm') return 0.7;
    if (this.weather === 'rain') return 0.85;
    return 1;
  }

  getMoveMultiplier() {
    if (this.weather === 'storm') return 0.8;
    if (this.weather === 'rain') return 0.92;
    return 1;
  }

  serialize() {
    return {
      seed: this.seed,
      weather: this.weather,
      nextChangeTick: this.nextChangeTick,
      forcedUntilTick: this.forcedUntilTick,
      transitions: this.transitions,
    };
  }

  deserialize(state) {
    if (!state || typeof state !== 'object') return false;
    this.seed = (state.seed ?? this.seed) >>> 0;
    this.weather = WEATHER_TYPES.has(state.weather) ? state.weather : 'sunny';
    this.nextChangeTick = Number.isFinite(state.nextChangeTick) ? Math.max(0, state.nextChangeTick) : 0;
    this.forcedUntilTick = Number.isFinite(state.forcedUntilTick)
      ? Math.max(0, state.forcedUntilTick)
      : null;
    this.transitions = Number.isFinite(state.transitions)
      ? Math.max(0, Math.floor(state.transitions))
      : 0;
    return true;
  }

  _rng(transition) {
    const streamSeed = (this.seed ^ Math.imul(transition + 1, 0x9e3779b9)) >>> 0;
    return createRNG(streamSeed);
  }
}
