import { useEffect, useMemo, useRef, useState } from 'react';
import { drawVillager } from '../renderer/SpriteDrawer.js';

function RecipientPortrait({ villager }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#1a1a2e';
    ctx.fillRect(0, 0, 32, 32);
    ctx.save();
    ctx.translate(0, 2);
    drawVillager(ctx, 0, 5, 0.72, {
      ...villager.appearance,
      facing: 'south',
      walkPhase: 0,
      selected: false,
      name: '',
      statusIcons: [],
    });
    ctx.restore();
  }, [villager]);

  return <canvas ref={canvasRef} width={32} height={32} className="prophecy-portrait" />;
}

function pointLabel(point) {
  return point ? `(${point.x}, ${point.y})` : 'Not selected';
}

export default function ProphecyPanel({
  system,
  recipients = [],
  villagers = [],
  orders = [],
  parameters = {},
  pickMode = null,
  workplaces = [],
  storageBuildings = [],
  onRemoveRecipient,
  onParameterChange,
  onDraftChange,
  onStartMapPick,
  onSend,
  onOrderAction,
  onLocate,
}) {
  const [draft, setDraft] = useState('');
  const [activeSuggestion, setActiveSuggestion] = useState(0);
  const [sendMode, setSendMode] = useState('eligible');
  const [historyFilter, setHistoryFilter] = useState('all');
  const [historyVillager, setHistoryVillager] = useState('all');
  const [replacing, setReplacing] = useState(null);
  const inputRef = useRef(null);

  const suggestions = useMemo(
    () => system?.getSuggestions(draft) ?? [],
    [system, draft],
  );
  const validation = system?.validate(
    draft,
    recipients.map(villager => villager.id),
    parameters,
    villagers,
    sendMode,
  ) ?? { validCommand: false, parametersComplete: false, canSend: false, reason: 'Command system unavailable', recipients: [] };
  const command = validation.command;
  const isPartialMatch = Boolean(draft && !validation.validCommand && suggestions.length);

  function chooseSuggestion(suggestion) {
    setDraft(suggestion.text);
    setActiveSuggestion(0);
    setReplacing(null);
    onDraftChange?.(suggestion.text, {});
    inputRef.current?.focus();
  }

  function send() {
    if (!validation.canSend) return;
    const result = onSend?.(draft, sendMode, replacing);
    if (result?.success) {
      setDraft('');
      setReplacing(null);
      setActiveSuggestion(0);
      onDraftChange?.('', {});
    }
  }

  function handleInputKeyDown(event) {
    if (event.key === 'ArrowDown' && suggestions.length) {
      event.preventDefault();
      setActiveSuggestion(index => (index + 1) % suggestions.length);
    } else if (event.key === 'ArrowUp' && suggestions.length) {
      event.preventDefault();
      setActiveSuggestion(index => (index - 1 + suggestions.length) % suggestions.length);
    } else if (event.key === 'Tab' && suggestions.length) {
      event.preventDefault();
      chooseSuggestion(suggestions[activeSuggestion] ?? suggestions[0]);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (validation.canSend) send();
      else if (suggestions.length === 1) chooseSuggestion(suggestions[0]);
    }
  }

  function beginReplace(order, recipientState) {
    setDraft(order.command.text);
    setReplacing({ orderId: order.id, villagerId: recipientState.villagerId });
    onDraftChange?.(order.command.text, order.parameters);
    inputRef.current?.focus();
  }

  function startPick(field) {
    onStartMapPick?.(field, command);
  }

  const visibleOrders = orders.filter(order => {
    if (historyFilter === 'active' && ['Completed', 'Failed', 'Cancelled', 'Skipped'].includes(order.status)) return false;
    if (historyFilter === 'completed' && order.status !== 'Completed') return false;
    if (historyFilter === 'failed' && !['Failed', 'Cancelled'].includes(order.status)) return false;
    if (historyVillager !== 'all' && !order.recipients.some(entry => entry.villagerId === historyVillager)) return false;
    return true;
  });

  function parameterControls() {
    if (!command) return null;
    const controls = [];
    if (command.action === 'build') {
      controls.push(
        <button key="buildLocation" className="prophecy-pick-btn" onClick={() => startPick('buildLocation')}>
          Pick build location · {pointLabel(parameters.buildLocation)}
        </button>,
      );
    }
    if (command.action === 'work' && command.nodeType) {
      controls.push(
        <button key="targetNode" className="prophecy-pick-btn" onClick={() => startPick('targetNode')}>
          Optional: pick {command.nodeType.replaceAll('_', ' ')} · {parameters.targetNodeId ?? 'nearest available'}
        </button>,
      );
    }
    if (command.action === 'work') {
      controls.push(
        <label key="quantity" className="prophecy-param-row">
          Amount
          <input
            type="number"
            min="1"
            max="100"
            step="1"
            value={parameters.quantity ?? command.quantity ?? 1}
            onChange={event => onParameterChange?.('quantity', Number(event.target.value))}
          />
        </label>,
      );
    }
    if (command.action === 'transport') {
      const sourceName = storageBuildings.find(building => building.id === parameters.sourceId)?.name ?? 'Not selected';
      const destinationName = storageBuildings.find(building => building.id === parameters.destinationId)?.name ?? 'Not selected';
      controls.push(
        <button key="sourceId" className="prophecy-pick-btn" onClick={() => startPick('sourceId')}>
          Pick source on map · {sourceName}
        </button>,
        <button key="destinationId" className="prophecy-pick-btn" onClick={() => startPick('destinationId')}>
          Pick destination on map · {destinationName}
        </button>,
      );
    }
    if (command.action === 'craft') {
      const matching = workplaces.filter(building => building.buildingId === command.workstationId);
      controls.push(
        <label key="workstationId" className="prophecy-param-row">
          Workstation
          <select
            value={parameters.workstationId ?? ''}
            onChange={event => onParameterChange?.('workstationId', event.target.value)}
          >
            <option value="">Choose a {command.workstationId.replaceAll('_', ' ')}</option>
            {matching.map(building => (
              <option key={building.id} value={building.id}>{building.name}</option>
            ))}
          </select>
        </label>,
      );
    }
    if (command.action === 'follow') {
      controls.push(
        <label key="followTargetId" className="prophecy-param-row">
          Follow
          <select
            value={parameters.followTargetId ?? ''}
            onChange={event => onParameterChange?.('followTargetId', event.target.value)}
          >
            <option value="">Choose a villager</option>
            {villagers.map(villager => (
              <option key={villager.id} value={villager.id}>{villager.name.first} {villager.name.last}</option>
            ))}
          </select>
        </label>,
      );
    }
    if (command.action === 'guard' || command.action === 'explore') {
      controls.push(
        <button key="location" className="prophecy-pick-btn" onClick={() => startPick('location')}>
          Pick location · {pointLabel(parameters.location)}
        </button>,
      );
    }
    if (command.action === 'patrol') {
      controls.push(
        <button key="patrolStart" className="prophecy-pick-btn" onClick={() => startPick('patrolStart')}>
          Pick patrol point 1 · {pointLabel(parameters.patrolStart)}
        </button>,
        <button key="patrolEnd" className="prophecy-pick-btn" onClick={() => startPick('patrolEnd')}>
          Pick patrol point 2 · {pointLabel(parameters.patrolEnd)}
        </button>,
      );
    }
    return controls.length ? <div className="prophecy-parameters">{controls}</div> : null;
  }

  return (
    <div className="prophecy-window">
      <header className="prophecy-header">
        <div>
          <h2>Prophecy Window</h2>
          <p>Shift-click villagers to add recipients.</p>
        </div>
        <span className="prophecy-recipient-count">{recipients.length}</span>
      </header>

      <section className="prophecy-recipients" aria-label="Command recipients">
        {recipients.length === 0 ? (
          <div className="prophecy-empty-recipients">No recipients tagged</div>
        ) : recipients.map(villager => (
          <div className="prophecy-recipient-tag" key={villager.id} title={`${villager.name.first} ${villager.name.last}`}>
            <RecipientPortrait villager={villager} />
            <span className="prophecy-recipient-name">{villager.name.first}</span>
            <button
              aria-label={`Remove ${villager.name.first}`}
              title="Remove recipient"
              onClick={() => onRemoveRecipient?.(villager.id)}
            >×</button>
          </div>
        ))}
      </section>

      <section className="prophecy-command">
        <label htmlFor="prophecy-command-input">Command</label>
        <input
          ref={inputRef}
          id="prophecy-command-input"
          className={!draft || validation.validCommand || isPartialMatch ? '' : 'invalid'}
          value={draft}
          onChange={event => {
            setDraft(event.target.value);
            setActiveSuggestion(0);
            setReplacing(null);
            onDraftChange?.(event.target.value, {});
          }}
          onKeyDown={handleInputKeyDown}
          placeholder="Try: Gather berries"
          autoComplete="off"
          aria-autocomplete="list"
          aria-controls="prophecy-suggestions"
        />
        {!!suggestions.length && (
          <ul id="prophecy-suggestions" className="prophecy-suggestions" role="listbox">
            {suggestions.map((suggestion, index) => (
              <li key={`${suggestion.text}-${index}`} role="option" aria-selected={index === activeSuggestion}>
                <button
                  className={index === activeSuggestion ? 'active' : ''}
                  onMouseDown={event => event.preventDefault()}
                  onClick={() => chooseSuggestion(suggestion)}
                >{suggestion.text}</button>
              </li>
            ))}
          </ul>
        )}
        {command && parameterControls()}
        {pickMode && <div className="prophecy-pick-hint">Click the map to set {pickMode.replaceAll(/([A-Z])/g, ' $1').toLowerCase()}.</div>}
        {draft && (
          <div className={`prophecy-validation${!validation.validCommand && !isPartialMatch ? ' invalid' : ''}`}>
            {isPartialMatch
              ? 'Choose a suggestion to complete the command'
              : validation.reason || (
              validation.recipients.length === 0
                ? 'Tag at least one recipient'
                : `${validation.recipients.filter(entry => entry.status !== 'Invalid').length} eligible · ${validation.recipients.filter(entry => entry.status === 'Invalid').length} invalid`
              )}
          </div>
        )}
        {!!validation.recipients.length && (
          <div className="prophecy-recipient-validation">
            {validation.recipients.map(result => {
              const villager = villagers.find(person => person.id === result.villagerId);
              return (
                <div className={`prophecy-validation-row status-${result.status.toLowerCase().replaceAll(/[^a-z]+/g, '-')}`} key={result.villagerId}>
                  <span>{villager?.name.first ?? 'Unknown'}</span>
                  <strong>{result.status}</strong>
                  <small>{result.reason}</small>
                </div>
              );
            })}
          </div>
        )}
        <label className="prophecy-param-row prophecy-policy">
          Recipients
          <select value={sendMode} onChange={event => setSendMode(event.target.value)}>
            <option value="eligible">Send to eligible recipients</option>
            <option value="cancel">Cancel if any recipient is invalid</option>
          </select>
        </label>
        {replacing && <div className="prophecy-replacing">Replacing this villager's active order</div>}
        <button className="prophecy-send-btn" disabled={!validation.canSend} onClick={send}>
          {replacing ? 'Replace order' : 'Send prophecy'}
        </button>
      </section>

      <section className="prophecy-history">
        <div className="prophecy-history-head">
          <h3>Order history</h3>
          <select value={historyFilter} onChange={event => setHistoryFilter(event.target.value)} aria-label="Filter order history">
            <option value="all">All</option>
            <option value="active">Active</option>
            <option value="completed">Completed</option>
            <option value="failed">Failed / cancelled</option>
          </select>
        </div>
        <select value={historyVillager} onChange={event => setHistoryVillager(event.target.value)} aria-label="Filter by recipient">
          <option value="all">All recipients</option>
          {villagers.map(villager => (
            <option key={villager.id} value={villager.id}>{villager.name.first} {villager.name.last}</option>
          ))}
        </select>
        <div className="prophecy-order-list">
          {visibleOrders.length === 0 && <div className="prophecy-empty-history">No matching orders</div>}
          {visibleOrders.map(order => order.recipients.map(state => {
            const villager = villagers.find(person => person.id === state.villagerId);
            const terminal = ['Completed', 'Failed', 'Cancelled', 'Skipped'].includes(state.status);
            return (
              <article className="prophecy-order-card" key={`${order.id}-${state.villagerId}`}>
                <div className="prophecy-order-top">
                  <strong>{order.commandText}</strong>
                  <span className={`prophecy-order-status status-${state.status.toLowerCase().replaceAll(/[^a-z]+/g, '-')}`}>{state.status}</span>
                </div>
                <div className="prophecy-order-meta">
                  <span>{villager?.name.first ?? 'Unknown'}</span>
                  <span>{order.issuedAt}</span>
                  {state.progress > 0 && <span>{state.progress}%</span>}
                  {state.quantity > 0 && <span>{state.quantity} assigned</span>}
                </div>
                {state.reason && <small className="prophecy-order-reason">{state.reason}</small>}
                <div className="prophecy-order-actions">
                  {!terminal && (
                    <>
                      <button onClick={() => onOrderAction?.(order.id, state.villagerId, state.paused ? 'resume' : 'pause')}>
                        {state.paused ? 'Resume' : 'Pause'}
                      </button>
                      <select
                        aria-label={`Priority for ${villager?.name.first ?? 'recipient'}`}
                        value={state.priority}
                        onChange={event => onOrderAction?.(order.id, state.villagerId, 'priority', Number(event.target.value))}
                      >
                        {[1, 2, 3, 4, 5].map(priority => <option value={priority} key={priority}>P{priority}</option>)}
                      </select>
                      <button onClick={() => beginReplace(order, state)}>Replace</button>
                      <button onClick={() => onOrderAction?.(order.id, state.villagerId, 'cancel')}>Cancel</button>
                    </>
                  )}
                  <button onClick={() => onLocate?.(order, state)}>Locate</button>
                </div>
              </article>
            );
          }))}
        </div>
      </section>
    </div>
  );
}
