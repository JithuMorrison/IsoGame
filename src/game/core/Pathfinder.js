/**
 * Pathfinder — A* pathfinding with binary min-heap, path caching.
 * @module core/Pathfinder
 */
import { MAP_W, MAP_H } from '../constants.js';

// Move costs by tile type (Infinity = impassable)
const TILE_COSTS = {
  grass:       1.0,
  grass_light: 1.0,
  dirt:        1.0,
  path_brick:  0.7,
  bridge:      0.9,
  sand:        1.2,
  cliff:       Infinity,
  water:       Infinity,
  water_shore: Infinity,
};

const SQRT2 = Math.SQRT2;

// ── Binary Min-Heap ───────────────────────────────────────────────────────

class MinHeap {
  constructor() {
    this._data = [];
  }

  get size() { return this._data.length; }

  push(node) {
    this._data.push(node);
    this._bubbleUp(this._data.length - 1);
  }

  pop() {
    const top = this._data[0];
    const last = this._data.pop();
    if (this._data.length > 0) {
      this._data[0] = last;
      this._sinkDown(0);
    }
    return top;
  }

  _bubbleUp(i) {
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (this._data[parent].f <= this._data[i].f) break;
      [this._data[parent], this._data[i]] = [this._data[i], this._data[parent]];
      i = parent;
    }
  }

  _sinkDown(i) {
    const n = this._data.length;
    while (true) {
      let smallest = i;
      const l = 2 * i + 1, r = 2 * i + 2;
      if (l < n && this._data[l].f < this._data[smallest].f) smallest = l;
      if (r < n && this._data[r].f < this._data[smallest].f) smallest = r;
      if (smallest === i) break;
      [this._data[smallest], this._data[i]] = [this._data[i], this._data[smallest]];
      i = smallest;
    }
  }
}

// ── Pathfinder ────────────────────────────────────────────────────────────

export class Pathfinder {
  constructor() {
    /** @type {Map<string, {x,y}[]|null>} */
    this._cache = new Map();
    this._cacheOrder = []; // LRU insertion order
    this._maxCache = 20;
    this._lastFailReason = '';
  }

  /**
   * Find a path from start to end using A*.
   * @param {import('../world/WorldMap.js').WorldMap} worldMap
   * @param {number} startX
   * @param {number} startY
   * @param {number} endX
   * @param {number} endY
   * @returns {{x:number,y:number}[]|null}
   */
  findPath(worldMap, startX, startY, endX, endY) {
    this._lastFailReason = '';

    // Bounds check
    if (startX < 0 || startY < 0 || startX >= MAP_W || startY >= MAP_H) {
      this._lastFailReason = 'start out of bounds';
      return null;
    }
    if (endX < 0 || endY < 0 || endX >= MAP_W || endY >= MAP_H) {
      this._lastFailReason = 'destination out of bounds';
      return null;
    }

    // Same tile
    if (startX === endX && startY === endY) return [];

    // Check destination walkability
    if (!worldMap.isWalkable(endX, endY)) {
      this._lastFailReason = this.getBlockedReason(worldMap, endX, endY);
      return null;
    }

    const cacheKey = `${startX},${startY}→${endX},${endY}`;
    if (this._cache.has(cacheKey)) {
      return this._cache.get(cacheKey);
    }

    const result = this._aStar(worldMap, startX, startY, endX, endY);
    this._storeCache(cacheKey, result);
    return result;
  }

