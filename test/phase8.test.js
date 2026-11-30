import test from 'node:test';
import assert from 'node:assert/strict';

import { FarmingSystem } from '../src/game/core/FarmingSystem.js';
import { ScheduleSystem } from '../src/game/core/ScheduleSystem.js';
import { TaskEngine, TASK_STATES } from '../src/game/core/TaskEngine.js';
import { WeatherSystem } from '../src/game/core/WeatherSystem.js';
import { VillagerSystem } from '../src/game/core/VillagerSystem.js';
import { registry } from '../src/game/core/DataRegistry.js';

function simpleWorld() {
  const objects = new Map();
  return {
    addObject({ type, x, y, data }) {
      const key = `${x},${y}`;
      const entries = objects.get(key) ?? [];
      entries.push({ id: `${type}_${x}_${y}`, type, x, y, data: data ?? {} });
      objects.set(key, entries);
    },
    getObjects(x, y) { return objects.get(`${x},${y}`) ?? []; },
  };
}

function villager(overrides = {}) {
  return {
    id: 'worker-1',
    job: 'builder',
    home: 'home-1',
    position: { x: 1, y: 1 },
    path: [],
    pathProgress: 0,
    targetPosition: null,
    taskState: TASK_STATES.IDLE,
    taskProgress: 0,
    needs: { energy: 40, hunger: 80, health: 100 },
    ...overrides,
  };
}

test('job shifts support daytime and overnight guard schedules', () => {
  const schedules = new ScheduleSystem();
  const clock = { hour: 22, minute: 0 };
  assert.equal(schedules.isOnShift('guard', clock), true);
  assert.equal(schedules.isOnShift('builder', clock), false);
  clock.hour = 10;
  assert.equal(schedules.isOnShift('guard', clock), false);
  assert.equal(schedules.isOnShift('builder', clock), true);
});

test('weather changes on scheduled ticks and restores deterministic state', () => {
  const first = new WeatherSystem(1234);
  const second = new WeatherSystem(1234);
  const changeAt = first.nextChangeTick;

  assert.equal(first.tick(changeAt - 1, 'Spring'), false);
  assert.equal(first.tick(changeAt, 'Spring'), true);
  assert.equal(second.tick(changeAt, 'Spring'), true);
  assert.equal(first.weather, second.weather);
  assert.equal(first.nextChangeTick, second.nextChangeTick);

  const restored = new WeatherSystem(0, first.serialize());
  assert.equal(restored.weather, first.weather);
  assert.equal(restored.nextChangeTick, first.nextChangeTick);
  assert.equal(restored.tick(first.nextChangeTick, 'Summer'), true);
  assert.equal(first.tick(first.nextChangeTick, 'Summer'), true);
  assert.equal(restored.weather, first.weather);
});

test('rain waters crops and season flags update without applying future crop restrictions', () => {
  const farming = new FarmingSystem(simpleWorld(), {}, null);
  const plot = farming.createPlot('plot-1', 3, 4, 1);
  farming.plant(plot.id);

  farming.tick({ isRaining: () => true }, 'Spring');
  assert.equal(plot.moisture, 1);
  assert.equal(plot.inSeason, true);

  const growth = plot.growth;
  farming.tick({ isRaining: () => false }, 'Winter');
  assert.equal(plot.inSeason, false);
  assert.ok(plot.growth > growth, 'season flags do not block growth before the later crop-rules phase');
});

test('scheduled villagers return home, rest, then resume work on their shift', () => {
  let onShift = false;
  const home = { id: 'home-1', x: 2, y: 2 };
  const engine = new TaskEngine({
    scheduleSystem: { isOnShift: () => onShift },
    constructionSystem: { buildings: new Map([[home.id, home]]) },
    pathfinder: { findPath: () => [{ x: 2, y: 2 }] },
    worldMap: {},
  });
  const worker = villager();

  engine.tick(worker, { getPhase: () => 'night' });
  assert.equal(worker._scheduledRest, true);
  assert.deepEqual(worker.targetPosition, { x: 2, y: 2 });
  assert.equal(worker.task, 'Walking home to sleep');

  worker.position = { x: 2, y: 2 };
  worker.path = [];
  const energyBeforeRest = worker.needs.energy;
  engine.tick(worker, { getPhase: () => 'night' });
  assert.ok(worker.needs.energy > energyBeforeRest);
  assert.equal(worker.task, 'Sleeping at home');

  onShift = true;
  engine.tick(worker, { getPhase: () => 'day' });
  assert.equal(worker._scheduledRest, false);
  assert.equal(worker.taskState, TASK_STATES.FIND_TARGET);
});

test('rain slows outdoor activity progress', () => {
  const engine = new TaskEngine({
    activitySystem: {
      canPerform: () => ({ can: true, reason: '' }),
      calcDuration: () => 100,
    },
    weatherSystem: { getWorkMultiplier: () => 0.7 },
  });
  const worker = villager({
    taskState: TASK_STATES.PERFORM,
    _currentActivity: 'chop',
  });

  engine._tickPerform(worker, { getPhase: () => 'day' });
  assert.equal(worker.taskProgress, 0.7);
});

test('rain slows villager travel speed', () => {
  registry.init();
  const villagers = new VillagerSystem({ getTile: () => 'grass' }, {}, {});
  const worker = villager({
    position: { x: 1, y: 1 },
    path: [{ x: 2, y: 1 }],
    pathProgress: 0,
  });

  villagers._advanceMovement(worker, false, { getMoveMultiplier: () => 0.8 });
  assert.ok(Math.abs(worker.pathProgress - 0.08) < 1e-10);
});
