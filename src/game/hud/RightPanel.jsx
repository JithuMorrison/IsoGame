import { useState } from 'react';
import ProphecyPanel from './ProphecyPanel.jsx';

export default function RightPanel(props) {
  const [collapsed, setCollapsed] = useState(false);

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
        <ProphecyPanel {...props} />
      </div>
    </div>
  );
}
