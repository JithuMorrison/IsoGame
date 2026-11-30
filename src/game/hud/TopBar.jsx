/**
 * TopBar — day/time/season display, resource bar, speed controls, seed.
 */
import ResourceBar from './ResourceBar.jsx';

/**
 * @param {{
 *   hudState: object,
 *   onSetSpeed: Function,
 *   onTogglePause: Function,
 *   resources: object,
 *   onToggleResources: Function,
 * }} props
 */
export default function TopBar({
  hudState,
  onSetSpeed,
  onTogglePause,
  resources = {},
  onToggleResources,
  onToggleEconomy,
  characterMode = false,
  onReturnToGodMode,
}) {
  const { timeStr, speed, paused, seed } = hudState;
  const weatherLabels = {
    sunny: '☀ Sunny',
    cloudy: '☁ Cloudy',
    rain: '🌧 Rain',
    storm: '⛈ Storm',
    fog: '🌫 Fog',
  };

  const speeds = [1, 2, 4];

  return (
    <div className="hud-top">
      {/* Heart pill */}
      <div className="heart-pill">
        <span className="heart">♥</span>
        <span>5</span>
      </div>

      {/* Time / day display */}
      <span className="time-display">{timeStr || 'Day 1 · Spring · 06:00 AM'}</span>
      <span className="weather-display">{weatherLabels[hudState.weather] ?? weatherLabels.sunny}</span>
      <button className="coin-pill" onClick={onToggleEconomy} title="Open economy and transaction ledger">
        🪙 {hudState.economy?.treasury ?? 0}
        {hudState.economy && hudState.economy.treasuryDelta !== 0 && hudState.tickCount - (hudState.economy.lastTreasuryTransaction?.tick ?? 0) < 40 && (
          <span className={`coin-change${hudState.economy.treasuryDelta < 0 ? ' expense' : ''}`}>
            {hudState.economy.treasuryDelta > 0 ? '+' : ''}{hudState.economy.treasuryDelta}
          </span>
        )}
      </button>

      {/* Resource bar (between time and speed controls) */}
      <ResourceBar resources={resources} onToggleResources={onToggleResources} />

      {/* Speed controls */}
      <div className="speed-controls">
        <button
          className={`speed-btn${paused ? ' active' : ''}`}
          onClick={onTogglePause}
          title="Pause (Space)"
        >⏸</button>
        {speeds.map(s => (
          <button
            key={s}
            className={`speed-btn${!paused && speed === s ? ' active' : ''}`}
            onClick={() => onSetSpeed(s)}
            title={`${s}× speed`}
          >
            {s}×
          </button>
        ))}
      </div>

      {/* Seed display */}
      <span className="seed-display">Seed: {seed ?? '—'}</span>
      {characterMode && (
        <button className="speed-btn character-mode-return" onClick={onReturnToGodMode}>
          Return to God Mode
        </button>
      )}
    </div>
  );
}
