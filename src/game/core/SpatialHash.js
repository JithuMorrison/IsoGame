export class SpatialHash {
  constructor(cellSize = 8) {
    if (!Number.isFinite(cellSize) || cellSize <= 0) {
      throw new Error(`SpatialHash cellSize must be positive; got ${cellSize}`);
    }
    this.cellSize = cellSize;
    this.cells = new Map();
  }

  key(x, y) {
    return `${x},${y}`;
  }

  cellFor(x, y) {
    return {
      x: Math.floor(x / this.cellSize),
      y: Math.floor(y / this.cellSize),
    };
  }

  insert(id, x, y, value = null) {
    if (id == null) throw new Error('SpatialHash entity id is required');
    const cell = this.cellFor(x, y);
    const key = this.key(cell.x, cell.y);
    if (!this.cells.has(key)) this.cells.set(key, new Map());
    this.cells.get(key).set(id, { id, x, y, value });
  }

  remove(id) {
    for (const [key, entries] of this.cells) {
      if (entries.delete(id) && entries.size === 0) this.cells.delete(key);
    }
  }

  rebuild(entries) {
    this.clear();
    for (const entry of entries) {
      this.insert(entry.id, entry.x, entry.y, entry.value);
    }
  }

  clear() {
    this.cells.clear();
  }

  query(minX, minY, maxX, maxY) {
    const min = this.cellFor(minX, minY);
    const max = this.cellFor(maxX, maxY);
    const result = [];
    const seen = new Set();
    for (let cy = min.y; cy <= max.y; cy++) {
      for (let cx = min.x; cx <= max.x; cx++) {
        const entries = this.cells.get(this.key(cx, cy));
        if (!entries) continue;
        for (const entry of entries.values()) {
          if (seen.has(entry.id)) continue;
          if (entry.x >= minX && entry.x <= maxX && entry.y >= minY && entry.y <= maxY) {
            seen.add(entry.id);
            result.push(entry);
          }
        }
      }
    }
    return result;
  }

  get size() {
    let count = 0;
    for (const entries of this.cells.values()) count += entries.size;
    return count;
  }
}
