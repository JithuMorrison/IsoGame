/**
 * CharacterPanel — detailed villager inspection panel.
 */
import { useEffect, useRef, useState } from 'react';
import { drawVillager } from '../renderer/SpriteDrawer.js';
import { ATTRIBUTE_DEFS, SKILL_DEFS, TRAIT_MAP } from '../data/characters.js';
import JobPanel from './JobPanel.jsx';
import { getToolName } from '../data/tools.js';

/** Small canvas portrait of the villager (front-facing). */
function Portrait({ character }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    // Clear + draw bg
    ctx.fillStyle = '#1a1a2e';
    ctx.fillRect(0, 0, 48, 48);

    // Draw villager front-facing in the portrait area.
    // drawVillager expects tile coords; scale so char fits in 48×48.
    // We fake a "tile" at (0,0) with zoom ≈ 1 but offset into frame.
    ctx.save();
    ctx.translate(4, 10); // shift into frame
    drawVillager(ctx, 0, 8, 1.1, {
      ...character.appearance,
      facing: 'south',
      walkPhase: 0,
      selected: false,
      name: '',
      statusIcons: [],
    });
    ctx.restore();
  }, [character]);

  return <canvas ref={canvasRef} width={48} height={48} className="char-portrait" />;
}

/** Need bar with color coding. */
function NeedBar({ label, value, icon }) {
  const cls = value > 60 ? 'green' : value > 30 ? 'yellow' : 'red';
  return (
    <div className="need-bar-row">
      <span className="need-label">{icon} {label}</span>
      <div className="need-bar-bg">
        <div className={`need-bar-fill ${cls}`} style={{ width: `${value}%` }} />
      </div>
      <span>{Math.round(value)}</span>
    </div>
  );
}

/** Attribute row with abbreviation + bar. */
function AttrRow({ abbr, value, potential }) {
  return (
    <div className="attr-row">
      <span className="attr-abbr">{abbr}</span>
      <span className="attr-val">{value}/{potential}</span>
      <div className="attr-bar-bg">
        <div className="attr-bar-fill" style={{ width: `${(value / 20) * 100}%` }} />
      </div>
    </div>
  );
}

/** Skill row with potential bar behind XP bar. */
function SkillRow({ name, level, potential }) {
  return (
    <div className="skill-row">
      <span className="skill-name">{name}</span>
      <span className="skill-val">{level}</span>
      <div className="skill-bar-bg">
        <div className="skill-bar-potential" style={{ width: `${potential}%` }} />
        <div className="skill-bar-fill" style={{ width: `${level}%` }} />
      </div>
    </div>
  );
}

/**
 * @param {{ character: object|null, onClose: Function, jobSystem?: object, onAssignJob?: Function, onUnassignJob?: Function }} props
 */
