/** @module data/recipes */
export const RECIPE_DEFS = {
  make_planks: {
    id: 'make_planks', name: 'Saw logs into planks', workstationId: 'sawmill',
    jobId: 'carpenter', skillId: 'carpentry', minSkill: 0, duration: 100,
    inputs: { log: 2 }, outputs: { plank: 4 },
  },
  make_timber: {
    id: 'make_timber', name: 'Shape timber components', workstationId: 'sawmill',
    jobId: 'carpenter', skillId: 'carpentry', minSkill: 5, duration: 140,
    inputs: { log: 3, plank: 2 }, outputs: { timber: 2 },
  },
  shape_bricks: {
    id: 'shape_bricks', name: 'Shape wet bricks', workstationId: 'brickworks',
    jobId: 'brickmaker', skillId: 'masonry', minSkill: 0, duration: 120,
    inputs: { clay: 3, water: 1 }, outputs: { wet_brick: 3 },
  },
  dry_bricks: {
    id: 'dry_bricks', name: 'Sun-dry bricks', workstationId: 'brick_drying_rack',
    jobId: null, skillId: null, minSkill: 0, duration: 180,
    inputs: { wet_brick: 3 }, outputs: { brick: 3 }, weatherSensitive: true,
  },
  cut_stone: {
    id: 'cut_stone', name: 'Cut stone blocks', workstationId: 'stonecutter',
    jobId: 'mason', skillId: 'masonry', minSkill: 0, duration: 110,
    inputs: { stone: 3 }, outputs: { cut_stone: 2 },
  },
  make_charcoal: {
    id: 'make_charcoal', name: 'Burn charcoal', workstationId: 'charcoal_kiln',
    jobId: 'charcoal_maker', skillId: 'carpentry', minSkill: 0, duration: 180,
    inputs: { log: 3 }, outputs: { coal: 2 },
  },
  smelt_iron: {
    id: 'smelt_iron', name: 'Smelt iron ingots', workstationId: 'smeltery',
    jobId: 'smelter', skillId: 'masonry', minSkill: 0, duration: 180,
    inputs: { iron_ore: 2, coal: 1 }, outputs: { iron_ingot: 1 },
  },
  forge_iron_pickaxe: {
    id: 'forge_iron_pickaxe', name: 'Forge an iron pickaxe', workstationId: 'blacksmith_forge',
    jobId: 'blacksmith', skillId: 'blacksmithing', minSkill: 10, duration: 220,
    inputs: { iron_ingot: 2, plank: 1 }, outputs: { iron_pickaxe: 1 },
    materialTier: 2, qualityProduct: true,
  },
  forge_iron_axe: {
    id: 'forge_iron_axe', name: 'Forge an iron axe', workstationId: 'blacksmith_forge',
    jobId: 'blacksmith', skillId: 'blacksmithing', minSkill: 10, duration: 220,
    inputs: { iron_ingot: 2, plank: 1 }, outputs: { iron_axe: 1 },
    materialTier: 2, qualityProduct: true,
  },
  forge_iron_sword: {
    id: 'forge_iron_sword', name: 'Forge an iron sword', workstationId: 'blacksmith_forge',
    jobId: 'blacksmith', skillId: 'blacksmithing', minSkill: 10, duration: 260,
    inputs: { iron_ingot: 3, timber: 1 }, outputs: { iron_sword: 1 },
    materialTier: 2, qualityProduct: true,
  },
  forge_iron_armor: {
    id: 'forge_iron_armor', name: 'Forge iron armour', workstationId: 'blacksmith_forge',
    jobId: 'blacksmith', skillId: 'blacksmithing', minSkill: 15, duration: 320,
    inputs: { iron_ingot: 5 }, outputs: { iron_armor: 1 },
    materialTier: 2, qualityProduct: true,
  },
  make_leather_armor: {
    id: 'make_leather_armor', name: 'Make leather armour', workstationId: 'blacksmith_forge',
    jobId: 'blacksmith', skillId: 'blacksmithing', minSkill: 5, duration: 220,
    inputs: { hide: 4, fibre: 2 }, outputs: { leather_armor: 1 },
  },
  make_wooden_pickaxe: {
    id: 'make_wooden_pickaxe', name: 'Make a wooden pickaxe', workstationId: 'carpenter_workshop',
    jobId: 'carpenter', skillId: 'carpentry', minSkill: 0, duration: 120,
    inputs: { plank: 2, stone: 1 }, outputs: { wooden_pickaxe: 1 }, qualityProduct: true,
  },
  make_wooden_axe: {
    id: 'make_wooden_axe', name: 'Make a wooden axe', workstationId: 'carpenter_workshop',
    jobId: 'carpenter', skillId: 'carpentry', minSkill: 0, duration: 120,
    inputs: { plank: 2, stone: 1 }, outputs: { wooden_axe: 1 }, qualityProduct: true,
  },
  make_fishing_rod: {
    id: 'make_fishing_rod', name: 'Make a fishing rod', workstationId: 'carpenter_workshop',
    jobId: 'carpenter', skillId: 'carpentry', minSkill: 0, duration: 90,
    inputs: { plank: 1, fibre: 2 }, outputs: { fishing_rod: 1 }, qualityProduct: true,
  },
  make_bow: {
    id: 'make_bow', name: 'Make a hunting bow', workstationId: 'carpenter_workshop',
    jobId: 'carpenter', skillId: 'carpentry', minSkill: 5, duration: 140,
    inputs: { plank: 2, fibre: 2 }, outputs: { bow: 1 }, qualityProduct: true,
  },
  mill_flour: {
    id: 'mill_flour', name: 'Mill wheat into flour', workstationId: 'windmill',
    jobId: 'miller', skillId: 'carpentry', minSkill: 0, duration: 100,
    inputs: { wheat: 3 }, outputs: { flour: 2 },
  },
  bake_bread: {
    id: 'bake_bread', name: 'Bake bread', workstationId: 'bakery',
    jobId: 'baker', skillId: 'cooking', minSkill: 0, duration: 120,
    inputs: { flour: 2, coal: 1 }, outputs: { bread: 3 },
  },
  cook_meal: {
    id: 'cook_meal', name: 'Prepare a meal', workstationId: 'kitchen',
    jobId: 'cook', skillId: 'cooking', minSkill: 0, duration: 120,
    inputs: { meat: 1, wheat: 1 }, outputs: { prepared_meal: 2 },
  },
};

export const RECIPES_BY_WORKPLACE = Object.values(RECIPE_DEFS).reduce((map, recipe) => {
  (map[recipe.workstationId] ??= []).push(recipe.id);
  return map;
}, {});

export function getRecipeForProduct(itemId) {
  const normalized = itemId.replace(/_q[1-3]$/, '');
  return Object.values(RECIPE_DEFS).find(recipe =>
    Object.hasOwn(recipe.outputs, normalized)
  ) ?? null;
}
