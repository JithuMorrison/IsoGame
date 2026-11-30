import { useState } from 'react';
import { BUILDING_DEFS } from '../data/buildings.js';
import { RECIPE_DEFS, RECIPES_BY_WORKPLACE } from '../data/recipes.js';

function costLabel(cost = {}) {
  return Object.entries(cost).map(([item, amount]) => `${amount} ${item}`).join(', ') || 'Free';
}

export default function BuildPanel({
  construction,
  projects = [],
  buildings = [],
  selection,
  rotation = 0,
  preview,
  onSelect,
  onRotate,
  onRefresh,
  villagers = [],
  productionSystem,
  onManageWorker,
  onSetWorkplacePriority,
  onClose,
}) {
  const [relocation, setRelocation] = useState({});
  if (!construction) return null;
  const options = construction.getOptions();
  const productionOverview = productionSystem?.getOverview() ?? [];

  return (
    <div className="build-panel">
      <div className="pop-panel-header">
        <span>🏗 Build & Manage</span>
        <button className="char-panel-close" onClick={onClose}>×</button>
      </div>
      <div className="build-panel-hint">
        {selection
            ? `Click the map to place ${options.find(option => option.buildId === selection)?.name ?? selection}. ESC cancels.`
          : 'Select a building or path, then click a valid map tile.'}
      </div>
        {selection && (
          <button className="build-rotate-btn" onClick={onRotate}>
            Rotate footprint ({rotation}°)
          </button>
        )}
      {preview && <div className={`build-preview ${preview.valid ? 'valid' : 'invalid'}`}>{preview.reason || 'Placement available'}</div>}
      <div className="build-options">
        {options.map(option => (
          <button
            key={option.buildId}
            className={`build-option${selection === option.buildId ? ' selected' : ''}`}
            onClick={() => onSelect(option.buildId)}
          >
            <span>{option.kind === 'road' ? '🧱' : option.kind === 'bridge' ? '🌉' : '🏠'}</span>
            <span>{option.name}<small>{costLabel(option.cost)}</small></span>
          </button>
        ))}
      </div>
      <div className="section-title">Construction Projects ({projects.length})</div>
      <div className="build-project-list">
        {projects.map(project => (
          <div className="build-project" key={project.id}>
            <strong>{project.name}</strong>
            <span>{project.state === 'waiting' ? 'Waiting for builder' : `${Math.floor(project.progress / project.constructionTicks * 100)}%`}</span>
            <label>
              Priority
              <select
                value={project.priority}
                onChange={event => { construction.setPriority(project.id, event.target.value); onRefresh(); }}
              >
                {[1, 2, 3, 4, 5].map(value => <option key={value} value={value}>{value}</option>)}
              </select>
            </label>
            <button onClick={() => { construction.pause(project.id, !project.paused); onRefresh(); }}>
              {project.paused ? 'Resume' : 'Pause'}
            </button>
            <label>X
              <input
                type="number"
                value={relocation[project.id]?.x ?? project.x}
                onChange={event => setRelocation(current => ({
                  ...current,
                  [project.id]: {
                    ...(current[project.id] ?? { x: project.x, y: project.y }),
                    x: event.target.value,
                  },
                }))}
              />
            </label>
            <label>Y
              <input
                type="number"
                value={relocation[project.id]?.y ?? project.y}
                onChange={event => setRelocation(current => ({
                  ...current,
                  [project.id]: {
                    ...(current[project.id] ?? { x: project.x, y: project.y }),
                    y: event.target.value,
                  },
                }))}
              />
            </label>
            <button onClick={() => {
              const target = {
                x: relocation[project.id]?.x ?? project.x,
                y: relocation[project.id]?.y ?? project.y,
              };
              const result = construction.relocate(project.id, Number(target.x), Number(target.y));
              if (!result.valid) window.alert(result.reason);
              onRefresh();
            }}>Move</button>
            <button onClick={() => { construction.cancel(project.id); onRefresh(); }}>Cancel</button>
          </div>
        ))}
        {!projects.length && <div className="build-empty">No active blueprints.</div>}
      </div>
      {productionOverview.length > 0 && (
        <>
          <div className="section-title">Production Overview & Bottlenecks</div>
          <div className="build-project-list">
            {productionOverview.map(workplace => (
              <div className="build-project" key={`overview_${workplace.buildingId}`}>
                <strong>
                  {workplace.inputs.map(input =>
                    input.supplierName ?? `Gather ${input.itemId}`
                  ).join(' + ')} → {workplace.buildingName} → {workplace.outputs.map(output =>
                    `${output.itemId} (${output.buffered})`
                  ).join(', ')}
                </strong>
                <span>{workplace.status} · {workplace.reason}</span>
                <small>
                  Inputs: {workplace.inputs.map(input =>
                    `${input.itemId} ${input.buffered}/${input.required}${input.supplierRecipeName ? ` · from ${input.supplierRecipeName}` : ''}`
                  ).join(', ') || 'None'}
                </small>
              </div>
            ))}
          </div>
        </>
      )}
      <div className="section-title">Workplaces & Storage ({buildings.length})</div>
      <div className="build-project-list">
        {buildings.map(building => {
          const definition = BUILDING_DEFS[building.buildingId];
          const storage = construction.storageSystem.getBuilding(building.id);
          const recipes = (RECIPES_BY_WORKPLACE[building.buildingId] ?? []).map(id => RECIPE_DEFS[id]);
          const recipe = RECIPE_DEFS[building.recipeId];
          return (
            <div className="build-project" key={building.id}>
              <strong>{building.name}</strong>
              {storage && <span>{storage.capacity - construction.storageSystem.getAvailableSpace(building.id)} / {storage.capacity} stored</span>}
              {definition?.workerSlots > 0 && <span>{building.workers?.filter(Boolean).length ?? 0} / {definition.workerSlots} workers · {building.state}</span>}
              {recipe && (
                <>
                  <label>
                    Recipe
                    <select
                      value={recipe.id}
                      aria-label={`Recipe at ${building.name}`}
                      onChange={event => {
                        productionSystem.setRecipe(building.id, event.target.value);
                        onRefresh();
                      }}
                    >
                      {recipes.map(option => <option key={option.id} value={option.id}>{option.name}</option>)}
                    </select>
                  </label>
                  <span>{building.productionStatus ?? 'Waiting'} · {building.productionReason || 'Ready'}</span>
                  {Object.entries(recipe.inputs).map(([itemId, quantity]) => (
                    <label key={`input_${itemId}`}>
                      Input {itemId}: {building.inputs?.[itemId] ?? 0}
                      <input
                        type="number"
                        min="0"
                        max="500"
                        value={building.inputTargets?.[itemId] ?? quantity * 10}
                        aria-label={`${itemId} input buffer target at ${building.name}`}
                        onChange={event => {
                          productionSystem.setBufferTarget(building.id, 'inputs', itemId, event.target.value);
                          onRefresh();
                        }}
                      />
                    </label>
                  ))}
                  {Object.entries(recipe.outputs).map(([itemId]) => (
                    <label key={`output_${itemId}`}>
                      Output {itemId}: {building.outputs?.[itemId] ?? 0}
                      <input
                        type="number"
                        min="0"
                        max="500"
                        value={building.outputTargets?.[itemId] ?? 50}
                        aria-label={`${itemId} output buffer target at ${building.name}`}
                        onChange={event => {
                          productionSystem.setBufferTarget(building.id, 'outputs', itemId, event.target.value);
                          onRefresh();
                        }}
                      />
                    </label>
                  ))}
                  {building.lastQuality && <span>Last craft quality: {building.lastQuality}/3</span>}
                  {building.produced && Object.keys(building.produced).length > 0 &&
                    <small>Lifetime output: {Object.entries(building.produced).map(([item, qty]) => `${qty} ${item}`).join(', ')}</small>}
                </>
              )}
              {building.housingCapacity > 0 && (
                <span>{building.residents?.length ?? 0} / {building.housingCapacity} residents</span>
              )}
              {definition?.workerSlots > 0 && (
                <>
                  <small>
                    Inputs: {Object.keys(building.inputs ?? {}).length ? JSON.stringify(building.inputs) : '—'} ·
                    Outputs: {Object.keys(building.outputs ?? {}).length ? JSON.stringify(building.outputs) : '—'}
                  </small>
                  <label>
                    Priority
                    <select
                      value={building.priority ?? 3}
                      aria-label={`Workplace priority for ${building.name}`}
                      onChange={event => onSetWorkplacePriority?.(building.id, event.target.value)}
                    >
                      {[1, 2, 3, 4, 5].map(value => <option key={value} value={value}>{value}</option>)}
                    </select>
                  </label>
                  {Array.from({ length: definition.workerSlots }, (_, slot) => (
                    <select
                      key={slot}
                      value={building.workers?.[slot] ?? ''}
                      onChange={event => onManageWorker?.(building.id, event.target.value, slot)}
                      aria-label={`Worker slot ${slot + 1} at ${building.name}`}
                    >
                      <option value="">Slot {slot + 1} — empty</option>
                      {villagers.map(villager => (
                        <option key={villager.id} value={villager.id}>
                          {villager.name.first} {villager.name.last}
                        </option>
                      ))}
                    </select>
                  ))}
                  <label>
                    Production target (0 = unlimited)
                    <input
                      type="number"
                      min="0"
                      value={building.target ?? 0}
                      aria-label={`Production target for ${building.name}`}
                      onChange={event => {
                        construction.setWorkplaceTarget(building.id, event.target.value);
                        onRefresh();
                      }}
                    />
                  </label>
                  <select
                    value={building.state ?? 'active'}
                    aria-label={`Workplace state for ${building.name}`}
                    onChange={event => {
                      construction.setWorkplaceState(building.id, event.target.value);
                      onRefresh();
                    }}
                  >
                    <option value="active">Active</option>
                    <option value="paused">Paused</option>
                    <option value="disabled">Disabled</option>
                  </select>
                </>
              )}
              {storage?.storageType === 'granary' && building.buildingId !== 'advanced_granary' && (
                <button onClick={() => {
                  const result = construction.upgradeGranary(building.id);
                  if (!result.success) window.alert(result.reason);
                  onRefresh();
                }}>Upgrade</button>
              )}
            </div>
          );
        })}
        {!buildings.length && <div className="build-empty">No constructed buildings yet.</div>}
      </div>
    </div>
  );
}
