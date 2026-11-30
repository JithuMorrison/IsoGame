/**
 * Inventory — the single source of truth for all items in the settlement.
 *
 * Every item unit in the game has exactly ONE state at any time.
 * The ledger tracks all items across the entire settlement, keyed by
 * location (building id, villager id, or 'world').
 *
 * Item states:
 *   'stored'     — sitting in a storage building
 *   'carried'    — being carried by a villager
 *   'reserved'   — reserved for a construction/production task (not yet moved)
 *   'in_transit' — villager is hauling it to destination
 *   'consumed'   — just consumed this tick (removed next tick)
 *
 * @module core/Inventory
 */

const STATES = ['stored', 'carried', 'reserved', 'in_transit'];

export class Inventory {
  constructor() {
    /** @type {Map<string, Map<string, Object<string, number>>>} locationId → itemId → {state: qty} */
    this._ledger = new Map();
    /** @type {Object|null} cached settlement totals */
    this._totalsCache = null;
    this._totalsDirty = true;
  }

  // ── Mutation ───────────────────────────────────────────────────────

  /**
   * Add items to a location in a given state.
   * @param {string} locationId
   * @param {string} itemId
   * @param {number} qty
   * @param {'stored'|'carried'|'reserved'|'in_transit'} state
   */
  add(locationId, itemId, qty, state = 'stored') {
    qty = Math.floor(qty);
    if (!locationId || !itemId || qty <= 0) return;
    if (!STATES.includes(state)) state = 'stored';
    const loc = this._getLoc(locationId);
    const item = this._getItem(loc, itemId);
    if (state === 'reserved') {
      // Keep reserved qty in _reservedQty to avoid clash with the array in reserve()
      item._reservedQty = (item._reservedQty ?? 0) + qty;
    } else {
      item[state] = (item[state] ?? 0) + qty;
    }
    this._totalsDirty = true;
  }

  /**
   * Remove items. Returns actual qty removed (may be less if not enough).
   */
  remove(locationId, itemId, qty, state = 'stored') {
    qty = Math.floor(qty);
    if (!locationId || !itemId || qty <= 0) return 0;
    const loc = this._ledger.get(locationId);
    if (!loc) return 0;
    const item = loc.get(itemId);
    if (!item) return 0;
    if (state === 'reserved') {
      const have = item._reservedQty ?? 0;
      const removed = Math.min(have, qty);
      if (removed > 0) {
        item._reservedQty = have - removed;
        this._totalsDirty = true;
      }
      return removed;
    }
    const have = item[state] ?? 0;
    const removed = Math.min(have, qty);
    if (removed > 0) {
      item[state] = have - removed;
      if (item[state] === 0) delete item[state];
      // Clean up empty item entries (only if no data at all)
      const { _reservedQty, reserved: _res, ...rest } = item;
      if (Object.keys(rest).length === 0 && !(_reservedQty > 0)) loc.delete(itemId);
      this._totalsDirty = true;
    }
    return removed;
  }

  /**
   * Move items from one location/state to another atomically.
   * Returns false if source doesn't have enough.
   */
  move(fromLocation, toLocation, itemId, qty, fromState = 'stored', toState = 'stored') {
    qty = Math.floor(qty);
    if (qty <= 0) return true;
    const src = this._ledger.get(fromLocation)?.get(itemId);
    if (!src || (src[fromState] ?? 0) < qty) return false;
    this.remove(fromLocation, itemId, qty, fromState);
    this.add(toLocation, itemId, qty, toState);
    return true;
  }

  /**
   * Reserve qty items at locationId for a given purpose.
   * Moves from 'stored' to 'reserved'. Returns false if not enough stored.
   */
  reserve(locationId, itemId, qty, purpose = null) {
    qty = Math.floor(qty);
    if (qty <= 0) return true;
    const loc = this._ledger.get(locationId);
    if (!loc) return false;
    const item = loc.get(itemId);
    if (!item || (item.stored ?? 0) < qty) return false;
    if (!item.reserved) item.reserved = [];
    item.reserved.push({ qty, purpose, ts: Date.now() });
    item.stored -= qty;
    item._reservedQty = (item._reservedQty ?? 0) + qty;
    this._totalsDirty = true;
    return true;
  }

