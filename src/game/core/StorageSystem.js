/**
 * StorageSystem — routes items into storage buildings, tracks capacity.
 *
 * Overflow routing order: granary → general_storage → household_storage.
 * When all are full, items go to a "pending_storage" queue and trigger
 * a "Storage full: items waiting" notification.
 *
 * @module core/StorageSystem
 */

const ROUTING_ORDER = ['granary', 'general_storage', 'household_storage'];

export class StorageSystem {
  /**
   * @param {import('./Inventory.js').Inventory} inventory
   */
  constructor(inventory) {
    this._inventory = inventory;
    /** @type {Map<string, object>} buildingId → StorageBuilding */
    this._buildings = new Map();
    /** Items waiting for storage space: [{itemId, qty, category, ts}] */
    this.pending_storage = [];
    this._storageFullNotified = false;
  }

  /**
   * Register a storage building.
   * @param {string} id  unique building id
   * @param {object} def  { capacity, acceptedCategories, priority, storageType?, x?, y?, name? }
   */
  registerBuilding(id, def) {
    if (!id) return;
    this._buildings.set(id, {
      id,
      capacity:      def.capacity ?? 100,
      acceptedCategories: def.acceptedCategories ?? ['wood', 'stone', 'food', 'crop', 'misc'],
      storageType:   def.storageType ?? 'general_storage',
      priority:      def.priority ?? 3,
      x:             def.x ?? 0,
      y:             def.y ?? 0,
      name:          def.name ?? `Storage ${id}`,
    });
  }

  removeBuilding(id) {
    this._buildings.delete(id);
  }

  /**
   * Store items. Finds best available building (by priority, then space).
   * Returns { stored: qty, overflow: qty, reason: string|null }
   */
  storeItems(itemId, qty, category = 'misc') {
    qty = Math.floor(qty);
    if (qty <= 0) return { stored: 0, overflow: 0, reason: null };
    let remaining = qty;
    const ordered = this._orderedBuildingsFor(category);
    for (const b of ordered) {
      const space = this.getAvailableSpace(b.id);
      const put = Math.min(space, remaining);
      if (put > 0) {
        this._inventory.add(b.id, itemId, put, 'stored');
        remaining -= put;
        if (remaining <= 0) break;
      }
    }
    if (remaining > 0) {
      this._pushPending(itemId, remaining, category);
      return {
        stored: qty - remaining,
        overflow: remaining,
        reason: `No storage with capacity for ${category}`,
      };
    }
    return { stored: qty, overflow: 0, reason: null };
  }

  /**
   * Check if qty of itemId can be stored. Returns { canStore: bool, reason: string }
   */
  canStore(itemId, qty, category = 'misc') {
    const ordered = this._orderedBuildingsFor(category);
    let space = 0;
    for (const b of ordered) space += this.getAvailableSpace(b.id);
    if (space >= qty) return { canStore: true, reason: '' };
    return { canStore: false, reason: `No storage with capacity for ${category}` };
  }

  /**
   * Get available space in a specific building.
   */
  getAvailableSpace(buildingId) {
    const b = this._buildings.get(buildingId);
    if (!b) return 0;
    const used = this._getUsedCapacity(buildingId);
    return Math.max(0, b.capacity - used);
  }

  /**
   * Get total stored qty of itemId across all buildings.
   */
  getTotalStored(itemId) {
    let total = 0;
    for (const b of this._buildings.keys()) {
      total += this._inventory.getAt(b, itemId, 'stored');
    }
    return total;
  }

  getBuildings() {
    return Array.from(this._buildings.values());
  }

  getBuilding(id) {
    return this._buildings.get(id) ?? null;
  }

  // ── Internal ───────────────────────────────────────────────────────

  _getUsedCapacity(buildingId) {
    const items = this._inventory.getAllAt(buildingId);
    let used = 0;
    for (const t of Object.values(items)) {
      used += t.stored + t.carried + t.reserved + t.in_transit;
    }
    return used;
  }

  /**
   * Buildings sorted by routing order (storageType), then priority
   * (lower = higher priority), then available space desc. Only buildings
   * that accept the category are returned.
   */
  _orderedBuildingsFor(category) {
    const list = this.getBuildings().filter(b =>
      b.acceptedCategories.includes(category) || b.acceptedCategories.includes('all')
    );
    const typeRank = (t) => {
      const i = ROUTING_ORDER.indexOf(t);
      return i === -1 ? ROUTING_ORDER.length : i;
    };
    list.sort((a, b) => {
      const tr = typeRank(a.storageType) - typeRank(b.storageType);
      if (tr !== 0) return tr;
      const pr = a.priority - b.priority;
      if (pr !== 0) return pr;
      return this.getAvailableSpace(b.id) - this.getAvailableSpace(a.id);
    });
    return list;
  }

  _pushPending(itemId, qty, category) {
    this.pending_storage.push({ itemId, qty, category, ts: Date.now() });
    if (!this._storageFullNotified) {
      this._storageFullNotified = true;
      // Notification fired by GameRoot if notifications system is available;
      // StorageSystem itself doesn't own a notification ref, so we expose
      // a dedup-ready message.
      this.storageFullMessage = 'Storage full: items waiting';
    }
  }

  /**
   * Called by GameRoot after storeItems to flush the pending queue and
   * fire the deduped notification. Returns the notification or null.
   */
  checkPendingNotification(notifications) {
    if (!notifications) return;
    if (this.pending_storage.length > 0 && this._storageFullNotified) {
      notifications.push('Storage full: items waiting', 'warning', { dedupKey: 'storage_full' });
      this._storageFullNotified = false;
    }
  }

  // ── Serialization ─────────────────────────────────────────────────

  serialize() {
    return {
      buildings: this.getBuildings(),
      pending:   this.pending_storage,
    };
  }

  deserialize(data) {
    this._buildings = new Map();
    this.pending_storage = [];
    if (data?.buildings) {
      for (const b of data.buildings) {
        this._buildings.set(b.id, b);
      }
    }
    if (data?.pending) this.pending_storage = data.pending;
  }
}
