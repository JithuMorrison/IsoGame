import TopBar       from './TopBar.jsx';
import DebugOverlay from './DebugOverlay.jsx';
import LeftPanel    from './LeftPanel.jsx';
import RightPanel   from './RightPanel.jsx';
import BottomBar    from './BottomBar.jsx';

/**
 * HUD — full overlay over the canvas.
 * Most elements are pointer-events: none; interactive buttons opt back in.
 *
 * @param {{ hudState: object, showDebug: boolean, onSetSpeed: Function, onTogglePause: Function }} props
 */
export default function HUD({ hudState, showDebug, onSetSpeed, onTogglePause }) {
  return (
    <div className="hud">
      <TopBar hudState={hudState} onSetSpeed={onSetSpeed} onTogglePause={onTogglePause} />
      {showDebug && <DebugOverlay hudState={hudState} />}
      <LeftPanel />
      <RightPanel />
      <BottomBar hudState={hudState} />
    </div>
  );
}
