import test from 'node:test';
import assert from 'node:assert/strict';
import { JobSystem } from '../src/game/core/JobSystem.js';
import { ProphecySystem } from '../src/game/core/ProphecySystem.js';

function makeVillager(id, overrides = {}) {
  return {
    id,
    name: { first: id, last: 'Villager' },
    job: null,
    needs: { health: 100, energy: 100, hunger: 100 },
    skills: {},
    attributes: { strength: 10 },
    equipment: { mainHand: null },
    position: { x: 2, y: 2 },
    path: [],
    ...overrides,
  };
}

function makeSystem() {
  const jobSystem = new JobSystem();
  const buildings = new Map();
  const constructionSystem = {
    buildings,
    projects: new Map(),
    getOptions: () => [
      { buildId: 'brick_house', name: 'Brick House', kind: 'building' },
    ],
    getBuildings: () => [],
    validatePlacement: () => ({ valid: true, reason: '' }),
    place: () => ({ valid: true, project: { id: 'site_1', name: 'Brick House' } }),
    manageWorker: () => ({ success: true }),
    cancel: () => true,
  };
  const inventory = {
    getTotals: () => ({
      iron_ingot: { stored: 10 },
      timber: { stored: 10 },
    }),
    getAt: () => 0,
    move: () => true,
  };
  const system = new ProphecySystem({
    jobSystem,
    constructionSystem,
    storageSystem: {
      getBuilding: () => null,
      getAvailableSpace: () => 0,
      getBuildings: () => [],
    },
    inventory,
    resourceNodes: { getAll: () => [] },
    wildlifeSystem: { nearest: () => null },
    farmingSystem: { plots: new Map() },
    productionSystem: {
      scheduleSystem: null,
      validateRecipe: () => ({ valid: true, reason: '' }),
      setRecipe: () => ({ success: true }),
    },
    activitySystem: { repairTool: () => ({ success: true }) },
    taskEngine: { _startDeliver() {} },
    pathfinder: { findPath: () => [] },
    worldMap: { isWalkable: () => true },
  });
  return { system, jobSystem, constructionSystem, buildings };
}

test('Prophecy recipient tags are unique and removing one preserves the others', () => {
  const { system } = makeSystem();
  assert.equal(system.addRecipient('arin'), true);
  assert.equal(system.addRecipient('mira'), true);
  assert.equal(system.addRecipient('arin'), false);
  assert.equal(system.removeRecipient('arin'), true);
  assert.deepEqual(system.getRecipientIds(), ['mira']);
});

test('Prophecy suggestions only expose structured commands and reject arbitrary text', () => {
  const { system } = makeSystem();
  const suggestions = system.getSuggestions('Build br');
  assert.deepEqual(suggestions.map(command => command.text), ['Build Brick House']);
  const result = system.validate('Build a flying castle', [], {}, []);
  assert.equal(result.validCommand, false);
  assert.equal(result.canSend, false);
});

test('Prophecy validates specialist skills per recipient', () => {
  const { system, buildings } = makeSystem();
  buildings.set('forge_1', { id: 'forge_1', buildingId: 'blacksmith_forge', workers: [] });
  const unqualified = makeVillager('mira');
  const qualified = makeVillager('arin', {
    skills: { blacksmithing: { level: 10 } },
  });
  system.tick(0, [unqualified, qualified], null);
  const result = system.validate(
    'Craft Forge an iron sword',
    ['mira', 'arin'],
    { workstationId: 'forge_1' },
    [unqualified, qualified],
  );
  assert.deepEqual(result.recipients.map(entry => entry.status), ['Invalid', 'Valid']);
  assert.match(result.recipients[0].reason, /blacksmithing level 10/);
});

test('Group work orders allocate the requested quantity across eligible recipients', () => {
  const { system, jobSystem } = makeSystem();
  const villagers = ['arin', 'mira', 'dalen'].map(id => makeVillager(id));
  system.tick(0, villagers, null);
  villagers.forEach(villager => system.addRecipient(villager.id));
  const result = system.submit('Chop wood', { quantity: 10 }, 4, null);
  assert.equal(result.success, true);
  assert.equal(result.order.recipients.length, 3);
  assert.deepEqual(
    villagers.map(villager => villager._prophecyOrder.quantity),
    [4, 3, 3],
  );
  assert.deepEqual(villagers.map(villager => jobSystem.getJob(villager.id)), [
    'woodcutter', 'woodcutter', 'woodcutter',
  ]);
});

test('An invalid replacement leaves the villager current order active', () => {
  const { system } = makeSystem();
  const villager = makeVillager('arin', {
    path: [{ x: 3, y: 2 }],
    targetPosition: { x: 3, y: 2 },
  });
  system.tick(0, [villager], null);
  system.addRecipient(villager.id);

  const original = system.submit('Explore this location', { location: { x: 4, y: 3 } }, 1);
  assert.equal(original.success, true);
  assert.equal(villager.path.length, 0);
  assert.equal(villager.targetPosition, null);

  const replacement = system.submit(
    'Build a flying castle',
    {},
    2,
    null,
    'eligible',
    { orderId: original.order.id, villagerId: villager.id },
  );
  assert.equal(replacement.success, false);
  assert.equal(system.getOrder(original.order.id).recipients[0].status, 'Queued');
  assert.equal(villager._prophecyOrder.orderId, original.order.id);
});
