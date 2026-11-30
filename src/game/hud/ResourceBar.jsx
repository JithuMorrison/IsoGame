/**
 * ResourceBar — compact resource pills displayed in the TopBar.
 * Shows up to 6 pinned resources (icon + count).
 *
 * @module hud/ResourceBar
 */

export const RESOURCE_ICONS = {
  log:      '🪵',
  stone:    '🪨',
  berry:    '🫐',
  fish:     '🐟',
  wheat:    '🌾',
  iron_ore: '⛰️',
  clay:     '🏺',
};

const PINNED = ['log', 'stone', 'berry', 'fish', 'wheat'];

/**
 * @param {{
 *   resources: { [itemId]: { total: number, stored: number, available: number } },
 *   onToggleResources: Function,
 * }} props
 */
export default function ResourceBar({ resources = {}, onToggleResources }) {
  return (
    <div className="resource-bar">
      {PINNED.map(itemId => {
        const r = resources[itemId];
        const total = r?.total ?? 0;
        const available = r?.available ?? 0;
        const stored = r?.stored ?? 0;
        const count = total;
        const isZero = count === 0;
        const isLow = total > 0 && available < total * 0.2;
        const icon = RESOURCE_ICONS[itemId] ?? '📦';
        const cls = [
          'resource-pill',
          isZero ? 'zero' : '',
          isLow && !isZero ? 'low' : '',
        ].filter(Boolean).join(' ');
        return (
          <button
            key={itemId}
            className={cls}
            onClick={onToggleResources}
            title={`${itemId}: ${total} total, ${stored} stored, ${available} available`}
          >
            <span className="res-icon">{icon}</span>
            <span className="res-count">{count}</span>
          </button>
        );
      })}
    </div>
  );
}
