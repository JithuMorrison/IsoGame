/** @module data/buildings — stubs, populated in later phases */
export const BUILDING_DEFS = {
  campfire: {
    id: 'campfire', name: 'Campfire', category: 'utility',
    size: { w: 1, h: 1 },
    cost: {},
    placeable: false, // placed by world gen
  },
  storage_crate: {
    id: 'storage_crate', name: 'Storage Crate', category: 'storage',
    size: { w: 1, h: 1 },
    cost: { log: 4 },
    capacity: 100,
  },
  fence: {
    id: 'fence', name: 'Fence', category: 'decoration',
    size: { w: 1, h: 1 },
    cost: { log: 2 },
  },
};
