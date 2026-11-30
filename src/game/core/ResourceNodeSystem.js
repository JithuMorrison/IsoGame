/**
 * ResourceNodeSystem — tracks harvestable resource nodes in the world.
 *
 * Resource nodes are world objects (trees, rocks, berry bushes, etc.)
 * that can be designated for gathering. They track quantity, quality,
 * and regeneration. The renderer reads designation state from here to
 * show designation markers.
 *
 * @module core/ResourceNodeSystem
 */
import { TICKS_PER_GAME_DAY } from '../constants.js';

export class ResourceNodeSystem {
  /**
   * @param {import('../world/WorldMap.js').WorldMap} worldMap
   * @param {import('./Inventory.js').Inventory} inventory
   * @param {import('./NotificationSystem.js').NotificationSystem} notifications
   */
  constructor(worldMap, inventory, notifications) {
    this._worldMap     = worldMap;
    this._inventory    = inventory;
    this._notifications = notifications;
    /** @type {Map<string, ResourceNode>} nodeId → node */
    this._nodes = new Map();
    /** @type {Set<string>} ids of designated nodes */
    this._designated = new Set();
    /** Quick lookup: `${x},${y}` → nodeId */
    this._posMap = new Map();
  }

  // ── Registration ───────────────────────────────────────────────────

  /**
   * Register a resource node (called during world gen for trees, rocks etc.)
   * @param {object} node  { id, type, x, y, resourceId, quantity, maxQuantity, quality, regenerates, regenRate, objectId? }
   *   type: 'tree'|'rock'|'berry_bush'|'ore_vein'|'clay_deposit'
   *   resourceId: 'log'|'stone'|'berry'|'iron_ore'|'clay'
   *   quantity: current harvestable amount
   *   maxQuantity: cap for regeneration
   *   quality: 0.5–1.5 multiplier on yield
   *   regenerates: bool
   *   regenRate: qty per game-day
   *   objectId: optional WorldMap object id for linking
   */
  registerNode(node) {
    if (!node?.id) return;
    const full = {
      id:          node.id,
      type:        node.type ?? 'tree',
      x:           node.x ?? 0,
      y:           node.y ?? 0,
      resourceId:  node.resourceId ?? 'log',
      quantity:    node.quantity ?? 5,
      maxQuantity: node.maxQuantity ?? node.quantity ?? 5,
      quality:     node.quality ?? 1.0,
      regenerates: node.regenerates ?? false,
      regenRate:   node.regenRate ?? 0,
      objectId:    node.objectId ?? null,
      depleted:    false,
      lastRegenTick: 0,
    };
    this._nodes.set(full.id, full);
    this._posMap.set(`${full.x},${full.y}`, full.id);
  }

  // ── Designation ────────────────────────────────────────────────────

  /** Designate a node for harvesting. */
  designate(nodeId) {
    if (this._nodes.has(nodeId)) this._designated.add(nodeId);
  }

  /** Undesignate a node. */
  undesignate(nodeId) {
    this._designated.delete(nodeId);
  }

  /** Is this node designated? */
  isDesignated(nodeId) {
    return this._designated.has(nodeId);
  }

  /**
   * Designate all nodes in a tile rectangle (for drag-designation).
   * @param {number} x1
   * @param {number} y1
   * @param {number} x2
   * @param {number} y2
   * @param {string} [type]  optional filter by node type
   */
  designateArea(x1, y1, x2, y2, type = null) {
    const minX = Math.min(x1, x2), maxX = Math.max(x1, x2);
    const minY = Math.min(y1, y2), maxY = Math.max(y1, y2);
    let count = 0;
    for (const node of this._nodes.values()) {
      if (node.x < minX || node.x > maxX) continue;
      if (node.y < minY || node.y > maxY) continue;
      if (type && node.type !== type) continue;
      this._designated.add(node.id);
      count++;
    }
    return count;
  }

  // ── Harvesting ─────────────────────────────────────────────────────

  /**
   * Harvest from a node. Returns actual qty harvested.
   * Depletes the node. If quantity reaches 0, marks as depleted.
   * @param {string} nodeId
   * @param {number} requestedQty
   * @param {number} skillLevel  0–100, affects yield (quality * (0.8 + skill/500))
   */
  harvest(nodeId, requestedQty, skillLevel = 0) {
    const node = this._nodes.get(nodeId);
    if (!node || node.depleted || node.quantity <= 0) return 0;
    const yieldMultiplier = node.quality * (0.8 + skillLevel / 500);
    const rawQty = Math.min(node.quantity, Math.max(1, Math.floor(requestedQty * yieldMultiplier)));
    node.quantity -= rawQty;
    if (node.quantity <= 0) {
      node.quantity = 0;
      node.depleted = true;
      // mark the world object as depleted (for renderer dim-out in later phases)
    }
    return rawQty;
  }

  /**
   * Tick: regenerate depleted nodes that regenerate.
   * Called every game-day (every TICKS_PER_GAME_DAY ticks).
   */
  tickRegen(currentTick, _clock = null) {
    for (const node of this._nodes.values()) {
      if (!node.regenerates || !node.depleted) {
        // Partial regen even if not depleted
        if (node.regenerates && node.quantity < node.maxQuantity) {
          node.quantity = Math.min(node.maxQuantity, node.quantity + (node.regenRate ?? 0));
        }
        continue;
      }
      // Depleted node with regen: accumulate regen over days
      const daysSinceDepleted = Math.floor((currentTick - (node.lastRegenTick || currentTick)) / TICKS_PER_GAME_DAY);
      if (daysSinceDepleted < 1) {
        // start tracking
        if (!node.lastRegenTick) node.lastRegenTick = currentTick;
        continue;
      }
      node.quantity = Math.min(node.maxQuantity, node.quantity + (node.regenRate ?? 0));
      node.lastRegenTick = currentTick;
      if (node.quantity > 0) {
        node.depleted = false;
      }
    }
  }

  // ── Queries ────────────────────────────────────────────────────────

  /** Get all designated nodes (for job system to find work) */
  getDesignated(type = null) {
    const out = [];
    for (const id of this._designated) {
      const node = this._nodes.get(id);
      if (!node) continue;
      if (type && node.type !== type) continue;
      out.push(node);
    }
    return out;
  }

  /** Get node at tile (x, y) if any */
  getNodeAt(x, y) {
    const id = this._posMap.get(`${x},${y}`);
    return id ? (this._nodes.get(id) ?? null) : null;
  }

  /** Get node by id */
  getNode(id) {
    return this._nodes.get(id) ?? null;
  }

  /** Get all nodes */
  getAll() {
    return Array.from(this._nodes.values());
  }

  // ── Serialization ─────────────────────────────────────────────────

  serialize() {
    const nodes = [];
    for (const node of this._nodes.values()) {
      nodes.push({ ...node });
    }
    return {
      nodes,
      designated: Array.from(this._designated),
    };
  }

  deserialize(data) {
    this._nodes = new Map();
    this._posMap = new Map();
    this._designated = new Set();
    if (data?.nodes) {
      for (const n of data.nodes) {
        this._nodes.set(n.id, n);
        this._posMap.set(`${n.x},${n.y}`, n.id);
      }
    }
    if (data?.designated) {
      for (const id of data.designated) this._designated.add(id);
    }
  }
}
