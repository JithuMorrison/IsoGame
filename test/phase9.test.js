import test from 'node:test';
import assert from 'node:assert/strict';

import { ActivitySystem } from '../src/game/core/ActivitySystem.js';
import { ConstructionSystem } from '../src/game/core/ConstructionSystem.js';
import { Inventory } from '../src/game/core/Inventory.js';
import { ProductionSystem } from '../src/game/core/ProductionSystem.js';
import { StorageSystem } from '../src/game/core/StorageSystem.js';
import { RECIPE_DEFS } from '../src/game/data/recipes.js';
import { resolveTool } from '../src/game/data/tools.js';
import { MAP_H, MAP_W } from '../src/game/constants.js';
import { WorldMap } from '../src/game/world/WorldMap.js';

function setup(buildingId, recipeId, worker = null, weather = { weather: 'sunny', isRaining: () => false }) {
  const inventory = new Inventory();
  const storage = new StorageSystem(inventory);
  storage.registerBuilding('store', {
    capacity: 1000, acceptedCategories: ['all'], storageType: 'general_storage',
  });
  const building = {
    id: 'workplace-1',
    buildingId,
    name: 'Test Workplace',
    recipeId,
    workers: worker ? [worker.id] : [],
    state: 'active',
    target: 0,
    produced: {},
    inputTargets: {},
    outputTargets: {},
  };
  const construction = {
    buildings: new Map([[building.id, building]]),
    getBuildings() { return Array.from(this.buildings.values()); },
  };
  const jobSystem = { isPaused: () => false };
  const production = new ProductionSystem({
    inventory,
    storageSystem: storage,
    constructionSystem: construction,
    weatherSystem: weather,
    scheduleSystem: { isOnShift: () => true },
    jobSystem,
  });
  return { inventory, storage, building, construction, production };
}

function worker(job, skillId, skillLevel = 20) {
  return {
    id: 'worker-1',
    job,
    skills: { [skillId]: { level: skillLevel, xp: 0 } },
    potential: { [skillId]: 100 },
    attributes: { intelligence: 10, luck: 10 },
  };
}

