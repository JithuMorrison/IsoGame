/**
 * VillagerSystem — manages all villagers: movement, needs, idle behavior.
 * No React state — mutates character objects directly.
 * @module core/VillagerSystem
 */
import { MAP_W, MAP_H } from '../constants.js';
import { registry } from './DataRegistry.js';

/** Movement speed: tiles per tick (0.1 = 2 tiles/second at 20 TPS) */
const MOVE_SPEED = 0.1;

/** Needs decay per tick */
const HUNGER_DECAY  = 0.02;
const ENERGY_DECAY  = 0.015;
const MORALE_DRIFT  = 0.01;

/** Wander radius from starting camp position (tiles) */
const WANDER_RADIUS = 5;

export class VillagerSystem {
  /**
   * @param {import('../world/WorldMap.js').WorldMap} worldMap
   * @param {import('./Pathfinder.js').Pathfinder} pathfinder
   * @param {import('./Clock.js').Clock} clock
   */
  constructor(worldMap, pathfinder, clock) {
    this._worldMap   = worldMap;
    this._pathfinder = pathfinder;
    this._clock      = clock;
    /** @type {Map<string, object>} */
    this._villagers  = new Map();

    // Track start position for wander bounds
    this._campX = 0;
    this._campY = 0;
  }

  /**
   * Register the camp center (used for wander bounds).
   * @param {number} x
   * @param {number} y
   */
  setCampCenter(x, y) {
    this._campX = x;
    this._campY = y;
  }

  // ── API ───────────────────────────────────────────────────────────────

  /** @param {object} character */
  addVillager(character) {
    this._villagers.set(character.id, character);
    // Set camp from first villager if not set
    if (this._villagers.size === 1) {
      this._campX = character.position.x;
      this._campY = character.position.y;
    }
  }

  /** @param {string} id */
  removeVillager(id) {
    this._villagers.delete(id);
  }

  /** @returns {object[]} */
  getAll() {
    return Array.from(this._villagers.values());
  }

  /** @param {string} id @returns {object|undefined} */
  getById(id) {
    return this._villagers.get(id);
  }

  // ── Tick ──────────────────────────────────────────────────────────────

  /**
   * Called every sim tick.
   * @param {number} tickCount
   * @param {import('./Clock.js').Clock} clock
   */
  tick(tickCount, clock, weatherSystem = null) {
    const phase = clock.getPhase();
    const isNight = phase === 'night';

    for (const char of this._villagers.values()) {
      this._advanceMovement(char, isNight, weatherSystem);
      this._decayNeeds(char, isNight);
      this._updateEfficiency(char);
      this._updateStatusIcons(char);
    }
  }

  // ── Movement ─────────────────────────────────────────────────────────

  _advanceMovement(char, isNight, weatherSystem) {
    if (char.path.length === 0) {
      if (char._characterControlled || char._pendingArrival) return;
      // Idle: pick new wander target
      if (!isNight) {
        this._pickWanderTarget(char);
      }
      return;
    }

    const nextTile = char.path.length ? this._worldMap.getTile(char.path[0].x, char.path[0].y) : null;
    const tileMultiplier = nextTile ? registry.get('tile', nextTile)?.speedMult ?? 1 : 1;
    const weatherMultiplier = weatherSystem?.getMoveMultiplier?.() ?? 1;
    const speedMultiplier = tileMultiplier * weatherMultiplier;
    char.pathProgress += MOVE_SPEED * speedMultiplier;

    if (char.pathProgress >= 1.0) {
      // Move to next tile in path
      const next = char.path.shift();
      char.position = { x: next.x, y: next.y };
      char.pathProgress = 0;

      // Update facing direction
      if (char.path.length > 0) {
        const upcoming = char.path[0];
        const dx = upcoming.x - char.position.x;
        const dy = upcoming.y - char.position.y;
        char.facing = this._directionFromDelta(dx, dy);
      }

      if (char.path.length === 0) {
        char.targetPosition = null;
        char.task = null;
      }
    }
  }

