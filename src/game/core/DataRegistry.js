/**
 * Data registry — loads and validates data definitions from the data/ modules.
 * @module core/DataRegistry
 */
import { TILE_DEFS }     from '../data/tiles.js';
import { RESOURCE_DEFS } from '../data/resources.js';
import { BUILDING_DEFS } from '../data/buildings.js';
import { JOB_DEFS }      from '../data/jobs.js';
import { ACTIVITY_DEFS } from '../data/activities.js';

/**
 * Required fields per registered data type.
 */
const SCHEMAS = {
  tile:     { fields: ['id', 'walkable', 'buildable', 'color'] },
  resource: { fields: ['id', 'name', 'category', 'weight', 'stackSize'] },
  building: { fields: ['id', 'name', 'category', 'size'] },
  job:      { fields: ['id', 'name', 'category'] },
  activity: { fields: ['id', 'name', 'skillId'] },
};

const DATA_SOURCES = {
  tile:     TILE_DEFS,
  resource: RESOURCE_DEFS,
  building: BUILDING_DEFS,
  job:      JOB_DEFS,
  activity: ACTIVITY_DEFS,
};

class Registry {
  constructor() {
    /** @type {Record<string, Record<string, object>>} type → id → def */
    this._data = {};
    this._initialized = false;
  }

  init() {
    if (this._initialized) return;
    for (const [type, source] of Object.entries(DATA_SOURCES)) {
      const schema = SCHEMAS[type];
      if (!schema) continue;
      this._data[type] = {};
      for (const def of Object.values(source)) {
        if (!def || typeof def.id !== 'string') {
          throw new Error(`[DataRegistry] ${type} definition missing "id": ${JSON.stringify(def)}`);
        }
        for (const field of schema.fields) {
          // Field must exist (may be null — only undefined is invalid)
          if (!(field in def)) {
            throw new Error(`[DataRegistry] ${type} "${def.id}" missing required field "${field}"`);
          }
        }
        if (this._data[type][def.id]) {
          throw new Error(`[DataRegistry] duplicate ${type} id "${def.id}"`);
        }
        this._data[type][def.id] = def;
      }
    }
    this._initialized = true;
  }

  /**
   * @param {'tile'|'resource'|'building'|'job'|'activity'} type
   * @param {string} id
   * @returns {object} definition
   */
  get(type, id) {
    this.init();
    const entry = this._data[type]?.[id];
    if (!entry) throw new Error(`[DataRegistry] unknown ${type} id: "${id}"`);
    return entry;
  }

  /**
   * @param {'tile'|'resource'|'building'|'job'|'activity'} type
   * @returns {Record<string, object>} id → def
   */
  getAll(type) {
    this.init();
    if (!this._data[type]) throw new Error(`[DataRegistry] unknown type: "${type}"`);
    return this._data[type];
  }
}

export const registry = new Registry();
