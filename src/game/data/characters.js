/** @module data/characters */

export const FIRST_NAMES = ['Aldric','Bran','Cedric','Doris','Elara','Finn','Greta','Holt',
  'Isolde','Jorn','Kira','Lena','Mira','Noel','Oswin','Petra','Quinn','Rena','Sven','Tilda',
  'Ulric','Vera','Wren','Xena','Yara','Zane','Ash','Brynn','Cole','Dara','Ewan','Fay','Glen',
  'Hana','Ivan','Jana','Kael','Lyra','Mads','Nira','Owen','Pita','Rand','Sage','Thea'];

export const LAST_NAMES = ['Ashford','Bramble','Cairn','Dusk','Elder','Frost','Gale','Holt',
  'Irwin','Jace','Keld','Lorne','Marsh','Nett','Oaker','Pike','Quill','Rowe','Stone','Thorn',
  'Upton','Vale','Ward','Yew','Zell'];

// 8 attributes (1–20 range)
export const ATTRIBUTE_DEFS = {
  strength:     { name:'Strength',     abbr:'STR', desc:'Physical power. Carry capacity, melee damage.' },
  endurance:    { name:'Endurance',    abbr:'END', desc:'Stamina. How long they can work without rest.' },
  agility:      { name:'Agility',      abbr:'AGI', desc:'Speed, dodge, fine motor work.' },
  intelligence: { name:'Intelligence', abbr:'INT', desc:'Learning speed, crafting quality bonus.' },
  perception:   { name:'Perception',   abbr:'PER', desc:'Spotting resources, hunting accuracy.' },
  charisma:     { name:'Charisma',     abbr:'CHA', desc:'Trade prices, morale aura.' },
  luck:         { name:'Luck',         abbr:'LCK', desc:'Rare finds, critical successes.' },
  willpower:    { name:'Willpower',    abbr:'WIL', desc:'Resist fear, illness recovery speed.' },
};

// 19 skills (0–100, capped by potential)
export const SKILL_DEFS = {
  woodcutting:   { name:'Woodcutting',   category:'gathering' },
  mining:        { name:'Mining',        category:'gathering' },
  farming:       { name:'Farming',        category:'gathering' },
  fishing:       { name:'Fishing',        category:'gathering' },
  hunting:       { name:'Hunting',        category:'gathering' },
  gathering:     { name:'Gathering',      category:'gathering' },
  carpentry:     { name:'Carpentry',      category:'crafting'  },
  blacksmithing: { name:'Blacksmithing', category:'crafting'  },
  masonry:        { name:'Masonry',       category:'crafting'  },
  cooking:       { name:'Cooking',        category:'crafting'  },
  tailoring:     { name:'Tailoring',      category:'crafting'  },
  medicine:      { name:'Medicine',       category:'service'   },
  trading:       { name:'Trading',        category:'service'   },
  leadership:    { name:'Leadership',    category:'service'   },
  combat:        { name:'Combat',        category:'military'  },
  archery:       { name:'Archery',       category:'military'  },
  scouting:      { name:'Scouting',       category:'military'  },
  animalcare:    { name:'Animal Care',    category:'care'      },
  construction: { name:'Construction',   category:'crafting'  },
};

// Traits
export const TRAIT_POOL = [
  { id:'hardworking', name:'Hard-working', desc:'Works 15% faster.' },
  { id:'lazy',        name:'Lazy',         desc:'Works 15% slower.' },
  { id:'brave',       name:'Brave',        desc:'Never flees combat.' },
  { id:'cowardly',    name:'Cowardly',     desc:'Flees at 30% health.' },
  { id:'friendly',    name:'Friendly',     desc:'+2 morale to nearby villagers.' },
  { id:'grumpy',      name:'Grumpy',       desc:'-1 morale to nearby villagers.' },
  { id:'lucky',       name:'Lucky',        desc:'+3 effective Luck.' },
  { id:'unlucky',     name:'Unlucky',       desc:'-3 effective Luck.' },
  { id:'nightowl',    name:'Night Owl',    desc:'Works at full speed at night.' },
  { id:'earlybird',   name:'Early Bird',   desc:'+10% speed at dawn/morning.' },
];

/** Opposing trait pairs (cannot co-exist) */
export const OPPOSITE_TRAITS = [
  ['hardworking', 'lazy'],
  ['brave',       'cowardly'],
  ['friendly',    'grumpy'],
  ['lucky',       'unlucky'],
  ['nightowl',    'earlybird'],
];

/** Trait id → trait object */
export const TRAIT_MAP = Object.fromEntries(TRAIT_POOL.map(t => [t.id, t]));

/** Skill key → skill def */
export const SKILL_MAP = SKILL_DEFS;

/** Appearance palettes */
export const SKIN_TONES  = ['#f5c5a3','#e8a87c','#c87941','#8b5e3c','#5c3317'];
export const HAIR_COLORS = ['#2c1810','#8b4513','#d4a017','#f5d5a0','#c0c0c0','#1a1a2e'];
export const SHIRT_COLORS = ['#4a7c59','#7c4a4a','#4a5c7c','#7c7c4a','#9c6b3a','#6b3a9c','#9c3a3a','#3a9c9c'];
export const PANT_COLORS  = ['#3a3a4a','#5c3a2a','#2a3a5c','#4a4a2a','#2a4a2a'];
