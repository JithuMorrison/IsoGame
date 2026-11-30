const POWER_LABELS = {
  blessing: 'Blessing',
  healing: 'Healing',
  rain: 'Rain',
  sunshine: 'Sunshine',
};

export default function DivinePanel({ energy = 0, powers = [], onUsePower }) {
  return (
    <div className="divine-panel">
      <div className="divine-panel-title">Divine energy · {Math.floor(energy)} ✨</div>
      {powers.map(power => (
        <button
          key={power.id}
          className="divine-power-btn"
          disabled={!power.available}
          title={power.reason || `${POWER_LABELS[power.id]} · ${power.cost} energy`}
          onClick={() => onUsePower?.(power.id)}
        >
          {POWER_LABELS[power.id]} · {power.cost}
          {power.remainingTicks > 0 ? ` · ${power.remainingTicks}t` : ''}
        </button>
      ))}
    </div>
  );
}
