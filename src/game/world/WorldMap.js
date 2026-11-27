/**
 * WorldMap — 2D tile array + object layer.
 * @module world/WorldMap
 */
import { MAP_W, MAP_H } from '../constants.js';
import { registry }     from '../core/DataRegistry.js';

let _nextObjectId = 1;

/**
 * @typedef {{ id: number, type: string, x: number, y: number, data: object }} MapObject
 */

export class WorldMap {
  constructor() {
    /** @type {string[][]}  tile id per cell, row-major [y][x] */
    this.tiles       = Array.from({ length: MAP_H }, () => new Array(MAP_W).fill('grass'));
    /** @type {MapObject[][][]} objects per cell [y][x][] */
    this.objects     = Array.from({ length: MAP_H }, () =>
      Array.from({ length: MAP_W }, () => [])
    );
    /** @type {boolean[][]} walkability cache */
    this.walkability = Array.from({ length: MAP_H }, () => new Array(MAP_W).fill(true));
    /** @type {Map<number, MapObject>} global object lookup */
    this._objMap     = new Map();
  }

  // ── Tile API ──────────────────────────────────────────────────────────

  /**
   * @param {number} x
   * @param {number} y
   * @returns {string|null} tile id or null if out-of-bounds
   */
  getTile(x, y) {
    if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return null;
    return this.tiles[y][x];
  }

  /**
   * @param {number} x
   * @param {number} y
   * @param {string} id tile id
   */
  setTile(x, y, id) {
    if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return;
    this.tiles[y][x] = id;
    this._updateWalkability(x, y);
  }

  _updateWalkability(x, y) {
    if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return;
    const tileWalk = registry.get('tile', this.tiles[y][x])?.walkable ?? true;
    const hasBlocker = this.objects[y][x].some(o => o.data?.blocksWalk);
    this.walkability[y][x] = tileWalk && !hasBlocker;
  }

  /**
   * @param {number} x
   * @param {number} y
   * @returns {boolean}
   */
  isWalkable(x, y) {
    if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return false;
    return this.walkability[y][x];
  }

  markFishing(x, y) {
    if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return;
    const tile = this.tiles[y][x];
    if (tile === 'water' || tile === 'water_shore') {
      // tag for future use
      this.objects[y][x].push({ id: _nextObjectId++, type: 'fish_spot', x, y, data: {} });
    }
  }

  // ── Object API ────────────────────────────────────────────────────────

  /**
   * @param {number} x
   * @param {number} y
   * @returns {MapObject[]}
   */
  getObjects(x, y) {
    if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return [];
    return this.objects[y][x];
  }

  /**
   * @param {{ type:string, x:number, y:number, data?:object }} obj
   * @returns {MapObject}
   */
  addObject(obj) {
    const { x, y } = obj;
    if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return null;
    const full = { id: _nextObjectId++, type: obj.type, x, y, data: obj.data ?? {} };
    this.objects[y][x].push(full);
    this._objMap.set(full.id, full);
    this._updateWalkability(x, y);
    return full;
  }

  /**
   * @param {number} objId
   */
  removeObject(objId) {
    const obj = this._objMap.get(objId);
    if (!obj) return;
    const cell = this.objects[obj.y][obj.x];
    const idx  = cell.findIndex(o => o.id === objId);
    if (idx !== -1) cell.splice(idx, 1);
    this._objMap.delete(objId);
    this._updateWalkability(obj.x, obj.y);
  }

  /**
   * Bulk load from terrain arrays (called by WorldGen).
   * @param {string[][]} tilesArr
   */
  loadTerrain(tilesArr) {
    registry.init();
    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        this.tiles[y][x] = tilesArr[y]?.[x] ?? 'grass';
        this._updateWalkability(x, y);
      }
    }
  }

  // ── Serialization ─────────────────────────────────────────────────────

  serialize() {
    const objects = [];
    for (const obj of this._objMap.values()) {
      objects.push({ id: obj.id, type: obj.type, x: obj.x, y: obj.y, data: obj.data });
    }
    // tiles as flat array for compactness
    const flatTiles = [];
    for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) flatTiles.push(this.tiles[y][x]);
    return { flatTiles, objects };
  }

  deserialize(data) {
    this._objMap.clear();
    this.objects = Array.from({ length: MAP_H }, () => Array.from({ length: MAP_W }, () => []));
    if (data.flatTiles) {
      let i = 0;
      for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
        this.tiles[y][x] = data.flatTiles[i++] ?? 'grass';
        this._updateWalkability(x, y);
      }
    }
    if (data.objects) {
      for (const o of data.objects) {
        const full = { id: o.id, type: o.type, x: o.x, y: o.y, data: o.data ?? {} };
        this.objects[o.y][o.x].push(full);
        this._objMap.set(o.id, full);
        _nextObjectId = Math.max(_nextObjectId, o.id + 1);
      }
    }
  }

  get width()  { return MAP_W; }
  get height() { return MAP_H; }
}
