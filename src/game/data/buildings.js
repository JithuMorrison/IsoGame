/** @module data/buildings — stubs, populated in later phases */
export const BUILDING_DEFS = {
  campfire: {
    id: 'campfire', name: 'Campfire', category: 'utility',
    size: { w: 1, h: 1 },
    cost: {},
    placeable: false, // placed by world gen
  },
  storage_crate: {
    id: 'storage_crate', name: 'Storage Crate', category: 'storage',
    size: { w: 1, h: 1 },
    cost: { log: 4 },
    capacity: 50,
    acceptedCategories: ['wood', 'stone', 'food', 'crop', 'misc'],
    storageType: 'general_storage',
    priority: 3,
  },
  fence: {
    id: 'fence', name: 'Fence', category: 'decoration',
    size: { w: 1, h: 1 },
    cost: { log: 2 },
  },

  // ── Phase 4+ storage buildings ──────────────────────────────────────
  stockpile: {
    id: 'stockpile', name: 'Stockpile', category: 'storage',
    size: { w: 2, h: 2 },
    cost: { log: 8 },
    capacity: 200,
    acceptedCategories: ['wood', 'stone', 'misc'],
    storageType: 'general_storage',
    priority: 2,
  },
  granary: {
    id: 'granary', name: 'Basic Granary', category: 'storage',
    size: { w: 2, h: 2 },
    cost: { log: 12, stone: 4 },
    capacity: 300,
    acceptedCategories: ['food', 'crop'],
    storageType: 'granary',
    priority: 1,  // highest priority
    constructionTicks: 900,
    placeable: true,
    upgradeCost: { log: 8, stone: 3 },
  },
  woodyard: {
    id: 'woodyard', name: 'Wood Yard', category: 'storage',
    size: { w: 2, h: 1 },
    cost: { log: 6 },
    capacity: 150,
    acceptedCategories: ['wood'],
    storageType: 'general_storage',
    priority: 2,
  },
  house: {
    id: 'house', name: 'Wooden House', category: 'housing',
    size: { w: 2, h: 2 }, cost: { log: 15, stone: 3 },
    capacity: 4, constructionTicks: 900, placeable: true,
  },
  builder_hut: {
    id: 'builder_hut', name: 'Builder Hut', category: 'workplace',
    size: { w: 2, h: 2 }, cost: { log: 12, stone: 2 },
    workerSlots: 3, workJob: 'builder', constructionTicks: 800, placeable: true,
  },
  sawmill: {
    id: 'sawmill', name: 'Sawmill', category: 'workplace', size: { w: 2, h: 2 },
    cost: { log: 14, stone: 4 }, workerSlots: 2, workJob: 'carpenter',
    recipes: ['make_planks', 'make_timber'], placeable: true,
  },
  carpenter_workshop: {
    id: 'carpenter_workshop', name: 'Carpenter Workshop', category: 'workplace', size: { w: 2, h: 2 },
    cost: { log: 12, stone: 3 }, workerSlots: 2, workJob: 'carpenter',
    recipes: ['make_wooden_pickaxe', 'make_wooden_axe', 'make_fishing_rod', 'make_bow'], placeable: true,
  },
  brickworks: {
    id: 'brickworks', name: 'Brickworks', category: 'workplace', size: { w: 2, h: 2 },
    cost: { log: 12, stone: 5 }, workerSlots: 2, workJob: 'brickmaker',
    recipes: ['shape_bricks'], placeable: true,
  },
  brick_drying_rack: {
    id: 'brick_drying_rack', name: 'Brick Drying Yard', category: 'workplace', size: { w: 2, h: 1 },
    cost: { log: 6 }, workerSlots: 0, recipes: ['dry_bricks'], placeable: true,
  },
  stonecutter: {
    id: 'stonecutter', name: 'Stonecutter', category: 'workplace', size: { w: 2, h: 2 },
    cost: { log: 8, stone: 10 }, workerSlots: 2, workJob: 'mason',
    recipes: ['cut_stone'], placeable: true,
  },
  charcoal_kiln: {
    id: 'charcoal_kiln', name: 'Charcoal Kiln', category: 'workplace', size: { w: 2, h: 2 },
    cost: { log: 12, stone: 4 }, workerSlots: 2, workJob: 'charcoal_maker',
    recipes: ['make_charcoal'], placeable: true,
  },
  smeltery: {
    id: 'smeltery', name: 'Smeltery', category: 'workplace', size: { w: 2, h: 2 },
    cost: { log: 14, stone: 12 }, workerSlots: 2, workJob: 'smelter',
    recipes: ['smelt_iron'], placeable: true,
  },
  blacksmith_forge: {
    id: 'blacksmith_forge', name: "Blacksmith's Forge", category: 'workplace', size: { w: 2, h: 2 },
    cost: { log: 10, stone: 14 }, workerSlots: 2, workJob: 'blacksmith',
    recipes: ['forge_iron_pickaxe', 'forge_iron_axe', 'forge_iron_sword', 'forge_iron_armor', 'make_leather_armor'], placeable: true,
  },
  windmill: {
    id: 'windmill', name: 'Windmill', category: 'workplace', size: { w: 2, h: 2 },
    cost: { log: 18, stone: 6 }, workerSlots: 2, workJob: 'miller',
    recipes: ['mill_flour'], placeable: true,
  },
  bakery: {
    id: 'bakery', name: 'Bakery', category: 'workplace', size: { w: 2, h: 2 },
    cost: { plank: 12, stone: 8 }, workerSlots: 2, workJob: 'baker',
    recipes: ['bake_bread'], placeable: true,
  },
  chicken_coop: {
    id: 'chicken_coop', name: 'Chicken Coop', category: 'workplace', size: { w: 2, h: 2 },
    cost: { log: 10, fibre: 4 }, workerSlots: 1, workJob: 'animal_handler',
    animalCapacity: 8, allowedAnimals: ['chicken'], constructionTicks: 700, placeable: true,
  },
  animal_trap: {
    id: 'animal_trap', name: 'Animal Trap / Cage', category: 'utility', size: { w: 1, h: 1 },
    cost: { log: 3, fibre: 2 }, trapCapacity: 1,
    allowedAnimals: ['chicken', 'cow', 'sheep', 'goat', 'pig', 'boar', 'deer', 'rabbit'],
    constructionTicks: 250, placeable: true,
  },
  animal_pen: {
    id: 'animal_pen', name: 'Animal Pen', category: 'workplace', size: { w: 3, h: 2 },
    cost: { log: 14, stone: 3 }, workerSlots: 1, workJob: 'animal_handler',
    animalCapacity: 8, allowedAnimals: ['cow', 'sheep', 'goat', 'pig', 'boar', 'deer', 'rabbit'],
    constructionTicks: 900, placeable: true,
  },
  barracks: {
    id: 'barracks', name: 'Barracks', category: 'workplace', size: { w: 3, h: 2 },
    cost: { log: 20, stone: 12 }, workerSlots: 3, workJob: 'soldier',
    constructionTicks: 1200, placeable: true,
  },
  training_ground: {
    id: 'training_ground', name: 'Training Ground', category: 'workplace', size: { w: 3, h: 2 },
    cost: { log: 14, stone: 8 }, workerSlots: 4, workJob: 'soldier',
    constructionTicks: 900, placeable: true,
  },
  guard_post: {
    id: 'guard_post', name: 'Guard Post', category: 'workplace', size: { w: 2, h: 2 },
    cost: { log: 12, stone: 5 }, workerSlots: 2, workJob: 'guard',
    constructionTicks: 800, placeable: true,
  },
  watchtower: {
    id: 'watchtower', name: 'Watchtower', category: 'workplace', size: { w: 2, h: 2 },
    cost: { log: 16, stone: 8 }, workerSlots: 1, workJob: 'guard',
    constructionTicks: 1000, placeable: true,
  },
  clinic: {
    id: 'clinic', name: 'Clinic', category: 'workplace', size: { w: 2, h: 2 },
    cost: { log: 12, stone: 8 }, workerSlots: 2, workJob: 'healer',
    constructionTicks: 900, placeable: true,
  },
  kitchen: {
    id: 'kitchen', name: 'Kitchen', category: 'workplace', size: { w: 2, h: 2 },
    cost: { log: 10, stone: 6 }, workerSlots: 2, workJob: 'cook',
    recipes: ['cook_meal'], placeable: true,
  },
  improved_granary: {
    id: 'improved_granary', name: 'Improved Granary', category: 'storage',
    size: { w: 2, h: 2 }, cost: {}, capacity: 500,
    acceptedCategories: ['food', 'crop'], storageType: 'granary', priority: 1,
    upgradeCost: { log: 12, stone: 6 }, placeable: false,
  },
  stone_granary: {
    id: 'stone_granary', name: 'Stone Granary', category: 'storage',
    size: { w: 2, h: 2 }, cost: {}, capacity: 800,
    acceptedCategories: ['food', 'crop'], storageType: 'granary', priority: 1,
    upgradeCost: { log: 16, stone: 12 }, placeable: false,
  },
  advanced_granary: {
    id: 'advanced_granary', name: 'Advanced Granary', category: 'storage',
    size: { w: 3, h: 2 }, cost: {}, capacity: 1200,
    acceptedCategories: ['food', 'crop'], storageType: 'granary', priority: 1,
    upgradeCost: {}, placeable: false,
  },
};
