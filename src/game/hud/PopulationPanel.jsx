/**
 * PopulationPanel — sortable list of all villagers.
 */
import { useState, useMemo } from 'react';

function MiniBar({ value, color }) {
  return (
    <div className="pop-mini-bar" style={{ width: 25 }}>
      <div className="pop-mini-fill" style={{ width: `${value}%`, background: color }} />
    </div>
  );
}

function needColor(v) {
  return v > 60 ? '#4a9e4a' : v > 30 ? '#9e9a2a' : '#9e2a2a';
}

/**
 * @param {{ villagers: object[], onFocus: Function, onClose: Function }} props
 */
export default function PopulationPanel({ villagers, onFocus, onClose }) {
  const [sortKey, setSortKey] = useState('name');
  const [idleOnly, setIdleOnly] = useState(false);

  const sorted = useMemo(() => {
    let list = villagers;
    if (idleOnly) list = list.filter(v => !v.task || v.task === 'wandering');
    switch (sortKey) {
      case 'name':
        return [...list].sort((a, b) =>
          `${a.name.first} ${a.name.last}`.localeCompare(`${b.name.first} ${b.name.last}`)
        );
      case 'job':
        return [...list].sort((a, b) =>
          (a.job ?? 'z').localeCompare(b.job ?? 'z')
        );
      case 'hunger':
        return [...list].sort((a, b) => a.needs.hunger - b.needs.hunger);
      case 'morale':
        return [...list].sort((a, b) => a.needs.morale - b.needs.morale);
      default:
        return list;
    }
  }, [villagers, sortKey, idleOnly]);

  const SORTS = [
    { key: 'name',   label: 'Name' },
    { key: 'job',    label: 'Job' },
    { key: 'hunger', label: 'Hunger ↑' },
    { key: 'morale', label: 'Morale ↑' },
  ];

  return (
    <div className="population-panel">
      <div className="pop-panel-header">
        <span>👥 Population ({villagers.length})</span>
        <button className="char-panel-close" onClick={onClose}>×</button>
      </div>

      <div className="pop-panel-controls">
        {SORTS.map(s => (
          <button
            key={s.key}
            className={`pop-sort-btn${sortKey === s.key ? ' active' : ''}`}
            onClick={() => setSortKey(s.key)}
          >
            {s.label}
          </button>
        ))}
        <label className="idle-filter">
          <input
            type="checkbox"
            checked={idleOnly}
            onChange={e => setIdleOnly(e.target.checked)}
          />
          Idle only
        </label>
      </div>

      {/* Header row */}
      <div className="pop-row" style={{ color: '#666', fontSize: 10, borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
        <span>Name</span>
        <span>Job</span>
        <span>Status</span>
        <span>Hunger</span>
        <span>Energy</span>
        <span>Morale</span>
        <span></span>
      </div>

      <div className="pop-table">
        {sorted.map(v => {
          const status = v.task
            ? v.task.charAt(0).toUpperCase() + v.task.slice(1)
            : 'Idle';
          return (
            <div key={v.id} className={`pop-row${v.selected ? ' selected-row' : ''}`}>
              <span className="pop-col-name">{v.name.first} {v.name.last}</span>
              <span className="pop-col-status">{v.job ?? '—'}</span>
              <span className="pop-col-status">{status}</span>
              <MiniBar value={v.needs.hunger} color={needColor(v.needs.hunger)} />
              <MiniBar value={v.needs.energy} color={needColor(v.needs.energy)} />
              <MiniBar value={v.needs.morale} color={needColor(v.needs.morale)} />
              <button
                className="pop-focus-btn"
                onClick={() => onFocus?.(v)}
                title="Focus camera on villager"
              >
                📍
              </button>
            </div>
          );
        })}
        {sorted.length === 0 && (
          <div style={{ padding: '12px', color: '#555', textAlign: 'center' }}>
            No villagers
          </div>
        )}
      </div>
    </div>
  );
}