  /**
   * Release a reservation (back to 'stored').
   */
  release(locationId, itemId, qty) {
    qty = Math.floor(qty);
    if (qty <= 0) return;
    const loc = this._ledger.get(locationId);
    if (!loc) return;
    const item = loc.get(itemId);
    if (!item || !(item._reservedQty > 0)) return;
    const release = Math.min(qty, item._reservedQty);
    item._reservedQty -= release;
    item.stored = (item.stored ?? 0) + release;
    this._totalsDirty = true;
  }

  // ── Queries ────────────────────────────────────────────────────────

  /** Count of items in a specific state at a location */
  getAt(locationId, itemId, state = 'stored') {
    const item = this._ledger.get(locationId)?.get(itemId);
    if (!item) return 0;
    if (state === 'reserved') return item._reservedQty ?? 0;
    return item[state] ?? 0;
  }

  /**
   * All items at a location: { itemId: {stored, carried, reserved, in_transit} }
   */
  getAllAt(locationId) {
    const loc = this._ledger.get(locationId);
    if (!loc) return {};
    const out = {};
    for (const [itemId, item] of loc) {
      out[itemId] = {
        stored:    item.stored ?? 0,
        carried:   item.carried ?? 0,
        reserved:  item._reservedQty ?? 0,
        in_transit: item.in_transit ?? 0,
      };
    }
    return out;
  }

  /**
   * Settlement-wide totals (cached). Returns:
   * { [itemId]: { total, stored, reserved, in_transit, available } }
   * available = stored (not reserved)
   */
  getTotals() {
    if (!this._totalsDirty && this._totalsCache) return this._totalsCache;
    const totals = {};
    for (const loc of this._ledger.values()) {
      for (const [itemId, item] of loc) {
        const t = (totals[itemId] ??= { total: 0, stored: 0, reserved: 0, in_transit: 0, carried: 0, available: 0 });
        const stored   = item.stored ?? 0;
        const carried  = item.carried ?? 0;
        const reserved = item._reservedQty ?? 0;
        const transit  = item.in_transit ?? 0;
        t.stored     += stored;
        t.carried    += carried;
        t.reserved   += reserved;
        t.in_transit += transit;
        t.total      += stored + carried + reserved + transit;
        t.available  = t.stored; // stored minus reserved
      }
    }
    for (const t of Object.values(totals)) {
      t.available = Math.max(0, t.stored - t.reserved);
    }
    this._totalsCache = totals;
    this._totalsDirty = false;
    return totals;
  }

  /** Where is itemId stored? Returns [{locationId, qty}] sorted by qty desc */
  findStored(itemId) {
    const results = [];
    for (const [locationId, loc] of this._ledger) {
      const qty = loc.get(itemId)?.stored ?? 0;
      if (qty > 0) results.push({ locationId, qty });
    }
    results.sort((a, b) => b.qty - a.qty);
    return results;
  }

  // ── Internal helpers ───────────────────────────────────────────────

  _getLoc(locationId) {
    let loc = this._ledger.get(locationId);
    if (!loc) {
      loc = new Map();
      this._ledger.set(locationId, loc);
    }
    return loc;
  }

  _getItem(loc, itemId) {
    let item = loc.get(itemId);
    if (!item) {
      item = {};
      loc.set(itemId, item);
    }
    return item;
  }

  // ── Serialization ─────────────────────────────────────────────────

  serialize() {
    const out = [];
    for (const [locationId, loc] of this._ledger) {
      for (const [itemId, item] of loc) {
        out.push({
          locationId, itemId,
          stored:     item.stored ?? 0,
          carried:    item.carried ?? 0,
          in_transit: item.in_transit ?? 0,
          reservedQty: item._reservedQty ?? 0,
        });
      }
    }
    return { entries: out };
  }

  deserialize(data) {
    this._ledger = new Map();
    if (data?.entries) {
      for (const e of data.entries) {
        const loc = this._getLoc(e.locationId);
        const item = this._getItem(loc, e.itemId);
        if (e.stored)     item.stored     = e.stored;
        if (e.carried)    item.carried    = e.carried;
        if (e.in_transit) item.in_transit = e.in_transit;
        if (e.reservedQty) {
          item._reservedQty = e.reservedQty;
          item.reserved = [{ qty: e.reservedQty, purpose: 'restored', ts: 0 }];
        }
      }
    }
    this._totalsDirty = true;
  }
}
