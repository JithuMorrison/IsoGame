/**
 * Priority-queue event scheduler keyed on fireAtTick.
 * Uses a min-heap for O(log n) insert/remove.
 * @module core/EventScheduler
 */

/** @typedef {{ id: string, fireAtTick: number, callback: Function, data: any }} GameEvent */

export class EventScheduler {
  constructor() {
    /** @type {GameEvent[]} min-heap ordered by fireAtTick */
    this._heap = [];
    /** @type {Map<string, GameEvent>} fast lookup by id */
    this._map  = new Map();
  }

  // ── Heap helpers ──────────────────────────────────────────────────────

  _swap(i, j) {
    [this._heap[i], this._heap[j]] = [this._heap[j], this._heap[i]];
  }
  _siftUp(i) {
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (this._heap[parent].fireAtTick <= this._heap[i].fireAtTick) break;
      this._swap(i, parent);
      i = parent;
    }
  }
  _siftDown(i) {
    const n = this._heap.length;
    while (true) {
      let smallest = i;
      const l = 2 * i + 1, r = 2 * i + 2;
      if (l < n && this._heap[l].fireAtTick < this._heap[smallest].fireAtTick) smallest = l;
      if (r < n && this._heap[r].fireAtTick < this._heap[smallest].fireAtTick) smallest = r;
      if (smallest === i) break;
      this._swap(i, smallest);
      i = smallest;
    }
  }

  // ── Public API ─────────────────────────────────────────────────────────

  /**
   * Schedule an event.
   * @param {string} id Unique identifier (overwrites existing with same id)
   * @param {number} fireAtTick
   * @param {Function} callback fn(data, currentTick) called when fired
   * @param {any} [data] arbitrary payload
   */
  schedule(id, fireAtTick, callback, data = null) {
    if (this._map.has(id)) this.cancel(id);
    const ev = { id, fireAtTick, callback, data };
    this._heap.push(ev);
    this._map.set(id, ev);
    this._siftUp(this._heap.length - 1);
  }

  /**
   * Cancel a scheduled event by id. No-op if not found.
   * @param {string} id
   */
  cancel(id) {
    if (!this._map.has(id)) return;
    const ev = this._map.get(id);
    // mark as cancelled; lazily remove from heap during tick()
    ev._cancelled = true;
    this._map.delete(id);
  }

  /**
   * Reschedule an event to a new tick (cancel + re-schedule preserving callback/data).
   * @param {string} id
   * @param {number} newTick
   */
  reschedule(id, newTick) {
    const ev = this._map.get(id);
    if (!ev) return;
    const { callback, data } = ev;
    this.cancel(id);
    this.schedule(id, newTick, callback, data);
  }

  /**
   * Fire all events whose fireAtTick ≤ currentTick.
   * @param {number} currentTick
   */
  tick(currentTick) {
    while (this._heap.length > 0 && this._heap[0].fireAtTick <= currentTick) {
      const ev = this._heap[0];
      // remove from heap
      const last = this._heap.pop();
      if (this._heap.length > 0) {
        this._heap[0] = last;
        this._siftDown(0);
      }
      if (ev._cancelled) continue;
      this._map.delete(ev.id);
      try {
        ev.callback(ev.data, currentTick);
      } catch (e) {
        console.error('[EventScheduler] error in event', ev.id, e);
      }
    }
  }

  get size() { return this._map.size; }

  // ── Serialization ──────────────────────────────────────────────────────

  /**
   * NOTE: callbacks cannot be serialized — only tick + data are saved.
   * On load callers must re-register their callbacks.
   */
  serialize() {
    return this._heap
      .filter(ev => !ev._cancelled)
      .map(ev => ({ id: ev.id, fireAtTick: ev.fireAtTick, data: ev.data }));
  }

  deserialize(entries, callbackMap = {}) {
    this._heap = [];
    this._map  = new Map();
    for (const entry of entries) {
      const cb = callbackMap[entry.id] ?? (() => {});
      this.schedule(entry.id, entry.fireAtTick, cb, entry.data);
    }
  }
}
