/**
 * Vegetation placement — trees, rocks, grass tufts.
 * Uses density noise + RNG streams to place objects on the WorldMap.
 * @module world/VegetationGen
 */
import { createNoise2D } from '../core/SeededRNG.js';
import { MAP_W, MAP_H }  from '../constants.js';

const PINE_TYPES  = ['pine_small', 'pine_medium', 'pine_large'];
const ROCK_TYPES  = ['rock_small', 'rock_large'];
const WATER_TILES = new Set(['water', 'water_shore']);
const NO_VEG_TILES = new Set(['water', 'water_shore', 'cliff']);
/**
 * Place vegetation objects on the world map.
 *
 * @param {import('../world/WorldMap.js').WorldMap} worldMap
 * @param {number} seed
 * @param {{ x: number, y: number }} campCenter  clear radius around this point
 */
export function generateVegetation(worldMap, seed, campCenter) {
  const densityNoise = createNoise2D(seed ^ 0xF00D_BABE);
  const rockNoise    = createNoise2D(seed ^ 0xCAFE_1234);
  const rngSeed      = (seed ^ 0xABCD_EF01) >>> 0;

  // simple mulberry32 inline for speed
  let _s = rngSeed;
  function rand() {
    _s = (_s + 0x6d2b79f5) >>> 0;
    let t = _s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function randInt(lo, hi) { return Math.floor(rand() * (hi - lo + 1)) + lo; }

  const { x: cx, y: cy } = campCenter;
  const CLEAR_R = 7; // tile radius around camp center to leave empty

  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const tile = worldMap.getTile(x, y);
      if (!tile || NO_VEG_TILES.has(tile)) continue;

      // respect camp clear zone
      const dx = x - cx, dy = y - cy;
      if (dx * dx + dy * dy <= CLEAR_R * CLEAR_R) continue;

      const nx = x / MAP_W, ny = y / MAP_H;

      // --- trees ---
      const density = densityNoise(nx * 4, ny * 4);
      if (tile === 'grass' || tile === 'grass_light' || tile === 'dirt') {
        if (density > 0.60) {
          // dense forest: tree every ~2 tiles with jitter
          if ((x + y) % 2 === 0 && rand() < 0.75) {
            const type = PINE_TYPES[randInt(0, 2)];
            worldMap.addObject({ type, x, y, data: { blocksWalk: true } });
            continue;
          }
        } else if (density > 0.42) {
          // scattered trees
          if (rand() < 0.18) {
            const type = PINE_TYPES[randInt(0, 1)]; // no large in sparse areas
            worldMap.addObject({ type, x, y, data: { blocksWalk: true } });
            continue;
          }
        }
      }

      // --- rocks (prefer cliff/dirt) ---
      const rockDensity = rockNoise(nx * 5, ny * 5);
      if (tile === 'cliff' || tile === 'dirt') {
        if (rockDensity > 0.62 && rand() < 0.55) {
          const type = ROCK_TYPES[randInt(0, 1)];
          worldMap.addObject({ type, x, y, data: { blocksWalk: false } });
          continue;
        }
      } else if (tile === 'grass' || tile === 'grass_light') {
        if (rockDensity > 0.72 && rand() < 0.3) {
          worldMap.addObject({ type: 'rock_small', x, y, data: { blocksWalk: false } });
          continue;
        }
      }

      // --- grass tufts (scattered on grass) ---
      if ((tile === 'grass' || tile === 'grass_light') && rand() < 0.06) {
        worldMap.addObject({ type: 'grass_tuft', x, y, data: { blocksWalk: false } });
      }

      // --- berry bushes (grass near water, 15% chance) ---
      if (tile === 'grass' || tile === 'grass_light') {
        // Check if there's a water_shore tile within 4 tiles (Manhattan distance)
        let nearWater = false;
        outer: for (let dy2 = -4; dy2 <= 4; dy2++) {
          for (let dx2 = -4; dx2 <= 4; dx2++) {
            if (Math.abs(dx2) + Math.abs(dy2) > 4) continue;
            const checkTile = worldMap.getTile(x + dx2, y + dy2);
            if (checkTile === 'water_shore' || checkTile === 'water') {
              nearWater = true;
              break outer;
            }
          }
        }
        if (nearWater && rand() < 0.15) {
          // Avoid placing on a tile that already has an object
          const existingObjs = worldMap.getObjects(x, y);
          if (existingObjs.length === 0) {
            worldMap.addObject({ type: 'berry_bush', x, y, data: { blocksWalk: false } });
          }
        }
      }
    }
  }
}
