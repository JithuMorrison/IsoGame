import test from 'node:test';
import assert from 'node:assert/strict';
import { EconomySystem } from '../src/game/core/EconomySystem.js';
import { FoodSystem } from '../src/game/core/FoodSystem.js';
import { Inventory } from '../src/game/core/Inventory.js';
import { SettlementSystem } from '../src/game/core/SettlementSystem.js';
import { StorageSystem } from '../src/game/core/StorageSystem.js';
import { TASK_STATES, TaskEngine } from '../src/game/core/TaskEngine.js';

const clock = { tick: 0, getTimeString: () => 'Day 1 · Spring · 06:00 AM' };

function makeSettlement({ housing = 20 } = {}) {
  const economy = new EconomySystem();
  const villagers = {
    people: [],
    getAll() { return this.people; },
    addVillager(person) { this.people.push(person); },
    removeVillager(id) { this.people = this.people.filter(person => person.id !== id); },
  };
  const inventory = new Inventory();
  const storageSystem = new StorageSystem(inventory);
  storageSystem.registerBuilding('store', {
    capacity: 100,
    acceptedCategories: ['all'],
    storageType: 'granary',
  });
  const constructionSystem = {
    getBuildings: () => [{ id: 'house', housingCapacity: housing }],
    updateHousing: () => {},
  };
  const worldMap = { isWalkable: () => true };
  const pathfinder = { findPath: (_map, _sx, _sy, ex, ey) => [{ x: ex, y: ey }] };
  const notifications = { push() {} };
  const system = new SettlementSystem({
    seed: 42, economy, villagers, worldMap, pathfinder,
    camp: { x: 10, y: 10 }, inventory, storageSystem, constructionSystem, notifications,
  });
  return { system, economy, villagers, inventory, storageSystem };
}

test('economy validates transfers and records each treasury movement', () => {
  const economy = new EconomySystem();
  assert.equal(economy.transfer('treasury', 'missing', 5, 'invalid').success, false);
  assert.equal(economy.transfer('treasury', 'welfare_fund', 0, 'invalid').success, false);
  assert.equal(economy.registerAccount('wallet:test', 0).success, true);
  assert.equal(economy.transfer('treasury', 'wallet:test', 25, 'Test wage', 10, 'Day 1').success, true);
  const snapshot = economy.getSnapshot();
  assert.equal(snapshot.treasury, 575);
  assert.equal(snapshot.ledger[0].reason, 'Test wage');
  assert.equal(snapshot.ledger[0].amount, 25);
  assert.equal(snapshot.ledger[0].source, 'treasury');
  assert.equal(snapshot.ledger[0].destination, 'wallet:test');
  assert.equal(snapshot.ledger[0].tick, 10);
});

test('workers receive daily wages and broke villagers use a capped free-food ration', () => {
  const economy = new EconomySystem();
  const villager = { id: 'worker', name: { first: 'Ari' }, job: 'gatherer' };
  economy.tick(480, [villager], clock);
  assert.equal(economy.getBalance('wallet:worker'), 1);
  const paidMeal = economy.purchaseFood(villager, 'berry', 480, clock);
  assert.equal(paidMeal.success, true);
  assert.equal(paidMeal.subsidized, false);

  const freeMeal = economy.purchaseFood(villager, 'berry', 480, clock);
  assert.equal(freeMeal.success, true);
  assert.equal(freeMeal.subsidized, true);
  assert.equal(economy.getBalance('welfare_fund'), 299);
  assert.equal(economy.purchaseFood(villager, 'berry', 480, clock).success, false);
});

test('FoodSystem charges or subsidizes through the ledger before restoring hunger', () => {
  const economy = new EconomySystem();
  const inventory = new Inventory();
  const storage = new StorageSystem(inventory);
  storage.registerBuilding('granary', { capacity: 20, acceptedCategories: ['food'], storageType: 'granary' });
  inventory.add('granary', 'berry', 2, 'stored');
  const food = new FoodSystem(inventory, storage, { push() {} }, economy);
  const villager = {
    id: 'hungry', name: { first: 'Mira' }, needs: { hunger: 10 },
  };

  const result = food.feed(villager, clock);
  assert.deepEqual({ fed: result.fed, subsidized: result.subsidized }, { fed: true, subsidized: true });
  assert.equal(villager.needs.hunger, 38);
  assert.equal(inventory.getTotals().berry.stored, 1);
  assert.equal(economy.getLedger()[0].reason, 'Welfare ration: Berry');
});

