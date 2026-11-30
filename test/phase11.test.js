import test from 'node:test';
import assert from 'node:assert/strict';
import { ActivitySystem } from '../src/game/core/ActivitySystem.js';
import { CharacterModeSystem } from '../src/game/core/CharacterModeSystem.js';
import { DivineSystem } from '../src/game/core/DivineSystem.js';
import { JobSystem } from '../src/game/core/JobSystem.js';
import { ProphecySystem } from '../src/game/core/ProphecySystem.js';
import { WeatherSystem } from '../src/game/core/WeatherSystem.js';

function makeCharacter(overrides = {}) {
  return {
    id: 'mira',
    name: { first: 'Mira' },
    job: 'gatherer',
    position: { x: 2, y: 2 },
    path: [],
    pathProgress: 0,
    needs: { health: 50, energy: 100, hunger: 100, morale: 40 },
    attributes: { strength: 10 },
    attributePotential: { strength: 12 },
    skills: { gathering: { level: 1, xp: 0 } },
    potential: { gathering: 3 },
    ...overrides,
  };
}

test('Character Mode moves directly and restores the villager job on exit', () => {
  const worldMap = {
    isWalkable: (x, y) => x >= 0 && y >= 0 && x < 10 && y < 10,
  };
  const pathfinder = {
    findPath: (_map, sx, sy, ex, ey) => ex === 4 && ey === 4
      ? [{ x: sx + 1, y: sy + 1 }, { x: ex, y: ey }]
      : null,
  };
  const system = new CharacterModeSystem({ worldMap, pathfinder });
  const villager = makeCharacter();

  assert.deepEqual(system.takeControl(villager), { success: true });
  assert.equal(system.moveTo(villager, 4, 4).success, true);
  assert.deepEqual(villager.targetPosition, { x: 4, y: 4 });
  assert.equal(system.moveTo(villager, -1, 2).success, false);
  assert.equal(system.returnToGodMode([villager]), villager);
  assert.equal(villager.job, 'gatherer');
  assert.equal(villager._characterControlled, false);
  assert.equal(villager.taskState, 'idle');
});

test('Divine upgrades charge energy and respect attribute and skill potential', () => {
  const system = new DivineSystem({ weatherSystem: new WeatherSystem(5) });
  const villager = makeCharacter();

  const firstUpgrade = system.upgradeCharacter(villager, 'attribute', 'strength');
  assert.equal(firstUpgrade.success, true);
  assert.equal(villager.attributes.strength, 11);
  assert.equal(system.energy, 65);

  assert.equal(system.upgradeCharacter(villager, 'skill', 'gathering').success, true);
  assert.equal(villager.skills.gathering.level, 2);
  assert.equal(system.upgradeCharacter(villager, 'skill', 'gathering').success, true);
  assert.equal(system.upgradeCharacter(villager, 'skill', 'gathering').success, false);
  assert.equal(system.upgradeCharacter(villager, 'attribute', 'strength').success, true);
  assert.equal(system.upgradeCharacter(villager, 'attribute', 'strength').success, false);
});

test('Divine character upgrades survive serialization and restore within potential', () => {
  const system = new DivineSystem({ weatherSystem: new WeatherSystem(5) });
  const villager = makeCharacter();
  system.upgradeCharacter(villager, 'attribute', 'strength');
  system.upgradeCharacter(villager, 'learningRate', 'learningRate');
  const saved = system.serialize([villager]);
  const restored = makeCharacter();
  const reloadedSystem = new DivineSystem({ weatherSystem: new WeatherSystem(5) });

  assert.equal(reloadedSystem.restoreCharacters([restored], saved.characters), 1);
  assert.equal(restored.attributes.strength, 11);
  assert.equal(restored.learningRate, 1.1);
  assert.equal(reloadedSystem.deserialize(saved), true);
  assert.equal(reloadedSystem.energy, system.energy);
});

test('Divine powers apply effects, cooldowns, expiry, and energy regeneration', () => {
  const weatherSystem = new WeatherSystem(8);
  const system = new DivineSystem({ weatherSystem });
  const villager = makeCharacter();

  assert.equal(system.applyPower('blessing', villager.id, 0, [villager]).success, true);
  assert.equal(villager._divineWorkMultiplier, 1.25);
  assert.equal(system.getPowerState('blessing', 1, villager.id, [villager]).available, false);
  system.tick(300, [villager]);
  assert.equal(villager._divineWorkMultiplier, undefined);

  villager.needs.health = 40;
  assert.equal(system.applyPower('healing', villager.id, 300, [villager]).success, true);
  assert.equal(villager.needs.health, 75);

  assert.equal(system.applyPower('rain', null, 300, [villager]).success, true);
  assert.equal(weatherSystem.weather, 'rain');
  assert.equal(system.getPowerState('rain', 301).available, false);
  system.tick(10_000, [villager]);
  assert.equal(system.energy, 100);

  const recoveringSystem = new DivineSystem({
    weatherSystem,
    savedState: { energy: 5, lastRegenInterval: 2 },
  });
  recoveringSystem.tick(400);
  assert.equal(recoveringSystem.energy, 7);
});

test('Manual activity learning speed scales shared activity XP', () => {
  const activitySystem = new ActivitySystem();
  const standard = makeCharacter({ learningRate: 1 });
  const blessed = makeCharacter({ learningRate: 1.5 });

  activitySystem.awardXP(standard, 'gather_berries', 1);
  activitySystem.awardXP(blessed, 'gather_berries', 1);

  assert.equal(blessed.skills.gathering.xp, standard.skills.gathering.xp * 1.5);
});

test('Character Mode can issue a validated activity to only the controlled villager', () => {
  const jobSystem = new JobSystem();
  const villager = makeCharacter();
  const system = new ProphecySystem({
    jobSystem,
    constructionSystem: {
      buildings: new Map(),
      projects: new Map(),
      getOptions: () => [],
      getBuildings: () => [],
    },
    storageSystem: {
      getBuilding: () => null,
      getAvailableSpace: () => 0,
      getBuildings: () => [],
    },
    inventory: { getTotals: () => ({}), getAt: () => 0 },
    resourceNodes: { getAll: () => [] },
    wildlifeSystem: { nearest: () => null },
    farmingSystem: { plots: new Map() },
    productionSystem: { validateRecipe: () => ({ valid: false, reason: 'No workstation' }) },
    activitySystem: {},
    taskEngine: {},
    pathfinder: { findPath: () => [] },
    worldMap: { isWalkable: () => true },
  });
  system.tick(0, [villager], null);

  const result = system.submit(
    'Explore this location',
    { location: { x: 4, y: 4 } },
    1,
    null,
    'eligible',
    null,
    [villager.id],
  );

  assert.equal(result.success, true);
  assert.deepEqual(system.getRecipientIds(), []);
  assert.equal(result.order.recipients.length, 1);
  assert.equal(result.order.recipients[0].villagerId, villager.id);
  assert.equal(villager.job, 'gatherer');
});
