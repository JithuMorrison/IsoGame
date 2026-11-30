import { useState } from 'react';

const WEAPONS = new Set(['iron_sword', 'bow', 'spear', 'wooden_spear']);
const ARMOUR = new Set(['leather_armor', 'iron_armor']);

function baseItem(itemId) {
  return itemId?.replace(/_q[1-3]$/, '') ?? '';
}

function SelectEquipment({ label, itemId, choices, onChange }) {
  return (
    <label className="animal-equipment">
      {label}
      <select value={itemId ?? ''} onChange={event => onChange(event.target.value)}>
        <option value="">Unequipped</option>
        {itemId && !choices.includes(itemId) && <option value={itemId}>{itemId.replaceAll('_', ' ')}</option>}
        {choices.map(id => <option key={id} value={id}>{id.replace(/_q[1-3]$/, '').replaceAll('_', ' ')}</option>)}
      </select>
    </label>
  );
}

export default function AnimalDefensePanel({
  animals,
  combat,
  villagers = [],
  resources = {},
  characterMode = false,
  onTame,
  onButcher,
  onAttack,
  onEquip,
  onClose,
}) {
  const [tab, setTab] = useState('animals');
  if (!animals || !combat) return null;
  const weapons = Object.keys(resources).filter(id => WEAPONS.has(baseItem(id)) && resources[id]?.available > 0);
  const armour = Object.keys(resources).filter(id => ARMOUR.has(baseItem(id)) && resources[id]?.available > 0);
  const units = villagers.filter(villager => ['soldier', 'guard'].includes(villager.job));

  return (
    <div className="animal-defense-panel">
      <div className="pop-panel-header">
        <span>🐾 Animals & Defence</span>
        <button className="char-panel-close" onClick={onClose}>×</button>
      </div>
      <div className="animal-defense-tabs">
        {[
          ['animals', 'Animals'],
          ['military', 'Military'],
          ['care', 'Healthcare'],
        ].map(([id, label]) => (
          <button key={id} className={tab === id ? 'active' : ''} onClick={() => setTab(id)}>{label}</button>
        ))}
      </div>

      {tab === 'animals' && (
        <div className="animal-defense-content">
          <div className="animal-defense-heading">Pens & coops</div>
          {animals.pens.map(pen => (
            <div className="animal-defense-card" key={pen.id}>
              <strong>{pen.name}</strong>
              <span>{pen.occupied}/{pen.capacity} · {pen.staffed ? 'Animal Handler on duty' : 'Needs an Animal Handler'}</span>
              <span>Accepts: {pen.allowedAnimals.join(', ')}</span>
            </div>
          ))}
          {!animals.pens.length && <div className="animal-defense-empty">Build a chicken coop or animal pen to tame livestock.</div>}
          {(animals.captures ?? []).map(capture => (
            <div className="animal-defense-card" key={`capture_${capture.animalId}`}>
              <strong>{capture.tamed ? 'Transporting' : 'Taming'} {capture.animalType}</strong>
              <span>{capture.tamed ? 'Returning to pen' : `${Math.min(100, Math.floor(capture.progress))}% complete`}</span>
            </div>
          ))}
          <div className="animal-defense-heading">Wildlife</div>
          {animals.wildlife.map(animal => (
            <div className="animal-defense-card" key={animal.id}>
              <strong>{animal.type}</strong>
              <span>Health {Math.round(animal.health)} · ({animal.x}, {animal.y})</span>
              {animal.captureProgress !== null ? (
                <span>Taming · {Math.min(100, Math.floor(animal.captureProgress))}%</span>
              ) : (
                <div className="animal-defense-actions">
                  <button onClick={() => onTame?.(animal.id)}>Send handler to tame</button>
                  {characterMode && <button onClick={() => onAttack?.(animal.id)}>Attack (Character Mode)</button>}
                </div>
              )}
            </div>
          ))}
          {!animals.wildlife.length && <div className="animal-defense-empty">No wild animals nearby.</div>}
          <div className="animal-defense-heading">Domestic animals</div>
          {animals.domestic.filter(animal => animal.alive).map(animal => (
            <div className="animal-defense-card" key={animal.id}>
              <strong>{animal.type}</strong>
              <span>Health {animal.health} · Hunger {animal.hunger}</span>
              <button onClick={() => onButcher?.(animal.id)}>Butcher for meat</button>
            </div>
          ))}
          {!animals.domestic.some(animal => animal.alive) && <div className="animal-defense-empty">No domestic animals yet.</div>}
        </div>
      )}

      {tab === 'military' && (
        <div className="animal-defense-content">
          <div className="animal-defense-heading">Soldiers & guards ({units.length})</div>
          {units.map(unit => (
            <div className="animal-defense-card" key={unit.id}>
              <strong>{unit.name.first} · {unit.job}</strong>
              <span>Combat rating {Math.round(combat.military.find(row => row.id === unit.id)?.power ?? 0)} · Health {Math.round(unit.needs.health)}</span>
              <SelectEquipment
                label="Weapon"
                itemId={unit.equipment?.mainHand?.itemId}
                choices={weapons}
                onChange={itemId => onEquip?.(unit.id, 'mainHand', itemId)}
              />
              <SelectEquipment
                label="Armour"
                itemId={unit.equipment?.armour?.itemId}
                choices={armour}
                onChange={itemId => onEquip?.(unit.id, 'armour', itemId)}
              />
            </div>
          ))}
          {!units.length && <div className="animal-defense-empty">Assign villagers to a barracks, training ground, guard post, or watchtower.</div>}
          <div className="animal-defense-heading">Threat report</div>
          {combat.raid ? (
            <div className="animal-defense-card">
              <strong>{combat.raid.result ?? `Bandit raid ${combat.raid.status}`}</strong>
              <span>{combat.raid.raiders} raiders · {combat.raid.losses} defeated · {combat.raid.injuries} injured · arrives day {combat.raid.arrivalDay}</span>
            </div>
          ) : <div className="animal-defense-empty">No active threat. Watchtowers provide earlier raid warnings.</div>}
          {combat.history.map((entry, index) => <div className="animal-defense-empty" key={`${entry.type}_${index}`}>{entry.message}</div>)}
        </div>
      )}

      {tab === 'care' && (
        <div className="animal-defense-content">
          <div className="animal-defense-heading">Clinic & patients</div>
          <div className="animal-defense-empty">
            {combat.healerAvailable
              ? 'A healer is on duty. Patients recover at the clinic each day.'
              : 'Build a clinic and assign a Healer. Untreated wounds and illness worsen daily.'}
          </div>
          {combat.patients.map(patient => (
            <div className="animal-defense-card" key={patient.id}>
              <strong>{patient.name} · Health {Math.round(patient.health)}</strong>
              {patient.injuries.map((injury, index) => (
                <span key={`injury_${index}`}>Injury: {injury.name} · severity {injury.severity}</span>
              ))}
              {patient.illnesses.map((illness, index) => (
                <span key={`illness_${index}`}>Illness: {illness.name} · severity {illness.severity}</span>
              ))}
            </div>
          ))}
          {!combat.patients.length && <div className="animal-defense-empty">No villagers currently need treatment.</div>}
        </div>
      )}
    </div>
  );
}