test('recipe validation reports missing workstation, profession, skill and inputs', () => {
  const blacksmith = worker('blacksmith', 'blacksmithing', 4);
  const { building, production } = setup('sawmill', 'make_planks', blacksmith);

  assert.match(production.validateRecipe('forge_iron_sword', { actor: blacksmith, building }).reason, /Blacksmith's Forge/);
  building.buildingId = 'blacksmith_forge';
  building.recipeId = 'forge_iron_sword';
  assert.match(production.validateRecipe('forge_iron_sword', { actor: blacksmith, building }).reason, /blacksmithing 4\/10/);
  blacksmith.skills.blacksmithing.level = 20;
  assert.match(production.validateRecipe('forge_iron_sword', { actor: blacksmith, building }).reason, /Missing iron_ingot/);
  blacksmith.needs = { health: 5, energy: 100, hunger: 100 };
  assert.equal(
    production.validateRecipe('forge_iron_sword', { actor: blacksmith, building }).reason,
    'Worker is too injured to craft',
  );
});

test('sawmill refills inputs, produces planks and sends outputs to storage', () => {
  const carpenter = worker('carpenter', 'carpentry');
  const { inventory, building, production } = setup('sawmill', 'make_planks', carpenter);
  inventory.add('store', 'log', 8, 'stored');

  for (let tick = 1; tick <= 101; tick++) production.tick(tick, [carpenter], {});

  assert.equal(building.produced.plank, 4);
  assert.equal(inventory.getAt('store', 'plank', 'stored'), 4);
  assert.equal(building.productionStatus, 'Working');
});

test('construction consumes produced planks and returns them to wood storage on cancellation', () => {
  const inventory = new Inventory();
  const storage = new StorageSystem(inventory);
  storage.registerBuilding('store', {
    capacity: 1000, acceptedCategories: ['all'], storageType: 'general_storage',
  });
  inventory.add('store', 'plank', 20, 'stored');
  inventory.add('store', 'stone', 8, 'stored');
  const worldMap = new WorldMap();
  worldMap.loadTerrain(Array.from({ length: MAP_H }, () => Array(MAP_W).fill('grass')));
  const construction = new ConstructionSystem({
    worldMap, inventory, storageSystem: storage, pathfinder: { invalidateCache() {} },
  });

  const result = construction.place('bakery', 10, 10);
  assert.equal(result.valid, true);
  assert.equal(inventory.getAt('store', 'plank', 'stored'), 8);
  assert.equal(inventory.getAt(result.project.id, 'plank', 'reserved'), 12);
  assert.equal(construction.cancel(result.project.id), true);
  assert.equal(inventory.getAt('store', 'plank', 'stored'), 20);
});

test('workplace recipe and buffer controls reject unsupported items and retain exact blocker', () => {
  const carpenter = worker('carpenter', 'carpentry');
  const { inventory, building, production } = setup('sawmill', 'make_planks', carpenter);
  assert.equal(production.setBufferTarget(building.id, 'inputs', 'log', 4), true);
  assert.equal(production.setBufferTarget(building.id, 'inputs', 'stone', 4), false);
  assert.equal(production.setRecipe(building.id, 'make_timber').success, true);

  inventory.add('store', 'log', 3, 'stored');
  production.tick(1, [carpenter], {});
  assert.match(building.productionReason, /Missing plank/);
});

test('output buffer limit blocks production and overview traces supplier chains', () => {
  const carpenter = worker('carpenter', 'carpentry');
  const { inventory, building, construction, production } = setup('sawmill', 'make_planks', carpenter);
  const workshop = {
    id: 'workplace-2',
    buildingId: 'carpenter_workshop',
    name: 'Carpenter Workshop',
    recipeId: 'make_wooden_axe',
    workers: [],
    state: 'active',
    target: 0,
    produced: {},
    inputTargets: {},
    outputTargets: { wooden_axe: 50 },
  };
  construction.buildings.set(workshop.id, workshop);
  building.outputTargets.plank = 0;
  inventory.add('store', 'log', 8, 'stored');
  production.tick(1, [carpenter], {});

  assert.equal(building.productionStatus, 'Blocked');
  assert.match(building.productionReason, /Output buffer full/);
  const overview = production.getOverview();
  const axe = overview.find(entry => entry.buildingId === workshop.id);
  assert.equal(axe.inputs.find(input => input.itemId === 'plank').supplierName, 'Test Workplace');
  assert.equal(axe.reason, 'No active, eligible worker assigned');
});

test('rain blocks sun-drying with an explicit reason', () => {
  const weather = { weather: 'rain', isRaining: () => true };
  const { inventory, building, production } = setup('brick_drying_rack', 'dry_bricks', null, weather);
  inventory.add('store', 'wet_brick', 3, 'stored');
  production.tick(1, [], {});
  assert.equal(building.productionStatus, 'Blocked');
  assert.equal(building.productionReason, 'Rain delays sun-drying');
});

test('blacksmith quality scales with skill and tool tier improves gathering speed', () => {
  const blacksmith = worker('blacksmith', 'blacksmithing', 100);
  const novice = worker('blacksmith', 'blacksmithing', 10);
  const { building, production } = setup('blacksmith_forge', 'forge_iron_sword', blacksmith);
  const forgeRecipe = RECIPE_DEFS.forge_iron_sword;
  assert.ok(production._qualityTier(blacksmith, building, 10, forgeRecipe) >
    production._qualityTier(novice, building, 10, forgeRecipe));

  const apprentice = worker('blacksmith', 'blacksmithing', 20);
  apprentice.attributes.luck = 7;
  const baseQuality = production._qualityTier(apprentice, building, 0, {
    ...forgeRecipe, materialTier: 1,
  });
  const ironMaterialQuality = production._qualityTier(apprentice, building, 0, forgeRecipe);
  apprentice.equipment = { mainHand: { ...resolveTool('iron_pickaxe_q3'), durability: 100 } };
  const equippedToolQuality = production._qualityTier(apprentice, building, 0, {
    ...forgeRecipe, materialTier: 1,
  });
  assert.ok(ironMaterialQuality > baseQuality);
  assert.ok(equippedToolQuality > baseQuality);

  const activity = new ActivitySystem();
  const character = {
    skills: { mining: { level: 10 } },
    attributes: { strength: 10 },
    efficiency: 1,
  };
  assert.equal(activity.canPerform('mine_stone', character).can, false);
  const wooden = resolveTool('wooden_pickaxe_q1');
  const iron = resolveTool('iron_pickaxe_q3');
  character.equipment = { mainHand: { ...wooden, durability: 100 } };
  const woodenDuration = activity.calcDuration('mine_stone', character);
  character.equipment.mainHand = { ...iron, durability: 100 };
  assert.ok(activity.calcDuration('mine_stone', character) < woodenDuration);
});

test('broken tools remain equipped, block work and can be repaired from stored materials', () => {
  const activity = new ActivitySystem();
  const inventory = new Inventory();
  const storage = new StorageSystem(inventory);
  storage.registerBuilding('store', {
    capacity: 100, acceptedCategories: ['all'], storageType: 'general_storage',
  });
  const tool = resolveTool('wooden_pickaxe_q1');
  const character = {
    id: 'worker-1',
    equipment: { mainHand: { ...tool, durability: 1 } },
  };

  assert.equal(activity.wearTool(character, 'mine_stone'), true);
  assert.equal(character.equipment.mainHand.durability, 0);
  assert.deepEqual(activity.canPerform('mine_stone', character), {
    can: false, reason: 'pickaxe is broken',
  });
  inventory.add('store', 'plank', 1, 'stored');
  assert.deepEqual(activity.repairTool(character, inventory), {
    success: true, materialId: 'plank',
  });
  assert.equal(character.equipment.mainHand.durability, tool.maxDurability);
  assert.equal(inventory.getAt('store', 'plank', 'stored'), 0);
  assert.equal(activity.canPerform('mine_stone', character).can, true);
});
