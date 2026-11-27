import { useState } from 'react';

/**
 * RightPanel — empty container for future panels (character, building, etc.)
 */
export default function RightPanel() {
  const [collapsed, setCollapsed] = useState(true);

  return (
    <div className="hud-right">
      <button
        className="panel-toggle-btn"
        onClick={() => setCollapsed(c => !c)}
        title={collapsed ? 'Expand panel' : 'Collapse panel'}
      >
        {collapsed ? '◀' : '▶'}
      </button>
      <div className={`right-panel${collapsed ? ' collapsed' : ''}`}>
        <div className="right-panel-empty">
          No panel selected
        </div>
      </div>
    </div>
  );
}
