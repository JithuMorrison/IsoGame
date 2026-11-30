import test from 'node:test';
import assert from 'node:assert/strict';

import { FarmingSystem } from '../src/game/core/FarmingSystem.js';
import { FoodSystem } from '../src/game/core/FoodSystem.js';
import { WildlifeSystem } from '../src/game/core/WildlifeSystem.js';

function worldMapStub() {
  const objects = new Map();
  return {
    addObject({ type, x, y, data }) {
      const key = `${x},${y}`;
      const item = { id: `${type}_${x}_${y}`, type, x, y, data: data ?? {} };
      const list = objects.get(key) ?? [];
      list.push(item);
      objects.set(key, list);
      return item;
    },
    getObjects(x, y) { return objects.get(`${x},${y}`) ?? []; },
    removeObject(id) {
      for (const [key, list] of objects) {
        objects.set(key, list.filter(item => item.id !== id));
      }
    },
    isWalkable() { return true; },
  };
}

test('FarmingSystem completes plant, growth and harvest cycle', () => {
  const world = worldMapStub();
  const farming = new FarmingSystem(world, {}, { push() {} });
  const plot = farming.createPlot('plot-test', 10, 10, 2);
  assert.equal(farming.plant(plot.id), true);
  assert.equal(plot.state, 'growing');
  for (let i = 0; i < plot.growthTicks; i++) farming.tick();
  assert.equal(plot.state, 'ready');
  assert.equal(farming.harvest(plot.id), 4);
  assert.equal(plot.state, 'empty');
});

test('FoodSystem feeds hungry villagers and alerts when empty', () => {
  const storageSystem = {
    getBuilding() { return { storageType: 'granary' }; },
  };
  const notifications = [];
  const ledger = new Map();
  const inventory = {
    findStored(itemId) {
      return ledger.get(itemId) ? [{ locationId: 'granary_camp', qty: 1 }] : [];
    },
    remove(locationId, itemId) {
      if (!ledger.has(itemId)) return 0;
      ledger.delete(itemId);
      return 1;
    },
  };
  const food = new FoodSystem(inventory, storageSystem, {
    push(message) { notifications.push(message); },
  });
  const villager = { needs: { hunger: 10 } };

  ledger.set('berry', 1);
  assert.equal(food.feed(villager).fed, true);
  assert.equal(villager.needs.hunger, 38);

  villager.needs.hunger = 10;
  const result = food.feed(villager);
  assert.equal(result.fed, false);
  assert.match(notifications[0], /No food available/);
});

test('WildlifeSystem tracks spawn, flee movement and hunt drops', () => {
  const world = worldMapStub();
  const wildlife = new WildlifeSystem(world);
  const deer = wildlife.spawn('deer', 20, 20);

  assert.equal(deer.alive, true);
  assert.equal(wildlife.nearest('deer', { position: { x: 20, y: 20 } }).id, deer.id);
  const drops = wildlife.hunt(deer);
  assert.equal(deer.alive, false);
  assert.deepEqual(drops, { meat: 3, hide: 1 });
});
