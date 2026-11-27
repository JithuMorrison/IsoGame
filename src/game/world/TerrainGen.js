/**
 * Procedural terrain generation using multi-octave value noise.
 * @module world/TerrainGen
 */
import { createNoise2D } from '../core/SeededRNG.js';
import { MAP_W, MAP_H }  from '../constants.js';

/**
 * Sample multi-octave (fBm) noise at (nx, ny) in [0,1]² range.
 * @param {ReturnType<typeof createNoise2D>} noiseFn
 * @param {number} nx
 * @param {number} ny
 * @param {number} octaves
 * @param {number} persistence
 * @param {number} lacunarity
 * @param {number} scale  base frequency
 * @returns {number} 0–1
 */
function fbm(noiseFn, nx, ny, octaves = 4, persistence = 0.5, lacunarity = 2.0, scale = 3.5) {
  let value = 0, amplitude = 1, freq = scale, maxVal = 0;
  for (let i = 0; i < octaves; i++) {
    value    += noiseFn(nx * freq, ny * freq) * amplitude;
    maxVal   += amplitude;
    amplitude *= persistence;
    freq     *= lacunarity;
  }
  return value / maxVal; // normalise to [0,1)
}

/**
 * Generate a 2D array of tile-type IDs for the given world seed.
 * Returns string[][] where each cell is a tile id from TILE_DEFS.
 *
 * @param {number} seed
 * @returns {{ tiles: string[][], elevation: number[][] }}
 */
export function generateTerrain(seed) {
  const elevNoise  = createNoise2D(seed ^ 0xDEAD_BEEF);
  const varNoise   = createNoise2D(seed ^ 0xBEEF_CAFE);  // secondary: grass variety

  /** @type {string[][]} */
  const tiles     = Array.from({ length: MAP_H }, () => new Array(MAP_W).fill('grass'));
  /** @type {number[][]} */
  const elevation = Array.from({ length: MAP_H }, () => new Float32Array(MAP_W));

  // --- first pass: elevation -------------------------------------------
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const nx = x / MAP_W;
      const ny = y / MAP_H;

      // radial gradient to ensure water border around edges
      const dx = nx - 0.5, dy = ny - 0.5;
      const edgeFalloff = 1 - Math.pow(2 * Math.sqrt(dx * dx + dy * dy), 2.5);
      const e = fbm(elevNoise, nx, ny) * Math.max(0, edgeFalloff);
      elevation[y][x] = Math.max(0, Math.min(1, e));
    }
  }

  // --- second pass: tile type assignment --------------------------------
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const e   = elevation[y][x];
      const nx  = x / MAP_W, ny = y / MAP_H;
      const var_ = fbm(varNoise, nx, ny, 2, 0.5, 2.0, 6);

      let tileId;
      if (e < 0.22)       tileId = 'water';
      else if (e < 0.30)  tileId = 'sand';
      else if (e < 0.72)  tileId = var_ > 0.52 ? 'grass_light' : 'grass';
      else                tileId = 'cliff';

      tiles[y][x] = tileId;
    }
  }

  // --- third pass: water_shore (water adjacent to non-water) -----------
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      if (tiles[y][x] !== 'water') continue;
      const neighbours = [
        [x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1],
      ];
      for (const [nx_, ny_] of neighbours) {
        if (nx_ < 0 || ny_ < 0 || nx_ >= MAP_W || ny_ >= MAP_H) continue;
        if (tiles[ny_][nx_] !== 'water' && tiles[ny_][nx_] !== 'water_shore') {
          tiles[y][x] = 'water_shore';
          break;
        }
      }
    }
  }

  return { tiles, elevation };
}
