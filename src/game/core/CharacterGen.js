/**
 * CharacterGen — generates character objects with seeded randomness.
 * @module core/CharacterGen
 */
import { createNamedStreams } from './SeededRNG.js';
import {
  FIRST_NAMES, LAST_NAMES,
  ATTRIBUTE_DEFS, SKILL_DEFS, TRAIT_POOL, OPPOSITE_TRAITS,
} from '../data/characters.js';

const ATTR_KEYS = Object.keys(ATTRIBUTE_DEFS);
const SKILL_KEYS = Object.keys(SKILL_DEFS);

// Opposite trait lookup (trait id → array of ids that conflict)
const OPPOSITE_MAP = {};
for (const [a, b] of OPPOSITE_TRAITS) {
  if (!OPPOSITE_MAP[a]) OPPOSITE_MAP[a] = [];
  if (!OPPOSITE_MAP[b]) OPPOSITE_MAP[b] = [];
  OPPOSITE_MAP[a].push(b);
  OPPOSITE_MAP[b].push(a);
}

/**
 * Generate a nanoid-style id from rng.
 * @param {ReturnType<import('./SeededRNG.js').createRNG>} rng
 * @returns {string}
 */
function genId(rng) {
  let hex = '';
  for (let i = 0; i < 8; i++) hex += rng.nextInt(0, 15).toString(16);
  return 'v_' + hex;
}

/**
 * Roll attributes using 3d6+2 (clamped to 1–20).
 * @param {ReturnType<import('./SeededRNG.js').createRNG>} rng
 */
function rollAttributes(rng) {
  const attrs = {};
  for (const key of ATTR_KEYS) {
    const roll = rng.nextInt(1,6) + rng.nextInt(1,6) + rng.nextInt(1,6) + 2;
    attrs[key] = Math.max(1, Math.min(20, roll));
  }
  return attrs;
}

/**
 * Roll skills — most 0–10, 1–2 at 10–30, rest 0.
 * @param {ReturnType<import('./SeededRNG.js').createRNG>} rng
 * @returns {{ skills: object, potential: object }}
 */
function rollSkills(rng) {
  const skills = {};
  const potential = {};

  // Pick 1–2 "natural" skill indices
  const naturalCount = rng.nextInt(1, 2);
  const naturalSet = new Set();
  while (naturalSet.size < naturalCount) {
    naturalSet.add(rng.nextInt(0, SKILL_KEYS.length - 1));
  }

  for (let i = 0; i < SKILL_KEYS.length; i++) {
    const key = SKILL_KEYS[i];
    let level;
    if (naturalSet.has(i)) {
      level = rng.nextInt(10, 30);
    } else if (rng.nextBool(0.4)) {
      level = rng.nextInt(0, 10);
    } else {
      level = 0;
    }
    skills[key] = { level, xp: 0 };
    potential[key] = Math.min(100, level + rng.nextInt(10, 50));
  }
  return { skills, potential };
}

/**
 * Pick 1–3 traits, avoiding opposites.
 * @param {ReturnType<import('./SeededRNG.js').createRNG>} rng
 * @returns {string[]}
 */
function rollTraits(rng) {
  const count = rng.nextInt(1, 3);
  const chosen = [];
  const excluded = new Set();
  const pool = TRAIT_POOL.map(t => t.id);

  for (let attempt = 0; attempt < 20 && chosen.length < count; attempt++) {
    const idx = rng.nextInt(0, pool.length - 1);
    const tid = pool[idx];
    if (excluded.has(tid) || chosen.includes(tid)) continue;
    chosen.push(tid);
    for (const opp of (OPPOSITE_MAP[tid] ?? [])) excluded.add(opp);
  }
  return chosen;
}

/**
 * Generate a unique name that isn't in usedNames.
 * @param {ReturnType<import('./SeededRNG.js').createRNG>} rng
 * @param {Set<string>} usedNames
 */
function pickName(rng, usedNames) {
  let first, last, fullName, attempts = 0;
  do {
    first = FIRST_NAMES[rng.nextInt(0, FIRST_NAMES.length - 1)];
    last  = LAST_NAMES [rng.nextInt(0, LAST_NAMES.length  - 1)];
    fullName = `${first} ${last}`;
    attempts++;
  } while (usedNames.has(fullName) && attempts < 50);
  usedNames.add(fullName);
  return { first, last };
}

/**
 * Generate a single character.
 * @param {ReturnType<import('./SeededRNG.js').createRNG>} rng
 * @param {Set<string>} usedNames
 * @returns {object}
 */
export function generateCharacter(rng, usedNames) {
  const id = genId(rng);
  const name = pickName(rng, usedNames);
  const age  = rng.nextInt(18, 55);
  const genderRoll = rng.nextInt(0, 9);
  const gender = genderRoll < 4 ? 'male' : genderRoll < 8 ? 'female' : 'nonbinary';

  const attributes = rollAttributes(rng);
  const attributePotential = Object.fromEntries(
    Object.entries(attributes).map(([key, value]) => [key, Math.min(20, value + 5)]),
  );
  const { skills, potential } = rollSkills(rng);
  const traits = rollTraits(rng);

  const appearance = {
    skinTone:  rng.nextInt(0, 4),
    hairColor: rng.nextInt(0, 5),
    shirtColor: rng.nextInt(0, 7),
    pantColor: rng.nextInt(0, 4),
  };

  return {
    id,
    name,
    age,
    gender,
    attributes,
    attributePotential,
    skills,
    potential,
    traits,
    job: null,
    task: null,
    taskReason: null,
    needs: { hunger: 100, energy: 100, health: 100, morale: 80 },
    position: { x: 0, y: 0 },
    targetPosition: null,
    path: [],
    pathProgress: 0,
    facing: 'south',
    selected: false,
    appearance,
    home: null,
    workplace: null,
    inventory: [],
    equipment: { mainHand: null },
    efficiency: 1.0,
    statusIcons: [],
  };
}

/**
 * Generate 12 starting villagers spread around the camp.
 * @param {number} worldSeed
 * @param {number} startX
 * @param {number} startY
 * @returns {object[]}
 */
export function generateStartingVillagers(worldSeed, startX, startY) {
  const streams = createNamedStreams(worldSeed, ['villagerGen']);
  const rng = streams.villagerGen;
  const usedNames = new Set();
  const villagers = [];

  for (let i = 0; i < 12; i++) {
    const v = generateCharacter(rng, usedNames);
    // Spread within 3 tiles of start
    const angle = (i / 12) * Math.PI * 2;
    const radius = rng.nextFloat(0, 3);
    const ox = Math.round(Math.cos(angle) * radius);
    const oy = Math.round(Math.sin(angle) * radius);
    v.position = {
      x: Math.max(0, startX + ox),
      y: Math.max(0, startY + oy),
    };
    villagers.push(v);
  }

  return villagers;
}
