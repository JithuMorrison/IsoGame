import TopBar            from './TopBar.jsx';
import DebugOverlay      from './DebugOverlay.jsx';
import LeftPanel         from './LeftPanel.jsx';
import RightPanel        from './RightPanel.jsx';
import BottomBar         from './BottomBar.jsx';
import CharacterPanel    from './CharacterPanel.jsx';
import NotificationFeed  from './NotificationFeed.jsx';
import PopulationPanel   from './PopulationPanel.jsx';

/**
 * HUD — full overlay over the canvas.
 *
 * @param {{
 *   hudState: object,
 *   showDebug: boolean,
 *   onSetSpeed: Function,
 *   onTogglePause: Function,
 *   onLocate: Function,
 *   onDismissAlert: Function,
 *   onClosePanel: Function,
 *   onDeselect: Function,
 *   onTogglePopulation: Function,
 *   onFocusVillager: Function,
 *   allVillagers: object[],
 * }} props
 */
export default function HUD({
  hudState,
  showDebug,
  onSetSpeed,
  onTogglePause,
  onLocate,
  onDismissAlert,
  onClosePanel,
  onDeselect,
  onTogglePopulation,
  onFocusVillager,
  allVillagers = [],
}) {
  const inspectChar = hudState.inspectTarget
    ? allVillagers.find(v => v.id === hudState.inspectTarget) ?? null
    : null;

  return (
    <div className="hud">
      <TopBar hudState={hudState} onSetSpeed={onSetSpeed} onTogglePause={onTogglePause} />
      {showDebug && <DebugOverlay hudState={hudState} />}
      <LeftPanel
        onTogglePopulation={onTogglePopulation}
        showPopulation={hudState.showPopulationPanel}
      />
      <RightPanel />

      {/* Character inspection panel (overlaps right panel) */}
      <CharacterPanel character={inspectChar} onClose={onClosePanel} />

      {/* Notification feed (top-right, left of char panel) */}
      <NotificationFeed
        alerts={hudState.alerts ?? []}
        onDismiss={onDismissAlert}
        onLocate={onLocate}
      />

      {/* Population panel (floating, left side) */}
      {hudState.showPopulationPanel && (
        <PopulationPanel
          villagers={allVillagers}
          onFocus={onFocusVillager}
          onClose={onTogglePopulation}
        />
      )}

      <BottomBar
        hudState={hudState}
        onDeselect={onDeselect}
      />
    </div>
  );
}
