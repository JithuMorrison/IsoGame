/**
 * TopBar — day/time/season display, speed controls, seed.
 */
export default function TopBar({ hudState, onSetSpeed, onTogglePause }) {
  const { timeStr, speed, paused, seed } = hudState;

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
    </div>
  );
}
