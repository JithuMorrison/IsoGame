/**
 * CharacterPanel — detailed villager inspection panel.
 */
import { useEffect, useRef } from 'react';
import { drawVillager } from '../renderer/SpriteDrawer.js';
import { ATTRIBUTE_DEFS, SKILL_DEFS, TRAIT_MAP } from '../data/characters.js';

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
function AttrRow({ abbr, value }) {
  return (
    <div className="attr-row">
      <span className="attr-abbr">{abbr}</span>
      <span className="attr-val">{value}</span>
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
 * @param {{ character: object|null, onClose: Function }} props
 */
export default function CharacterPanel({ character, onClose }) {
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
          <AttrRow key={key} abbr={def.abbr} value={character.attributes[key]} />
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

      <div className="section-title">Traits</div>
      <div className="trait-badges">
        {traits.map(t => (
          <span key={t.id} className="trait-badge" title={t.desc}>{t.name}</span>
        ))}
        {traits.length === 0 && <span className="char-panel-sub">None</span>}
      </div>
    </div>
  );
}
