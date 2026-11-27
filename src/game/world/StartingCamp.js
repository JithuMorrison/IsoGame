/**
 * Starting camp placement — clears an area and places initial objects.
 * @module world/StartingCamp
 */
import { MAP_W, MAP_H } from '../constants.js';

const CLEAR_R = 7;

/**
 * Find a suitable grass-dominant center for the camp.
 * Nudges away from water if the natural center is wet.
 *
 * @param {import('./WorldMap.js').WorldMap} worldMap
 * @returns {{ x: number, y: number }}
 */
function findCampCenter(worldMap) {
  let cx = Math.floor(MAP_W / 2);
  let cy = Math.floor(MAP_H / 2);

  const WATER_TILES = new Set(['water', 'water_shore']);

  // If the center tile is water, spiral outward until we find grass
  for (let r = 0; r <= 12; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
        const tx = cx + dx, ty = cy + dy;
        const tile = worldMap.getTile(tx, ty);
        if (tile && !WATER_TILES.has(tile)) {
          return { x: tx, y: ty };
        }
      }
    }
  }
  return { x: cx, y: cy };
}

/**
 * Set up the starting camp on worldMap.
 * - Clears vegetation in radius
 * - Converts central tiles to grass/dirt
 * - Places campfire, crates, fence, brick path
 *
 * @param {import('./WorldMap.js').WorldMap} worldMap
 * @returns {{ startX: number, startY: number }}
 */
export function placeStartingCamp(worldMap) {
  const { x: cx, y: cy } = findCampCenter(worldMap);

  const WATER_TILES = new Set(['water', 'water_shore', 'cliff']);

  // --- 1. clear vegetation + fix terrain in radius --------------------
  for (let dy = -CLEAR_R; dy <= CLEAR_R; dy++) {
    for (let dx = -CLEAR_R; dx <= CLEAR_R; dx++) {
      if (dx * dx + dy * dy > CLEAR_R * CLEAR_R) continue;
      const tx = cx + dx, ty = cy + dy;
      if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) continue;

      // remove any vegetation objects
      const objs = worldMap.getObjects(tx, ty);
      for (const obj of [...objs]) {
        if (obj.type !== 'campfire') worldMap.removeObject(obj.id);
      }

      // fix tile type
      if (WATER_TILES.has(worldMap.getTile(tx, ty))) {
        worldMap.setTile(tx, ty, 'grass');
      }
    }
  }

  // --- 2. campfire at center ------------------------------------------
  worldMap.addObject({ type: 'campfire', x: cx, y: cy, data: { lit: true, blocksWalk: false } });

  // --- 3. brick path cross (5 tiles in each cardinal direction) --------
  for (let d = -5; d <= 5; d++) {
    if (d === 0) continue;
    const tiles = [
      [cx + d, cy],       // horizontal
      [cx,     cy + d],   // vertical
    ];
    for (const [tx, ty] of tiles) {
      if (tx >= 0 && ty >= 0 && tx < MAP_W && ty < MAP_H) {
        worldMap.setTile(tx, ty, 'path_brick');
      }
    }
  }

  // --- 4. crates (2) at (-2, 1) and (2, 1) relative to center --------
  const crateOffsets = [[-2, 1], [2, 1]];
  for (const [ox, oy] of crateOffsets) {
    const tx = cx + ox, ty = cy + oy;
    if (tx >= 0 && ty >= 0 && tx < MAP_W && ty < MAP_H) {
      worldMap.addObject({ type: 'storage_crate', x: tx, y: ty, data: { blocksWalk: false, contents: {} } });
    }
  }

  // --- 5. fence segments around 3×3 area ------------------------------
  //   Draw the perimeter of a 5×5 box (offset -2..+2) skipping corners
  const fenceOffsets = [];
  for (let d = -2; d <= 2; d++) {
    fenceOffsets.push([-2, d], [2, d]); // left/right columns
    if (d !== -2 && d !== 2) {
      fenceOffsets.push([d, -2], [d, 2]); // top/bottom rows (no corners again)
    }
  }
  // Deduplicate
  const seen = new Set();
  for (const [ox, oy] of fenceOffsets) {
    const key = `${ox},${oy}`;
    if (seen.has(key)) continue;
    seen.add(key);
    // skip where brick path is
    if (ox === 0 || oy === 0) continue;
    const tx = cx + ox, ty = cy + oy;
    if (tx >= 0 && ty >= 0 && tx < MAP_W && ty < MAP_H) {
      worldMap.addObject({ type: 'fence', x: tx, y: ty, data: { blocksWalk: false } });
    }
  }

  return { startX: cx, startY: cy };
}
