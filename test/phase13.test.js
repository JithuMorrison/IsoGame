import test from 'node:test';
import assert from 'node:assert/strict';
import { AnimalSystem } from '../src/game/core/AnimalSystem.js';
import { CombatSystem } from '../src/game/core/CombatSystem.js';
import { Inventory } from '../src/game/core/Inventory.js';
import { StorageSystem } from '../src/game/core/StorageSystem.js';
import { WildlifeSystem } from '../src/game/core/WildlifeSystem.js';

function makeStore() {
  const inventory = new Inventory();
  const storage = new StorageSystem(inventory);
  storage.registerBuilding('store', { capacity: 200, acceptedCategories: ['all'] });
  return { inventory, storage };
}

function makeWorld() {
  const objects = new Map();
  let nextId = 1;
  return {
    objects,
    isWalkable: () => true,
    addObject(object) {
      const saved = { ...object, id: `obj_${nextId++}` };
      objects.set(saved.id, saved);
      return saved;
    },
    getObjects(x, y) {
      return Array.from(objects.values()).filter(object => object.x === x && object.y === y);
    },
    removeObject(id) { objects.delete(id); },
  };
}

function makeVillager(overrides = {}) {
  return {
    id: 'handler',
    name: { first: 'Ari', last: 'Vale' },
    job: 'animal_handler',
    position: { x: 10, y: 10 },
    path: [],
    needs: { health: 100, energy: 100 },
    attributes: { strength: 10, agility: 10, luck: 10 },
    skills: {
      animalcare: { level: 100 },
      combat: { level: 10 },
      archery: { level: 0 },
      medicine: { level: 5 },
    },
    potential: { animalcare: 100, combat: 100, archery: 100 },
    equipment: { mainHand: null },
    ...overrides,
  };
}

function makeAnimalFixture() {
  const worldMap = makeWorld();
  const wildlifeSystem = new WildlifeSystem(worldMap);
  const chicken = wildlifeSystem.spawn('chicken', 11, 10);
  const handler = makeVillager();
  const villagers = {
    getAll: () => [handler],
    getById: id => id === handler.id ? handler : null,
  };
  const buildings = [
    { id: 'trap', buildingId: 'animal_trap', x: 12, y: 10, workers: [] },
    { id: 'coop', buildingId: 'chicken_coop', x: 9, y: 10, workers: [handler.id], state: 'active' },
  ];
  const constructionSystem = { getBuildings: () => buildings };
  const { inventory, storage } = makeStore();
  const pathfinder = { findPath: () => [] };
  const notifications = { push() {} };
  const animalSystem = new AnimalSystem({
    seed: 7, wildlifeSystem, constructionSystem, inventory, storageSystem: storage,
    villagers, pathfinder, notifications,
  });
  animalSystem.rng = { next: () => 0 };
  return { animalSystem, chicken, handler, wildlifeSystem, inventory, storage, constructionSystem, villagers, pathfinder, worldMap, notifications };
}

function makeCombatFixture({ villagers = [], buildings = [], inventory, storage } = {}) {
  const people = new Map(villagers.map(villager => [villager.id, villager]));
  const population = {
    getAll: () => Array.from(people.values()),
    getById: id => people.get(id),
  };
  const actualStore = inventory ? { inventory, storage } : makeStore();
  const constructionSystem = { getBuildings: () => buildings };
  return new CombatSystem({
    seed: 321,
    villagers: population,
    constructionSystem,
    wildlifeSystem: new WildlifeSystem(makeWorld()),
    inventory: actualStore.inventory,
    storageSystem: actualStore.storage,
    pathfinder: { findPath: () => [] },
    worldMap: makeWorld(),
    notifications: { push() {} },
  });
}

test('capture consumes bait, uses trap and staffed pen, then transports the tamed animal', () => {
  const { animalSystem, chicken, handler, inventory, wildlifeSystem } = makeAnimalFixture();
  assert.match(animalSystem.startTaming(chicken.id).reason, /bait/);
  inventory.add('store', 'wheat', 1, 'stored');
  assert.equal(animalSystem.startTaming(chicken.id).success, true);

  for (let tick = 1; tick <= 102; tick++) animalSystem.tick(tick);

  assert.equal(wildlifeSystem.animals.get(chicken.id).alive, false);
  assert.equal(animalSystem.animals.size, 1);
  assert.equal(animalSystem.animals.values().next().value.type, 'chicken');
  assert.equal(handler.task, null);
  assert.equal(inventory.getTotals().wheat?.total ?? 0, 0);
});

