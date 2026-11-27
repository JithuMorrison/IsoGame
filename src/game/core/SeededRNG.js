/**
 * Seeded RNG utilities — mulberry32 PRNG with named streams.
 * @module core/SeededRNG
 */

/**
 * Simple deterministic string hash (FNV-1a-like, 32-bit).
 * @param {string} str
 * @returns {number} 32-bit unsigned integer
 */
export function hashString(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/**
 * Create a mulberry32 RNG instance.
 * @param {number} seed 32-bit integer seed
 * @returns {{ next(): number, nextInt(min:number,max:number): number, nextFloat(min:number,max:number): number, nextBool(prob:number): boolean, getState(): number }}
 */
export function createRNG(seed) {
  let s = seed >>> 0;
  function next() {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return {
    /** @returns {number} uniform float in [0,1) */
    next,
    /** @returns {number} integer in [min, max] inclusive */
    nextInt(min, max) {
      return Math.floor(next() * (max - min + 1)) + min;
    },
    /** @returns {number} float in [min, max) */
    nextFloat(min, max) {
      return next() * (max - min) + min;
    },
    /** @returns {boolean} true with given probability (default 0.5) */
    nextBool(prob = 0.5) {
      return next() < prob;
    },
    getState() { return s >>> 0; },
  };
}

/**
 * Create multiple named RNG streams from a world seed.
 * Each stream gets a seed derived from hashing (worldSeed, streamName) so
 * streams are independent yet fully reproducible.
 *
 * @param {number} worldSeed
 * @param {string[]} streamNames
 * @returns {Record<string, ReturnType<typeof createRNG>>}
 */
export function createNamedStreams(worldSeed, streamNames) {
  const streams = {};
  for (const name of streamNames) {
    streams[name] = createRNG((hashString(name) ^ (worldSeed >>> 0)) >>> 0);
  }
  return streams;
}

/**
 * Build a deterministic 2D hash-noise function (no RNG state needed).
 * Returns smooth value-noise sampler used by terrain generation.
 */
export function createNoise2D(seed) {
  // deterministic integer lattice hash
  function lattice(ix, iy) {
    let h = seed >>> 0;
    h = Math.imul(h ^ (ix & 0xffff), 2246822519) >>> 0;
    h = Math.imul(h ^ (iy & 0xffff), 3266489917) >>> 0;
    h ^= h >>> 13;
    h = Math.imul(h, 1274126177) >>> 0;
    return (h >>> 8) / 16777216; // [0,1)
  }
  function smooth(t) { return t * t * (3 - 2 * t); } // fade curve
  return function noise(x, y) {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy;
    const sx = smooth(fx), sy = smooth(fy);
    const v00 = lattice(ix, iy);
    const v10 = lattice(ix + 1, iy);
    const v01 = lattice(ix, iy + 1);
    const v11 = lattice(ix + 1, iy + 1);
    const a = v00 + sx * (v10 - v00);
    const b = v01 + sx * (v11 - v01);
    return a + sy * (b - a); // [0,1)
  };
}
