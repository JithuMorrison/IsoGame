/**
 * ResourcePanel — floating panel showing all resources and storage buildings.
 * Opened by clicking the 📦 Resources icon in LeftPanel or a resource pill.
 *
 * @module hud/ResourcePanel
 */
import { useState, useMemo } from 'react';
import { RESOURCE_DEFS } from '../data/resources.js';
import { RESOURCE_ICONS } from './ResourceBar.jsx';

const CATEGORIES = ['wood', 'stone', 'food', 'crop'];

/**
 * @param {{
 *   resources: { [itemId]: { total: number, stored: number, available: number, reserved: number, in_transit: number } },
 *   storageBuildings: object[],
 *   onClose: Function,
 *   onLocate: Function,
 * }} props
 */
export default function ResourcePanel({ resources = {}, storageBuildings = [], onClose, onLocate }) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');

  const rows = useMemo(() => {
    const all = [
      // items currently in the ledger
      ...Object.keys(resources),
      // plus all defined items so zero-count rows appear too
      ...Object.keys(RESOURCE_DEFS),
    ];
    const unique = [...new Set(all)];

    return unique
      .map(id => {
        const def = RESOURCE_DEFS[id] ?? { id, name: id, category: 'misc' };
        const t = resources[id] ?? { total: 0, stored: 0, available: 0, reserved: 0, in_transit: 0 };
        return {
          id,
          name:     def.name ?? id,
          category: def.category ?? 'misc',
          total:    t.total ?? 0,
          stored:   t.stored ?? 0,
          avail:    t.available ?? t.stored ?? 0,
          reserved: t.reserved ?? 0,
        };
      })
      .filter(r => (categoryFilter === 'All' || r.category === categoryFilter))
      .filter(r => (search === '' || r.name.toLowerCase().includes(search.toLowerCase())))
      .sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
  }, [resources, search, categoryFilter]);

  const grouped = useMemo(() => {
    const g = new Map();
    for (const r of rows) {
      if (!g.has(r.category)) g.set(r.category, []);
      g.get(r.category).push(r);
    }
    return g;
  }, [rows]);

  const handleLocate = (itemId) => {
    // Find the building that holds most of this item — for now locate the
    // first storage building (Phase 4: buildings come from hudState).
    // The real per-item lookup requires the inventory's findStored, which
    // the parent passes via onLocate's second arg pattern. We locate the
    // building tile if the parent supports it, else ignore.
    if (onLocate) {
      // Parent handler signature: onLocate(tileX, tileY) — caller supplies
      // the building tile. For Phase 4 we call with the first building's
      // coords if available; the GameRoot wires this via a dedicated
      // handler that uses inventory.findStored.
      onLocate(itemId);
    }
  };

  return (
    <div className="resource-panel">
      <div className="res-panel-header">
        <span>📦 Resources</span>
        <button className="char-panel-close" onClick={onClose} title="Close (Esc)">×</button>
      </div>

      <div className="res-panel-controls">
        <input
          className="res-search"
          type="text"
          placeholder="Search…"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <select
          className="res-category-select"
          value={categoryFilter}
          onChange={e => setCategoryFilter(e.target.value)}
        >
          <option value="All">All</option>
          {CATEGORIES.map(c => <option key={c} value={c}>{c[0].toUpperCase() + c.slice(1)}</option>)}
        </select>
      </div>

      <div className="res-col-header">
        <span />
        <span />
        <span style={{ textAlign: 'right' }}>Total</span>
        <span style={{ textAlign: 'right' }}>Stored</span>
        <span style={{ textAlign: 'right' }}>Avail</span>
        <span style={{ textAlign: 'right' }}>Res</span>
        <span />
      </div>

      <div className="res-panel-body">
        {grouped.size === 0 && (
          <div style={{ padding: '10px 12px', color: '#555' }}>No resources match.</div>
        )}
        {[...grouped.entries()].map(([cat, list]) => (
          <div key={cat}>
            <div className="res-category-header">Category: {cat}</div>
            {list.map(r => {
              const icon = RESOURCE_ICONS[r.id] ?? '📦';
              return (
                <div key={r.id} className="res-row">
                  <span className="res-icon-cell">{icon}</span>
                  <span className="res-name">{r.name}</span>
                  <span className={`res-num${r.total === 0 ? ' zero' : ''}`}>{r.total}</span>
                  <span className={`res-num${r.stored === 0 ? ' zero' : ''}`}>{r.stored}</span>
                  <span className={`res-num avail${r.avail === 0 ? ' zero' : ''}`}>{r.avail}</span>
                  <span className={`res-num reserved${r.reserved === 0 ? ' zero' : ''}`}>{r.reserved}</span>
                  <button
                    className="res-locate-btn"
                    title={`Locate ${r.name}`}
                    onClick={() => handleLocate(r.id)}
                  >📍</button>
                </div>
              );
            })}
          </div>
        ))}
      </div>

      <div className="res-storage-section">
        <div className="res-storage-title">Storage Buildings ({storageBuildings.length})</div>
        {storageBuildings.map(b => {
          const used = b.capacity - (b._availableSpace ?? 0);
          const pct = b.capacity > 0 ? Math.round(100 * used / b.capacity) : 0;
          return (
            <div key={b.id} className="res-storage-row">
              <span>📦</span>
              <span className="res-storage-name">{b.name}</span>
              <div className="res-storage-bar-bg">
                <div className="res-storage-bar-fill" style={{ width: `${Math.min(100, pct)}%` }} />
              </div>
              <span>{used}/{b.capacity}</span>
              <span className="res-storage-cats">[{(b.acceptedCategories ?? []).join(', ')}]</span>
            </div>
          );
        })}
        {storageBuildings.length === 0 && (
          <div className="res-storage-row" style={{ color: '#555' }}>No storage buildings.</div>
        )}
      </div>
    </div>
  );
}
