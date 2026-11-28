import { useState } from 'react';

/**
 * LeftPanel — collapsible icon button panel.
 * @param {{ onTogglePopulation?: Function, showPopulation?: boolean }} props
 */
export default function LeftPanel({ onTogglePopulation, showPopulation }) {
  const [collapsed, setCollapsed] = useState(false);

  const ICONS = [
    { icon: '🏗', label: 'Build', onClick: null },
    { icon: '👥', label: 'People', onClick: onTogglePopulation ?? null, active: showPopulation },
    { icon: '📦', label: 'Resources', onClick: null },
    { icon: '🗺', label: 'Map', onClick: null },
  ];

  return (
    <div className="hud-left">
      <div className={`left-panel${collapsed ? ' collapsed' : ''}`}>
        {ICONS.map(({ icon, label, onClick, active }) => (
          <button
            key={label}
            className={`panel-icon-btn${active ? ' active' : ''}`}
            title={label}
            onClick={onClick ?? undefined}
            style={active ? { background: 'rgba(255,200,50,0.25)', borderColor: '#ffc832' } : undefined}
          >
            {icon}
          </button>
        ))}
      </div>
      <button
        className="panel-toggle-btn"
        onClick={() => setCollapsed(c => !c)}
        title={collapsed ? 'Expand panel' : 'Collapse panel'}
      >
        {collapsed ? '▶' : '◀'}
      </button>
    </div>
  );
}