test('neighbours change stocks, recruitment is quoted, and caravan trades affect stock and ledger', () => {
  const { system, economy, inventory } = makeSettlement();
  const before = system.getNeighbors()[0].stock.log;
  system.tick(480, clock);
  assert.notEqual(system.getNeighbors()[0].stock.log, before);
  assert.ok(economy.getLedger().some(entry => entry.reason.includes('Regional trade income')));

  const quote = system.getRecruitmentQuote('settlement_north', {}, 100);
  assert.equal(quote.canRequest, true);
  assert.equal(quote.likelihood, 'Likely');
  const strictQuote = system.getRecruitmentQuote('settlement_north', {
    jobId: 'blacksmith',
    minAttributes: { strength: 18 },
    skillId: 'mining',
    minSkill: 20,
  }, 1000);
  assert.ok(strictQuote.fee > quote.fee);
  assert.ok(strictQuote.waitTicks > quote.waitTicks);
  assert.ok(strictQuote.chance < quote.chance);
  assert.equal(system.getRecruitmentQuote('settlement_north', {}, 10.5).canRequest, false);
  assert.equal(system.requestRecruitment('settlement_north', {}, 100, 480, clock).success, true);

  const caravan = system.getCaravan();
  assert.ok(caravan);
  const breadQuote = system.getTradeQuote('bread');
  const bought = system.trade('buy', 'bread', 2, 480, clock);
  assert.equal(bought.success, true);
  assert.ok(system.getTradeQuote('bread').buy >= breadQuote.buy);
  assert.equal(inventory.getTotals().bread.stored, 2);
  inventory.add('store', 'berry', 3, 'stored');
  const sold = system.trade('sell', 'berry', 2, 480, clock);
  assert.equal(sold.success, true);
  assert.equal(inventory.getTotals().berry.stored, 1);
  assert.ok(economy.getLedger().some(entry => entry.reason.includes('Bought 2 Bread')));
  assert.ok(economy.getLedger().some(entry => entry.reason.includes('Sold 2 Berry')));
});

test('visitors require housing and food before acceptance', () => {
  const { system, inventory, villagers } = makeSettlement({ housing: 0 });
  system.tick(960, clock);
  const visitor = system.arrivals.find(item => item.kind !== 'recruit');
  assert.ok(visitor);
  const edgePosition = { ...visitor.character.position };
  assert.notDeepEqual(edgePosition, { x: 10, y: 10 }, 'visitor starts at the map edge');
  assert.equal(visitor.destination, 'Settlement Camp');
  visitor.character.position = { x: 10, y: 10 };
  visitor.character.path = [];
  system.tick(961, clock);
  assert.equal(visitor.status, 'arrived');
  assert.equal(system.canAcceptArrival(visitor.id).reason, 'No free housing capacity');

  system.constructionSystem.getBuildings = () => [{ id: 'house', housingCapacity: 20 }];
  assert.equal(system.canAcceptArrival(visitor.id).reason, 'Store food before accepting a visitor');
  inventory.add('store', 'bread', 2, 'stored');
  assert.equal(system.acceptArrival(visitor.id, 962, clock).success, true);
  assert.equal(visitor.character._pendingArrival, false);
  assert.equal(villagers.getAll().includes(visitor.character), true);
});

test('a successful recruitment resolves after its wait and walks in from an edge', () => {
  const { system, villagers } = makeSettlement();
  system.tick(480, clock);
  assert.equal(system.requestRecruitment('settlement_north', {}, 100, 480, clock).success, true);
  const request = system.recruitments[0];
  request.chance = 1;
  system.tick(request.resolveAt, clock);

  assert.equal(request.status, 'travelling');
  const recruit = system.arrivals.find(arrival => arrival.kind === 'recruit');
  assert.ok(recruit.character.path.length > 0);
  assert.notDeepEqual(recruit.character.position, { x: 10, y: 10 });
  recruit.character.position = { x: 10, y: 10 };
  recruit.character.path = [];
  system.tick(request.resolveAt + 1, clock);
  assert.equal(request.status, 'joined');
  assert.equal(recruit.status, 'accepted');
  assert.equal(recruit.character._pendingArrival, false);
  assert.equal(villagers.getAll().includes(recruit.character), true);
});

test('TaskEngine food interruption delegates to the economy-aware FoodSystem', () => {
  let fedWithClock = null;
  const engine = new TaskEngine({
    foodSystem: {
      feed(character, suppliedClock) {
        fedWithClock = suppliedClock;
        character.needs.hunger += 28;
        return { fed: true, itemId: 'berry' };
      },
    },
  });
  const villager = {
    task: 'Looking for food',
    taskState: TASK_STATES.SEEK_FOOD,
    _resumeState: TASK_STATES.PERFORM,
    activityIcon: '🍖',
    needs: { hunger: 10 },
  };

  engine._tickSeekFood(villager, clock);
  assert.equal(fedWithClock, clock);
  assert.equal(villager.needs.hunger, 38);
  assert.equal(villager.task, 'Ate berry');
  assert.equal(villager.taskState, TASK_STATES.PERFORM);
  assert.equal(villager._resumeState, null);
});
