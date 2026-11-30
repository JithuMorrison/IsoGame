import { useMemo, useState } from 'react';
import { JOB_DEFS } from '../data/jobs.js';
import { RESOURCE_DEFS } from '../data/resources.js';
import { SKILL_DEFS } from '../data/characters.js';

const TABS = ['Treasury', 'Neighbours', 'Arrivals', 'Caravan'];

export default function EconomyPanel({
  economy,
  neighbors = [],
  recruitments = [],
  arrivals = [],
  caravan,
  inventory = {},
  onClose,
  onSetWage,
  onSetFoodPrice,
  onSetRations,
  onRecruit,
  onGetRecruitmentQuote,
  onArrivalAction,
  onTrade,
}) {
  const [tab, setTab] = useState('Treasury');
  const [settlementId, setSettlementId] = useState(neighbors[0]?.id ?? '');
  const [jobId, setJobId] = useState('');
  const [skillId, setSkillId] = useState(Object.keys(SKILL_DEFS)[0]);
  const [minSkill, setMinSkill] = useState(0);
  const [minStrength, setMinStrength] = useState(8);
  const [budget, setBudget] = useState(100);
  const [quantities, setQuantities] = useState({});

  const requirements = useMemo(() => ({
    jobId: jobId || null,
    minAttributes: { strength: Number(minStrength) },
    skillId: Number(minSkill) > 0 ? skillId : null,
    minSkill: Number(minSkill),
  }), [jobId, minStrength, skillId, minSkill]);
  const quote = onGetRecruitmentQuote?.(settlementId, requirements, Number(budget));

  const setQuantity = (itemId, value) => {
    setQuantities(current => ({ ...current, [itemId]: Math.max(1, Math.min(99, Number(value) || 1)) }));
  };

  return (
    <div className="economy-panel">
      <div className="economy-panel-header">
        <span>💰 Settlement &amp; Trade</span>
        <button className="char-panel-close" onClick={onClose} title="Close">×</button>
      </div>
      <div className="economy-tabs">
        {TABS.map(item => (
          <button key={item} className={`economy-tab${tab === item ? ' active' : ''}`} onClick={() => setTab(item)}>
            {item}
          </button>
        ))}
      </div>

      {tab === 'Treasury' && (
        <div className="economy-content">
          <div className="economy-balance-grid">
            <div><small>Settlement treasury</small><strong>🪙 {economy?.treasury ?? 0}</strong></div>
            <div><small>Welfare reserve</small><strong>🛟 {economy?.welfareFund ?? 0}</strong></div>
          </div>
          <div className="economy-summary">
            <span>Recent income <b>+{economy?.income ?? 0}</b></span>
            <span>Recent expense <b>−{economy?.expenses ?? 0}</b></span>
          </div>
          <label className="economy-setting">
            Daily wage
            <input type="number" min="0" max="100" value={economy?.wagePerDay ?? 0}
              onChange={event => onSetWage?.(Number(event.target.value))} />
            <span>coins / worker</span>
          </label>
          <label className="economy-setting">
            Free ration allowance
            <input type="number" min="0" max="10" value={economy?.minimumFreeRationsPerDay ?? 0}
              onChange={event => onSetRations?.(Number(event.target.value))} />
            <span>per villager / day</span>
          </label>
          <div className="economy-section-title">Food prices (coins per ration)</div>
          {Object.entries(economy?.foodPrices ?? {}).map(([itemId, price]) => (
            <label className="economy-setting" key={itemId}>
              {RESOURCE_DEFS[itemId]?.name ?? itemId}
              <input type="number" min="0" max="100" value={price}
                onChange={event => onSetFoodPrice?.(itemId, Number(event.target.value))} />
            </label>
          ))}
          <div className="economy-section-title">Transaction ledger</div>
          <div className="economy-ledger">
            {(economy?.ledger ?? []).slice(0, 40).map(entry => (
              <div className="economy-ledger-row" key={entry.id}>
                <span className="economy-ledger-amount">{entry.destination === 'treasury' ? '+' : entry.source === 'treasury' ? '−' : '↔'}{entry.amount}</span>
                <span><b>{entry.reason}</b><small>{entry.source} → {entry.destination} · {entry.time}</small></span>
              </div>
            ))}
            {!economy?.ledger?.length && <div className="economy-empty">No transactions recorded.</div>}
          </div>
        </div>
      )}

      {tab === 'Neighbours' && (
        <div className="economy-content">
          <p className="economy-hint">Nearby settlements update their stocks and treasuries each game day.</p>
          {neighbors.map(neighbor => (
            <div className="neighbor-card" key={neighbor.id}>
              <div className="neighbor-title"><strong>{neighbor.name}</strong><span>{neighbor.direction}</span></div>
              <div className="neighbor-facts">{neighbor.population} people · {neighbor.specialty} · relationship {neighbor.relationship}</div>
              <div className="neighbor-facts">Treasury 🪙 {neighbor.treasury} · stock {Object.entries(neighbor.stock).map(([id, count]) => `${RESOURCE_DEFS[id]?.name ?? id} ${count}`).join(' · ')}</div>
            </div>
          ))}
          <div className="economy-section-title">Recruit a villager</div>
          <label className="economy-setting">Settlement
            <select value={settlementId} onChange={event => setSettlementId(event.target.value)}>
              {neighbors.map(neighbor => <option key={neighbor.id} value={neighbor.id}>{neighbor.name}</option>)}
            </select>
          </label>
          <div className="economy-form-grid">
            <label>Minimum Strength<input type="number" min="1" max="20" value={minStrength} onChange={event => setMinStrength(Number(event.target.value))} /></label>
            <label>Profession<select value={jobId} onChange={event => setJobId(event.target.value)}>
              <option value="">Any</option>
              {Object.values(JOB_DEFS).map(job => <option key={job.id} value={job.id}>{job.name}</option>)}
            </select></label>
            <label>Skill<select value={skillId} onChange={event => setSkillId(event.target.value)}>
              {Object.entries(SKILL_DEFS).map(([id, skill]) => <option key={id} value={id}>{skill.name}</option>)}
            </select></label>
            <label>Min. skill<input type="number" min="0" max="100" value={minSkill} onChange={event => setMinSkill(Number(event.target.value))} /></label>
            <label>Budget (coins)<input type="number" min="0" value={budget} onChange={event => setBudget(Number(event.target.value))} /></label>
          </div>
          {quote && <div className="recruitment-quote">
            <span>Cost <b>{quote.fee} coins</b></span>
            <span>Wait <b>{Math.ceil(quote.waitTicks / 20)} sec</b></span>
            <span>Odds <b>{quote.likelihood ?? '—'}</b></span>
            {quote.reason && <small>{quote.reason}</small>}
          </div>}
          <button className="economy-action-btn" disabled={!quote?.canRequest}
            onClick={() => onRecruit?.(settlementId, requirements, Number(budget))}>
            Request recruitment
          </button>
          {recruitments.length > 0 && (
            <>
              <div className="economy-section-title">Recruitment requests</div>
              {recruitments.map(recruitment => (
                <div className="neighbor-card" key={recruitment.id}>
                  <div className="neighbor-title"><strong>{recruitment.name}</strong><span>{recruitment.status}</span></div>
                  <div className="neighbor-facts">
                    From {recruitment.settlement} · {recruitment.fee} coins · {Math.round(recruitment.chance * 100)}% chance
                    {recruitment.status === 'pending' ? ` · ${Math.ceil(recruitment.remainingTicks / 20)} sec remaining` : ''}
                    {recruitment.jobId ? ` · ${JOB_DEFS[recruitment.jobId]?.name ?? recruitment.jobId}` : ''}
                  </div>
                </div>
              ))}
            </>
          )}
        </div>
      )}

      {tab === 'Arrivals' && (
        <div className="economy-content">
          <p className="economy-hint">Visitors walk from the map edge and wait for a housing and food decision.</p>
          {arrivals.map(arrival => (
            <div className="arrival-card" key={arrival.id}>
              <div className="neighbor-title"><strong>{arrival.name}</strong><span>{arrival.kind} · {arrival.status}</span></div>
              <div className="neighbor-facts">From {arrival.source} · {arrival.reason}</div>
              {arrival.status === 'arrived' && (
                <div className="economy-actions">
                  <button className="economy-action-btn" disabled={!arrival.canAccept}
                    title={arrival.acceptReason} onClick={() => onArrivalAction?.(arrival.id, 'accept')}>
                    Accept{arrival.acceptReason ? ` — ${arrival.acceptReason}` : ''}
                  </button>
                  <button className="economy-secondary-btn" onClick={() => onArrivalAction?.(arrival.id, 'reject')}>Reject</button>
                </div>
              )}
            </div>
          ))}
          {!arrivals.length && <div className="economy-empty">No visitors yet. The first arrival event occurs on Day 3.</div>}
        </div>
      )}

      {tab === 'Caravan' && (
        <div className="economy-content">
          {!caravan ? <div className="economy-empty">No caravan in town. The first merchant arrives on Day 2.</div> : (
            <>
              <div className="neighbor-card">
                <div className="neighbor-title"><strong>{caravan.name}</strong><span>From {caravan.source}</span></div>
                <div className="neighbor-facts">Caravan purse: 🪙 {caravan.treasury}</div>
              </div>
              <div className="trade-table">
                {Object.keys(caravan.stock).map(itemId => {
                  const quote = caravan.prices[itemId];
                  const count = inventory[itemId]?.stored ?? inventory[itemId]?.total ?? 0;
                  const quantity = quantities[itemId] ?? 1;
                  return <div className="trade-row" key={itemId}>
                    <span>{RESOURCE_DEFS[itemId]?.name ?? itemId}<small>Stock {caravan.stock[itemId]} · Demand {caravan.demand[itemId]} · Buy {quote.buy} / Sell {quote.sell}</small></span>
                    <span className="trade-available">You: {count}</span>
                    <input type="number" min="1" max="99" value={quantity} onChange={event => setQuantity(itemId, event.target.value)} />
                    <button onClick={() => onTrade?.('buy', itemId, quantity)}>Buy</button>
                    <button onClick={() => onTrade?.('sell', itemId, quantity)}>Sell</button>
                  </div>;
                })}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
