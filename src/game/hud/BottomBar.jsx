/**
 * BottomBar — context-sensitive info: hovered tile / hint text.
 */
export default function BottomBar({ hudState }) {
  const { hoveredTile, hoveredTileInfo } = hudState;

  let content;
  if (hoveredTile && hoveredTileInfo) {
    const { tileType, objects } = hoveredTileInfo;
    const objStr = objects?.length
      ? objects.map(o => o.type).join(', ')
      : 'none';
    content = (
      <>
        <span className="tile-info">
          ({hoveredTile.tx}, {hoveredTile.ty}) · {tileType}
        </span>
        <span>Objects: {objStr}</span>
      </>
    );
  } else {
    content = (
      <span className="hint-text">
        Click a tile to inspect · WASD to pan · scroll to zoom
      </span>
    );
  }

  return (
    <div className="hud-bottom">
      {content}
    </div>
  );
}