test('domestic animals need a staffed pen and feed; hens lay eggs and starve when neglected', () => {
  const { animalSystem, inventory } = makeAnimalFixture();
  const hen = { id: 'hen_1', type: 'chicken', penId: 'coop', health: 100, hunger: 100, alive: true };
  animalSystem.animals.set(hen.id, hen);
  inventory.add('store', 'wheat', 1, 'stored');

  animalSystem.tick(480);
  assert.equal(inventory.getTotals().egg.total, 1);
  assert.equal(hen.health, 100);
  for (let day = 2; day <= 6; day++) animalSystem.tick(day * 480);
  assert.equal(hen.alive, false);
  assert.equal(hen.health, 0);
});

test('combat is repeatable and skill, weapon, armour, and fatigue affect combat strength', () => {
  const attacker = makeVillager({ job: 'soldier' });
  const target = makeVillager({
    id: 'target',
    job: null,
    needs: { health: 100, energy: 100 },
    equipment: { mainHand: null, armour: null },
  });
  const first = makeCombatFixture();
  const second = makeCombatFixture();
  const targetA = structuredClone(target);
  const targetB = structuredClone(target);
  const attackA = first.attack(structuredClone(attacker), targetA);
  const attackB = second.attack(structuredClone(attacker), targetB);
  assert.deepEqual(attackA, attackB);
  assert.equal(targetA.needs.health, targetB.needs.health);

  const unarmed = structuredClone(attacker);
  const equipped = structuredClone(attacker);
  equipped.equipment = {
    mainHand: { itemId: 'iron_sword_q2' },
    armour: { itemId: 'iron_armor_q1' },
  };
  assert.ok(first.combatPower(equipped) > first.combatPower(unarmed));
  const tired = structuredClone(equipped);
  tired.needs.energy = 50;
  assert.ok(first.combatPower(tired) < first.combatPower(equipped));

  const attackerWithSword = { ...structuredClone(attacker), equipment: { mainHand: { itemId: 'iron_sword_q2' } } };
  const attackerWithoutSword = structuredClone(attacker);
  const bareTarget = structuredClone(target);
  const armouredTarget = structuredClone(target);
  armouredTarget.equipment.armour = { itemId: 'iron_armor_q1' };
  const noArmourCombat = makeCombatFixture();
  const armourCombat = makeCombatFixture();
  noArmourCombat.attack(attackerWithSword, bareTarget);
  armourCombat.attack(structuredClone(attackerWithSword), armouredTarget);
  assert.ok(armouredTarget.needs.health >= bareTarget.needs.health);
  assert.ok(first.combatPower(attackerWithSword) > first.combatPower(attackerWithoutSword));
});

test('training improves soldiers; clinic heals patients and untreated wounds can become illness', () => {
  const patient = makeVillager({ id: 'patient', job: null, needs: { health: 70, energy: 100 }, injuries: [{ name: 'cut', severity: 2, daysUntreated: 0 }] });
  const healer = makeVillager({ id: 'healer', job: 'healer' });
  const soldier = makeVillager({ id: 'soldier', job: 'soldier', skills: { combat: { level: 1 }, archery: { level: 0 } } });
  const system = makeCombatFixture({
    villagers: [patient, healer, soldier],
    buildings: [
      { id: 'clinic', buildingId: 'clinic', workers: [healer.id], state: 'active' },
      { id: 'ground', buildingId: 'training_ground', workers: [soldier.id], state: 'active' },
    ],
  });

  system.tick(480, { getPhase: () => 'day' });
  assert.equal(patient.injuries[0].severity, 1);
  assert.ok(patient.needs.health > 70);
  assert.equal(soldier.skills.combat.level, 2);

  const untreated = makeVillager({
    id: 'untreated',
    job: null,
    needs: { health: 80, energy: 100 },
    injuries: [{ name: 'wound', severity: 1, daysUntreated: 2 }],
  });
  const noClinic = makeCombatFixture({ villagers: [untreated] });
  noClinic.tick(480, { getPhase: () => 'day' });
  assert.ok(untreated.illnesses.some(illness => illness.name === 'wound infection'));
  assert.ok(untreated.needs.health < 80);
});

test('watchtowers provide earlier warning and raids record losses and injuries', () => {
  const { inventory, storage } = makeStore();
  inventory.add('store', 'berry', 8, 'stored');
  const fighter = makeVillager({ id: 'guard', job: 'guard', equipment: { mainHand: { itemId: 'iron_sword_q2' } } });
  const system = makeCombatFixture({
    villagers: [fighter],
    buildings: [{ id: 'tower', buildingId: 'watchtower', workers: [fighter.id], state: 'active' }],
    inventory,
    storage,
  });
  system._progressRaid(3);
  assert.equal(system.raid.status, 'warning');
  assert.equal(system.raid.arrivalDay, 5);
  system.tick(4 * 480, { getPhase: () => 'night' });
  assert.ok(['repelled', 'raided'].includes(system.raid.status));
  assert.ok(system.history.length > 0);
  assert.ok(system.raid.losses >= 0);
  assert.ok(inventory.getTotals().berry.total < 8 || system.raid.status === 'repelled');
});