  _aStar(worldMap, sx, sy, ex, ey) {
    const idx = (x, y) => y * MAP_W + x;
    const total = MAP_W * MAP_H;

    const gScore  = new Float32Array(total).fill(Infinity);
    const fScore  = new Float32Array(total).fill(Infinity);
    const cameFrom = new Int32Array(total).fill(-1);

    const startIdx = idx(sx, sy);
    gScore[startIdx] = 0;
    fScore[startIdx] = this._heuristic(sx, sy, ex, ey);

    const open = new MinHeap();
    open.push({ f: fScore[startIdx], x: sx, y: sy });
    const inOpen = new Uint8Array(total);
    inOpen[startIdx] = 1;

    // 8 directions: cardinal + diagonal
    const dirs = [
      { dx:  1, dy:  0, cost: 1.0 },
      { dx: -1, dy:  0, cost: 1.0 },
      { dx:  0, dy:  1, cost: 1.0 },
      { dx:  0, dy: -1, cost: 1.0 },
      { dx:  1, dy:  1, cost: SQRT2 },
      { dx: -1, dy:  1, cost: SQRT2 },
      { dx:  1, dy: -1, cost: SQRT2 },
      { dx: -1, dy: -1, cost: SQRT2 },
    ];

    while (open.size > 0) {
      const current = open.pop();
      const { x, y } = current;
      const ci = idx(x, y);

      if (x === ex && y === ey) {
        // Reconstruct path
        return this._reconstruct(cameFrom, ex, ey);
      }

      for (const dir of dirs) {
        const nx = x + dir.dx;
        const ny = y + dir.dy;
        if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
        if (!worldMap.isWalkable(nx, ny)) continue;

        // For diagonal movement: ensure neither adjacent cardinal is blocked (avoid corner-cutting)
        if (dir.dx !== 0 && dir.dy !== 0) {
          if (!worldMap.isWalkable(x + dir.dx, y) || !worldMap.isWalkable(x, y + dir.dy)) continue;
        }

        const tileId = worldMap.getTile(nx, ny);
        const tileCost = TILE_COSTS[tileId] ?? 1.0;
        if (tileCost === Infinity) continue;

        const ni = idx(nx, ny);
        const tentativeG = gScore[ci] + dir.cost * tileCost;

        if (tentativeG < gScore[ni]) {
          cameFrom[ni] = ci;
          gScore[ni]   = tentativeG;
          fScore[ni]   = tentativeG + this._heuristic(nx, ny, ex, ey);
          if (!inOpen[ni]) {
            open.push({ f: fScore[ni], x: nx, y: ny });
            inOpen[ni] = 1;
          }
        }
      }
    }

    this._lastFailReason = 'no path exists';
    return null;
  }

  _heuristic(x, y, ex, ey) {
    // Octile distance (consistent with 8-dir movement)
    const dx = Math.abs(x - ex);
    const dy = Math.abs(y - ey);
    return (dx + dy) + (SQRT2 - 2) * Math.min(dx, dy);
  }

  _reconstruct(cameFrom, ex, ey) {
    const path = [];
    let ci = ey * MAP_W + ex;
    while (cameFrom[ci] !== -1) {
      path.push({ x: ci % MAP_W, y: Math.floor(ci / MAP_W) });
      ci = cameFrom[ci];
    }
    path.reverse();
    return path; // first element = first step after start (start excluded)
  }

  _storeCache(key, result) {
    if (this._cacheOrder.length >= this._maxCache) {
      const oldest = this._cacheOrder.shift();
      this._cache.delete(oldest);
    }
    this._cache.set(key, result);
    this._cacheOrder.push(key);
  }

  /**
   * Invalidate all cached paths (call when walkability changes).
   */
  invalidateCache() {
    this._cache.clear();
    this._cacheOrder = [];
  }

  /**
   * Human-readable reason why a tile is blocked.
   * @param {import('../world/WorldMap.js').WorldMap} worldMap
   * @param {number} x
   * @param {number} y
   * @returns {string}
   */
  getBlockedReason(worldMap, x, y) {
    if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return 'out of bounds';
    const tileId = worldMap.getTile(x, y);
    if (tileId === 'water' || tileId === 'water_shore') return 'water tile';
    if (tileId === 'cliff') return 'cliff tile';
    const cost = TILE_COSTS[tileId] ?? 1.0;
    if (cost === Infinity) return `impassable tile (${tileId})`;
    const objs = worldMap.getObjects(x, y);
    if (objs.some(o => o.data?.blocksWalk)) return 'occupied by object';
    if (!worldMap.isWalkable(x, y)) return `blocked tile (${tileId})`;
    return this._lastFailReason || 'unknown reason';
  }
}
