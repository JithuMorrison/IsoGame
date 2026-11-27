/**
 * DebugOverlay — toggled with backtick (~) key.
 * Shows FPS, tick count, camera info, etc.
 */
export default function DebugOverlay({ hudState }) {
  const {
    fps, tickCount, visibleTiles,
    cameraX, cameraY, cameraZoom,
    hoveredTile, speed, paused,
  } = hudState;

  return (
    <div className="debug-overlay">
      <div>FPS: {fps ?? 0}</div>
      <div>Tick: {tickCount ?? 0}</div>
      <div>Visible: {visibleTiles ?? 0} tiles</div>
      <div>Cam: ({Math.round(cameraX ?? 0)}, {Math.round(cameraY ?? 0)}) z{(cameraZoom ?? 1).toFixed(2)}</div>
      <div>
        Hover:{' '}
        {hoveredTile
          ? `(${hoveredTile.tx}, ${hoveredTile.ty})`
          : 'none'}
      </div>
      <div>Speed: {paused ? 'paused' : `${speed}×`}</div>
    </div>
  );
}
