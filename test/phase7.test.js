import test from 'node:test';
import assert from 'node:assert/strict';

import { ConstructionSystem } from '../src/game/core/ConstructionSystem.js';
import { Inventory } from '../src/game/core/Inventory.js';
import { StorageSystem } from '../src/game/core/StorageSystem.js';
import { WorldMap } from '../src/game/world/WorldMap.js';
import { MAP_W, MAP_H } from '../src/game/constants.js';
import { registry } from '../src/game/core/DataRegistry.js';
import { JobSystem } from '../src/game/core/JobSystem.js';

function setup() {
  registry.init();
  const worldMap = new WorldMap();
  worldMap.loadTerrain(Array.from({ length: MAP_H }, () => Array(MAP_W).fill('grass')));
  const inventory = new Inventory();
  const storageSystem = new StorageSystem(inventory);
  storageSystem.registerBuilding('store', {
    capacity: 1000,
    acceptedCategories: ['wood', 'stone', 'food', 'crop', 'misc'],
  });
  inventory.add('store', 'log', 100, 'stored');
  inventory.add('store', 'stone', 100, 'stored');
  const notices = [];
  const construction = new ConstructionSystem({
    worldMap,
    inventory,
    storageSystem,
    pathfinder: { invalidateCache() {} },
    notifications: { push(message) { notices.push(message); } },
  });
  return { worldMap, inventory, storageSystem, construction, notices };
}

test('construction validates terrain, reserves costs and builds after builder work', () => {
  const { worldMap, inventory, construction } = setup();

  assert.equal(construction.validatePlacement('house', 10, 10).valid, true);
  worldMap.setTile(11, 10, 'water');
  assert.match(construction.validatePlacement('house', 10, 10).reason, /not buildable/);
  worldMap.setTile(11, 10, 'grass');

  const result = construction.place('house', 10, 10);
  assert.equal(result.valid, true);
  assert.equal(inventory.getAt('store', 'log', 'stored'), 85);
  assert.equal(inventory.getAt(result.project.id, 'log', 'reserved'), 15);

  let completed = false;
  for (let tick = 0; tick < result.project.constructionTicks; tick++) {
    completed = construction.work(result.project.id).complete;
  }
  assert.equal(completed, true);
  assert.equal(construction.getBuildings()[0].capacity, 4);
  assert.equal(worldMap.getObjects(10, 10).some(object => object.type === 'house'), true);
  assert.equal(inventory.getAt(result.project.id, 'log', 'reserved'), 0);
});

test('cancelled blueprints refund reserved costs and occupied tiles reject placement', () => {
  const { construction, inventory } = setup();
  const first = construction.place('house', 10, 10);
  assert.equal(first.valid, true);
  assert.equal(construction.validatePlacement('house', 11, 11).valid, false);

  assert.equal(construction.cancel(first.project.id), true);
  assert.equal(inventory.getAt('store', 'log', 'stored'), 100);
});

test('road placement updates terrain and bridges require water connected to shore', () => {
  const { worldMap, construction } = setup();
  assert.equal(construction.place('road', 5, 5).valid, true);
  assert.equal(worldMap.getTile(5, 5), 'path_brick');

  worldMap.setTile(6, 6, 'water');
  assert.equal(construction.validatePlacement('bridge', 6, 6).valid, true);
  assert.equal(construction.place('bridge', 6, 6).valid, true);
  assert.equal(worldMap.getTile(6, 6), 'bridge');
  assert.equal(worldMap.isWalkable(6, 6), true);
});

test('granary upgrade consumes resources and updates storage capacity', () => {
  const { construction, storageSystem, inventory } = setup();
  storageSystem.registerBuilding('granary-1', {
    capacity: 300, acceptedCategories: ['food', 'crop'], storageType: 'granary',
  });
  construction.registerExisting({
    id: 'granary-1', buildingId: 'granary', name: 'Basic Granary',
    x: 2, y: 2, size: { w: 2, h: 2 }, capacity: 300,
  });

  const result = construction.upgradeGranary('granary-1');
  assert.equal(result.success, true);
  assert.equal(storageSystem.getBuilding('granary-1').capacity, 500);
  assert.equal(inventory.getAt('store', 'log', 'stored'), 88);
});

test('housing assigns residents only to homes and workplace controls gate workers', () => {
  const { construction, notices } = setup();
  const jobSystem = new JobSystem();
  const villagers = [
    { id: 'v1', name: { first: 'Ada' }, position: { x: 1, y: 1 }, home: null },
    { id: 'v2', name: { first: 'Bea' }, position: { x: 1, y: 1 }, home: null },
  ];
  construction.registerExisting({ id: 'granary', buildingId: 'granary', x: 2, y: 2, capacity: 300 });
  construction.registerExisting({ id: 'home', buildingId: 'house', x: 3, y: 3, capacity: 4, housingCapacity: 1 });
  construction.updateHousing(villagers);
  assert.equal(villagers[0].home, 'home');
  assert.equal(villagers[1].home, null);
  assert.match(notices[0], /homeless/);

  construction.registerExisting({
    id: 'builders', buildingId: 'builder_hut', x: 5, y: 5,
    workerSlots: 3, workers: [], target: 0, priority: 3, state: 'active',
  });
  assert.equal(construction.manageWorker('builders', 'v1', villagers, jobSystem).success, true);
  assert.equal(construction.canWorkerWork('v1'), true);
  assert.equal(jobSystem.getPriority('v1'), 3);
  assert.equal(construction.setWorkplacePriority('builders', 1, jobSystem), true);
  assert.equal(jobSystem.getPriority('v1'), 1);
  assert.equal(construction.manageWorker('builders', 'v2', villagers, jobSystem, 1).success, true);
  assert.equal(jobSystem.getPriority('v2'), 1);
  construction.setWorkplaceState('builders', 'paused');
  assert.equal(construction.canWorkerWork('v1'), false);
  construction.setWorkplaceTarget('builders', 12);
  assert.equal(construction.buildings.get('builders').target, 12);
});
