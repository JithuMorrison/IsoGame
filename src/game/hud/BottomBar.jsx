/**
 * BottomBar — context-sensitive info: hovered tile / hint text.
 */
export default function BottomBar({ hudState, onDeselect }) {
  const { hoveredTile, hoveredTileInfo, selectedEntity, inspectTarget } = hudState;

  // Context hint based on selection state
  let contextHint = null;
  if (inspectTarget) {
    const name = hudState.inspectCharacter?.name?.first ?? 'Villager';
    contextHint = (
      <span className="hint-text">
        Inspecting <strong style={{ color: '#e8d5a3' }}>{name}</strong> · ESC to close
      </span>
    );
  } else if (selectedEntity?.type === 'villager') {
    const name = hudState.selectedCharacter?.name?.first ?? 'Villager';
    contextHint = (
      <span className="hint-text">
        <strong style={{ color: '#ffc832' }}>{name}</strong> selected ·
        Right-click tile to move · Ctrl+Click to inspect ·{' '}
        <button
          className="speed-btn"
          style={{ marginLeft: 4 }}
          onClick={onDeselect}
        >
          Deselect
        </button>
      </span>
    );
  }

  let tileContent = null;
  if (hoveredTile && hoveredTileInfo) {
    const { tileType, objects, villagerName } = hoveredTileInfo;
    const objStr = objects?.length
      ? objects.map(o => o.type).join(', ')
      : 'none';
    tileContent = (
      <>
        <span className="tile-info">
          ({hoveredTile.tx}, {hoveredTile.ty}) · {tileType}
        </span>
        {villagerName && <span style={{ color: '#ffc832' }}>👤 {villagerName}</span>}
        <span>Objects: {objStr}</span>
      </>
    );
  } else if (!contextHint) {
    tileContent = (
      <span className="hint-text">
        Click villager to select · Ctrl+Click to inspect · Right-click tile to move selected
      </span>
    );
  }

  return (
    <div className="hud-bottom">
      {tileContent}
      {contextHint}
    </div>
  );
}
