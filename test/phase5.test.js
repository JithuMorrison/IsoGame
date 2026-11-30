import test from 'node:test';
import assert from 'node:assert/strict';

import { ActivitySystem } from '../src/game/core/ActivitySystem.js';
import { JobSystem } from '../src/game/core/JobSystem.js';
import { ResourceNodeSystem } from '../src/game/core/ResourceNodeSystem.js';
import { TaskEngine, TASK_STATES } from '../src/game/core/TaskEngine.js';

function character(overrides = {}) {
  return {
    id: 'villager-test',
    name: { first: 'Test', last: 'Villager' },
    job: 'woodcutter',
    taskState: TASK_STATES.TRAVEL,
    taskProgress: 0,
    task: null,
    taskReason: null,
    activityIcon: null,
    position: { x: 10, y: 10 },
    path: [],
    pathProgress: 0,
    targetPosition: null,
    efficiency: 1,
    needs: { health: 100, energy: 100, hunger: 100 },
    attributes: { strength: 10, endurance: 10, intelligence: 10, perception: 10, agility: 10, luck: 7 },
    skills: {
      woodcutting: { level: 0, xp: 0 },
      mining: { level: 0, xp: 0 },
      gathering: { level: 0, xp: 0 },
    },
    potential: { woodcutting: 20, mining: 20, gathering: 20 },
    ...overrides,
  };
}

test('TaskEngine completes travel arrival even after villager clears targetPosition', () => {
  const engine = new TaskEngine({
    worldMap: {},
    pathfinder: {},
    inventory: {},
    storageSystem: {},
    resourceNodes: {},
    activitySystem: {},
  });
  const villager = character();

  engine.tick(villager, { getPhase: () => 'day' });

  assert.equal(villager.taskState, TASK_STATES.PERFORM);
  assert.equal(villager.taskProgress, 0);
  assert.equal(villager.taskReason, null);
});

test('TaskEngine retries delivery while blocked instead of losing carried goods', () => {
  let startDeliverCalls = 0;
  const engine = new TaskEngine({
    worldMap: {},
    pathfinder: {},
    inventory: {},
    storageSystem: {},
    resourceNodes: {},
    activitySystem: {},
  });
  const villager = character({
    taskState: TASK_STATES.BLOCKED,
    _carryQty: 5,
    _carryItem: 'log',
  });
  villager._blockedTicks = 59;
  engine._startDeliver = () => {
    startDeliverCalls += 1;
  };

  engine.tick(villager, { getPhase: () => 'day' });

  assert.equal(startDeliverCalls, 1);
  assert.equal(villager._blockedTicks, 0);
});

test('Activity XP gains stop at potential and accumulate visible skill XP', () => {
  const activity = new ActivitySystem();
  const villager = character();
  villager.potential.woodcutting = 10;
  villager.skills.woodcutting.level = 1;
  villager.skills.woodcutting.xp = 95;
  activity.awardXP(villager, 'chop', 1);
  assert.equal(villager.skills.woodcutting.level, 1);
  assert.equal(villager.skills.woodcutting.xp, 100);

  villager.potential.woodcutting = 1;
  villager.skills.woodcutting.level = 1;
  villager.skills.woodcutting.xp = 100;
  activity.awardXP(villager, 'chop', 5);
  assert.equal(villager.skills.woodcutting.level, 1);
  assert.equal(villager.skills.woodcutting.xp, 100);
});

test('ResourceNodeSystem keeps depleted designated nodes designated for regeneration', () => {
  const nodes = new ResourceNodeSystem({}, {}, {});
  nodes.registerNode({
    id: 'tree-1',
    type: 'tree',
    x: 4,
    y: 5,
    resourceId: 'log',
    quantity: 1,
    maxQuantity: 1,
    regenerates: true,
    regenRate: 1,
  });
  nodes.designate('tree-1');

  assert.equal(nodes.harvest('tree-1', 1, 0), 1);
  assert.equal(nodes.isDesignated('tree-1'), true);
  assert.equal(nodes.getNode('tree-1').depleted, true);
});

test('JobSystem pause, priority and reassignment preserve assignments', () => {
  const jobs = new JobSystem();
  const villager = character();

  assert.equal(jobs.assign(villager, 'woodcutter').success, true);
  jobs.setPriority(villager.id, 5);
  jobs.pause(villager.id);
  assert.equal(jobs.getPriority(villager.id), 5);
  assert.equal(jobs.isPaused(villager.id), true);

  const saved = jobs.serialize();
  const restored = new JobSystem();
  restored.deserialize(saved);
  assert.equal(restored.getJob(villager.id), 'woodcutter');
  assert.equal(restored.getPriority(villager.id), 5);
  assert.equal(restored.isPaused(villager.id), true);
});