  _pickWanderTarget(char) {
    // 10% chance per tick to start wandering
    if (Math.random() > 0.1) return;

    const cx = this._campX, cy = this._campY;
    let attempts = 0;
    while (attempts < 10) {
      const angle = Math.random() * Math.PI * 2;
      const dist  = Math.random() * WANDER_RADIUS;
      const tx = Math.round(cx + Math.cos(angle) * dist);
      const ty = Math.round(cy + Math.sin(angle) * dist);
      if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) { attempts++; continue; }
      if (!this._worldMap.isWalkable(tx, ty)) { attempts++; continue; }

      const path = this._pathfinder.findPath(
        this._worldMap, char.position.x, char.position.y, tx, ty
      );
      if (path && path.length > 0) {
        char.path = path;
        char.pathProgress = 0;
        char.targetPosition = { x: tx, y: ty };
        char.task = 'wandering';
        return;
      }
      attempts++;
    }
  }

  _directionFromDelta(dx, dy) {
    if (Math.abs(dx) >= Math.abs(dy)) {
      return dx > 0 ? 'east' : 'west';
    }
    return dy > 0 ? 'south' : 'north';
  }

  // ── Needs ─────────────────────────────────────────────────────────────

  _decayNeeds(char, isNight) {
    const { needs } = char;

    if (isNight) {
      // Sleep: energy recovers, hunger decays slower
      needs.energy  = Math.min(100, needs.energy + 0.1);
      needs.hunger -= HUNGER_DECAY * 0.5;
    } else {
      needs.hunger -= HUNGER_DECAY;
      needs.energy -= ENERGY_DECAY;
    }

    // Health drops when starving
    if (needs.hunger < 5) {
      needs.health -= 0.1;
    } else if (needs.hunger < 10) {
      needs.health -= 0.05;
    }

    // Morale random drift
    needs.morale += (Math.random() - 0.5) * MORALE_DRIFT * 2;

    // Clamp all needs
    needs.hunger = Math.max(0, Math.min(100, needs.hunger));
    needs.energy = Math.max(0, Math.min(100, needs.energy));
    needs.health = Math.max(0, Math.min(100, needs.health));
    needs.morale = Math.max(0, Math.min(100, needs.morale));
  }

  // ── Efficiency ────────────────────────────────────────────────────────

  _updateEfficiency(char) {
    const { hunger, energy, health } = char.needs;
    char.efficiency = (hunger / 100) * 0.4 + (energy / 100) * 0.4 + (health / 100) * 0.2;
  }

  // ── Status icons ──────────────────────────────────────────────────────

  _updateStatusIcons(char) {
    const icons = [];
    const { needs } = char;
    if (needs.hunger < 30) icons.push('🍖');
    if (needs.energy < 30) icons.push('💤');
    if (needs.health < 50) icons.push('🩹');
    if (char.injuries?.length) icons.push('⚕');
    if (char.illnesses?.length) icons.push('🤒');
    if (needs.morale < 30) icons.push('😔');
    if (char._divineWorkMultiplier > 1) icons.push('✨');
    char.statusIcons = icons;
  }

  /**
   * Human-readable status text.
   * @param {object} char
   * @returns {string}
   */
  getStatusText(char) {
    const parts = [];
    const { needs } = char;
    if (needs.hunger < 20)  parts.push('Hungry');
    if (needs.energy < 20)  parts.push('Tired');
    if (needs.health < 30)  parts.push('Injured');
    if (needs.morale < 30)  parts.push('Sad');
    return parts.join(' · ') || 'Fine';
  }

  /**
   * Get interpolated world position for smooth rendering.
   * @param {object} char
   * @param {number} [interp]  unused — we use char.pathProgress directly
   * @returns {{ wx: number, wy: number }}
   */
  getInterpolatedPosition(char, interp = 0) {
    if (char.path.length === 0) {
      return { wx: char.position.x, wy: char.position.y };
    }
    const next = char.path[0];
    const t = char.pathProgress;
    return {
      wx: char.position.x + (next.x - char.position.x) * t,
      wy: char.position.y + (next.y - char.position.y) * t,
    };
  }

  // ── Serialization ─────────────────────────────────────────────────────

  serialize() {
    return { villagers: Array.from(this._villagers.values()) };
  }

  deserialize(data) {
    this._villagers.clear();
    for (const v of (data.villagers ?? [])) {
      this._villagers.set(v.id, v);
    }
  }
}