export default function CharacterPanel({
  character, onClose, jobSystem, onAssignJob, onUnassignJob,
  availableTools = [], onEquipTool, onRepairTool,
  onTakeControl, onDivineUpgrade, onManualActivity, manualCommands = [],
  divineSystem, divineEnergy = 0, controlled = false,
}) {
  const [selectedSkill, setSelectedSkill] = useState(Object.keys(SKILL_DEFS)[0]);
  const [selectedCommand, setSelectedCommand] = useState('');
  const activeCommand = manualCommands.find(command => command.text === selectedCommand) ??
    manualCommands[0] ?? null;
  if (!character) return null;

  const topSkills = Object.entries(character.skills)
    .filter(([, s]) => s.level > 0)
    .sort((a, b) => b[1].level - a[1].level)
    .slice(0, 5);

  const traits = character.traits.map(id => TRAIT_MAP[id]).filter(Boolean);

  return (
    <div className="character-panel">
      <div className="char-panel-header">
        <span className="char-panel-name">
          {character.name.first} {character.name.last}
        </span>
        <button className="char-panel-close" onClick={onClose}>×</button>
      </div>

      <div className="char-panel-sub">
        Age {character.age} · {character.gender} · {character.job ?? 'No job'}
      </div>

      <div className="char-portrait-row">
        <Portrait character={character} />
        <div className="needs-row" style={{ flex: 1 }}>
          <NeedBar label="Health" icon="❤" value={character.needs.health} />
          <NeedBar label="Energy" icon="⚡" value={character.needs.energy} />
          <NeedBar label="Hunger" icon="🍖" value={character.needs.hunger} />
          <NeedBar label="Morale" icon="😊" value={character.needs.morale} />
        </div>
      </div>

      <div className="section-title">Attributes</div>
      <div className="attr-grid">
        {Object.entries(ATTRIBUTE_DEFS).map(([key, def]) => (
          <div className="divine-upgrade-row" key={key}>
            <AttrRow
              abbr={def.abbr}
              value={character.attributes[key]}
              potential={character.attributePotential?.[key] ?? 20}
            />
            {divineSystem && (
              <button
                className="divine-upgrade-btn"
                title={(() => {
                  const quote = divineSystem.getUpgradeQuote('attribute', key, character);
                  return quote.reason || `Upgrade for ${quote.cost} divine energy`;
                })()}
                disabled={(() => {
                  const quote = divineSystem.getUpgradeQuote('attribute', key, character);
                  return !quote.canUpgrade || divineEnergy < quote.cost;
                })()}
                onClick={() => onDivineUpgrade?.(character, 'attribute', key)}
              >+</button>
            )}
          </div>
        ))}
      </div>

      <div className="section-title">Skills (top {topSkills.length})</div>
      {topSkills.length === 0 && <div className="char-panel-sub">No trained skills</div>}
      {topSkills.map(([key, s]) => (
        <SkillRow
          key={key}
          name={SKILL_DEFS[key].name}
          level={s.level}
          potential={character.potential[key]}
        />
      ))}
      {divineSystem && (
        <div className="divine-skill-upgrade">
          <select
            aria-label={`Skill to upgrade for ${character.name.first}`}
            value={selectedSkill}
            onChange={event => setSelectedSkill(event.target.value)}
          >
            {Object.entries(SKILL_DEFS).map(([key, skill]) => (
              <option key={key} value={key}>{skill.name} · {character.skills[key]?.level ?? 0}</option>
            ))}
          </select>
          {(() => {
            const quote = divineSystem.getUpgradeQuote('skill', selectedSkill, character);
            return (
              <button
                className="build-rotate-btn"
                disabled={!quote.canUpgrade || divineEnergy < quote.cost}
                title={quote.reason || `Upgrade for ${quote.cost} divine energy`}
                onClick={() => onDivineUpgrade?.(character, 'skill', selectedSkill)}
              >Upgrade skill · {quote.cost} ✨</button>
            );
          })()}
          {(() => {
            const quote = divineSystem.getUpgradeQuote('learningRate', 'learningRate', character);
            return (
              <button
                className="build-rotate-btn"
                disabled={!quote.canUpgrade || divineEnergy < quote.cost}
                title={quote.reason || `Upgrade for ${quote.cost} divine energy`}
                onClick={() => onDivineUpgrade?.(character, 'learningRate', 'learningRate')}
              >Learning speed · {(character.learningRate ?? 1).toFixed(1)}× · {quote.cost} ✨</button>
            );
          })()}
        </div>
      )}

      <div className="character-mode-actions">
        {!controlled && (
          <button className="build-rotate-btn" onClick={() => onTakeControl?.(character)}>
            Take direct control
          </button>
        )}
        {controlled && (
          <>
            <div className="char-panel-sub">WASD / arrows move · click or right-click a tile to walk</div>
            <label className="equipment-select">
              Start manual activity
              <select
                aria-label={`Manual activity for ${character.name.first}`}
                value={activeCommand?.text ?? ''}
                onChange={event => setSelectedCommand(event.target.value)}
              >
                {manualCommands.map(command => (
                  <option key={command.text} value={command.text}>{command.text}</option>
                ))}
              </select>
            </label>
            <button
              className="build-rotate-btn"
              disabled={!activeCommand}
              onClick={() => {
                if (activeCommand) onManualActivity?.(character, activeCommand);
              }}
            >Start activity</button>
          </>
        )}
      </div>

      <div className="section-title">Traits</div>
      <div className="trait-badges">
        {traits.map(t => (
          <span key={t.id} className="trait-badge" title={t.desc}>{t.name}</span>
        ))}
        {traits.length === 0 && <span className="char-panel-sub">None</span>}
      </div>

      <div className="section-title">Equipment</div>
      <label className="equipment-select">
        Main-hand tool
        <select
          value={character.equipment?.mainHand?.itemId ?? ''}
          aria-label={`Main-hand tool for ${character.name.first}`}
          onChange={event => onEquipTool?.(character, event.target.value)}
        >
          <option value="">Unequipped</option>
          {character.equipment?.mainHand?.itemId &&
            !availableTools.includes(character.equipment.mainHand.itemId) && (
              <option value={character.equipment.mainHand.itemId}>
                {getToolName(character.equipment.mainHand.itemId)}
              </option>
            )}
          {availableTools.map(itemId => (
            <option key={itemId} value={itemId}>{getToolName(itemId)}</option>
          ))}
        </select>
      </label>
      {character.equipment?.mainHand && (
        <>
          <div className="char-panel-sub">
            Durability {character.equipment.mainHand.durability}/{character.equipment.mainHand.maxDurability}
          </div>
          <button
            className="build-rotate-btn"
            disabled={character.equipment.mainHand.durability >= character.equipment.mainHand.maxDurability}
            onClick={() => onRepairTool?.(character)}
          >
            Repair tool (1 {character.equipment.mainHand.itemId.startsWith('iron_') ? 'iron ingot' : 'plank'})
          </button>
        </>
      )}

      {jobSystem && (
        <JobPanel
          character={character}
          jobSystem={jobSystem}
          onAssign={(jobId) => onAssignJob?.(character, jobId)}
          onUnassign={() => onUnassignJob?.(character)}
        />
      )}
    </div>
  );
}
