import { useState } from 'react';

const ICONS = [
  { icon: '🏗', label: 'Build' },
  { icon: '👥', label: 'People' },
  { icon: '📦', label: 'Resources' },
  { icon: '🗺', label: 'Map' },
];

/**
 * LeftPanel — collapsible icon button panel.
 */
export default function LeftPanel() {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className="hud-left">
      <div className={`left-panel${collapsed ? ' collapsed' : ''}`}>
        {ICONS.map(({ icon, label }) => (
          <button key={label} className="panel-icon-btn" title={label}>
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
