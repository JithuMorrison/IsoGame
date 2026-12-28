import test from 'node:test';
import assert from 'node:assert/strict';
import { SpatialHash } from '../src/game/core/SpatialHash.js';
import { SimulationLODManager } from '../src/game/core/SimulationLODManager.js';

test('SpatialHash queries only matching nearby entries', () => {
  const hash = new SpatialHash(8);
  hash.insert('a', 2, 2);
  hash.insert('b', 20, 20);
  hash.insert('c', 6, 6);

  assert.deepEqual(hash.query(0, 0, 8, 8).map(entry => entry.id).sort(), ['a', 'c']);
  assert.equal(hash.query(18, 18, 22, 22)[0].id, 'b');
});

test('SpatialHash rebuild replaces old positions', () => {
  const hash = new SpatialHash(8);
  hash.insert('a', 2, 2);
  hash.rebuild([{ id: 'a', x: 30, y: 30 }]);

  assert.equal(hash.query(0, 0, 8, 8).length, 0);
  assert.equal(hash.query(28, 28, 32, 32)[0].id, 'a');
});

test('SimulationLODManager assigns full nearby and distant levels', () => {
  const lod = new SimulationLODManager({ fullRadius: 10, nearbyRadius: 20 });
  const counts = lod.update([
    { id: 'near', x: 5, y: 0 },
    { id: 'buffer', x: 15, y: 0 },
    { id: 'far', x: 40, y: 0 },
  ], { x: 0, y: 0 }, 100);

  assert.deepEqual(counts, { 1: 1, 2: 1, 3: 1 });
  assert.equal(lod.getLevel('near'), 1);
  assert.equal(lod.getLevel('buffer'), 2);
  assert.equal(lod.getLevel('far'), 3);
});

test('SimulationLODManager reports level changes once', () => {
  const lod = new SimulationLODManager({ fullRadius: 10, nearbyRadius: 20 });
  const entries = [{ id: 'a', x: 5, y: 0 }];
  lod.update(entries, { x: 0, y: 0 }, 10);
  lod.update(entries, { x: 0, y: 0 }, 20);

  assert.equal(entries[0].levelChanged, false);
});
