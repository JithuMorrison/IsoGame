export class SimulationLODManager {
  constructor({
    fullRadius = 12,
    nearbyRadius = 30,
  } = {}) {
    this.fullRadius = fullRadius;
    this.nearbyRadius = nearbyRadius;
    this.levelById = new Map();
  }

  update(entries, focus, nowTick) {
    const counts = { 1: 0, 2: 0, 3: 0 };
    for (const entry of entries) {
      const distance = Math.hypot(entry.x - focus.x, entry.y - focus.y);
      const level = distance <= this.fullRadius ? 1 : distance <= this.nearbyRadius ? 2 : 3;
      const previous = this.levelById.get(entry.id);
      this.levelById.set(entry.id, level);
      counts[level]++;
      entry.level = level;
      entry.levelChanged = previous != null && previous !== level;
      entry.lastSimTick = entry.lastSimTick ?? nowTick;
    }
    return counts;
  }

  getLevel(id) {
    return this.levelById.get(id) ?? 3;
  }

  serialize() {
    return {
      fullRadius: this.fullRadius,
      nearbyRadius: this.nearbyRadius,
      levels: Array.from(this.levelById.entries()),
    };
  }

  deserialize(data) {
    if (!data) return;
    if (Number.isFinite(data.fullRadius)) this.fullRadius = data.fullRadius;
    if (Number.isFinite(data.nearbyRadius)) this.nearbyRadius = data.nearbyRadius;
    this.levelById = new Map(Array.isArray(data.levels) ? data.levels : []);
  }
}
